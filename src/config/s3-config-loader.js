import { S3Client, GetObjectCommand, PutObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { pipeline } from 'stream/promises';
import fs from 'fs';

const createS3Client = (region) => {
  return new S3Client({
    region,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });
};

export const loadS3Config = async (bucket, key, region = 'us-east-1') => {
  if (!bucket || !key) {
    throw new Error('Bucket and Key are required for S3 config loading.');
  }

  const client = createS3Client(region);
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  try {
    const response = await client.send(command);
    const str = await response.Body.transformToString();
    return JSON.parse(str);
  } catch (error) {
    console.warn(`Failed to load config from S3 (Bucket: ${bucket}, Key: ${key}):`, error.message);
    return {};
  }
};

export const saveS3Config = async (bucket, key, config, region = 'us-east-1') => {
  if (!bucket || !key) {
    throw new Error('Bucket and Key are required for S3 config saving.');
  }

  const client = createS3Client(region);
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: JSON.stringify(config, null, 2),
    ContentType: 'application/json',
  });

  try {
    await client.send(command);
    console.log(`Successfully saved config to S3 (Bucket: ${bucket}, Key: ${key})`);
  } catch (error) {
    console.error(`Failed to save config to S3 (Bucket: ${bucket}, Key: ${key}):`, error.message);
    throw error;
  }
};

export const uploadFileToS3 = async (bucket, key, fileBuffer, region = 'us-east-1') => {
  const client = createS3Client(region);
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: fileBuffer,
  });

  try {
    await client.send(command);
    console.log(`Successfully uploaded to S3: s3://${bucket}/${key}`);
    return `s3://${bucket}/${key}`;
  } catch (error) {
    if (error.Code === 'PermanentRedirect' || error.message.includes('bucket you are attempting to access must be addressed using the specified endpoint')) {
      throw new Error(`S3 Region Mismatch: The bucket '${bucket}' is likely not in region '${region}'. Please update CAIRO_S3_CONFIG_REGION in your configuration.`);
    }
    throw new Error(`S3 Upload Failed: ${error.message}`);
  }
};

export const searchS3Packages = async (bucket, query, region = 'us-east-1') => {
  const client = createS3Client(region);
  
  // 1. List all package names (folders under packages/)
  const listPackagesCommand = new ListObjectsV2Command({
    Bucket: bucket,
    Prefix: 'packages/',
    Delimiter: '/'
  });

  try {
    const response = await client.send(listPackagesCommand);
    const prefixes = response.CommonPrefixes || [];
    
    // Extract names: 'packages/india-news/' -> 'india-news'
    let packages = prefixes.map(p => {
      const parts = p.Prefix.split('/');
      return parts[1]; // packages/NAME/
    }).filter(p => p); // remove empty

    // 2. Filter by query
    if (query) {
      packages = packages.filter(p => p.includes(query));
    }

    if (packages.length === 0) {
      return [];
    }

    // 3. For each matching package, get versions
    const results = await Promise.all(packages.map(async (pkgName) => {
        // List versions for this package: packages/pkgName/
        const listVersionsCmd = new ListObjectsV2Command({
            Bucket: bucket,
            Prefix: `packages/${pkgName}/`,
            Delimiter: '/'
        });
        const vResp = await client.send(listVersionsCmd);
        const versionPrefixes = vResp.CommonPrefixes || [];
        const versions = versionPrefixes.map(vp => {
            const parts = vp.Prefix.split('/');
            return parts[2]; // packages/NAME/VERSION/
        }).filter(v => v);
        
        return {
            name: pkgName,
            versions: versions.sort().reverse(), // naive sort
            description: 'Remote S3 Package' // Placeholder
        };
    }));

    return results;

  } catch (error) {
    if (error.Code === 'PermanentRedirect' || error.message.includes('bucket you are attempting to access must be addressed using the specified endpoint')) {
       throw new Error(`S3 Region Mismatch: The bucket '${bucket}' is likely not in region '${region}'. Please update CAIRO_S3_CONFIG_REGION in your configuration.`);
    }
    console.warn('S3 Search failed:', error.message);
    return [];
  }
};

export const downloadFileFromS3 = async (bucket, key, localPath, region = 'us-east-1') => {
  const client = createS3Client(region);
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  try {
    const response = await client.send(command);
    await pipeline(response.Body, fs.createWriteStream(localPath));
    // console.log(`Successfully downloaded s3://${bucket}/${key} to ${localPath}`);
  } catch (error) {
    if (error.Code === 'NoSuchKey') {
      throw new Error(`Package file not found in S3: ${key}`);
    }
    throw error;
  }
};
