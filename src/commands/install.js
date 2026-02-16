import fs from 'fs-extra';
import path from 'path';
import { logger, spinner } from '../utils/logger.js';
import * as tar from 'tar';
import os from 'os';
import { loadConfig } from '../config/config-manager.js';
import { downloadFileFromS3 } from '../config/s3-config-loader.js';

export const installCommand = async (packageArg) => {
  logger.header(`Install Package: ${packageArg}`);

  const cwd = process.cwd();
  let packagePath = packageArg;
  let isRemote = false;
  let s3Bucket, s3Region;
  
  // 1. Check if argument is package@version (Simple regex)
  const remoteMatch = packageArg.match(/^(@?[a-z0-9-~][a-z0-9-._~]*)(@([a-z0-9-._~]+))?$/i);
  
  // Attempt to detect if it's a file path or a package specifier
  // If file exists, treat as file. If not, and matches parsing, treat as remote.
  if (await fs.pathExists(packageArg)) {
    isRemote = false;
  } else if (remoteMatch) {
    isRemote = true;
  } else {
     // If neither, fallback to treating as file (will fail later) or maybe simple name
     isRemote = true; // Assume remote if name provided without path extension
  }

  const s = spinner('Resolving package...').start();

  try {
    if (isRemote) {
      const config = await loadConfig();
      s3Bucket = process.env.CAIRO_S3_CONFIG_BUCKET;
      s3Region = process.env.CAIRO_S3_CONFIG_REGION;

      if (!s3Bucket) {
        throw new Error('S3 Bucket not configured. Cannot install remote packages.');
      }

      // Parse name and version
      let name = packageArg;
      let version = 'latest'; // Default (TODO: support latest resolution)

      // Identify if scoped name (start with @) or regular
      const parts = packageArg.split('@');
      // If starts with @, split gives ['', 'scope/pkg', 'version']
      // If regular, split gives ['pkg', 'version']
      
      if (packageArg.startsWith('@')) {
         if (parts.length === 3) {
            name = `@${parts[1]}`;
            version = parts[2];
         } else {
            name = `@${parts[1]}`;
            // version remains 'latest'
         }
      } else {
         if (parts.length === 2) {
            name = parts[0];
            version = parts[1];
         } else {
            name = parts[0];
         }
      }

      // For now, require explicit version as we don't have a semantic version resolver from S3 listing yet
      if (version === 'latest') {
          throw new Error('Please specify a version, e.g., package@1.0.0 (latest resolution is not yet implemented)');
      }

      s.text = `Downloading ${name}@${version} from S3...`;
      
      const tarballName = `${name.replace('/', '-')}-${version}.tgz`; // Handle scoped names in file? our publish uses `${manifest.name}-${manifest.version}.tgz`
      // Scoped names in publish: names are just strings. standard-agent.
      // If name has slash, it might be issue in file name. 
      // Assuming name is clean for now based on current publish.
      
      const key = `packages/${name}/${version}/${name}-${version}.tgz`;
      const tempDownloadPath = path.join(os.tmpdir(), `${name}-${version}-${Date.now()}.tgz`);
      
      await downloadFileFromS3(s3Bucket, key, tempDownloadPath, s3Region);
      packagePath = tempDownloadPath;
    }

    // 2. Extract to cairo_modules/temp first to read manifest
    const tempDir = path.join(cwd, 'cairo_modules', '.temp');
    await fs.ensureDir(tempDir);
    await fs.emptyDir(tempDir);

    await tar.extract({
      file: packagePath,
      cwd: tempDir
    });

    // 3. Read manifest to get package name and version
    const tempManifestPath = path.join(tempDir, 'cairo_package.json');
    if (!await fs.pathExists(tempManifestPath)) {
      throw new Error('Invalid package: cairo_package.json not found in tarball');
    }
    const pkgManifest = await fs.readJson(tempManifestPath);
    const { name, version } = pkgManifest;

    if (!name || !version) {
      throw new Error('Invalid package: name and version required in cairo_package.json');
    }

    // 4. Move to cairo_modules/<name>
    const installPath = path.join(cwd, 'cairo_modules', name);
    await fs.ensureDir(installPath);
    await fs.emptyDir(installPath);
    await fs.copy(tempDir, installPath);
    await fs.remove(tempDir);

    s.text = 'Updating manifest...';

    // 5. Update project's cairo_package.json
    const projectManifestPath = path.join(cwd, 'cairo_package.json');
    let projectManifest = {};
    if (await fs.pathExists(projectManifestPath)) {
      projectManifest = await fs.readJson(projectManifestPath);
    } else {
      // Create a basic one if not exists (unlikely if strictly following flow, but good for robustness)
      projectManifest = {
        name: path.basename(cwd),
        version: '0.1.0',
        dependencies: {}
      };
    }

    if (!projectManifest.dependencies) {
      projectManifest.dependencies = {};
    }
    
    // Update dependencies
    if (isRemote) {
        projectManifest.dependencies[name] = `^${version}`;
    } else {
        projectManifest.dependencies[name] = `file:${packageArg}`; 
    }
    
    await fs.writeJson(projectManifestPath, projectManifest, { spaces: 2 });

    // 6. Update cairo_lock.json
    const lockfilePath = path.join(cwd, 'cairo_lock.json');
    let lockfile = {};
    if (await fs.pathExists(lockfilePath)) {
      lockfile = await fs.readJson(lockfilePath);
    }
    
    if (!lockfile.dependencies) {
      lockfile.dependencies = {};
    }

    // Calculate integrity (SHA-512) - Note: If remote, we calculated hashes during publish.
    // For now, re-calculate from the downloaded file is safe.
    // If we had the metadata, we could verify against it.
    const crypto = await import('crypto');
    // Using the installed file or the packagePath (which might be deleted for remote)
    // For integrity, we should have calculated it before deleting temp file or use the installed manifest if we trusted it.
    // Re-calculating from the installed directory is hard because it's unpacked.
    // Ideally we should calculate hash of the tarball. 
    // BUT we deleted packagePath for remote. 
    // Let's defer delete until after hash or just calculate on the fly.
    
    // NOTE: modification - removed delete from step 4, doing it at end.
    
    // Actually, installed content is what matters for runtime, but lockfiles usually lock the *tarball* integrity.
    // Let's re-download or simpler: just calculate hash of the temp file before deleting.
    // Refactoring flow slightly above implies I need to re-structure to not delete early.
    
    // Re-reading logic above: I put delete inside Step 4. I should move it.
    
    // ERROR in thought: I can't effectively change the logic inside the replacement block easily if I wrote it wrong in the prompt.
    // I will write the replacement content to include hash calculation before deletion.
    
    // Actually, I can just not delete it in step 4 block in the replacement string.

    // Calculate integrity from the tarball (packagePath)
    // Warning: if it is local directory? The install command assumes tarball for now based on code `tar.extract`.
    // If packageArg was a directory, tar.extract would fail? 
    // The previous code `tar.extract({ file: packagePath ... })` implies packagePath is a file.
    
    const fileBuffer = await fs.readFile(isRemote ? packagePath : packageArg);
    const hash = crypto.createHash('sha512').update(fileBuffer).digest('base64');
    const integrity = `sha512-${hash}`;
    
    if (isRemote) {
         await fs.remove(packagePath);
    }

    lockfile.dependencies[name] = {
      version: version,
      resolved: isRemote 
        ? `https://${s3Bucket}.s3.${s3Region || 'us-east-1'}.amazonaws.com/packages/${name}/${version}/${name}-${version}.tgz` 
        : `file:${packageArg}`,
      integrity: integrity
    };

    await fs.writeJson(lockfilePath, lockfile, { spaces: 2 });

    s.succeed(`Successfully installed ${name}@${version}`);
    logger.success(`Added ${name} to cairo_modules/ and updated cairo_package.json`);

  } catch (error) {
    s.fail('Installation failed');
    logger.error(error.message);
  }
};
