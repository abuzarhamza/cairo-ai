import fs from 'fs-extra';
import path from 'path';

const CAIRO_DIR_NAME = '.cairo-ai';

export const getCairoDir = () => path.join(process.cwd(), CAIRO_DIR_NAME);

export const ensureCairoDir = async () => {
  const cairoDir = getCairoDir();
  await fs.ensureDir(cairoDir);
  return cairoDir;
};

export const writeCairoFile = async (fileName, content) => {
  const cairoDir = await ensureCairoDir();
  const filePath = path.join(cairoDir, fileName);
  await fs.writeJson(filePath, content, { spaces: 2 });
  return filePath;
};

export const readCairoFile = async (fileName) => {
  const cairoDir = getCairoDir();
  const filePath = path.join(cairoDir, fileName);
  if (await fs.pathExists(filePath)) {
    return await fs.readJson(filePath);
  }
  return null;
};
