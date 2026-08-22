const { logger } = require('../utils/logger');
const { formatStartupInfo } = require('../utils/formatter');

async function registerStartupCommands(bot) {
  const { bot: tgBot, pterodactyl, auth } = bot;
  
  // Get startup info
  tgBot.onText(/\/startup (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const serverId = match[1];
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      const startup = await pterodactyl.getStartup(serverId);
      const message = formatStartupInfo(startup);
      
      tgBot.sendMessage(chatId, message, {
        parse_mode: 'HTML'
      });
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Update startup variable
  tgBot.onText(/\/set_variable (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const parts = match[1].split(' ');
    const serverId = parts[0];
    const key = parts[1];
    const value = parts.slice(2).join(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    if (!key || !value) {
      return tgBot.sendMessage(chatId, '❌ Format: /set_variable <server_id> <variable_key> <value>');
    }
    
    try {
      await pterodactyl.updateStartupVariable(serverId, key, value);
      tgBot.sendMessage(chatId, `✅ Variable ${key} diupdate menjadi: ${value}`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Update startup command
  tgBot.onText(/\/set_command (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const parts = match[1].split(' ');
    const serverId = parts[0];
    const command = parts.slice(1).join(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    if (!command) {
      return tgBot.sendMessage(chatId, '❌ Format: /set_command <server_id> <startup_command>');
    }
    
    try {
      await pterodactyl.updateStartupCommand(serverId, command);
      tgBot.sendMessage(chatId, `✅ Startup command diupdate menjadi:\n\`\`\`\n${command}\n\`\`\``, {
        parse_mode: 'Markdown'
      });
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Quick Node.js version change
  tgBot.onText(/\/node_version (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, version] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    if (!version) {
      return tgBot.sendMessage(chatId, '❌ Format: /node_version <server_id> <version>\nContoh: /node_version abc123 18\n\nVersi yang umum: 12, 14, 16, 18, 20, 21');
    }
    
    const nodeVersions = {
      '12': '12.22.12',
      '14': '14.21.3',
      '16': '16.20.2',
      '17': '17.9.1',
      '18': '18.19.1',
      '19': '19.9.0',
      '20': '20.11.1',
      '21': '21.7.1'
    };
    
    const fullVersion = nodeVersions[version] || version;
    
    try {
      await pterodactyl.updateStartupVariable(serverId, 'NODE_VERSION', fullVersion);
      tgBot.sendMessage(chatId, `✅ Node.js version diubah menjadi: ${fullVersion}\n\n⚠️ Restart server untuk menerapkan perubahan.`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Quick start command presets
  tgBot.onText(/\/preset_command (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, preset] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    const presets = {
      'node': 'node index.js',
      'npm': 'npm start',
      'python': 'python main.py',
      'java': 'java -jar app.jar',
      'go': 'go run main.go',
      'rust': 'cargo run --release',
      'php': 'php artisan serve --host=0.0.0.0 --port=8080'
    };
    
    if (!preset || !presets[preset]) {
      return tgBot.sendMessage(chatId, `❌ Preset tidak valid. Pilih: ${Object.keys(presets).join(', ')}`);
    }
    
    try {
      await pterodactyl.updateStartupCommand(serverId, presets[preset]);
      tgBot.sendMessage(chatId, `✅ Startup command diubah ke preset ${preset}: ${presets[preset]}`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
}

module.exports = { registerStartupCommands };