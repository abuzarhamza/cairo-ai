import { logger, spinner } from '../utils/logger.js';
import fs from 'fs-extra';
import path from 'path';

export const addCommand = async (packageName) => {
  logger.header(`Install Package: ${packageName}`);

  const s = spinner('Resolving package...').start();

  // Mock installation
  setTimeout(async () => {
    try {
      s.text = 'Downloading...';
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const installPath = path.join(process.cwd(), 'cairo_modules', packageName);
      await fs.ensureDir(installPath);
      await fs.writeJson(path.join(installPath, 'package.json'), { name: packageName, installed: true });

      s.succeed(`Successfully installed ${packageName}`);
      logger.success('Added to cairo_modules/');
    } catch (error) {
      s.fail('Installation failed');
      logger.error(error.message);
    }
  }, 1500);
};
