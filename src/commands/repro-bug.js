import inquirer from 'inquirer';
import { initCommand } from './init.js';
import fs from 'fs-extra';
import path from 'path';

// Mock inquirer
inquirer.prompt = async (questions) => {
  const result = {};
  for (const q of questions) {
    if (q.name === 'type') result.type = 'skill';
    // This matches what the user likely entered
    if (q.name === 'name') result.name = 'my-email';
    if (q.name === 'description') result.description = 'email helper';
    if (q.name === 'author') result.author = 'abuzar hamza';
    if (q.name === 'models') result.models = [];
  }
  return result;
};

const test = async () => {
  console.log('Reproducing Init Command Issue...');
  const projectDir = 'my-email';
  try {
    // Ensure clean state
    await fs.remove(projectDir);
    await fs.remove('cairo_package.json');
    await fs.remove('cairo_lock.json');
    await fs.remove('skill.js');

    await initCommand('skill');
    
    // Check root (BUG scenario)
    if (await fs.pathExists('cairo_package.json')) {
      console.error('BUG: cairo_package.json found in root!');
    }
    
    // Check subdir (CORRECT scenario)
    if (await fs.pathExists(path.join(projectDir, 'cairo_package.json'))) {
      console.log('SUCCESS: cairo_package.json found in subdir');
    } else {
      console.error('FAIL: cairo_package.json NOT found in subdir');
    }
    
    // Cleanup
    await fs.remove(projectDir);
    await fs.remove('cairo_package.json');
    await fs.remove('cairo_lock.json');
    await fs.remove('skill.js');
  } catch (error) {
    console.error('Test failed:', error);
  }
};

test();
