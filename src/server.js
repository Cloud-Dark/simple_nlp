const express = require('express');
const { containerBootstrap } = require('@nlpjs/core');
const { Nlp } = require('@nlpjs/nlp');
const { LangEn } = require('@nlpjs/lang-en-min');
const { LangId } = require('@nlpjs/lang-id');
const fs = require('fs-extra');
const os = require('os');

class aipiServer {
  constructor() {
    this.app = express();
    this.nlp = null;
    this.port = process.env.PORT || 3000;
    this.modelData = null;
  }

  async init() {
    console.log('🚀 Initializing aipi Server...');
    
    try {
      const modelExists = await fs.pathExists('models/aipi-model.json');
      
      if (!modelExists) {
        console.error('❌ No trained model found!');
        console.log('📚 Please run: npm run train first');
        process.exit(1);
      }

      this.modelData = await fs.readJSON('models/aipi-model.json');
      
      const container = await containerBootstrap();
      container.use(Nlp);
      container.use(LangEn);
      container.use(LangId);
      
      this.nlp = container.get('nlp');
      this.nlp.import(this.modelData.nlpModel);
      
      console.log('✅ aipi model loaded successfully!');
      console.log(`📊 Model: ${this.modelData.aipi.totalDocuments} documents trained`);
      
    } catch (error) {
      console.error('❌ Error loading model:', error.message);
      process.exit(1);
    }
  }

