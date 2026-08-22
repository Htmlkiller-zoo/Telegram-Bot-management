const TelegramBot = require('node-telegram-bot-api');
const { PterodactylAPI } = require('./pterodactyl');
const { AuthMiddleware } = require('./middlewares/auth');
const { registerServerCommands } = require('./commands/server');
const { registerFileCommands } = require('./commands/file');
const { registerConsoleCommands } = require('./commands/console');
const { registerStartupCommands } = require('./commands/startup');
const { registerAdminCommands } = require('./commands/admin');
const { logger } = require('./utils/logger');

class Bot {
  constructor(config) {
    this.config = config;
    this.bot = new TelegramBot(config.telegram.botToken, {
      polling: true
    });
    this.pterodactyl = new PterodactylAPI(config.pterodactyl);
    this.auth = new AuthMiddleware(config.telegram);
    this.sessions = new Map();
    this.consoleWatchers = new Map();
  }
  
  async initialize() {
    logger.info('Initializing bot...');
    
    // Test Pterodactyl connection
    try {
      const account = await this.pterodactyl.getAccount();
      logger.info(`Connected to Pterodactyl as: ${account.username || 'User'}`);
    } catch (error) {
      logger.warn(`Pterodactyl connection failed: ${error.message}`);
      logger.warn('Bot will continue but API calls may fail');
    }
    
    // Register commands
    await this.registerCommands();
    
    // Handle errors
    this.bot.on('error', (error) => {
      logger.error(`Telegram error: ${error.message}`);
    });
    
    this.bot.on('polling_error', (error) => {
      logger.error(`Polling error: ${error.message}`);
    });
  }
  
  async registerCommands() {
    logger.info('Registering commands...');
    
    await registerServerCommands(this);
    await registerFileCommands(this);
    await registerConsoleCommands(this);
    await registerStartupCommands(this);
    await registerAdminCommands(this);
    
    logger.info('Commands registered!');
  }
  
  async sendMessage(chatId, text, options = {}) {
    try {
      return await this.bot.sendMessage(chatId, text, options);
    } catch (error) {
      logger.error(`Failed to send message: ${error.message}`);
      return null;
    }
  }
  
  async sendFile(chatId, filePath, options = {}) {
    try {
      return await this.bot.sendDocument(chatId, filePath, options);
    } catch (error) {
      logger.error(`Failed to send file: ${error.message}`);
      return null;
    }
  }
  
  async editMessage(chatId, messageId, text, options = {}) {
    try {
      return await this.bot.editMessageText(text, {
        chat_id: chatId,
        message_id: messageId,
        ...options
      });
    } catch (error) {
      logger.error(`Failed to edit message: ${error.message}`);
      return null;
    }
  }
  
  async deleteMessage(chatId, messageId) {
    try {
      return await this.bot.deleteMessage(chatId, messageId);
    } catch (error) {
      logger.error(`Failed to delete message: ${error.message}`);
      return null;
    }
  }
  
  async answerCallback(callbackQueryId, text) {
    try {
      return await this.bot.answerCallbackQuery(callbackQueryId, {
        text: text
      });
    } catch (error) {
      logger.error(`Failed to answer callback: ${error.message}`);
      return null;
    }
  }
}

module.exports = { TelegramBot: Bot };