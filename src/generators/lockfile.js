import fs from 'fs-extra';
import path from 'path';

export const generateLockfile = async (directory) => {
  const lockfile = {
    version: 1,
    dependencies: {},
  };

  const filePath = path.join(directory || process.cwd(), 'cairo_lock.json');
  await fs.writeJson(filePath, lockfile, { spaces: 2 });
  return filePath;
};
