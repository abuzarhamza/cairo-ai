import fs from 'fs-extra';
import path from 'path';

export const generateManifest = async (options, directory) => {
  const manifest = {
    name: options.name,
    version: '0.1.0',
    description: options.description || '',
    type: options.type,
    author: options.author || '',
    license: 'ISC',
    dependencies: {},
    files: options.files || [],
    signature: '',
    cairo: {
      capabilities: [],
      models: options.models || [],
    },
  };

  const filePath = path.join(directory || process.cwd(), 'cairo_package.json');
  await fs.writeJson(filePath, manifest, { spaces: 2 });
  return filePath;
};
