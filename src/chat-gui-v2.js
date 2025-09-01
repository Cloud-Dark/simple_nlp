const { containerBootstrap } = require('@nlpjs/core');
const { Nlp } = require('@nlpjs/nlp');
const { LangEn } = require('@nlpjs/lang-en-min');
const { LangId } = require('@nlpjs/lang-id');
const fs = require('fs-extra');
const os = require('os');
const blessed = require('blessed');
const chalk = require('chalk');

class AipiChatV2 {
  constructor() {
    this.nlp = null;
    this.screen = null;
    this.inputBuffer = '';
    this.statsData = {
      totalTokens: 0,
      inputTokens: 0,
      outputTokens: 0,
      totalInputs: 0,
      totalOutputs: 0,
      tokensPerSecond: 0,
      startTime: Date.now(),
      conversationHistory: [],
      rawLogs: []
    };
    
    this.initInterface();
  }

  initInterface() {
    try {
      // Create blessed screen
      this.screen = blessed.screen({
        smartCSR: true,
        title: 'AIPI - Advanced Intelligence Training Interface v2.0',
        autoPadding: true,
        dockBorders: true,
        fullUnicode: true
      });

      // Main container
      this.mainContainer = blessed.box({
        parent: this.screen,
        top: 0,
        left: 0,
        width: '100%',
        height: '100%'
      });

      // Header with stats
      this.headerBox = blessed.box({
        parent: this.mainContainer,
        top: 0,
        left: 0,
        width: '100%',
        height: 3,
        border: {
          type: 'line'
        },
        style: {
          border: { fg: 'cyan' },
          fg: 'white',
          bg: 'black'
        },
        label: ' 📊 AIPI Performance Stats ',
        content: '\n  Loading...'
      });

      // Left panel - Chat interface
      this.chatContainer = blessed.box({
        parent: this.mainContainer,
        top: 3,
        left: 0,
        width: '60%',
        height: '100%-6',
        border: {
          type: 'line'
        },
        style: {
          border: { fg: 'green' },
          fg: 'white',
          bg: 'black'
        },
        label: ' 💬 Chat with AIPI '
      });

      // Chat messages area
      this.messagesLog = blessed.log({
        parent: this.chatContainer,
        top: 0,
        left: 0,
        width: '100%-2',
        height: '100%-5',
        scrollable: true,
        alwaysScroll: true,
        mouse: true,
        keys: true,
        style: {
          fg: 'white',
          bg: 'black'
        },
        tags: true
      });

      // Input prompt area
      this.inputArea = blessed.box({
        parent: this.chatContainer,
        bottom: 1,
        left: 1,
        width: '100%-4',
        height: 3,
        border: {
          type: 'line'
        },
        style: {
          border: { fg: 'yellow' },
          fg: 'white',
          bg: 'black'
        },
        label: ' Type your message ',
        content: ''
      });

      // Right panel - Logs and system info
      this.logsContainer = blessed.box({
        parent: this.mainContainer,
        top: 3,
        left: '60%',
        width: '40%',
        height: '100%-6',
        border: {
          type: 'line'
        },
        style: {
          border: { fg: 'magenta' },
          fg: 'white',
          bg: 'black'
        },
        label: ' 📝 System Logs & Analytics '
      });

      // Raw logs area
      this.rawLogsBox = blessed.log({
        parent: this.logsContainer,
        top: 0,
        left: 0,
        width: '100%-2',
        height: '70%',
        scrollable: true,
        alwaysScroll: true,
        mouse: true,
        keys: true,
        style: {
          fg: 'white',
          bg: 'black'
        },
        tags: true,
        label: ' Raw Response Logs '
      });

      // System stats area
      this.systemStatsBox = blessed.box({
        parent: this.logsContainer,
        bottom: 1,
        left: 0,
        width: '100%-2',
        height: '30%-2',
        border: {
          type: 'line'
        },
        style: {
          border: { fg: 'blue' },
          fg: 'white',
          bg: 'black'
        },
        label: ' 🖥️ System Stats ',
        content: '\n  Loading system info...'
      });

      // Footer with instructions
      this.footerBox = blessed.box({
        parent: this.mainContainer,
        bottom: 0,
        left: 0,
        width: '100%',
        height: 3,
        border: {
          type: 'line'
        },
        style: {
          border: { fg: 'yellow' },
          fg: 'white',
          bg: 'black'
        },
        label: ' 🎯 Controls ',
        content: '\n  Just type and press Enter to chat • Ctrl+C to quit • F1 for help'
      });

      this.setupEventHandlers();
      
      // Initial render
      try {
        this.screen.render();
      } catch (error) {
        console.error('❌ Failed to render interface:', error.message);
        console.log('💡 Your terminal might not support the GUI interface');
        console.log('🔄 Try: npm run chat-simple');
        process.exit(1);
      }

    } catch (error) {
      console.error('❌ Failed to initialize GUI interface:', error.message);
      console.log('📚 Falling back to simple chat interface...');
      console.log('💡 Run "npm run chat-simple" for basic CLI interface');
      process.exit(1);
    }
  }

