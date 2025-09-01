const { containerBootstrap } = require('@nlpjs/core');
const { Nlp } = require('@nlpjs/nlp');
const { LangEn } = require('@nlpjs/lang-en-min');
const { LangId } = require('@nlpjs/lang-id');
const fs = require('fs-extra');
const path = require('path');
const config = require('../config/config');
const aipiVectorizer = require('./utils/vectorizer');
const DocumentParser = require('./utils/documentParser');

class aipiTrainer {
  constructor() {
    this.nlp = null;
    this.vectorizer = new aipiVectorizer();
    this.documentParser = new DocumentParser();
    this.vectorData = {
      vectors: [],
      documents: [],
      intents: [],
      responses: []
    };
  }

  async init() {
    console.log('🚀 Initializing aipi NLP Training System...');
    
    const container = await containerBootstrap();
    container.use(Nlp);
    container.use(LangEn);
    container.use(LangId);
    
    this.nlp = container.get('nlp');
    this.nlp.settings.autoSave = false;
    this.nlp.addLanguage('id');
    this.nlp.addLanguage('en');
    
    console.log('✅ NLP System initialized successfully!');
  }

  async loadTrainingData(input = 'example.txt') {
    console.log(`📖 Loading training data from: ${input}`);
    
    try {
      let trainingData = [];
      
      // Cek apakah input adalah nama file atau folder
      const inputPath = input.startsWith('data/') ? input : `data/${input}`;
      
      if (await fs.pathExists(inputPath)) {
        const stats = await fs.stat(inputPath);
        
        if (stats.isDirectory()) {
          // Parse semua file dalam folder
          console.log('📂 Parsing all supported files in directory...');
          trainingData = await this.documentParser.parseAllFiles(inputPath);
        } else {
          // Parse single file
          trainingData = await this.documentParser.parseDocument(inputPath);
        }
      } else {
        // Fallback ke parsing folder data/
        if (input === 'example.txt' || input === '') {
          console.log('📂 No specific file found, parsing all files in data/ folder...');
          trainingData = await this.documentParser.parseAllFiles('data');
        } else {
          console.log('📂 Parsing all files in data/ folder...');
          trainingData = await this.documentParser.parseAllFiles('data');
        }
      }
      
      if (trainingData.length === 0) {
        console.log('⚠️ No training data found in any supported files.');
        return 0;
      }
      
      // Add data to NLP model
      let documentCount = 0;
      
      for (const item of trainingData) {
        if (item.utterance && item.intent) {
          this.nlp.addDocument(item.language || 'id', item.utterance, item.intent);
          
          if (item.response) {
            this.nlp.addAnswer(item.language || 'id', item.intent, item.response);
          }
          
          this.vectorData.documents.push({
            language: item.language || 'id',
            utterance: item.utterance,
            intent: item.intent,
            response: item.response,
            id: documentCount,
            source: item.source || 'unknown'
          });
          
          documentCount++;
        }
      }
      
      console.log(`✅ Loaded ${documentCount} training examples from ${trainingData.length} parsed entries`);
      return documentCount;
      
    } catch (error) {
      console.error('❌ Error loading training data:', error.message);
      throw error;
    }
  }

  async train() {
    console.log('🧠 Starting aipi training process...');
    const startTime = Date.now();
    
    try {
      await this.nlp.train();
      
      const endTime = Date.now();
      const trainingTime = endTime - startTime;
      
      console.log(`✅ Training completed in ${trainingTime}ms`);
      
      this.extractVectors();
      
      return true;
    } catch (error) {
      console.error('❌ Training failed:', error.message);
      throw error;
    }
  }

  extractVectors() {
    console.log('📊 Extracting vectors from trained model (vector-only mode)...');
    
    try {
      for (const doc of this.vectorData.documents) {
        // Get NLP result for confidence
        const result = this.nlp.nluManager.process(doc.language, doc.utterance);
        
        // Create comprehensive vector using aipiVectorizer
        const comprehensiveVector = this.vectorizer.createVector(
          doc.utterance, 
          doc.intent, 
          doc.language
        );
        
        this.vectorData.vectors.push({
          id: doc.id,
          utterance: doc.utterance,
          intent: doc.intent,
          language: doc.language,
          confidence: result.score || 0,
          classifications: result.classifications || [],
          vector: comprehensiveVector,
          features: this.vectorizer.extractFeatures(comprehensiveVector)
        });
      }
      
      console.log(`✅ Extracted ${this.vectorData.vectors.length} comprehensive document vectors`);
      console.log(`📊 Vector features: ${Object.keys(this.vectorData.vectors[0]?.vector || {}).length} dimensions`);
      
    } catch (error) {
      console.warn('⚠️ Using fallback vector extraction:', error.message);
      
      this.vectorData.vectors = this.vectorData.documents.map(doc => ({
        id: doc.id,
        utterance: doc.utterance,
        intent: doc.intent,
        language: doc.language,
        vector: this.vectorizer.createVector(doc.utterance, doc.intent, doc.language),
        features: []
      }));
    }
  }


