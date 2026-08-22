const chalk = require('chalk');

class Logger {
  constructor() {
    this.level = 'info';
  }
  
  formatMessage(level, message) {
    const timestamp = new Date().toISOString();
    return `[${timestamp}] [${level.toUpperCase()}] ${message}`;
  }
  
  info(message) {
    console.log(chalk.blue(this.formatMessage('info', message)));
  }
  
  warn(message) {
    console.log(chalk.yellow(this.formatMessage('warn', message)));
  }
  
  error(message) {
    console.log(chalk.red(this.formatMessage('error', message)));
  }
  
  debug(message) {
    if (this.level === 'debug') {
      console.log(chalk.gray(this.formatMessage('debug', message)));
    }
  }
  
  success(message) {
    console.log(chalk.green(this.formatMessage('success', message)));
  }
}

const logger = new Logger();

module.exports = { logger };