const { TelegramBot } = require('./src/bot');
const { logger } = require('./src/utils/logger');
const config = require('./config.json');

async function main() {
  logger.info('Starting Pterodactyl Telegram Bot...');
  logger.info(`Panel URL: ${config.pterodactyl.panelUrl}`);
  logger.info(`Bot Token: ${config.telegram.botToken.substring(0, 10)}...`);
  logger.info(`Admin IDs: ${config.telegram.adminIds.join(', ')}`);
  
  try {
    const bot = new TelegramBot(config);
    await bot.initialize();
    logger.info('Bot is running!');
  } catch (error) {
    logger.error(`Failed to start bot: ${error.message}`);
    process.exit(1);
  }
}

main().catch(console.error);