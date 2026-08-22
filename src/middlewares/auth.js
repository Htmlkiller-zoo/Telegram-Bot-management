class AuthMiddleware {
  constructor(config) {
    this.adminIds = config.adminIds || [];
    this.allowedUserIds = config.allowedUserIds || [];
    this.allAllowed = false;
    
    if (this.adminIds.includes('*') || this.allowedUserIds.includes('*')) {
      this.allAllowed = true;
    }
  }
  
  isAdmin(userId) {
    return this.adminIds.includes(userId);
  }
  
  isAllowed(userId) {
    if (this.allAllowed) return true;
    return this.adminIds.includes(userId) || this.allowedUserIds.includes(userId);
  }
  
  isAuthorized(userId) {
    return this.isAllowed(userId);
  }
  
  isAdminAuthorized(userId) {
    return this.isAdmin(userId);
  }
}

module.exports = { AuthMiddleware };