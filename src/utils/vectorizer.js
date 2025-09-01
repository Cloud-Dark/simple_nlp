const config = require('../../config/config');

class aipiVectorizer {
  constructor(options = {}) {
    this.config = { ...config.vector, ...options };
  }

  /**
   * Create vector representation from text and intent
   * @param {string} text - Input text
   * @param {string} intent - Intent classification
   * @param {string} language - Language code
   * @returns {Object} Vector representation
   */
  createVector(text, intent, language = 'id') {
    const words = this.tokenize(text);
    const intentParts = intent.split('.');
    
    const vector = {
      // Text-based features
      textLength: text.length,
      wordCount: words.length,
      uniqueWords: [...new Set(words)].length,
      avgWordLength: words.length > 0 ? words.reduce((sum, w) => sum + w.length, 0) / words.length : 0,
      
      // Linguistic features
      hasNumbers: /\d/.test(text),
      hasQuestions: /[?]/.test(text),
      hasExclamation: /[!]/.test(text),
      hasUpperCase: /[A-Z]/.test(text),
      
      // Intent-based features
      intentDepth: intentParts.length,
      intentCategory: intentParts[0] || 'unknown',
      intentSpecific: intentParts[1] || 'general',
      
      // Language features
      language: language,
      isIndonesian: language === 'id',
      isEnglish: language === 'en',
      
      // Word vector representation (simplified embedding)
      wordVector: this.createWordVector(words),
      
      // Character-level features
      charFrequency: this.getCharacterFrequency(text),
      
      // Semantic features
      sentimentIndicators: this.getSentimentIndicators(text, language),
      
      // Metadata
      timestamp: new Date().toISOString(),
      version: config.app.version
    };

    return this.normalizeVector(vector);
  }

