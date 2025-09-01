# aipi - Advanced Intelligence Training Interface

aipi (Advanced Intelligence Training Interface) adalah aplikasi NLP sederhana yang dibangun menggunakan nlp.js dengan dukungan vectorization yang lebih advanced dan optimized untuk bahasa Indonesia serta Inggris.

## 🚀 Features

- **Advanced Vectorization**: Hasil training berupa comprehensive vector dengan 20+ dimensi features
- **Vector-Only Mode**: Fokus pada output vector untuk processing lightweight dan efisien
- **Multi-language**: Mendukung Bahasa Indonesia dan Inggris dengan sentiment analysis
- **Organized Structure**: Folder structure yang rapi dan modular
- **CLI Chat Interface**: Interface chat dengan system monitoring real-time
- **REST API**: Express.js server dengan comprehensive endpoints
- **Configuration Management**: Centralized config untuk easy customization
- **Feature-Rich Vectors**: Word vectors, sentiment indicators, linguistic features

## 📦 Installation

```bash
# Clone atau download project ini
npm install

# Dependencies akan otomatis terinstall berdasarkan package.json
```

## 🏃‍♂️ Quick Start

### 1. Training Model

```bash
npm run train
```

Script ini akan:
- Membaca data training dari `data/example.txt`
- Melatih model NLP dengan advanced vectorization
- Menyimpan full model ke `models/aipi-model.json`
- Menyimpan vector-only data ke `models/aipi-vectors.json`

### 2. Chat Interface

```bash
# GUI-style TUI interface (recommended)
npm run chat

# Simple CLI interface  
npm run chat-simple

# Development mode dengan debug
npm run dev
```

**GUI-Style Features v2.0:**
- **Natural Typing**: Langsung ketik tanpa perlu navigasi cursor
- **Left Panel**: Chat interface (user ↔ aipi conversation)
- **Right Panel**: System logs & analytics (raw response, system stats)
- **Top Bar**: Real-time performance metrics (tokens, speed, confidence)
- **Bottom Bar**: Quick controls dan shortcuts
- **Smart Input**: Auto-detect language, confidence scoring
- **Keyboard Shortcuts**: Ctrl+C (quit), F1 (help), F2 (clear)
- **Real-time Updates**: Live stats setiap 2 detik

### 3. Deploy API Server

```bash
npm run deploy
# atau
npm start
```

Menjalankan Express.js server dengan REST API endpoints.

## 📝 Data Training Format

File `data/example.txt` menggunakan format:
```
bahasa|input_text|intent|response

Contoh:
id|Halo aipi|salam.halo|Halo! Ada yang bisa saya bantu?
en|Hello aipi|greetings.hello|Hello! How can I help you today?
id|Siapa kamu|identitas.aipi|Saya aipi, Advanced Intelligence Training Interface!
```

**Format penjelasan:**
- `bahasa`: Kode bahasa (`id` untuk Indonesia, `en` untuk English)
- `input_text`: Teks input untuk training
- `intent`: Intent/kategori untuk input tersebut (format: category.specific)
- `response`: Response yang akan diberikan oleh aipi

## 🔧 API Endpoints

Server berjalan di `http://localhost:3000` dengan endpoints:

### GET /
Informasi API dan dokumentasi

### POST /chat
Chat dengan aipi
```bash
curl -X POST http://localhost:3000/chat \
     -H "Content-Type: application/json" \
     -d '{"message":"Halo aipi!", "language":"auto"}'
```

