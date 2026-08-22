const { logger } = require('../utils/logger');
const { formatServerInfo, formatServerList } = require('../utils/formatter');

async function registerServerCommands(bot) {
  const { bot: tgBot, pterodactyl, auth } = bot;
  
  // List servers
  tgBot.onText(/\/servers/, async (msg) => {
    const chatId = msg.chat.id;
    
    if (!auth.isAuthorized(msg.from.id)) {
      return tgBot.sendMessage(chatId, '❌ Unauthorized');
    }
    
    try {
      const servers = await pterodactyl.listServers();
      
      if (servers.length === 0) {
        return tgBot.sendMessage(chatId, '📭 No servers found');
      }
      
      const message = formatServerList(servers);
      
      const keyboard = servers.map((server, index) => {
        return [{
          text: `🖥 ${server.name}`,
          callback_data: `server:${server.id}`
        }];
      });
      
      tgBot.sendMessage(chatId, message, {
        reply_markup: {
          inline_keyboard: keyboard
        }
      });
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ Error: ${error.message}`);
    }
  });
  
  // Server info
  tgBot.onText(/\/server (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const serverId = match[1];
    
    if (!auth.isAuthorized(msg.from.id)) {
      return tgBot.sendMessage(chatId, '❌ Unauthorized');
    }
    
    try {
      const server = await pterodactyl.getServer(serverId);
      const resources = await pterodactyl.getServerResources(serverId);
      
      const message = formatServerInfo(server, resources);
      
      tgBot.sendMessage(chatId, message, {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [
              { text: '▶️ Start', callback_data: `power:${serverId}:start` },
              { text: '🔄 Restart', callback_data: `power:${serverId}:restart` }
            ],
            [
              { text: '⏹ Stop', callback_data: `power:${serverId}:stop` },
              { text: '💀 Kill', callback_data: `power:${serverId}:kill` }
            ],
            [
              { text: '📁 Files', callback_data: `files:${serverId}:/` },
              { text: '🖥 Console', callback_data: `console:${serverId}` }
            ],
            [
              { text: '⚙️ Startup', callback_data: `startup:${serverId}` },
              { text: '🗄 Databases', callback_data: `databases:${serverId}` }
            ]
          ]
        }
      });
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ Error: ${error.message}`);
    }
  });
  
  // Power actions
  tgBot.on('callback_query', async (query) => {
    const chatId = query.message.chat.id;
    const data = query.data;
    
    if (!auth.isAuthorized(query.from.id)) {
      return tgBot.answerCallbackQuery(query.id, 'Unauthorized');
    }
    
    if (data.startsWith('power:')) {
      const [, serverId, action] = data.split(':');
      
      try {
        await pterodactyl.sendPowerAction(serverId, action);
        await tgBot.answerCallbackQuery(query.id, `✅ Server ${action} command sent`);
        
        const actionEmoji = {
          start: '▶️',
          stop: '⏹',
          restart: '🔄',
          kill: '💀'
        };
        
        await tgBot.sendMessage(chatId, `${actionEmoji[action]} Server ${serverId} ${action} command sent`);
        
        // Refresh server info
        setTimeout(async () => {
          try {
            const server = await pterodactyl.getServer(serverId);
            const resources = await pterodactyl.getServerResources(serverId);
            const message = formatServerInfo(server, resources);
            await tgBot.sendMessage(chatId, message, { parse_mode: 'HTML' });
          } catch (error) {
            logger.error(`Failed to refresh server info: ${error.message}`);
          }
        }, 2000);
        
      } catch (error) {
        await tgBot.answerCallbackQuery(query.id, `Failed: ${error.message}`);
        tgBot.sendMessage(chatId, `❌ Error: ${error.message}`);
      }
    }
  });
  
  // Quick server commands
  tgBot.onText(/\/start_server (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const serverId = match[1];
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      await pterodactyl.startServer(serverId);
      tgBot.sendMessage(chatId, `✅ Server ${serverId} started`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  tgBot.onText(/\/stop_server (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const serverId = match[1];
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      await pterodactyl.stopServer(serverId);
      tgBot.sendMessage(chatId, `✅ Server ${serverId} stopped`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  tgBot.onText(/\/restart_server (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const serverId = match[1];
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      await pterodactyl.restartServer(serverId);
      tgBot.sendMessage(chatId, `✅ Server ${serverId} restarted`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  tgBot.onText(/\/kill_server (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const serverId = match[1];
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      await pterodactyl.killServer(serverId);
      tgBot.sendMessage(chatId, `✅ Server ${serverId} killed`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
}

module.exports = { registerServerCommands };