import chalk from 'chalk';
import ora from 'ora';

export const logger = {
  info: (msg) => console.log(chalk.blue('ℹ') + ' ' + msg),
  success: (msg) => console.log(chalk.green('✔') + ' ' + msg),
  warn: (msg) => console.log(chalk.yellow('⚠') + ' ' + msg),
  error: (msg) => console.log(chalk.red('✖') + ' ' + msg),
  header: (msg) => console.log('\n' + chalk.bold.underline(msg) + '\n'),
  json: (obj) => console.log(JSON.stringify(obj, null, 2)),
};

export const spinner = (text) => {
  return ora(text);
};
