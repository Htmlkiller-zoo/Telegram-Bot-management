const fs = require('fs');
const path = require('path');
const { logger } = require('../utils/logger');
const { formatFileList } = require('../utils/formatter');

async function registerFileCommands(bot) {
  const { bot: tgBot, pterodactyl, auth, sessions } = bot;
  
  // List files
  tgBot.onText(/\/files (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const params = match[1].split(' ');
    const serverId = params[0];
    const directory = params[1] || '/';
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      const files = await pterodactyl.listFiles(serverId, directory);
      const message = formatFileList(serverId, directory, files);
      
      const keyboard = files.map((file, index) => {
        const isDirectory = file.attributes.is_directory;
        const filePath = directory === '/' ? `/${file.attributes.name}` : `${directory}/${file.attributes.name}`;
        
        return [{
          text: `${isDirectory ? '📁' : '📄'} ${file.attributes.name}`,
          callback_data: isDirectory ? `files:${serverId}:${filePath}` : `file_action:${serverId}:${filePath}`
        }];
      });
      
      // Add navigation
      if (directory !== '/') {
        const parentDir = directory.split('/').slice(0, -1).join('/') || '/';
        keyboard.push([{
          text: '⬆️ Parent Directory',
          callback_data: `files:${serverId}:${parentDir}`
        }]);
      }
      
      keyboard.push([
        { text: '📤 Upload', callback_data: `upload:${serverId}:${directory}` },
        { text: '📁 New Folder', callback_data: `newfolder:${serverId}:${directory}` }
      ]);
      
      tgBot.sendMessage(chatId, message, {
        reply_markup: {
          inline_keyboard: keyboard
        }
      });
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ Error: ${error.message}`);
    }
  });
  
  // File callback handling
  tgBot.on('callback_query', async (query) => {
    const chatId = query.message.chat.id;
    const data = query.data;
    
    if (!auth.isAuthorized(query.from.id)) {
      return tgBot.answerCallbackQuery(query.id, 'Unauthorized');
    }
    
    if (data.startsWith('files:')) {
      const [, serverId, directory] = data.split(':');
      
      try {
        const files = await pterodactyl.listFiles(serverId, directory);
        const message = formatFileList(serverId, directory, files);
        
        const keyboard = files.map((file) => {
          const isDirectory = file.attributes.is_directory;
          const filePath = directory === '/' ? `/${file.attributes.name}` : `${directory}/${file.attributes.name}`;
          
          return [{
            text: `${isDirectory ? '📁' : '📄'} ${file.attributes.name}`,
            callback_data: isDirectory ? `files:${serverId}:${filePath}` : `file_action:${serverId}:${filePath}`
          }];
        });
        
        if (directory !== '/') {
          const parentDir = directory.split('/').slice(0, -1).join('/') || '/';
          keyboard.push([{
            text: '⬆️ Parent Directory',
            callback_data: `files:${serverId}:${parentDir}`
          }]);
        }
        
        keyboard.push([
          { text: '📤 Upload', callback_data: `upload:${serverId}:${directory}` },
          { text: '📁 New Folder', callback_data: `newfolder:${serverId}:${directory}` }
        ]);
        
        await tgBot.editMessageText(message, {
          chat_id: chatId,
          message_id: query.message.message_id,
          reply_markup: {
            inline_keyboard: keyboard
          }
        });
      } catch (error) {
        await tgBot.answerCallbackQuery(query.id, `Error: ${error.message}`);
      }
    }
    
    if (data.startsWith('file_action:')) {
      const [, serverId, filePath] = data.split(':');
      
      const keyboard = [
        [
          { text: '📝 Edit', callback_data: `edit_file:${serverId}:${filePath}` },
          { text: '💾 Save', callback_data: `save_file:${serverId}:${filePath}` }
        ],
        [
          { text: '📥 Download', callback_data: `download_file:${serverId}:${filePath}` },
          { text: '🗑 Delete', callback_data: `delete_file:${serverId}:${filePath}` }
        ],
        [
          { text: '📦 Compress', callback_data: `compress_file:${serverId}:${filePath}` },
          { text: '📂 Decompress', callback_data: `decompress_file:${serverId}:${filePath}` }
        ],
        [
          { text: '✏️ Rename', callback_data: `rename_file:${serverId}:${filePath}` },
          { text: '📋 Move', callback_data: `move_file:${serverId}:${filePath}` }
        ]
      ];
      
      await tgBot.sendMessage(chatId, `📄 File: ${filePath}\nPilih aksi:`, {
        reply_markup: {
          inline_keyboard: keyboard
        }
      });
    }
  });
  
  // Upload file
  tgBot.onText(/\/upload (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, directory] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    sessions.set(msg.from.id, {
      action: 'upload',
      serverId,
      directory: directory || '/'
    });
    
    tgBot.sendMessage(chatId, `📤 Kirim file yang mau diupload ke server ${serverId} di direktori ${directory || '/'}`);
  });
  
  // Handle file upload
  tgBot.on('document', async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const session = sessions.get(userId);
    
    if (session && session.action === 'upload') {
      try {
        const fileId = msg.document.file_id;
        const fileName = msg.document.file_name;
        const fileSize = msg.document.file_size;
        
        if (fileSize > 100 * 1024 * 1024) {
          return tgBot.sendMessage(chatId, '❌ File terlalu besar (max 100MB)');
        }
        
        await tgBot.sendMessage(chatId, `📤 Uploading ${fileName}...`);
        
        const fileLink = await tgBot.getFileLink(fileId);
        const fileBuffer = await downloadFile(fileLink);
        
        await pterodactyl.uploadFile(session.serverId, session.directory, fileBuffer, fileName);
        
        await tgBot.sendMessage(chatId, `✅ File ${fileName} berhasil diupload ke ${session.directory}`);
        
        sessions.delete(userId);
      } catch (error) {
        await tgBot.sendMessage(chatId, `❌ Upload failed: ${error.message}`);
      }
    }
  });
  
  // Create file
  tgBot.onText(/\/create_file (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, filePath] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      await pterodactyl.createFile(serverId, filePath, '');
      tgBot.sendMessage(chatId, `✅ File ${filePath} berhasil dibuat`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Edit file
  tgBot.onText(/\/edit_file (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, filePath] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      const content = await pterodactyl.getFileContents(serverId, filePath);
      
      sessions.set(msg.from.id, {
        action: 'edit_file',
        serverId,
        filePath
      });
      
      tgBot.sendMessage(chatId, `📝 Konten file ${filePath}:\n\n\`\`\`\n${content}\n\`\`\`\n\nKirim pesan baru untuk mengganti konten file.`, {
        parse_mode: 'Markdown'
      });
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Handle edit file
  tgBot.on('text', async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const session = sessions.get(userId);
    
    if (session && session.action === 'edit_file' && msg.text && !msg.text.startsWith('/')) {
      try {
        await pterodactyl.saveFile(session.serverId, session.filePath, msg.text);
        await tgBot.sendMessage(chatId, `✅ File ${session.filePath} berhasil disimpan`);
        sessions.delete(userId);
      } catch (error) {
        await tgBot.sendMessage(chatId, `❌ Save failed: ${error.message}`);
      }
    }
  });
  
  // Delete file
  tgBot.onText(/\/delete_file (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, filePath] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      await pterodactyl.deleteFile(serverId, filePath);
      tgBot.sendMessage(chatId, `✅ File ${filePath} berhasil dihapus`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Rename file
  tgBot.onText(/\/rename_file (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, filePath, newPath] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    if (!newPath) {
      return tgBot.sendMessage(chatId, '❌ Format: /rename_file <server_id> <old_path> <new_path>');
    }
    
    try {
      await pterodactyl.renameFile(serverId, filePath, newPath);
      tgBot.sendMessage(chatId, `✅ File berhasil di-rename dari ${filePath} ke ${newPath}`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Move file
  tgBot.onText(/\/move_file (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, filePath, destination] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    if (!destination) {
      return tgBot.sendMessage(chatId, '❌ Format: /move_file <server_id> <file_path> <destination>');
    }
    
    try {
      await pterodactyl.moveFile(serverId, filePath, destination);
      tgBot.sendMessage(chatId, `✅ File berhasil dipindahkan ke ${destination}`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Compress file
  tgBot.onText(/\/compress (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, filePath] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      await pterodactyl.compressFile(serverId, filePath);
      tgBot.sendMessage(chatId, `✅ File ${filePath} berhasil dikompres`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
  
  // Decompress file
  tgBot.onText(/\/decompress (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const [serverId, filePath] = match[1].split(' ');
    
    if (!auth.isAuthorized(msg.from.id)) return tgBot.sendMessage(chatId, '❌ Unauthorized');
    
    try {
      await pterodactyl.decompressFile(serverId, filePath);
      tgBot.sendMessage(chatId, `✅ File ${filePath} berhasil didekompres`);
    } catch (error) {
      tgBot.sendMessage(chatId, `❌ ${error.message}`);
    }
  });
}

async function downloadFile(url) {
  const axios = require('axios');
  const response = await axios.get(url, {
    responseType: 'arraybuffer'
  });
  return Buffer.from(response.data);
}

module.exports = { registerFileCommands };