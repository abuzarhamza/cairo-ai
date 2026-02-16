import { Command } from 'commander';
import { readFileSync } from 'fs';
import dotenv from 'dotenv';
import path from 'path';
import os from 'os';

// Load global .cairo-ai-rc (Env style)
dotenv.config({ path: path.join(os.homedir(), '.cairo-ai-rc') });

// Load local .cairo-ai-rc (Env style) - Overrides global
const localRcPath = path.join(process.cwd(), '.cairo-ai-rc');
dotenv.config({ path: localRcPath });

console.log('--- DEBUG: Environment Variables ---');
Object.keys(process.env).forEach(key => {
  if (key.startsWith('CAIRO_') || key.startsWith('AWS_')) {
    console.log(`${key}=${process.env[key]}`);
  }
});
console.log('------------------------------------');

import { logger, spinner } from './utils/logger.js';
import { loadConfig } from './config/config-manager.js';
import { ensureCairoDir, writeCairoFile } from './utils/filesystem.js';

const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));

const program = new Command();

program
  .name('cairo')
  .description('Next-gen AI package manager for initializing, managing, and publishing AI agents, skills, and MCP tools.')
  .version(packageJson.version);

import { initCommand } from './commands/init.js';
import { loginCommand, whoamiCommand } from './commands/auth.js';
import { publishCommand } from './commands/publish.js';
import { searchCommand } from './commands/search.js';
import { addCommand } from './commands/add.js';

program
  .command('init [type]')
  .description('Initialize a new AI component (agent, skill, workflow, integration)')
  .action(initCommand);

program
  .command('login')
  .description('Authenticate with the Cairo AI registry')
  .action(loginCommand);

program
  .command('whoami')
  .description('Check current authentication status')
  .action(whoamiCommand);

program
  .command('publish')
  .description('Publish the current package to the registry')
  .option('--dry-run', 'Simulate the publish process without uploading')
  .action(publishCommand);

program
  .command('search <query>')
  .description('Search for packages in the registry')
  .action(searchCommand);

program
  .command('add <package>')
  .description('Install a package from the registry or local tarball')
  .alias('install')
  .action(async (pkg) => {
    // Route all installs to installCommand (handles local .tgz and remote S3 packages)
    const { installCommand } = await import('./commands/install.js');
    await installCommand(pkg);
  });


program.command('test-integ')
  .description('Test the CLI integration')
  .action(async () => {
    logger.header('Cairo-AI CLI Integration Test');
    
    const s = spinner('Loading configuration...').start();
    const config = await loadConfig();
    s.succeed('Configuration loaded');
    logger.json(config);
    
    const s2 = spinner('Checking hidden filesystem...').start();
    await ensureCairoDir();
    await writeCairoFile('test-check.json', { status: 'ok', timestamp: new Date().toISOString() });
    s2.succeed('Hidden filesystem operational');
    
    logger.success('All systems go!');
  });

program.parse(process.argv);
