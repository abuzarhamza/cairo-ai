import { logger, spinner } from '../utils/logger.js';
import chalk from 'chalk';

import { loadConfig } from '../config/config-manager.js';
import { searchS3Packages } from '../config/s3-config-loader.js';

export const searchCommand = async (query) => {
  logger.header('Cairo AI Search');

  const config = await loadConfig();
  const s3Bucket = process.env.CAIRO_S3_CONFIG_BUCKET;
  const s3Region = process.env.CAIRO_S3_CONFIG_REGION;

  const s = spinner(`Searching for "${query}" in ${s3Bucket || 'Registry'}...`).start();

  try {
    let results = [];

    if (s3Bucket) {
      results = await searchS3Packages(s3Bucket, query, s3Region);
    } else {
      // Registry Fallback (Mock for now)
      if (config.registry) {
        // await fetch(`${config.registry}/search?q=${query}`) ...
      }
      // Keep existing mock for registry text
      results = [
        { name: 'standard-agent', versions: ['1.0.0'], description: 'A base agent template' },
        { name: 'web-scraper-skill', versions: ['0.5.0'], description: 'Skill to scrape websites' },
      ].filter(r => r.name.includes(query));
    }

    s.stop();

    if (results.length === 0) {
      logger.warn('No packages found.');
    } else {
      console.log('');
      results.forEach(pkg => {
        const versionsStr = pkg.versions.length > 0 ? `(${pkg.versions.map(v => `v${v}`).join(', ')})` : '(No versions)';
        console.log(`${chalk.bold(pkg.name)} ${chalk.dim(versionsStr)}`);
        console.log(`  ${pkg.description || 'No description'}\n`);
      });
    }
  } catch (error) {
    s.fail('Search failed');
    logger.error(error.message);
  }
};
