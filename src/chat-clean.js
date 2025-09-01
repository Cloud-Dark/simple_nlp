const { containerBootstrap } = require('@nlpjs/core');
const { Nlp } = require('@nlpjs/nlp');
const { LangEn } = require('@nlpjs/lang-en-min');
const { LangId } = require('@nlpjs/lang-id');
const fs = require('fs-extra');
const os = require('os');
const blessed = require('blessed');

class AitiCleanChat {
  constructor() {
    this.nlp = null;
    this.screen = null;
    this.inputBuffer = '';
    this.stats = {
      messages: 0,
      startTime: Date.now()
    };
    
    this.initInterface();
  }

  initInterface() {
    // Create screen
    this.screen = blessed.screen({
      smartCSR: true,
      title: 'AITI Chat',
      autoPadding: true
    });

    // Header - simple stats
    this.headerBox = blessed.box({
      top: 0,
      left: 0,
      width: '100%',
      height: 3,
      content: '\n  AITI Chat - Loading...',
      style: {
        fg: 'white',
        bg: 'black',
        border: { fg: 'gray' }
      },
      border: { type: 'line' }
    });

    // Main chat area - clean and spacious
    this.chatBox = blessed.log({
      top: 3,
      left: 0,
      width: '70%',
      height: '100%-6',
      scrollable: true,
      alwaysScroll: true,
      mouse: true,
      style: {
        fg: 'white',
        bg: 'black'
      },
      border: { 
        type: 'line',
        fg: 'blue'
      },
      label: ' Chat '
    });

    // Side panel - minimal info
    this.sidePanel = blessed.box({
      top: 3,
      left: '70%',
      width: '30%',
      height: '100%-6',
      style: {
        fg: 'white',
        bg: 'black',
        border: { fg: 'gray' }
      },
      border: { type: 'line' },
      label: ' Info '
    });

    // Input area - clean input field
    this.inputBox = blessed.box({
      bottom: 0,
      left: 0,
      width: '100%',
      height: 3,
      style: {
        fg: 'white',
        bg: 'black',
        border: { fg: 'green' }
      },
      border: { type: 'line' },
      label: ' Type message and press Enter '
    });

    // Add to screen
    this.screen.append(this.headerBox);
    this.screen.append(this.chatBox);
    this.screen.append(this.sidePanel);
    this.screen.append(this.inputBox);

    this.setupEvents();
    this.screen.render();
  }

  setupEvents() {
    // Quit with Ctrl+C
    this.screen.key(['C-c'], () => {
      this.addMessage('system', 'Goodbye!');
      setTimeout(() => process.exit(0), 500);
    });

    // Clear with F2
    this.screen.key(['f2'], () => {
      this.chatBox.setContent('');
      this.stats.messages = 0;
      this.addMessage('system', 'Chat cleared');
    });

    // Handle typing
    this.screen.on('keypress', (ch, key) => {
      if (!key) return;

      if (key.name === 'enter') {
        if (this.inputBuffer.trim()) {
          this.processMessage(this.inputBuffer.trim());
          this.inputBuffer = '';
          this.updateInput();
        }
        return;
      }

      if (key.name === 'backspace') {
        this.inputBuffer = this.inputBuffer.slice(0, -1);
        this.updateInput();
        return;
      }

      // Regular characters
      if (ch && ch.length === 1 && !key.ctrl && !key.meta) {
        this.inputBuffer += ch;
        this.updateInput();
      }
    });
  }

  updateInput() {
    const display = this.inputBuffer + '█';
    this.inputBox.setContent(`\n  ${display}`);
    this.screen.render();
  }

  async init() {
    this.addMessage('system', 'Starting AITI...');
    
    try {
      // Load model
      const modelData = await fs.readJSON('models/aipi-model.json');
      
      const container = await containerBootstrap();
      container.use(Nlp);
      container.use(LangEn);
      container.use(LangId);
      
      this.nlp = container.get('nlp');
      this.nlp.import(modelData.nlpModel);
      
      this.addMessage('system', 'AITI ready! Start typing...');
      this.updateStats();
      
      // Start stats updater
      setInterval(() => this.updateStats(), 5000);
      
    } catch (error) {
      this.addMessage('system', `Error: ${error.message}`);
      console.error('Init error:', error);
    }
  }

  async processMessage(input) {
    // Add user message
    this.addMessage('user', input);
    
    try {
      // Detect language
      const lang = /^[a-zA-Z\s\?\!\.\,]+$/.test(input) ? 'en' : 'id';
      
      // Process with NLP
      const result = await this.nlp.process(lang, input);
      
      if (!result || !result.answer) {
        this.addMessage('system', 'No response from model. Try training again.');
        return;
      }
      
      const response = result.answer;
      
      // Add bot response
      this.addMessage('aiti', response);
      
      this.stats.messages++;
      this.updateStats();
      
    } catch (error) {
      this.addMessage('system', `Processing error: ${error.message}`);
      console.error('Debug error:', error);
    }
  }

  addMessage(sender, text) {
    const time = new Date().toLocaleTimeString();
    const colors = {
      user: '{blue-fg}',
      aiti: '{green-fg}',
      system: '{yellow-fg}'
    };
    
    const color = colors[sender] || '{white-fg}';
    const message = `{gray-fg}${time}{/} ${color}${sender.toUpperCase()}:{/} ${text}`;
    
    this.chatBox.log(message);
    this.screen.render();
  }

  updateStats() {
    const uptime = Math.floor((Date.now() - this.stats.startTime) / 1000);
    const ram = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);
    
    // Simple header
    this.headerBox.setContent(`\n  AITI Chat - ${this.stats.messages} messages - ${uptime}s uptime - ${ram}MB RAM`);
    
    // Simple side panel
    const sideContent = [
      '\n  Status: Online',
      `  Messages: ${this.stats.messages}`,
      `  Uptime: ${uptime}s`,
      `  Memory: ${ram}MB`,
      '',
      '  Controls:',
      '  • Type to chat',
      '  • Enter to send',
      '  • F2 to clear',
      '  • Ctrl+C to quit'
    ].join('\n');
    
    this.sidePanel.setContent(sideContent);
    this.screen.render();
  }

  start() {
    this.updateInput();
    this.init();
  }
}

// Start the app
if (require.main === module) {
  const chat = new AitiCleanChat();
  chat.start();
}

module.exports = AitiCleanChat;