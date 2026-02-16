import fs from 'fs-extra';
import path from 'path';
import { logger, spinner } from '../utils/logger.js';
import { loadConfig } from '../config/config-manager.js';

export const publishCommand = async (options) => {
  logger.header('Cairo AI Publish');

  if (options.dryRun) {
    logger.info('Running in DRY-RUN mode. No changes will be made.');
  }

  const config = await loadConfig();
  const s3Bucket = process.env.CAIRO_S3_CONFIG_BUCKET;
  const s3Region = process.env.CAIRO_S3_CONFIG_REGION;

  // if (!config.authToken && !options.dryRun) {
  //   logger.error('You must be logged in to publish. Run `cairo login`.');
  //   return;
  // }

  const cwd = process.cwd();
  const manifestPath = path.join(cwd, 'cairo_package.json');

  if (!await fs.pathExists(manifestPath)) {
    logger.error('cairo_package.json not found. Are you in a Cairo AI project?');
    return;
  }

  const s = spinner('Validating package...').start();
  
  try {
    const manifest = await fs.readJson(manifestPath);
    
    // Validate required fields
    if (!manifest.name || !manifest.version || !manifest.type) {
      throw new Error('Invalid manifest: name, version, and type are required.');
    }

    // Define bundle name
    const bundleName = `${manifest.name}-${manifest.version}.tgz`;

    // Check README size
    const readmePath = path.join(cwd, 'README.md');
    let readmeBuffer = null;
    if (await fs.pathExists(readmePath)) {
      const stats = await fs.stat(readmePath);
      if (stats.size > 500 * 1024) { // 500KB limit
        throw new Error('README.md is too large. Maximum size is 500KB.');
      }
      readmeBuffer = await fs.readFile(readmePath);
    }

    // Track package stats
    let fileCount = 0;
    let unpackedSize = 0;

    const tar = await import('tar');
    const ignore = (await import('ignore')).default;
    const { createHash } = await import('crypto');
    const { fileURLToPath } = await import('url');

    // Get Cairo CLI Version
    const cliPackagePath = fileURLToPath(new URL('../../package.json', import.meta.url));
    const cliPackage = await fs.readJson(cliPackagePath);
    const cairoVersion = cliPackage.version;
    
    const ig = ignore();
    // Add default ignores
    ig.add(['node_modules', '.git', '.cairo-ai', bundleName]);
    
    // Load .cairo-ai-ignore if exists
    const ignorePath = path.join(cwd, '.cairo-ai-ignore');
    if (await fs.pathExists(ignorePath)) {
      const ignoreContent = await fs.readFile(ignorePath, 'utf-8');
      ig.add(ignoreContent);
    }

    s.text = `Bundling ${bundleName}...`;

    // Using node-tar module
    try {

      await tar.create(
        {
          gzip: true,
          file: bundleName,
          cwd: cwd,
          filter: (filePath, stat) => {
            // tar passes relative paths, but sometimes might need adjustment.
            // ignore expects relative paths.
            // filePath from tar.create filter seems to be relative to cwd when cwd is set?
            // Let's ensure it's relative.
            const relativePath = path.relative(cwd, path.resolve(cwd, filePath));
             
            // Filter out empty or dot paths if they come through as root
            if (!relativePath || relativePath === '.') return true;
            
            // Exclude README.md from the bundle (it's uploaded separately)
            if (relativePath === 'README.md') return false;

            // Check if ignored
            // ignore.ignores(path) returns true if ignored
            const isIgnored = ig.ignores(relativePath);
            
            if (!isIgnored && stat.isFile()) {
              fileCount++;
              unpackedSize += stat.size;
            }

            return !isIgnored;
          }
        },
        ['.']
      );
    } catch (bundleError) {
      throw new Error(`Failed to create bundle: ${bundleError.message}`);
    }

      // Read the bundle to calculate hashes
      const bundleBuffer = await fs.readFile(path.join(cwd, bundleName));
      const shasum = createHash('sha1').update(bundleBuffer).digest('hex');
      const integrity = 'sha512-' + createHash('sha512').update(bundleBuffer).digest('base64');

      // Construct Metadata
      const metadata = {
        name: manifest.name,
        version: manifest.version,
        description: manifest.description,
        license: manifest.license,
        dist: {
          tarball: s3Bucket ? `https://${s3Bucket}.s3.${s3Region || 'us-east-1'}.amazonaws.com/packages/${manifest.name}/${manifest.version}/${bundleName}` : '',
          shasum,
          integrity,
          fileCount,
          unpackedSize
        },
        maintainers: manifest?.maintainers,
        keywords: manifest?.keywords,
        repository: manifest?.repository,
        bugs: manifest?.bugs,
        _id: `${manifest.name}@${manifest.version}`,
        _cairoAIVersion: cairoVersion,
        cairo: manifest?.cairo // Include Cairo specific metadata
      };

      if (options.dryRun) {
        s.succeed(`[DRY-RUN] Package verified: ${manifest.name}@${manifest.version}`);
        console.log('Manifest content:', JSON.stringify(manifest, null, 2));
        console.log('Generated Metadata:', JSON.stringify(metadata, null, 2));
        if (readmeBuffer) {
          console.log(`[DRY-RUN] README.md found (${(readmeBuffer.length / 1024).toFixed(2)} KB), would be uploaded separately.`);
        }
        return;
      }

      s.text = 'Uploading to registry...';
      
      // Check for S3 configuration
      // const s3Bucket = process.env.CAIRO_S3_CONFIG_BUCKET; // Already defined above
      // const s3Region = process.env.CAIRO_S3_CONFIG_REGION; // Already defined above

      if (s3Bucket) {
        s.text = `Uploading package to S3 (${s3Bucket})...`;
        const { uploadFileToS3, saveS3Config } = await import('../config/s3-config-loader.js');
        // const fs = await import('fs-extra'); // Use top-level fs import
        
        // Upload Bundle
        const s3Key = `packages/${manifest.name}/${manifest.version}/${bundleName}`;
        await uploadFileToS3(s3Bucket, s3Key, bundleBuffer, s3Region);

        // Upload Metadata
        s.text = `Uploading metadata to S3...`;
        const metadataKey = `packages/${manifest.name}/${manifest.version}/metadata.json`;
        // Use saveS3Config which does JSON stringify
        await saveS3Config(s3Bucket, metadataKey, metadata, s3Region);

        // Upload README.md separately
        if (readmeBuffer) {
          s.text = `Uploading README.md to S3...`;
          const readmeKey = `packages/${manifest.name}/${manifest.version}/README.md`;
          await uploadFileToS3(s3Bucket, readmeKey, readmeBuffer, s3Region);
        }
      } else {
      // Fallback to Registry URL
      if (!config.registry) {
        throw new Error('No S3 bucket configured (CAIRO_S3_CONFIG_BUCKET) and no registry URL set via CAIRO_REGISTRY.');
      }

      s.text = `Uploading to Registry (${config.registry})...`;
      
      const fileBuffer = await fs.readFile(path.join(cwd, bundleName));
      
      // Attempt upload to registry
      const response = await fetch(`${config.registry}/packages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${config.authToken || ''}`,
          'X-Package-Name': manifest.name,
          'X-Package-Version': manifest.version,
        },
        body: fileBuffer
      });

      if (!response.ok) {
        throw new Error(`Registry upload failed: ${response.status} ${response.statusText}`);
      }
      
      // Note: Registry README upload would typically happen here or be part of the metadata request
      // We'll skip separate README upload for now as the registry API is hypothetical/mocked.
    }
    
    s.succeed(`Successfully published ${manifest.name}@${manifest.version}`);
    logger.success(s3Bucket ? `Package uploaded to s3://${s3Bucket}/packages/${manifest.name}/${manifest.version}/` : 'Package is now live on the registry!');
    
    // Cleanup bundle after upload
    await import('fs-extra').then(fs => fs.remove(path.join(cwd, bundleName)));
    
  } catch (error) {
    s.fail('Publish failed');
    logger.error(error.message);
  }
};