**Response:**
```json
{
  "input": "Halo aipi!",
  "response": "Halo! Ada yang bisa saya bantu?",
  "intent": "salam.halo",
  "confidence": 0.98,
  "language": "id",
  "entities": [],
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### GET /vectors
**Vector-only data untuk aplikasi ML:**
```json
{
  "aipi": {
    "name": "Advanced Intelligence Training Interface",
    "totalDocuments": 38,
    "vectorizerVersion": "1.0.0"
  },
  "vectors": [
    {
      "id": 0,
      "utterance": "Halo aipi",
      "intent": "salam.halo",
      "vector": {
        "textLength": 9,
        "wordCount": 2,
        "sentimentIndicators": {...},
        "wordVector": [...]
      },
      "features": [9, 2, 2, 4.5, ...]
    }
  ],
  "metadata": {
    "vectorDimensions": 25,
    "featureCount": 20,
    "vectorOnly": true
  }
}
```

### Other Endpoints
- `POST /process` - Process teks dengan NLP
- `GET /health` - Health check
- `GET /stats` - System & model statistics
- `GET /model` - Model information

## 🎯 Advanced Vector Features

aipi menggunakan comprehensive vectorization dengan 20+ features:

### Text-Based Features
- Text length, word count, unique words
- Average word length
- Character frequency distribution

### Linguistic Features
- Numbers, questions, exclamations detection
- Case sensitivity analysis
- Tokenization and normalization

### Intent-Based Features
- Intent depth analysis
- Category classification
- Intent hierarchy mapping

### Sentiment Analysis
- Language-specific sentiment words
- Positive/negative indicators
- Greeting, farewell, thanks detection

### Word Vector Representation
- Simplified embedding dengan hash-based encoding
- Normalized word vectors (0-999 range)
- Padding untuk consistent vector length

## 📊 Project Structure

```
aipi-nlp/
├── package.json              # Dependencies dan scripts
├── README.md                # Documentation
├── data/                    # Training data
│   └── example.txt          # Sample training data
├── src/                     # Source code
│   ├── train.js             # Training script dengan advanced vectorization
│   ├── chat-gui-v2.js       # GUI-style TUI chat interface v2.0 (main)
│   ├── chat-gui.js          # GUI-style TUI chat interface v1.0 (legacy)
│   ├── chat.js              # Simple CLI chat interface (fallback)
│   ├── server.js            # Express.js API server
│   ├── index.js             # Entry point dan module exports
│   └── utils/               # Utilities
│       └── vectorizer.js    # Advanced vectorization class
├── config/                  # Configuration
│   └── config.js            # Centralized configuration
└── models/                  # Generated model files
    ├── aipi-model.json      # Complete NLP model
    └── aipi-vectors.json    # Vector-only data (lightweight)
```

## 🛠️ Configuration

Edit `config/config.js` untuk customization:

```javascript
const config = {
  app: {
    name: 'aipi',
    version: '1.0.0'
  },
  model: {
    vectorOnly: true,           // Focus on vector output
    confidenceThreshold: 0.5,   // Minimum confidence
    supportedLanguages: ['id', 'en']
  },
  server: {
    port: 3000
  }
  // ... more options
};
```

## 🎯 Usage Examples

### Training dengan Data Custom
```bash
# Edit data/example.txt, lalu:
npm run train

# Training dengan file lain:
node src/train.js my-data.txt
```

### Menggunakan Vector Data
```javascript
const vectorData = require('./models/aipi-vectors.json');

// Akses vectors
const vectors = vectorData.vectors;
const features = vectors[0].features; // Feature array untuk ML

// Similarity calculation
const similarity = vectorizer.calculateSimilarity(vector1, vector2);
```

### Custom Vectorizer
```javascript
const aipiVectorizer = require('./src/utils/vectorizer');

const vectorizer = new aipiVectorizer();
const vector = vectorizer.createVector('Halo dunia', 'greeting.hello', 'id');
const features = vectorizer.extractFeatures(vector);
```

## 🔬 Advanced Features

### GUI-Style Terminal Interface v2.0
Interface seperti desktop app tapi di terminal dengan input yang natural:
- **Intuitive Layout**: Chat (kiri), Logs (kanan), Stats (atas), Controls (bawah)
- **Natural Typing**: Langsung ketik apapun, otomatis masuk ke chat
- **Real-time Analytics**: Token counting, confidence tracking, processing speed
- **Smart Input Handling**: Auto-detect bahasa, backspace support
- **Color-coded Interface**: User (blue), AIPI (green), System (yellow), Confidence levels
- **Live System Monitoring**: RAM usage, CPU stats, platform info
- **Keyboard Shortcuts**: Ctrl+C (quit), F1 (help), F2 (clear), Enter (send)

### Vector Similarity
Hitung similarity antar vectors untuk:
- Recommendation systems
- Clustering analysis  
- Duplicate detection

### Feature Extraction
Extract numerical features untuk:
- Machine Learning pipelines
- Statistical analysis
- Custom NLP processing

### Language Detection
Auto-detect language berdasarkan:
- Character patterns
- Word patterns
- Linguistic features

### Performance Monitoring
Real-time tracking:
- Token usage (input/output)
- Processing speed (tokens/second)
- Conversation analytics
- System resource usage

## 🤝 Contributing

1. Fork project ini
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open Pull Request

## 📄 License

MIT License - lihat LICENSE file untuk detail.

## 🙋‍♂️ Support

Untuk pertanyaan atau issue:
1. Baca dokumentasi lengkap di README
2. Check kode di folder `src/` untuk understanding
3. Create issue di GitHub repository

---

**Made with ❤️ using nlp.js and advanced vectorization**

*aipi v1.0.0 - Advanced Intelligence Training Interface for Indonesian and English*