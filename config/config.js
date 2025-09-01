const config = {
  // Application Configuration
  app: {
    name: 'aipi',
    fullName: 'Advanced Intelligence Training Interface',
    version: '1.0.0',
    description: 'Simple NLP application with vectorization support'
  },

  // Model Configuration
  model: {
    defaultTrainingFile: 'data/example.txt',
    modelOutputPath: 'models/aipi-model.json',
    vectorOutputPath: 'models/aipi-vectors.json',
    supportedLanguages: ['id', 'en'],
    vectorOnly: true, // Focus on vector output for lightweight processing
    confidenceThreshold: 0.5
  },

  // Server Configuration
  server: {
    port: process.env.PORT || 3000,
    cors: {
      enabled: true,
      origins: ['*']
    },
    rateLimit: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100 // limit each IP to 100 requests per windowMs
    }
  },

  // Chat Configuration
  chat: {
    systemStatsUpdateInterval: 30000, // 30 seconds
    debugMode: process.argv.includes('--debug'),
    maxConversationHistory: 50
  },

  // Vector Configuration
  vector: {
    dimensions: {
      wordCount: true,
      uniqueWords: true,
      intentDepth: true,
      avgWordLength: true,
      hasNumbers: true,
      hasQuestions: true,
      wordVector: true
    },
    maxWordVectorLength: 10,
    encoding: 'utf8'
  },

  // Training Configuration
  training: {
    autoSave: false,
    exportFullModel: true,
    exportVectorOnly: true,
    batchSize: 100,
    validationSplit: 0.2
  },

  // Paths Configuration
  paths: {
    data: 'data',
    models: 'models',
    src: 'src',
    config: 'config',
    logs: 'logs'
  },

  // Logging Configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: {
      enabled: false,
      path: 'logs/aipi.log'
    },
    console: {
      enabled: true,
      colorize: true
    }
  }
};

module.exports = config;