  /**
   * Tokenize text into words
   * @param {string} text 
   * @returns {Array} Array of words
   */
  tokenize(text) {
    return text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 0);
  }

  /**
   * Create simplified word vector representation
   * @param {Array} words 
   * @returns {Array} Word vector
   */
  createWordVector(words) {
    const maxLength = this.config.maxWordVectorLength;
    const vector = [];
    
    for (let i = 0; i < maxLength; i++) {
      if (i < words.length) {
        // Simple hash-based encoding
        const word = words[i];
        const hash = this.simpleHash(word);
        vector.push(hash % 1000); // Normalize to 0-999 range
      } else {
        vector.push(0); // Padding
      }
    }
    
    return vector;
  }

  /**
   * Simple hash function for words
   * @param {string} str 
   * @returns {number}
   */
  simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  /**
   * Get character frequency distribution
   * @param {string} text 
   * @returns {Object}
   */
  getCharacterFrequency(text) {
    const freq = {};
    const normalizedText = text.toLowerCase();
    
    for (const char of normalizedText) {
      if (/[a-z]/.test(char)) {
        freq[char] = (freq[char] || 0) + 1;
      }
    }
    
    // Convert to percentage
    const totalChars = Object.values(freq).reduce((sum, count) => sum + count, 0);
    const normalizedFreq = {};
    
    for (const [char, count] of Object.entries(freq)) {
      normalizedFreq[char] = totalChars > 0 ? (count / totalChars) : 0;
    }
    
    return normalizedFreq;
  }

  /**
   * Get sentiment indicators based on language
   * @param {string} text 
   * @param {string} language 
   * @returns {Object}
   */
  getSentimentIndicators(text, language) {
    const lowercaseText = text.toLowerCase();
    
    const indicators = {
      positive: 0,
      negative: 0,
      neutral: 0,
      greeting: 0,
      farewell: 0,
      question: 0,
      thanks: 0
    };

    // Indonesian sentiment words
    const indonesianWords = {
      positive: ['baik', 'senang', 'bagus', 'mantap', 'oke', 'terima kasih', 'makasih'],
      negative: ['buruk', 'jelek', 'maaf', 'tidak', 'salah'],
      greeting: ['halo', 'hai', 'selamat', 'pagi', 'siang', 'malam'],
      farewell: ['dadah', 'bye', 'sampai jumpa', 'selamat tinggal'],
      thanks: ['terima kasih', 'makasih', 'thanks']
    };

    // English sentiment words
    const englishWords = {
      positive: ['good', 'great', 'nice', 'awesome', 'excellent', 'thanks', 'thank you'],
      negative: ['bad', 'terrible', 'sorry', 'wrong', 'no'],
      greeting: ['hello', 'hi', 'hey', 'good morning', 'good evening'],
      farewell: ['goodbye', 'bye', 'see you', 'take care'],
      thanks: ['thank you', 'thanks']
    };

    const words = language === 'id' ? indonesianWords : englishWords;

    // Count indicators
    for (const [category, wordList] of Object.entries(words)) {
      for (const word of wordList) {
        if (lowercaseText.includes(word)) {
          indicators[category]++;
        }
      }
    }

    // Question indicator
    indicators.question = (text.match(/\?/g) || []).length;

    return indicators;
  }

  /**
   * Normalize vector values to prevent extreme values
   * @param {Object} vector 
   * @returns {Object}
   */
  normalizeVector(vector) {
    const normalized = { ...vector };
    
    // Normalize numeric values
    const numericFields = ['textLength', 'wordCount', 'uniqueWords', 'avgWordLength'];
    
    for (const field of numericFields) {
      if (normalized[field] > 1000) {
        normalized[field] = Math.log(normalized[field] + 1); // Log normalization
      }
    }

    return normalized;
  }

  /**
   * Calculate similarity between two vectors
   * @param {Object} vector1 
   * @param {Object} vector2 
   * @returns {number} Similarity score (0-1)
   */
  calculateSimilarity(vector1, vector2) {
    if (!vector1 || !vector2) return 0;

    let similarity = 0;
    let comparisons = 0;

    // Compare numeric features
    const numericFields = ['wordCount', 'uniqueWords', 'avgWordLength', 'intentDepth'];
    
    for (const field of numericFields) {
      if (vector1[field] !== undefined && vector2[field] !== undefined) {
        const diff = Math.abs(vector1[field] - vector2[field]);
        const maxVal = Math.max(vector1[field], vector2[field], 1);
        similarity += (1 - diff / maxVal);
        comparisons++;
      }
    }

    // Compare word vectors
    if (vector1.wordVector && vector2.wordVector) {
      const vec1 = vector1.wordVector;
      const vec2 = vector2.wordVector;
      const minLength = Math.min(vec1.length, vec2.length);
      
      let vectorSimilarity = 0;
      for (let i = 0; i < minLength; i++) {
        const diff = Math.abs(vec1[i] - vec2[i]);
        vectorSimilarity += (1 - diff / 1000); // Normalized by max value
      }
      
      similarity += vectorSimilarity / minLength;
      comparisons++;
    }

    // Compare boolean features
    const booleanFields = ['hasNumbers', 'hasQuestions', 'isIndonesian', 'isEnglish'];
    
    for (const field of booleanFields) {
      if (vector1[field] !== undefined && vector2[field] !== undefined) {
        similarity += (vector1[field] === vector2[field]) ? 1 : 0;
        comparisons++;
      }
    }

    return comparisons > 0 ? similarity / comparisons : 0;
  }

  /**
   * Extract features for machine learning
   * @param {Object} vector 
   * @returns {Array} Feature array
   */
  extractFeatures(vector) {
    const features = [
      vector.textLength || 0,
      vector.wordCount || 0,
      vector.uniqueWords || 0,
      vector.avgWordLength || 0,
      vector.intentDepth || 0,
      vector.hasNumbers ? 1 : 0,
      vector.hasQuestions ? 1 : 0,
      vector.hasExclamation ? 1 : 0,
      vector.isIndonesian ? 1 : 0,
      vector.isEnglish ? 1 : 0,
      ...(vector.wordVector || []),
      vector.sentimentIndicators?.positive || 0,
      vector.sentimentIndicators?.negative || 0,
      vector.sentimentIndicators?.greeting || 0,
      vector.sentimentIndicators?.farewell || 0
    ];

    return features;
  }
}

module.exports = aipiVectorizer;