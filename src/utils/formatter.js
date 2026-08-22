function formatServerList(servers) {
  const message = servers.map((server, index) => {
    return `${index + 1}. **${server.name}**\n   ID: ${server.id}\n   Node: ${server.node}`;
  }).join('\n\n');
  
  return `🖥 **Servers (${servers.length}):**\n\n${message}`;
}

function formatServerInfo(server, resources) {
  const currentState = resources.current_state || 'unknown';
  const cpu = resources.cpu_absolute || 0;
  const memory = resources.memory_bytes || 0;
  const disk = resources.disk_bytes || 0;
  
  const stateEmoji = {
    'running': '🟢',
    'starting': '🟡',
    'stopping': '🟠',
    'offline': '🔴',
    'stopped': '🔴',
    'error': '⛔'
  };
  
  const emoji = stateEmoji[currentState] || '⚪';
  
  return `${emoji} **${server.name}**
  
📋 **Info:**
- ID: \`${server.id}\`
- Status: ${currentState}
- Node: ${server.node}

💾 **Resources:**
- CPU: ${cpu}%
- RAM: ${formatBytes(memory)}
- Disk: ${formatBytes(disk)}

🖥 **Limits:**
- CPU: ${server.limits.cpu || 'Unlimited'}%
- RAM: ${formatBytes(server.limits.memory)}
- Disk: ${formatBytes(server.limits.disk)}
`;
}

function formatFileList(serverId, directory, files) {
  const fileList = files.map((file, index) => {
    const attrs = file.attributes;
    const size = attrs.is_directory ? '-' : formatBytes(attrs.size);
    const modified = new Date(attrs.modified_at).toLocaleString();
    
    return `${index + 1}. ${attrs.is_directory ? '📁' : '📄'} **${attrs.name}** (${size})`;
  }).join('\n');
  
  return `📁 **Directory:** ${directory}
🖥 **Server:** ${serverId}

${fileList || '📭 Empty directory'}`;
}

function formatStartupInfo(startup) {
  const variables = startup.variables.map(v => {
    return `- ${v.key}: \`${v.value || 'empty'}\``;
  }).join('\n');
  
  return `⚙️ **Startup Configuration**

**Command:**
\`\`\`
${startup.startup_command}
\`\`\`

**Variables:**
${variables}
`;
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  if (!bytes || isNaN(bytes)) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function escapeMarkdown(text) {
  return text.replace(/([_[\]()~`>#+=|{}.!-])/g, '\\$1');
}

module.exports = {
  formatServerList,
  formatServerInfo,
  formatFileList,
  formatStartupInfo,
  formatBytes,
  escapeMarkdown
};