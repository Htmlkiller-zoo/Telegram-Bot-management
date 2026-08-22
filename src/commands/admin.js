const { logger } = require('../utils/logger');

async function registerAdminCommands(bot) {
  const { bot: tgBot, pterodactyl, auth, config } = bot;
  
  // Help command
  tgBot.onText(/\/help/, async (msg) => {
    const chatId = msg.chat.id;
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    const helpMessage = `
🤖 **Pterodactyl Bot Commands**

**Server Management:**
/servers - List semua server
/server <id> - Info server detail
/start_server <id> - Start server
/stop_server <id> - Stop server
/restart_server <id> - Restart server
/kill_server <id> - Kill server

**File Management:**
/files <id> [directory] - List files
/upload <id> [directory] - Upload file (kirim file setelah command)
/create_file <id> <path> - Buat file baru
/edit_file <id> <path> - Edit file (kirim konten baru setelah command)
/save_file <id> <path> - Simpan file
/delete_file <id> <path> - Hapus file
/rename_file <id> <old_path> <new_path> - Rename file
/move_file <id> <file_path> <destination> - Pindah file
/compress <id> <path> - Kompres file
/decompress <id> <path> - Dekompres file

**Console:**
/console <id> <command> - Kirim command ke console
/console_watch <id> - Mulai console watcher
/console_stop <id> - Stop console watcher
/console_input <id> - Toggle console input mode

**Startup:**
/startup <id> - Lihat startup config
/set_variable <id> <key> <value> - Update variable
/set_command <id> <command> - Update startup command
/node_version <id> <version> - Ganti Node.js version
/preset_command <id> <preset> - Pake preset command

**Database:**
/databases <id> - List databases
/create_db <id> <name> - Buat database
/delete_db <id> <db_id> - Hapus database

**Schedules:**
/schedules <id> - List schedules
/create_schedule <id> <name> <cron> - Buat schedule
/delete_schedule <id> <schedule_id> - Hapus schedule

**Admin:**
/help - Tampilkan bantuan ini
/account - Info akun Pterodactyl
`;
    
    tgBot.sendMessage(chatId, helpMessage, {
      parse_mode: 'Markdown'
    });
  });
  
  // Account info
  tgBot.onText(/\/account/, async (msg) => {
    const chatId = msg.chat.id;
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      const account = await pterodactyl.getAccount();
      
      const message = `
👤 **Account Info**
Username: ${account.username}
Email: ${account.email}
Name: ${account.first_name} ${account.last_name}
`;
      
      tgBot.sendMessage(chatId, message, {
        parse_mode: 'Markdown'
      });
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Databases
  tgBot.onText(/\/databases (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const serverId = match[1];
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      const databases = await pterodactyl.listDatabases(serverId);
      
      if (databases.length === 0) {
        return tgBot.sendMessage(chatId, '📭 No databases found');
      }
      
      const message = databases.map((db, index) => {
        const attrs = db.attributes;
        return `${index + 1}. **${attrs.name}**\n   Host: ${attrs.host}\n   Port: ${attrs.port}\n   Username: ${attrs.username}`;
      }).join('\n\n');
      
      tgBot.sendMessage(chatId, `🗄 **Databases for ${serverId}:**\n\n${message}`, {
        parse_mode: 'Markdown'
      });
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Create database
  tgBot.onText(/\/create_db (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, databaseName] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    if (!databaseName) {
      return tgBot.sendMessage(chatId, '❌ Format: /create_db <server_id> <database_name>');
    }
    
    try {
      await pterodactyl.createDatabase(serverId, databaseName);
      tgBot.sendMessage(chatId, `✅ Database ${databaseName} berhasil dibuat`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Delete database
  tgBot.onText(/\/delete_db (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, databaseId] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      await pterodactyl.deleteDatabase(serverId, databaseId);
      tgBot.sendMessage(chatId, `✅ Database ${databaseId} berhasil dihapus`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Schedules
  tgBot.onText(/\/schedules (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const serverId = match[1];
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      const schedules = await pterodactyl.listSchedules(serverId);
      
      if (schedules.length === 0) {
        return tgBot.sendMessage(chatId, '📭 No schedules found');
      }
      
      const message = schedules.map((schedule, index) => {
        const attrs = schedule.attributes;
        return `${index + 1}. **${attrs.name}**\n   Cron: ${attrs.cron}\n   Active: ${attrs.is_active ? '✅' : '❌'}`;
      }).join('\n\n');
      
      tgBot.sendMessage(chatId, `📅 **Schedules for ${serverId}:**\n\n${message}`, {
        parse_mode: 'Markdown'
      });
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
}

module.exports = { registerAdminCommands };