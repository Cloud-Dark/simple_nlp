/**
 * aipi - Advanced Intelligence Training Interface
 * Entry point and module exports
 */

const config = require('../config/config');
const aipiTrainer = require('./train');
const aipiChat = require('./chat');
const aipiServer = require('./server');
const aipiVectorizer = require('./utils/vectorizer');

module.exports = {
  // Core classes
  aipiTrainer,
  aipiChat,
  aipiServer,
  aipiVectorizer,
  
  // Configuration
  config,
  
  // Version info
  version: config.app.version,
  name: config.app.name,
  fullName: config.app.fullName,
  
  // Quick start functions
  async train(dataFile = null) {
    const trainer = new aipiTrainer();
    await trainer.init();
    
    const file = dataFile || config.model.defaultTrainingFile.replace('data/', '');
    const documentCount = await trainer.loadTrainingData(file);
    
    if (documentCount > 0) {
      await trainer.train();
      await trainer.saveModel();
      trainer.displayTrainingStats();
      return true;
    }
    
    return false;
  },
  
  async startChat() {
    const chat = new aipiChat();
    return await chat.startChat();
  },
  
  async startServer(port = null) {
    const server = new aipiServer();
    if (port) server.port = port;
    
    await server.init();
    server.setupMiddleware();
    server.setupRoutes();
    server.start();
    
    return server;
  },
  
  createVectorizer(options = {}) {
    return new aipiVectorizer(options);
  }
};

// CLI mode detection
if (require.main === module) {
  const args = process.argv.slice(2);
  const command = args[0];
  
  switch (command) {
    case 'train':
      module.exports.train(args[1]).catch(console.error);
      break;
      
    case 'chat':
      module.exports.startChat().catch(console.error);
      break;
      
    case 'server':
    case 'deploy':
      module.exports.startServer(args[1]).catch(console.error);
      break;
      
    default:
      console.log('🤖 aipi - Advanced Intelligence Training Interface v' + config.app.version);
      console.log('\nUsage:');
      console.log('  node src/index.js train [datafile]  - Train model');
      console.log('  node src/index.js chat              - Start chat');
      console.log('  node src/index.js server [port]     - Start server');
      console.log('\nOr use npm scripts:');
      console.log('  npm run train    - Train model');
      console.log('  npm run chat     - Start chat');
      console.log('  npm run deploy   - Start server');
      break;
  }
}