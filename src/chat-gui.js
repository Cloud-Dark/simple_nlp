const { containerBootstrap } = require('@nlpjs/core');
const { Nlp } = require('@nlpjs/nlp');
const { LangEn } = require('@nlpjs/lang-en-min');
const { LangId } = require('@nlpjs/lang-id');
const fs = require('fs-extra');
const os = require('os');
const blessed = require('blessed');
const chalk = require('chalk');

class AipiChatGUI {
  constructor() {
    this.nlp = null;
    this.screen = null;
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
        title: 'AIPI - Advanced Intelligence Training Interface',
        autoPadding: true,
        dockBorders: true
      });
    } catch (error) {
      console.error('❌ Failed to initialize GUI interface:', error.message);
      console.log('📚 Falling back to simple chat interface...');
      console.log('💡 Run "npm run chat-simple" for basic CLI interface');
      process.exit(1);
    }

    // Top stats panel
    this.statsPanel = blessed.box({
      top: 0,
      left: 0,
      width: '100%',
      height: 4,
      border: {
        type: 'line'
      },
      style: {
        border: { fg: 'cyan' },
        fg: 'white'
      },
      label: ' 📊 Performance Stats '
    });

    // Left panel - Raw logs
    this.rawLogsPanel = blessed.log({
      top: 4,
      left: 0,
      width: '50%',
      height: '80%-4',
      border: {
        type: 'line'
      },
      style: {
        border: { fg: 'yellow' },
        fg: 'white'
      },
      label: ' 📝 Raw Response Logs ',
      scrollable: true,
      alwaysScroll: true,
      mouse: true,
      keys: true
    });

    // Right panel - Chat interface
    this.chatPanel = blessed.box({
      top: 4,
      left: '50%',
      width: '50%',
      height: '80%-4',
      border: {
        type: 'line'
      },
      style: {
        border: { fg: 'green' },
        fg: 'white'
      },
      label: ' 💬 Chat Interface '
    });

    // Chat messages display
    this.messagesBox = blessed.log({
      parent: this.chatPanel,
      top: 0,
      left: 0,
      width: '100%-2',
      height: '100%-5',
      scrollable: true,
      alwaysScroll: true,
      mouse: true,
      keys: true,
      style: {
        fg: 'white'
      }
    });

    // Chat input
    this.inputBox = blessed.textbox({
      parent: this.chatPanel,
      bottom: 1,
      left: 1,
      width: '100%-4',
      height: 3,
      border: {
        type: 'line'
      },
      style: {
        border: { fg: 'white' },
        fg: 'white',
        bg: 'black'
      },
      label: ' Type your message ',
      inputOnFocus: true
    });

    // Bottom system stats panel
    this.systemPanel = blessed.box({
      bottom: 0,
      left: 0,
      width: '100%',
      height: 4,
      border: {
        type: 'line'
      },
      style: {
        border: { fg: 'magenta' },
        fg: 'white'
      },
      label: ' 🖥️  System Status '
    });

    // Add all panels to screen
    this.screen.append(this.statsPanel);
    this.screen.append(this.rawLogsPanel);
    this.screen.append(this.chatPanel);
    this.screen.append(this.systemPanel);

    // Setup event handlers
    this.setupEventHandlers();
    
    // Initial render with error handling
    try {
      this.screen.render();
    } catch (error) {
      console.error('❌ Failed to render interface:', error.message);
      console.log('💡 Your terminal might not support the GUI interface');
      console.log('🔄 Try: npm run chat-simple');
      process.exit(1);
    }
  }

  setupEventHandlers() {
    // Quit on Escape, q, or Control-C
    this.screen.key(['escape', 'q', 'C-c'], () => {
      this.addMessage('system', '👋 Goodbye! Thanks for using AIPI!', 'cyan');
      setTimeout(() => {
        process.exit(0);
      }, 1000);
    });

    // Focus input box on start
    this.inputBox.focus();

    // Handle input submission
    this.inputBox.on('submit', async (value) => {
      if (value.trim()) {
        await this.processUserInput(value.trim());
        this.inputBox.clearValue();
        this.inputBox.focus();
      }
    });

    // Handle special commands
    this.screen.key(['f1'], () => {
      this.showHelp();
    });

    this.screen.key(['f2'], () => {
      this.clearChat();
    });
  }

  async init() {
    this.addMessage('system', '🚀 Initializing AIPI Chat System...', 'yellow');
    this.updateStats();

    try {
      const modelExists = await fs.pathExists('models/aipi-model.json');
      
      if (!modelExists) {
        this.addMessage('system', '❌ No trained model found!', 'red');
        this.addMessage('system', '📚 Please run: npm run train', 'red');
        return false;
      }

      const modelData = await fs.readJSON('models/aipi-model.json');
      
      const container = await containerBootstrap();
      container.use(Nlp);
      container.use(LangEn);
      container.use(LangId);
      
      this.nlp = container.get('nlp');
      this.nlp.import(modelData.nlpModel);
      
      this.addMessage('system', '✅ AIPI model loaded successfully!', 'green');
      this.addMessage('system', `📊 Model: ${modelData.aipi.totalDocuments} documents trained`, 'green');
      this.addMessage('system', `🕒 Trained: ${new Date(modelData.aipi.trainedAt).toLocaleString()}`, 'green');
      this.addMessage('system', '💡 Type your message and press Enter. Press F1 for help, F2 to clear.', 'cyan');
      
      // Start real-time updates
      this.startRealTimeUpdates();
      
      return true;
    } catch (error) {
      this.addMessage('system', `❌ Error loading model: ${error.message}`, 'red');
      return false;
    }
  }

  async processUserInput(input) {
    if (!input || input.trim() === '') {
      return; // Skip empty input
    }
    
    const startTime = Date.now();
    
    // Handle special commands
    const cleanInput = input.trim().toLowerCase();
    if (cleanInput === 'exit' || cleanInput === 'quit') {
      this.addMessage('system', '👋 Goodbye! Thanks for using AIPI!', 'cyan');
      setTimeout(() => {
        process.exit(0);
      }, 1000);
      return;
    }
    
    if (cleanInput === 'clear') {
      this.clearChat();
      return;
    }
    
    if (cleanInput === 'help') {
      this.showHelp();
      return;
    }
    
    // Add user message
    this.addMessage('user', input, 'blue');
    
    // Update input stats
    this.statsData.totalInputs++;
    this.statsData.inputTokens += this.estimateTokens(input);
    
    try {
      if (!this.nlp) {
        this.addMessage('system', '❌ NLP model not loaded!', 'red');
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
        this.addMessage('aipi', 'Maaf, tidak ada response dari model.', 'red');
        this.logRawResponse(input, { error: 'No result from model' }, detectedLang, processingTime);
        return;
      }
      
      // Log raw response
      this.logRawResponse(input, result, detectedLang, processingTime);
      
      // Add bot response
      const response = result.answer || 'Maaf, saya tidak mengerti. Bisa dijelaskan lagi?';
      const confidence = result.score ? (result.score * 100).toFixed(1) : '0';
      
      if (result.score && result.score < 0.5) {
        this.addMessage('aipi', `[${confidence}% confidence] ${response}`, 'yellow');
      } else {
        this.addMessage('aipi', response, 'green');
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
      this.addMessage('system', `❌ Error: ${error.message}`, 'red');
      this.logRawResponse(input, { error: error.message }, 'error', Date.now() - startTime);
    }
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
    
    // Display in raw logs panel with color coding
    const confidence = result?.score || 0;
    const confidenceColor = confidence > 0.7 ? 'green' : confidence > 0.4 ? 'yellow' : 'red';
    const logText = [
      chalk.gray(`[${new Date().toLocaleTimeString()}]`),
      chalk.blue(`IN: "${input}"`),
      chalk.cyan(`LANG: ${language}`),
      chalk[confidenceColor](`CONF: ${(confidence * 100).toFixed(1)}%`),
      chalk.white(`INTENT: ${result?.intent || 'unknown'}`),
      chalk.gray(`TIME: ${processingTime}ms`)
    ].join(' | ');

    this.rawLogsPanel.log(logText);
  }

  addMessage(sender, message, color = 'white') {
    const timestamp = new Date().toLocaleTimeString();
    const senderColor = {
      'user': 'blue',
      'aipi': 'green', 
      'system': 'yellow'
    }[sender] || color;

    const formattedMessage = [
      chalk.gray(`[${timestamp}]`),
      chalk[senderColor](`${sender.toUpperCase()}:`),
      chalk[color](message)
    ].join(' ');

    this.messagesBox.log(formattedMessage);
    try {
      this.screen.render();
    } catch (error) {
      // Silent fallback, continue without rendering
    }
  }

  updateStats() {
    const uptime = Math.floor((Date.now() - this.statsData.startTime) / 1000);
    const avgConfidence = this.statsData.conversationHistory.length > 0 
      ? (this.statsData.conversationHistory.reduce((sum, conv) => sum + conv.confidence, 0) / this.statsData.conversationHistory.length * 100).toFixed(1)
      : '0';

    const statsContent = [
      `${chalk.cyan('Total Tokens:')} ${chalk.white(this.statsData.totalTokens)}  `,
      `${chalk.blue('Input:')} ${chalk.white(this.statsData.inputTokens)}  `,
      `${chalk.green('Output:')} ${chalk.white(this.statsData.outputTokens)}  `,
      `${chalk.yellow('Tokens/sec:')} ${chalk.white(this.statsData.tokensPerSecond)}  `,
      `${chalk.magenta('Conversations:')} ${chalk.white(this.statsData.conversationHistory.length)}  `,
      `${chalk.red('Avg Confidence:')} ${chalk.white(avgConfidence)}%  `,
      `${chalk.gray('Uptime:')} ${chalk.white(uptime)}s`
    ].join('');

    this.statsPanel.setContent(`\n  ${statsContent}`);
    this.updateSystemStats();
    try {
      this.screen.render();
    } catch (error) {
      // Silent fallback, continue without rendering
    }
  }

  updateSystemStats() {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const cpuUsage = process.cpuUsage();
    const memUsage = process.memoryUsage();

    const systemContent = [
      `${chalk.cyan('RAM:')} ${chalk.white((usedMem / 1024 / 1024 / 1024).toFixed(2))}GB/${chalk.white((totalMem / 1024 / 1024 / 1024).toFixed(2))}GB  `,
      `${chalk.yellow('Free:')} ${chalk.white((freeMem / 1024 / 1024 / 1024).toFixed(2))}GB  `,
      `${chalk.green('Node Memory:')} ${chalk.white((memUsage.heapUsed / 1024 / 1024).toFixed(2))}MB  `,
      `${chalk.blue('CPUs:')} ${chalk.white(os.cpus().length)}  `,
      `${chalk.magenta('Platform:')} ${chalk.white(os.platform())}-${chalk.white(os.arch())}  `,
      `${chalk.red('Load:')} ${chalk.white(os.loadavg()[0].toFixed(2))}`
    ].join('');

    this.systemPanel.setContent(`\n  ${systemContent}`);
  }

  estimateTokens(text) {
    // Simple token estimation (roughly 1 token = 4 characters for English, 3 for Indonesian)
    return Math.ceil(text.length / 3.5);
  }

  startRealTimeUpdates() {
    // Update stats every 2 seconds
    setInterval(() => {
      this.updateStats();
    }, 2000);
  }

  showHelp() {
    const helpMessage = [
      '🎯 AIPI Chat Commands:',
      '• Type any message and press Enter to chat',
      '• F1: Show this help',
      '• F2: Clear chat history',
      '• ESC/Q/Ctrl+C: Quit application',
      '• Use arrow keys to navigate panels'
    ].join('\n');
    
    this.addMessage('system', helpMessage, 'cyan');
  }

  clearChat() {
    this.messagesBox.setContent('');
    this.rawLogsPanel.setContent('');
    this.statsData.conversationHistory = [];
    this.statsData.rawLogs = [];
    this.addMessage('system', '🧹 Chat cleared!', 'yellow');
    this.updateStats();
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
  const chatGUI = new AipiChatGUI();
  await chatGUI.start();
}

if (require.main === module) {
  main();
}

module.exports = AipiChatGUI;