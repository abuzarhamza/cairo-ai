import inquirer from 'inquirer';
import { initCommand } from './init.js';
import fs from 'fs-extra';
import path from 'path';

// Mock inquirer
inquirer.prompt = async (questions) => {
  const result = {};
  for (const q of questions) {
    if (q.name === 'type') result.type = 'skill';
    if (q.name === 'name') result.name = 'debug-skill';
    if (q.name === 'description') result.description = 'Debug skill';
    if (q.name === 'author') result.author = 'Debug';
    if (q.name === 'models') result.models = [];
  }
  return result;
};

const test = async () => {
  console.log('Testing Init Command (Debug)...');
  const projectDir = 'debug-skill';
  try {
    await fs.remove(projectDir);

    await initCommand('skill');
    
    // Check if directory exists
    if (await fs.pathExists(projectDir)) {
      console.log('SUCCESS: Directory created');
      
      if (await fs.pathExists(path.join(projectDir, 'SKILL.md'))) {
        console.log('SUCCESS: SKILL.md created');
      } else {
        console.error('FAIL: SKILL.md NOT found');
      }
    } else {
      console.error('FAIL: Directory NOT created');
    }
    
    // Cleanup
    await fs.remove(projectDir);
    console.log('Cleanup successful');
  } catch (error) {
    console.error('Test failed:', error);
  }
};

test();
