import fs from 'fs-extra';
import path from 'path';
import os from 'os';
import { loadS3Config, saveS3Config as saveS3ConfigToBucket } from './s3-config-loader.js';

const DEFAULT_CONFIG = {
  registry: null,
  logLevel: 'info',
};

// No longer loading JSON files manually for these Configs as they are loaded into process.env by dotenv in index.js

export const loadConfig = async () => {
  let config = { ...DEFAULT_CONFIG };

  // S3 Config Loading (Disabled: Configuration is strictly via env vars/RC file now)
  // const s3Bucket = process.env.CAIRO_S3_CONFIG_BUCKET;
  // const s3Key = process.env.CAIRO_S3_CONFIG_KEY;
  // ... logic removed ...

  // Map other env vars to config if needed, e.g. CAIRO_AUTH_TOKEN
  if (process.env.CAIRO_AUTH_TOKEN) {
    config.authToken = process.env.CAIRO_AUTH_TOKEN;
  }
  if (process.env.CAIRO_REGISTRY) {
    config.registry = process.env.CAIRO_REGISTRY;
  }
  if (process.env.CAIRO_LOG_LEVEL) {
    config.logLevel = process.env.CAIRO_LOG_LEVEL;
  }

  return config;
};

export const saveGlobalConfig = async (newConfig) => {
  const currentConfig = (await fs.pathExists(HOME_CONFIG_PATH))
    ? await fs.readJson(HOME_CONFIG_PATH)
    : {};
  
  const mergedConfig = { ...currentConfig, ...newConfig };
  await fs.writeJson(HOME_CONFIG_PATH, mergedConfig, { spaces: 2 });
};

export const saveS3Config = async (newConfig) => {
  const s3Bucket = process.env.CAIRO_S3_CONFIG_BUCKET;
  const s3Key = process.env.CAIRO_S3_CONFIG_KEY;
  const s3Region = process.env.CAIRO_S3_CONFIG_REGION;

  if (!s3Bucket || !s3Key) {
    throw new Error('S3 configuration environment variables (CAIRO_S3_CONFIG_BUCKET, CAIRO_S3_CONFIG_KEY) are not set.');
  }

  // Load existing S3 config to merge
  let currentConfig = {};
  try {
    currentConfig = await loadS3Config(s3Bucket, s3Key, s3Region);
  } catch (error) {
    // Ignore error if config doesn't exist yet
  }

  const mergedConfig = { ...currentConfig, ...newConfig };
  await saveS3ConfigToBucket(s3Bucket, s3Key, mergedConfig, s3Region);
};
