import inquirer from 'inquirer';
import { initCommand } from './init.js';
import fs from 'fs-extra';
import path from 'path';

// Mock inquirer
inquirer.prompt = async (questions) => {
  const result = {};
  for (const q of questions) {
    if (q.name === 'type') result.type = 'skill';
    if (q.name === 'name') result.name = 'test-skill-cleanup';
    if (q.name === 'description') result.description = 'A test skill description';
    if (q.name === 'author') result.author = 'Tester';
    if (q.name === 'models') result.models = [];
  }
  return result;
};

const test = async () => {
  console.log('Testing Init Command (Legacy Cleanup)...');
  const projectDir = 'test-skill-cleanup';
  try {
    // Setup: Create directory with dummy skill.js
    await fs.ensureDir(projectDir);
    await fs.writeFile(path.join(projectDir, 'skill.js'), '// old content');
    console.log('Setup: Created dummy skill.js');

    await initCommand('skill');
    
    // Check if SKILL.md exists
    if (await fs.pathExists(path.join(projectDir, 'SKILL.md'))) {
      console.log('SUCCESS: SKILL.md created');
    } else {
      console.error('FAIL: SKILL.md NOT found');
    }
    
    // Check if skill.js is gone
    if (await fs.pathExists(path.join(projectDir, 'skill.js'))) {
      console.error('FAIL: skill.js still exists!');
    } else {
      console.log('SUCCESS: skill.js removed');
    }
    
    // Cleanup
    await fs.remove(projectDir);
    console.log('Cleanup successful');
  } catch (error) {
    console.error('Test failed:', error);
  }
};

test();