  setupEventHandlers() {
    // Global key handlers
    this.screen.key(['C-c'], () => {
      this.addChatMessage('system', '👋 Goodbye! Thanks for using AIPI!', 'cyan');
      setTimeout(() => {
        process.exit(0);
      }, 500);
    });

    this.screen.key(['f1'], () => {
      this.showHelp();
    });

    this.screen.key(['f2'], () => {
      this.clearChat();
    });

    // Handle all key input for typing
    this.screen.on('keypress', (ch, key) => {
      if (!key) return;

      // Ignore special keys
      if (key.name === 'f1' || key.name === 'f2' || 
          (key.ctrl && key.name === 'c')) {
        return;
      }

      // Handle Enter key
      if (key.name === 'enter') {
        if (this.inputBuffer.trim()) {
          this.processUserInput(this.inputBuffer.trim());
          this.inputBuffer = '';
          this.updateInputDisplay();
        }
        return;
      }

      // Handle Backspace
      if (key.name === 'backspace') {
        this.inputBuffer = this.inputBuffer.slice(0, -1);
        this.updateInputDisplay();
        return;
      }

      // Handle regular characters
      if (ch && ch.length === 1 && !key.ctrl && !key.meta) {
        this.inputBuffer += ch;
        this.updateInputDisplay();
      }
    });

    // Make sure screen captures all input
    this.screen.program.alternateBuffer();
    this.screen.program.enableMouse();
  }

  updateInputDisplay() {
    const cursor = this.inputBuffer.length > 0 ? '█' : '█';
    const displayText = `\n  > ${this.inputBuffer}${cursor}`;
    this.inputArea.setContent(displayText);
    this.screen.render();
  }

  async init() {
    this.addChatMessage('system', '🚀 Initializing AIPI Chat System v2.0...', 'yellow');
    this.updateStats();

    try {
      const modelExists = await fs.pathExists('models/aipi-model.json');
      
      if (!modelExists) {
        this.addChatMessage('system', '❌ No trained model found!', 'red');
        this.addChatMessage('system', '📚 Please run: npm run train', 'red');
        return false;
      }

      const modelData = await fs.readJSON('models/aipi-model.json');
      
      const container = await containerBootstrap();
      container.use(Nlp);
      container.use(LangEn);
      container.use(LangId);
      
      this.nlp = container.get('nlp');
      this.nlp.import(modelData.nlpModel);
      
      this.addChatMessage('system', '✅ AIPI model loaded successfully!', 'green');
      this.addChatMessage('system', `📊 Model: ${modelData.aipi.totalDocuments} documents trained`, 'green');
      this.addChatMessage('system', `🕒 Trained: ${new Date(modelData.aipi.trainedAt).toLocaleString()}`, 'green');
      this.addChatMessage('system', '💡 Just start typing to chat with AIPI!', 'cyan');
      
      // Update input display
      this.updateInputDisplay();
      
      // Start real-time updates
      this.startRealTimeUpdates();
      
      return true;
    } catch (error) {
      this.addChatMessage('system', `❌ Error loading model: ${error.message}`, 'red');
      return false;
    }
  }

