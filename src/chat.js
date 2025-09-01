const { containerBootstrap } = require('@nlpjs/core');
const { Nlp } = require('@nlpjs/nlp');
const { LangEn } = require('@nlpjs/lang-en-min');
const { LangId } = require('@nlpjs/lang-id');
const readlineSync = require('readline-sync');
const fs = require('fs-extra');
const os = require('os');

class aipiChat {
  constructor() {
    this.nlp = null;
    this.isRunning = false;
    this.systemStats = {
      startTime: Date.now()
    };
  }

  async init() {
    console.log('🤖 aipi Chat System v1.0.0');
    console.log('═'.repeat(50));
    console.log('🔄 Loading aipi model...');

    try {
      const modelExists = await fs.pathExists('models/aipi-model.json');
      
      if (!modelExists) {
        console.log('❌ No trained model found!');
        console.log('📚 Please run: npm run train');
        process.exit(1);
      }

      const modelData = await fs.readJSON('models/aipi-model.json');
      
      const container = await containerBootstrap();
      container.use(Nlp);
      container.use(LangEn);
      container.use(LangId);
      
      this.nlp = container.get('nlp');
      this.nlp.import(modelData.nlpModel);
      
      console.log('✅ aipi model loaded successfully!');
      console.log(`📊 Model info: ${modelData.aipi.totalDocuments} documents trained`);
      console.log(`🕒 Trained at: ${new Date(modelData.aipi.trainedAt).toLocaleString()}`);
      
      return true;
    } catch (error) {
      console.error('❌ Error loading model:', error.message);
      console.log('📚 Please run: npm run train');
      process.exit(1);
    }
  }

  getSystemStats() {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const cpus = os.cpus();
    const uptime = process.uptime();
    
    return {
      totalRAM: (totalMem / 1024 / 1024 / 1024).toFixed(2),
      usedRAM: (usedMem / 1024 / 1024 / 1024).toFixed(2),
      freeRAM: (freeMem / 1024 / 1024 / 1024).toFixed(2),
      ramUsage: ((usedMem / totalMem) * 100).toFixed(1),
      cpuCount: cpus.length,
      cpuModel: cpus[0]?.model || 'Unknown',
      nodeUptime: uptime.toFixed(0),
      platform: os.platform(),
      arch: os.arch()
    };
  }

  displaySystemInfo() {
    const stats = this.getSystemStats();
    
    console.log('\n' + '─'.repeat(60));
    console.log(`💻 System: ${stats.platform}-${stats.arch} | CPU: ${stats.cpuCount} cores`);
    console.log(`🧠 RAM: ${stats.usedRAM}GB/${stats.totalRAM}GB (${stats.ramUsage}% used) | Free: ${stats.freeRAM}GB`);
    console.log(`⏱️  Uptime: ${stats.nodeUptime}s | CPU Model: ${stats.cpuModel.substring(0, 30)}...`);
    console.log('─'.repeat(60));
  }

  async processUserInput(input) {
    const cleanInput = input.trim();
    
    if (cleanInput === '') {
      return { empty: true }; // Return object instead of null
    }
    
    if (cleanInput.toLowerCase() === 'exit' || cleanInput.toLowerCase() === 'quit') {
      return { exit: true };
    }
    
    if (cleanInput.toLowerCase() === 'stats' || cleanInput.toLowerCase() === 'status') {
      return { showStats: true };
    }
    
    try {
      let detectedLang = 'id';
      
      if (/^[a-zA-Z\s\?\!\.\,]+$/.test(cleanInput)) {
        detectedLang = 'en';
      }
      
      const result = await this.nlp.process(detectedLang, cleanInput);
      
      return {
        input: cleanInput,
        intent: result.intent,
        score: result.score,
        answer: result.answer,
        language: detectedLang,
        classifications: result.classifications || [],
        entities: result.entities || []
      };
      
    } catch (error) {
      console.error('❌ Error processing input:', error.message);
      return {
        input: cleanInput,
        error: 'Maaf, terjadi kesalahan saat memproses input Anda.'
      };
    }
  }

  displayResponse(result) {
    if (!result) {
      return; // Handle null/undefined result
    }
    
    if (result.exit) {
      console.log('\n👋 Terima kasih sudah menggunakan aipi!');
      console.log('Sampai jumpa lagi! 🤖');
      return;
    }
    
    if (result.empty) {
      return; // Skip empty input silently
    }
    
    if (result.showStats) {
      this.displaySystemInfo();
      return;
    }
    
    if (result.error) {
      console.log(`aipi: ${result.error}`);
      return;
    }
    
    const confidence = (result.score * 100).toFixed(1);
    let response = result.answer || 'Maaf, saya tidak mengerti. Bisa dijelaskan lagi?';
    
    if (result.score < 0.5) {
      response = `Saya tidak yakin dengan jawaban ini (${confidence}% confidence), tapi: ${response}`;
    }
    
    console.log(`aipi: ${response}`);
    
    if (process.argv.includes('--debug')) {
      console.log(`📊 Intent: ${result.intent} | Confidence: ${confidence}% | Lang: ${result.language}`);
    }
  }

  displayWelcome() {
    console.log('\n🎉 aipi siap membantu Anda!');
    console.log('💬 Ketik pesan Anda, atau ketik "exit" untuk keluar');
    console.log('📊 Ketik "stats" untuk melihat informasi sistem');
    console.log('🐛 Tambahkan --debug untuk mode debug');
    
    this.displaySystemInfo();
    
    console.log('\n✨ Mulai percakapan:');
    console.log('─'.repeat(30));
  }

  async startChat() {
    await this.init();
    this.displayWelcome();
    
    this.isRunning = true;
    
    while (this.isRunning) {
      try {
        const userInput = readlineSync.question('\n👤 User: ');
        
        const result = await this.processUserInput(userInput);
        
        if (result?.exit) {
          this.displayResponse(result);
          break;
        }
        
        this.displayResponse(result);
        
      } catch (error) {
        console.error('❌ Chat error:', error.message);
        console.log('🔄 Melanjutkan chat...');
      }
    }
    
    this.isRunning = false;
    console.log('\n👋 Chat session ended.');
  }
}

async function main() {
  const chat = new aipiChat();
  
  process.on('SIGINT', () => {
    console.log('\n\n👋 Interrupted! Goodbye!');
    process.exit(0);
  });
  
  process.on('SIGTERM', () => {
    console.log('\n👋 Terminated! Goodbye!');
    process.exit(0);
  });
  
  try {
    await chat.startChat();
  } catch (error) {
    console.error('💥 Fatal error:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = aipiChat;