  setupMiddleware() {
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));
    
    this.app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      next();
    });
  }

  setupRoutes() {
    this.app.get('/', (req, res) => {
      res.json({
        message: 'Welcome to aipi API! 🤖',
        version: '1.0.0',
        status: 'active',
        endpoints: {
          chat: 'POST /chat',
          process: 'POST /process', 
          health: 'GET /health',
          stats: 'GET /stats',
          model: 'GET /model'
        },
        documentation: 'https://github.com/your-repo/aipi-nlp'
      });
    });

    this.app.post('/chat', async (req, res) => {
      try {
        const { message, language = 'auto' } = req.body;
        
        if (!message || message.trim() === '') {
          return res.status(400).json({
            error: 'Message is required',
            code: 'EMPTY_MESSAGE'
          });
        }

        let detectedLang = language;
        if (language === 'auto') {
          detectedLang = /^[a-zA-Z\s\?\!\.\,]+$/.test(message) ? 'en' : 'id';
        }

        const result = await this.nlp.process(detectedLang, message);
        
        res.json({
          input: message,
          response: result.answer || 'I\'m not sure how to respond to that.',
          intent: result.intent,
          confidence: result.score,
          language: detectedLang,
          entities: result.entities || [],
          classifications: result.classifications || [],
          timestamp: new Date().toISOString()
        });

      } catch (error) {
        console.error('Chat error:', error);
        res.status(500).json({
          error: 'Internal server error',
          code: 'PROCESSING_ERROR',
          message: error.message
        });
      }
    });

    this.app.post('/process', async (req, res) => {
      try {
        const { text, language = 'id' } = req.body;
        
        if (!text || text.trim() === '') {
          return res.status(400).json({
            error: 'Text is required',
            code: 'EMPTY_TEXT'
          });
        }

        const result = await this.nlp.process(language, text);
        
        res.json({
          input: text,
          language: language,
          intent: result.intent,
          confidence: result.score,
          answer: result.answer,
          entities: result.entities || [],
          classifications: result.classifications || [],
          sentiment: result.sentiment || null,
          timestamp: new Date().toISOString()
        });

      } catch (error) {
        console.error('Process error:', error);
        res.status(500).json({
          error: 'Processing failed',
          code: 'NLP_ERROR',
          message: error.message
        });
      }
    });

    this.app.get('/health', (req, res) => {
      const uptime = process.uptime();
      const memUsage = process.memoryUsage();
      
      res.json({
        status: 'healthy',
        uptime: uptime,
        memory: {
          rss: (memUsage.rss / 1024 / 1024).toFixed(2) + ' MB',
          heapTotal: (memUsage.heapTotal / 1024 / 1024).toFixed(2) + ' MB',
          heapUsed: (memUsage.heapUsed / 1024 / 1024).toFixed(2) + ' MB',
          external: (memUsage.external / 1024 / 1024).toFixed(2) + ' MB'
        },
        timestamp: new Date().toISOString()
      });
    });

    this.app.get('/stats', (req, res) => {
      const totalMem = os.totalmem();
      const freeMem = os.freemem();
      const usedMem = totalMem - freeMem;
      const cpus = os.cpus();
      
      res.json({
        system: {
          platform: os.platform(),
          arch: os.arch(),
          cpus: cpus.length,
          cpuModel: cpus[0]?.model,
          totalRAM: (totalMem / 1024 / 1024 / 1024).toFixed(2) + ' GB',
          usedRAM: (usedMem / 1024 / 1024 / 1024).toFixed(2) + ' GB',
          freeRAM: (freeMem / 1024 / 1024 / 1024).toFixed(2) + ' GB',
          ramUsage: ((usedMem / totalMem) * 100).toFixed(1) + '%'
        },
        process: {
          pid: process.pid,
          uptime: process.uptime(),
          nodeVersion: process.version,
          memoryUsage: process.memoryUsage()
        },
        aipi: {
          modelVersion: this.modelData?.aipi?.version || '1.0.0',
          totalDocuments: this.modelData?.aipi?.totalDocuments || 0,
          trainedAt: this.modelData?.aipi?.trainedAt,
          supportedLanguages: ['id', 'en']
        },
        timestamp: new Date().toISOString()
      });
    });

    this.app.get('/model', (req, res) => {
      if (!this.modelData) {
        return res.status(404).json({
          error: 'Model data not available',
          code: 'MODEL_NOT_FOUND'
        });
      }

      res.json({
        name: this.modelData.aipi.name,
        version: this.modelData.aipi.version,
        totalDocuments: this.modelData.aipi.totalDocuments,
        trainedAt: this.modelData.aipi.trainedAt,
        intents: this.modelData.intents || [],
        languages: this.modelData.languages || [],
        vectorCount: this.modelData.vectors?.length || 0
      });
    });

    this.app.get('/vectors', async (req, res) => {
      try {
        const vectorExists = await fs.pathExists('models/aipi-vectors.json');
        
        if (!vectorExists) {
          return res.status(404).json({
            error: 'Vector data not found',
            code: 'VECTORS_NOT_FOUND'
          });
        }

        const vectorData = await fs.readJSON('models/aipi-vectors.json');
        res.json(vectorData);

      } catch (error) {
        console.error('Vector error:', error);
        res.status(500).json({
          error: 'Failed to load vectors',
          code: 'VECTOR_ERROR',
          message: error.message
        });
      }
    });

    this.app.use((req, res) => {
      res.status(404).json({
        error: 'Endpoint not found',
        code: 'NOT_FOUND',
        availableEndpoints: [
          'GET /',
          'POST /chat',
          'POST /process',
          'GET /health',
          'GET /stats',
          'GET /model',
          'GET /vectors'
        ]
      });
    });

    this.app.use((error, req, res, next) => {
      console.error('Server error:', error);
      res.status(500).json({
        error: 'Internal server error',
        code: 'SERVER_ERROR',
        message: error.message
      });
    });
  }

  start() {
    this.app.listen(this.port, () => {
      console.log('🎉 aipi Server started successfully!');
      console.log(`🌐 Server running at: http://localhost:${this.port}`);
      console.log('\n📚 Available endpoints:');
      console.log(`  GET  /           - API information`);
      console.log(`  POST /chat       - Chat with aipi`);
      console.log(`  POST /process    - Process text with NLP`);
      console.log(`  GET  /health     - Health check`);
      console.log(`  GET  /stats      - System statistics`);
      console.log(`  GET  /model      - Model information`);
      console.log(`  GET  /vectors    - Vector data`);
      console.log('\n💡 Example usage:');
      console.log(`  curl -X POST http://localhost:${this.port}/chat \\`);
      console.log(`       -H "Content-Type: application/json" \\`);
      console.log(`       -d '{"message":"Halo aipi!"}'`);
      console.log('\n🛑 Press Ctrl+C to stop the server');
    });
  }
}

async function main() {
  console.log('🤖 aipi Deployment Server v1.0.0');
  console.log('═'.repeat(50));
  
  const server = new aipiServer();
  
  try {
    await server.init();
    server.setupMiddleware();
    server.setupRoutes();
    server.start();
    
  } catch (error) {
    console.error('💥 Server startup failed:');
    console.error(error.message);
    process.exit(1);
  }
  
  process.on('SIGINT', () => {
    console.log('\n👋 Shutting down AIPI server...');
    process.exit(0);
  });
  
  process.on('SIGTERM', () => {
    console.log('\n👋 Server terminated gracefully');
    process.exit(0);
  });
}

if (require.main === module) {
  main();
}

module.exports = aipiServer;