  async processUserInput(input) {
    if (!input || input.trim() === '') {
      return;
    }

    const startTime = Date.now();
    
    // Handle special commands
    const cleanInput = input.trim().toLowerCase();
    if (cleanInput === 'help') {
      this.showHelp();
      return;
    }
    
    if (cleanInput === 'clear') {
      this.clearChat();
      return;
    }

    if (cleanInput === 'stats') {
      this.showDetailedStats();
      return;
    }

    // Add user message
    this.addChatMessage('user', input, 'blue');
    
    // Update input stats
    this.statsData.totalInputs++;
    this.statsData.inputTokens += this.estimateTokens(input);
    
    try {
      if (!this.nlp) {
        this.addChatMessage('system', '❌ NLP model not loaded!', 'red');
        return;
      }
      
      // Auto-detect language
      let detectedLang = 'id';
      if (/^[a-zA-Z\s\?\!\.\,]+$/.test(input)) {
        detectedLang = 'en';
      }
      
      const result = await this.nlp.process(detectedLang, input);
      const processingTime = Date.now() - startTime;
      
      // Validate result
      if (!result) {
        this.addChatMessage('aipi', 'Maaf, tidak ada response dari model.', 'red');
        this.logRawResponse(input, { error: 'No result from model' }, detectedLang, processingTime);
        return;
      }
      
      // Log raw response
      this.logRawResponse(input, result, detectedLang, processingTime);
      
      // Add bot response
      const response = result.answer || 'Maaf, saya tidak mengerti. Bisa dijelaskan lagi?';
      const confidence = result.score ? (result.score * 100).toFixed(1) : '0';
      
      if (result.score && result.score < 0.5) {
        this.addChatMessage('aipi', `${response} (${confidence}% confidence)`, 'yellow');
      } else {
        this.addChatMessage('aipi', response, 'green');
      }
      
      // Update output stats
      this.statsData.totalOutputs++;
      this.statsData.outputTokens += this.estimateTokens(response);
      this.statsData.totalTokens = this.statsData.inputTokens + this.statsData.outputTokens;
      
      // Calculate tokens per second
      const elapsedSeconds = (Date.now() - this.statsData.startTime) / 1000;
      this.statsData.tokensPerSecond = (this.statsData.totalTokens / elapsedSeconds).toFixed(2);
      
      // Update conversation history
      this.statsData.conversationHistory.push({
        input: input,
        output: response,
        confidence: result?.score || 0,
        intent: result?.intent || 'unknown',
        language: detectedLang,
        timestamp: new Date().toISOString()
      });
      
      this.updateStats();
      
    } catch (error) {
      this.addChatMessage('system', `❌ Error: ${error.message}`, 'red');
      this.logRawResponse(input, { error: error.message }, 'error', Date.now() - startTime);
    }
  }

  addChatMessage(sender, message, color = 'white') {
    const timestamp = new Date().toLocaleTimeString();
    const senderColors = {
      'user': 'blue',
      'aipi': 'green', 
      'system': 'yellow'
    };
    
    const senderColor = senderColors[sender] || color;
    const displaySender = sender.toUpperCase();
    
    const formattedMessage = `{gray-fg}[${timestamp}]{/} {${senderColor}-fg}${displaySender}:{/} {${color}-fg}${message}{/}`;
    
    this.messagesLog.log(formattedMessage);
    this.screen.render();
  }

