import inquirer from 'inquirer';
import { generateManifest } from '../generators/manifest.js';
import { generateLockfile } from '../generators/lockfile.js';
import { templates } from '../generators/templates.js';
import fs from 'fs-extra';
import path from 'path';
import { logger, spinner } from '../utils/logger.js';

export const initCommand = async (type) => {
  logger.header('Initialize Cairo AI Project');

  let projectType = type;

  if (!projectType) {
    const answers = await inquirer.prompt([
      {
        type: 'list',
        name: 'type',
        message: 'What do you want to create?',
        choices: ['agent', 'skill', 'workflow', 'integration'],
      },
    ]);
    projectType = answers.type;
  }

  const details = await inquirer.prompt([
    {
      type: 'input',
      name: 'name',
      message: 'Project Name:',
      default: path.basename(process.cwd()),
    },
    {
      type: 'input',
      name: 'description',
      message: 'Description:',
    },
    {
      type: 'input',
      name: 'author',
      message: 'Author:',
    },
  ]);

  const targetDir = path.join(process.cwd(), details.name);
  const s = spinner('Scaffolding project...').start();

  try {
    // Ensure target directory exists
    await fs.ensureDir(targetDir);

    // Generate Manifest (Placeholder, will update after knowing filename)
    // Actually, we need to generate manifest *after* knowing filename if we want to include it.
    // Or we generate manifest first, then update it?
    // Let's refactor slightly to determine filename first.
    
    // Determine Project Type and Templates
    let templateContent = '';
    let fileName = '';

    switch (projectType) {
      case 'agent':
        templateContent = templates.agent;
        fileName = 'agent.md';
        break;
      case 'skill':
        templateContent = templates.skill
          .replace('{{name}}', details.name)
          .replace('{{description}}', details.description);
        fileName = 'SKILL.md';
        //await fs.remove(path.join(targetDir, 'skill.js'));
        break;
      case 'workflow':
        templateContent = templates.workflow;
        fileName = 'workflow.md';
        break;
      case 'integration':
        templateContent = templates.integration;
        fileName = 'integration.md';
        break;
    }

    // Generate Manifest
    await generateManifest({ 
      ...details, 
      type: projectType,
      files: fileName ? [fileName] : []
    }, targetDir);

    if (fileName) {
      await fs.writeFile(path.join(targetDir, fileName), templateContent.trim());
    }

    // Generate README.md
    const readmeContent = `# ${details.name}

${details.description || 'A new Cairo AI project.'}

**Type:** ${projectType}
**Author:** ${details.author || 'Unknown'}

## Getting Started

This project was initialized with [Cairo AI](https://github.com/cairo-ai).

### Usage

1.  **Install dependencies:**
    \`\`\`bash
    npm install
    \`\`\`

2.  **Publish to Registry:**
    \`\`\`bash
    cairo publish
    \`\`\`
`;
    await fs.writeFile(path.join(targetDir, 'README.md'), readmeContent.trim());

    s.succeed(`Successfully initialized ${projectType}: ${details.name}`);
    logger.success('Project ready!');
  } catch (error) {
    s.fail('Initialization failed');
    logger.error(error.message);
  }
};
