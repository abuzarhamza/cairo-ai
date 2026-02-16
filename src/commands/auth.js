import inquirer from 'inquirer';
import { loadConfig, saveGlobalConfig } from '../config/config-manager.js';
import { logger, spinner } from '../utils/logger.js';

export const loginCommand = async () => {
  logger.header('Cairo AI Login');

  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'token',
      message: 'Enter your Cairo AI API Token:',
      validate: (input) => input.length > 0 ? true : 'Token cannot be empty',
    },
  ]);

  const s = spinner('Authenticating...').start();
  
  // Mock validation for now
  setTimeout(async () => {
    try {
      await saveGlobalConfig({ authToken: answers.token });
      s.succeed('Successfully logged in!');
    } catch (error) {
      s.fail('Failed to save configuration');
      logger.error(error.message);
    }
  }, 1000);
};

export const whoamiCommand = async () => {
  const config = await loadConfig();

  if (config.authToken) {
    logger.success('You are logged in.');
    // In a real app, we might decode the token or call an API to get the username
    console.log(`Token: ${config.authToken.substring(0, 5)}...`);
  } else {
    logger.warn('You are not logged in. Run `cairo login` to authenticate.');
  }
};
