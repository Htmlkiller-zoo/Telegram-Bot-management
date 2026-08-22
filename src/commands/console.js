const WebSocket = require('ws');
const { logger } = require('../utils/logger');

async function registerConsoleCommands(bot) {
  const { bot: tgBot, pterodactyl, auth, consoleWatchers } = bot;
  
  // Send console command
  tgBot.onText(/\/console (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, command] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    if (!command) {
      return tgBot.sendMessage(chatId, '❌ Format: /console <server_id> <command>');
    }
    
    try {
      await pterodactyl.sendConsoleCommand(serverId, command);
      tgBot.sendMessage(chatId, `✅ Command sent: ${command}`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Start console watcher
  tgBot.onText(/\/console_watch (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const serverId = match[1];
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      const wsData = await pterodactyl.getConsoleWebSocket(serverId);
      const wsUrl = wsData.socket;
      const token = wsData.token;
      
      tgBot.sendMessage(chatId, `🖥 Starting console watcher untuk server ${serverId}...`);
      
      const ws = new WebSocket(wsUrl, {
        headers: {
          'Origin': bot.config.pterodactyl.panelUrl
        }
      });
      
      let messageBuffer = '';
      let lastUpdate = Date.now();
      
      ws.on('open', () => {
        ws.send(JSON.stringify({
          event: 'auth',
          args: [token]
        }));
      });
      
      ws.on('message', (data) => {
        try {
          const parsed = JSON.parse(data.toString());
          
          if (parsed.event === 'auth success') {
            tgBot.sendMessage(chatId, '✅ Console connected!');
          }
          
          if (parsed.event === 'console output') {
            const output = parsed.args[0];
            messageBuffer += output;
            
            // Flush buffer every 5 seconds
            if (Date.now() - lastUpdate > 5000 && messageBuffer.trim()) {
              tgBot.sendMessage(chatId, `<pre>${escapeHtml(messageBuffer)}</pre>`, {
                parse_mode: 'HTML'
              });
              messageBuffer = '';
              lastUpdate = Date.now();
            }
          }
        } catch (e) {
          logger.error(`Console parse error: ${e.message}`);
        }
      });
      
      ws.on('error', (error) => {
        logger.error(`WebSocket error: ${error.message}`);
        tgBot.sendMessage(chatId, `❌ Console error: ${error.message}`);
      });
      
      ws.on('close', () => {
        tgBot.sendMessage(chatId, '🔌 Console disconnected');
        consoleWatchers.delete(serverId);
      });
      
      consoleWatchers.set(serverId, {
        ws,
        chatId,
        messageBuffer: '',
        lastUpdate: Date.now()
      });
      
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Stop console watcher
  tgBot.onText(/\/console_stop (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const serverId = match[1];
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    const watcher = consoleWatchers.get(serverId);
    
    if (watcher) {
      watcher.ws.close();
      consoleWatchers.delete(serverId);
      tgBot.sendMessage(chatId, `✅ Console watcher untuk ${serverId} dihentikan`);
    } else {
      tgBot.sendMessage(chatId, '❌ Tidak ada console watcher aktif');
    }
  });
  
  // Handle console input
  tgBot.on('text', async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    
    if (!auth.isAuthorized(userId)) return;
    
    const session = bot.sessions.get(userId);
    
    if (session && session.action === 'console_input' && msg.text && !msg.text.startsWith('/')) {
      try {
        await pterodactyl.sendConsoleCommand(session.serverId, msg.text);
        await tgBot.sendMessage(chatId, `✅ Command sent: ${msg.text}`);
      } catch (error) {
        await tgBot.sendMessage(chatId, `❌ ${error.message}`);
      }
    }
  });
  
  // Toggle console input mode
  tgBot.onText(/\/console_input (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const serverId = match[1];
    const userId = msg.from.id;
    
    if (!auth.isAuthorized(userId)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    const session = bot.sessions.get(userId);
    
    if (session && session.action === 'console_input' && session.serverId === serverId) {
      bot.sessions.delete(userId);
      tgBot.sendMessage(chatId, '✅ Console input mode disabled');
    } else {
      bot.sessions.set(userId, {
        action: 'console_input',
        serverId
      });
      tgBot.sendMessage(chatId, `🖥 Console input mode enabled untuk ${serverId}\nKirim pesan apa saja untuk dijalankan sebagai command\nKirim /console_input ${serverId} untuk stop`);
    }
  });
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

module.exports = { registerConsoleCommands };