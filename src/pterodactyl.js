const axios = require('axios');
const FormData = require('form-data');
const WebSocket = require('ws');
const { logger } = require('./utils/logger');

class PterodactylAPI {
  constructor(config) {
    this.baseURL = config.panelUrl.replace(/\/$/, '');
    this.apiKey = config.userApiKey || config.apiKey;
    this.client = axios.create({
      baseURL: `${this.baseURL}/api`,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });
  }
  
  // Account
  async getAccount() {
    try {
      const response = await this.client.get('/client/account');
      return response.data.attributes;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  // Servers
  async listServers() {
    try {
      const response = await this.client.get('/client');
      const servers = response.data.data;
      return servers.map(server => ({
        id: server.attributes.identifier,
        uuid: server.attributes.uuid,
        name: server.attributes.name,
        node: server.attributes.node,
        description: server.attributes.description,
        limits: server.attributes.limits,
        relationships: server.attributes.relationships
      }));
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async getServer(serverId) {
    try {
      const response = await this.client.get(`/client/servers/${serverId}`);
      const server = response.data.attributes;
      return {
        id: server.identifier,
        uuid: server.uuid,
        name: server.name,
        node: server.node,
        description: server.description,
        limits: server.limits,
        relationships: server.relationships
      };
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async getServerResources(serverId) {
    try {
      const response = await this.client.get(`/client/servers/${serverId}/resources`);
      return response.data.attributes;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  // Power Actions
  async sendPowerAction(serverId, action) {
    try {
      const response = await this.client.post(`/client/servers/${serverId}/power`, {
        signal: action
      });
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async startServer(serverId) {
    return this.sendPowerAction(serverId, 'start');
  }
  
  async stopServer(serverId) {
    return this.sendPowerAction(serverId, 'stop');
  }
  
  async restartServer(serverId) {
    return this.sendPowerAction(serverId, 'restart');
  }
  
  async killServer(serverId) {
    return this.sendPowerAction(serverId, 'kill');
  }
  
  // Console
  async getConsoleWebSocket(serverId) {
    try {
      const response = await this.client.get(`/client/servers/${serverId}/websocket`);
      return response.data.data;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async sendConsoleCommand(serverId, command) {
    try {
      const response = await this.client.post(`/client/servers/${serverId}/command`, {
        command: command
      });
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  // File Management
  async listFiles(serverId, directory = '/') {
    try {
      const response = await this.client.get(`/client/servers/${serverId}/files/list`, {
        params: { directory }
      });
      return response.data.data;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async getFileContents(serverId, filePath) {
    try {
      const response = await this.client.get(`/client/servers/${serverId}/files/contents`, {
        params: { file: filePath }
      });
      return response.data;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async uploadFile(serverId, directory, fileBuffer, filename) {
    try {
      const formData = new FormData();
      formData.append('files', fileBuffer, filename);
      
      const response = await this.client.post(
        `/client/servers/${serverId}/files/upload`,
        formData,
        {
          params: { directory },
          headers: {
            ...formData.getHeaders(),
            'Authorization': `Bearer ${this.apiKey}`
          }
        }
      );
      
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async createFile(serverId, filePath, contents = '') {
    try {
      const response = await this.client.post(`/client/servers/${serverId}/files/create`, {
        path: filePath,
        contents: contents
      });
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async saveFile(serverId, filePath, contents) {
    try {
      const response = await this.client.put(`/client/servers/${serverId}/files/save`, {
        file: filePath,
        contents: contents
      });
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async renameFile(serverId, filePath, newPath) {
    try {
      const response = await this.client.put(`/client/servers/${serverId}/files/rename`, {
        root: '/',
        files: [
          { file: filePath, new_file: newPath }
        ]
      });
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async moveFile(serverId, filePath, destination) {
    try {
      const response = await this.client.put(`/client/servers/${serverId}/files/move`, {
        root: '/',
        files: [
          { file: filePath, new_file: destination }
        ]
      });
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async deleteFile(serverId, filePath) {
    try {
      const response = await this.client.post(`/client/servers/${serverId}/files/delete`, {
      root: '/',
        files: [filePath]
      });
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async compressFile(serverId, filePath) {
    try {
      const response = await this.client.post(`/client/servers/${serverId}/files/compress`, {
        root: '/',
        files: [filePath]
      });
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async decompressFile(serverId, filePath) {
    try {
      const response = await this.client.post(`/client/servers/${serverId}/files/decompress`, {
        root: '/',
        files: [filePath]
      });
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async getDownloadUrl(serverId, filePath) {
    try {
      const response = await this.client.get(`/client/servers/${serverId}/files/download`, {
        params: { file: filePath }
      });
      return response.data.attributes.url;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  // Startup
  async getStartup(serverId) {
    try {
      const response = await this.client.get(`/client/servers/${serverId}/startup`);
      return response.data;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async updateStartupVariable(serverId, key, value) {
    try {
      const response = await this.client.put(`/client/servers/${serverId}/startup/variable`, {
        key: key,
        value: value
      });
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async updateStartupCommand(serverId, command) {
    try {
      const response = await this.client.put(`/client/servers/${serverId}/startup`, {
        startup: command
      });
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  // Databases
  async listDatabases(serverId) {
    try {
      const response = await this.client.get(`/client/servers/${serverId}/databases`);
      return response.data.data;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async createDatabase(serverId, databaseName) {
    try {
      const response = await this.client.post(`/client/servers/${serverId}/databases`, {
        database: databaseName
      });
      return response.status === 201;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async deleteDatabase(serverId, databaseId) {
    try {
      const response = await this.client.delete(`/client/servers/${serverId}/databases/${databaseId}`);
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  // Schedules
  async listSchedules(serverId) {
    try {
      const response = await this.client.get(`/client/servers/${serverId}/schedules`);
      return response.data.data;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async createSchedule(serverId, scheduleData) {
    try {
      const response = await this.client.post(`/client/servers/${serverId}/schedules`, scheduleData);
      return response.status === 201;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async deleteSchedule(serverId, scheduleId) {
    try {
      const response = await this.client.delete(`/client/servers/${serverId}/schedules/${scheduleId}`);
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  // Subusers
  async listSubusers(serverId) {
    try {
      const response = await this.client.get(`/client/servers/${serverId}/users`);
      return response.data.data;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async createSubuser(serverId, userData) {
    try {
      const response = await this.client.post(`/client/servers/${serverId}/users`, userData);
      return response.status === 201;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  async deleteSubuser(serverId, userId) {
    try {
      const response = await this.client.delete(`/client/servers/${serverId}/users/${userId}`);
      return response.status === 204;
    } catch (error) {
      throw new Error(this.formatError(error));
    }
  }
  
  formatError(error) {
    if (error.response) {
      const data = error.response.data;
      if (data.errors && data.errors.length > 0) {
        return data.errors[0].detail || data.errors[0].title || error.message;
      }
      if (data.message) {
        return data.message;
      }
      return `HTTP ${error.response.status}: ${error.response.statusText}`;
    }
    return error.message;
  }
}

module.exports = { PterodactylAPI };