  async saveModel() {
    console.log('💾 Saving trained model and vectors...');
    
    try {
      await fs.ensureDir('models');
      
      const vectorOnlyData = {
        aipi: {
          name: config.app.fullName,
          version: config.app.version,
          trainedAt: new Date().toISOString(),
          totalDocuments: this.vectorData.documents.length,
          vectorizerVersion: config.app.version,
          supportedLanguages: config.model.supportedLanguages
        },
        vectors: this.vectorData.vectors,
        intents: [...new Set(this.vectorData.documents.map(d => d.intent))],
        languages: config.model.supportedLanguages,
        metadata: {
          vectorDimensions: Object.keys(this.vectorData.vectors[0]?.vector || {}).length,
          featureCount: this.vectorData.vectors[0]?.features?.length || 0,
          confidenceThreshold: config.model.confidenceThreshold,
          vectorOnly: config.model.vectorOnly
        }
      };
      
      const fullModelData = {
        ...vectorOnlyData,
        nlpModel: this.nlp.export(),
        documents: this.vectorData.documents
      };
      
      await fs.writeJSON('models/aipi-model.json', fullModelData, { spaces: 2 });
      
      await fs.writeJSON('models/aipi-vectors.json', vectorOnlyData, { spaces: 2 });
      
      console.log('✅ Full model saved to: models/aipi-model.json');
      console.log('✅ Vector-only data saved to: models/aipi-vectors.json');
      
      const stats = await fs.stat('models/aipi-model.json');
      const vectorStats = await fs.stat('models/aipi-vectors.json');
      
      console.log(`📊 Model size: ${(stats.size / 1024).toFixed(2)} KB`);
      console.log(`📊 Vector size: ${(vectorStats.size / 1024).toFixed(2)} KB`);
      
    } catch (error) {
      console.error('❌ Error saving model:', error.message);
      throw error;
    }
  }

  displayTrainingStats() {
    const intentCounts = this.vectorData.documents.reduce((acc, doc) => {
      acc[doc.intent] = (acc[doc.intent] || 0) + 1;
      return acc;
    }, {});
    
    const langCounts = this.vectorData.documents.reduce((acc, doc) => {
      acc[doc.language] = (acc[doc.language] || 0) + 1;
      return acc;
    }, {});
    
    console.log('\n📈 Training Statistics:');
    console.log('─'.repeat(40));
    console.log(`Total Documents: ${this.vectorData.documents.length}`);
    console.log(`Total Intents: ${Object.keys(intentCounts).length}`);
    console.log(`Languages: ${Object.keys(langCounts).join(', ')}`);
    
    console.log('\n🏷️ Intent Distribution:');
    Object.entries(intentCounts).forEach(([intent, count]) => {
      console.log(`  ${intent}: ${count} examples`);
    });
    
    console.log('\n🌐 Language Distribution:');
    Object.entries(langCounts).forEach(([lang, count]) => {
      console.log(`  ${lang}: ${count} examples`);
    });
    
    console.log('─'.repeat(40));
  }
}

async function main() {
  console.log('🤖 aipi Training System v1.0.0');
  console.log('═'.repeat(50));
  
  const trainer = new aipiTrainer();
  
  try {
    await trainer.init();
    
    const trainingFile = process.argv[2] || config.model.defaultTrainingFile.replace('data/', '');
    const documentCount = await trainer.loadTrainingData(trainingFile);
    
    if (documentCount === 0) {
      console.log('⚠️ No training data found. Please check your training file.');
      return;
    }
    
    await trainer.train();
    await trainer.saveModel();
    
    trainer.displayTrainingStats();
    
    console.log('\n🎉 aipi training completed successfully!');
    console.log('You can now run: npm run chat');
    
  } catch (error) {
    console.error('\n💥 Training failed:');
    console.error(error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = aipiTrainer;