  logRawResponse(input, result, language, processingTime) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      input: input,
      language: language,
      intent: result?.intent || 'unknown',
      confidence: result?.score || 0,
      answer: result?.answer || result?.error || 'No answer',
      processingTime: processingTime,
      classifications: result?.classifications || [],
      entities: result?.entities || []
    };

    this.statsData.rawLogs.push(logEntry);
    
    // Display in raw logs
    const confidence = result?.score || 0;
    const confidenceColor = confidence > 0.7 ? 'green' : confidence > 0.4 ? 'yellow' : 'red';
    
    const logText = `{gray-fg}[${new Date().toLocaleTimeString()}]{/} {blue-fg}IN:{/} "${input}" {cyan-fg}LANG:{/} ${language} {${confidenceColor}-fg}CONF:{/} ${(confidence * 100).toFixed(1)}% {white-fg}INTENT:{/} ${result?.intent || 'unknown'} {gray-fg}TIME:{/} ${processingTime}ms`;

    this.rawLogsBox.log(logText);
  }

  updateStats() {
    const uptime = Math.floor((Date.now() - this.statsData.startTime) / 1000);
    const avgConfidence = this.statsData.conversationHistory.length > 0 
      ? (this.statsData.conversationHistory.reduce((sum, conv) => sum + conv.confidence, 0) / this.statsData.conversationHistory.length * 100).toFixed(1)
      : '0';

    const statsContent = `\n  {cyan-fg}Tokens:{/} ${this.statsData.totalTokens}  {blue-fg}Input:{/} ${this.statsData.inputTokens}  {green-fg}Output:{/} ${this.statsData.outputTokens}  {yellow-fg}Speed:{/} ${this.statsData.tokensPerSecond}/s  {magenta-fg}Chats:{/} ${this.statsData.conversationHistory.length}  {red-fg}Avg Conf:{/} ${avgConfidence}%  {gray-fg}Uptime:{/} ${uptime}s`;

    this.headerBox.setContent(statsContent);
    this.updateSystemStats();
    this.screen.render();
  }

  updateSystemStats() {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const memUsage = process.memoryUsage();

    const systemContent = `\n  {cyan-fg}RAM:{/} ${(usedMem / 1024 / 1024 / 1024).toFixed(2)}GB/${(totalMem / 1024 / 1024 / 1024).toFixed(2)}GB\n  {yellow-fg}Free:{/} ${(freeMem / 1024 / 1024 / 1024).toFixed(2)}GB\n  {green-fg}Node Mem:{/} ${(memUsage.heapUsed / 1024 / 1024).toFixed(2)}MB\n  {blue-fg}CPUs:{/} ${os.cpus().length}  {magenta-fg}Platform:{/} ${os.platform()}\n  {red-fg}Load:{/} ${os.loadavg()[0].toFixed(2)}`;

    this.systemStatsBox.setContent(systemContent);
  }

  estimateTokens(text) {
    return Math.ceil(text.length / 3.5);
  }

  startRealTimeUpdates() {
    setInterval(() => {
      this.updateStats();
    }, 2000);
  }

  showHelp() {
    const helpMessage = [
      '🎯 AIPI Chat v2.0 Commands:',
      '• Just type any message and press Enter to chat',
      '• Type "help" for this help',
      '• Type "clear" to clear chat history', 
      '• Type "stats" for detailed statistics',
      '• Press F1 for help, F2 to clear',
      '• Press Ctrl+C to quit',
      '• Use mouse to scroll through panels'
    ].join('\n');
    
    this.addChatMessage('system', helpMessage, 'cyan');
  }

  clearChat() {
    this.messagesLog.setContent('');
    this.rawLogsBox.setContent('');
    this.statsData.conversationHistory = [];
    this.statsData.rawLogs = [];
    this.addChatMessage('system', '🧹 Chat cleared!', 'yellow');
    this.updateStats();
  }

  showDetailedStats() {
    const stats = this.statsData;
    const detailedStats = [
      `📊 Detailed Statistics:`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `Total Conversations: ${stats.conversationHistory.length}`,
      `Total Tokens Processed: ${stats.totalTokens}`,
      `Input Tokens: ${stats.inputTokens}`,
      `Output Tokens: ${stats.outputTokens}`,
      `Processing Speed: ${stats.tokensPerSecond} tokens/second`,
      `Session Uptime: ${Math.floor((Date.now() - stats.startTime) / 1000)} seconds`,
      `Average Confidence: ${stats.conversationHistory.length > 0 ? 
        (stats.conversationHistory.reduce((sum, conv) => sum + conv.confidence, 0) / stats.conversationHistory.length * 100).toFixed(1) + '%' : '0%'}`,
      `Raw Log Entries: ${stats.rawLogs.length}`
    ].join('\n');
    
    this.addChatMessage('system', detailedStats, 'cyan');
  }

  async start() {
    const success = await this.init();
    if (!success) {
      setTimeout(() => {
        process.exit(1);
      }, 3000);
      return;
    }

    // Keep the interface running
    this.screen.render();
    
    // Handle cleanup on exit
    process.on('SIGINT', () => {
      this.screen.destroy();
      process.exit(0);
    });
  }
}

async function main() {
  const chatGUI = new AipiChatV2();
  await chatGUI.start();
}

if (require.main === module) {
  main();
}

module.exports = AipiChatV2;