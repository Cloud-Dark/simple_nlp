const fs = require('fs-extra');
const path = require('path');
const pdf = require('pdf-parse');
const mammoth = require('mammoth');
const XLSX = require('xlsx');
const { parse } = require('node-html-parser');

class DocumentParser {
  constructor() {
    this.supportedExtensions = ['.txt', '.pdf', '.docx', '.doc', '.xlsx', '.xls', '.html', '.htm', '.json', '.csv'];
  }

  /**
   * Parse dokumen dan konversi ke format training data
   * @param {string} filePath - Path ke file dokumen
   * @param {object} options - Opsi parsing (format, separator, dll)
   * @returns {Array} Array berisi training data dalam format {language, utterance, intent, response}
   */
  async parseDocument(filePath, options = {}) {
    const extension = path.extname(filePath).toLowerCase();
    const fileName = path.basename(filePath, extension);
    
    console.log(`📄 Parsing document: ${fileName}${extension}`);
    
    if (!this.supportedExtensions.includes(extension)) {
      throw new Error(`Unsupported file format: ${extension}`);
    }

    switch (extension) {
      case '.txt':
        return await this.parseTxt(filePath, options);
      case '.pdf':
        return await this.parsePdf(filePath, options);
      case '.docx':
      case '.doc':
        return await this.parseWord(filePath, options);
      case '.xlsx':
      case '.xls':
        return await this.parseExcel(filePath, options);
      case '.html':
      case '.htm':
        return await this.parseHtml(filePath, options);
      case '.json':
        return await this.parseJson(filePath, options);
      case '.csv':
        return await this.parseCsv(filePath, options);
      default:
        throw new Error(`Parser not implemented for: ${extension}`);
    }
  }

  /**
   * Parse file .txt (format asli)
   */
  async parseTxt(filePath, options = {}) {
    const data = await fs.readFile(filePath, 'utf8');
    const separator = options.separator || '|';
    const lines = data.split('\n').filter(line => line.trim() !== '');
    
    const result = [];
    
    for (const line of lines) {
      const parts = line.split(separator);
      if (parts.length >= 3) {
        result.push({
          language: parts[0].trim(),
          utterance: parts[1].trim(),
          intent: parts[2].trim(),
          response: parts[3] ? parts[3].trim() : null
        });
      }
    }
    
    return result;
  }

  /**
   * Parse file PDF
   */
  async parsePdf(filePath, options = {}) {
    const dataBuffer = await fs.readFile(filePath);
    const data = await pdf(dataBuffer);
    
    const text = data.text;
    const defaultLanguage = options.defaultLanguage || 'id';
    const defaultIntent = options.defaultIntent || `document.${path.basename(filePath, '.pdf')}`;
    
    // Split teks menjadi paragraf atau kalimat
    const sentences = this.extractSentences(text);
    const result = [];
    
    sentences.forEach((sentence, index) => {
      if (sentence.trim().length > 10) { // Skip kalimat terlalu pendek
        const intent = `${defaultIntent}.section_${Math.floor(index / 10) + 1}`;
        result.push({
          language: defaultLanguage,
          utterance: sentence.trim(),
          intent: intent,
          response: `Berdasarkan dokumen: ${sentence.trim()}`
        });
      }
    });
    
    return result;
  }

  /**
   * Parse file Word (.docx)
   */
  async parseWord(filePath, options = {}) {
    const result = await mammoth.extractRawText({ path: filePath });
    const text = result.value;
    
    const defaultLanguage = options.defaultLanguage || 'id';
    const defaultIntent = options.defaultIntent || `document.${path.basename(filePath, path.extname(filePath))}`;
    
    const sentences = this.extractSentences(text);
    const resultData = [];
    
    sentences.forEach((sentence, index) => {
      if (sentence.trim().length > 10) {
        const intent = `${defaultIntent}.section_${Math.floor(index / 10) + 1}`;
        resultData.push({
          language: defaultLanguage,
          utterance: sentence.trim(),
          intent: intent,
          response: `Dari dokumen Word: ${sentence.trim()}`
        });
      }
    });
    
    return resultData;
  }

  /**
   * Parse file Excel
   */
  async parseExcel(filePath, options = {}) {
    const workbook = XLSX.readFile(filePath);
    const sheetName = options.sheetName || workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    
    const result = [];
    const headers = data[0] || [];
    
    // Cari kolom berdasarkan header
    const langCol = this.findColumn(headers, ['language', 'lang', 'bahasa']);
    const utteranceCol = this.findColumn(headers, ['utterance', 'question', 'input', 'pertanyaan', 'teks']);
    const intentCol = this.findColumn(headers, ['intent', 'category', 'kategori']);
    const responseCol = this.findColumn(headers, ['response', 'answer', 'jawaban', 'output']);
    
    // Skip header row
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (row && row.length > 0) {
        result.push({
          language: row[langCol] || options.defaultLanguage || 'id',
          utterance: row[utteranceCol] || '',
          intent: row[intentCol] || `excel.row_${i}`,
          response: row[responseCol] || null
        });
      }
    }
    
    return result.filter(item => item.utterance.trim());
  }

  /**
   * Parse file HTML
   */
  async parseHtml(filePath, options = {}) {
    const data = await fs.readFile(filePath, 'utf8');
    const root = parse(data);
    
    const defaultLanguage = options.defaultLanguage || 'id';
    const defaultIntent = options.defaultIntent || `html.${path.basename(filePath, path.extname(filePath))}`;
    
    // Ambil teks dari elemen tertentu
    const textElements = root.querySelectorAll('p, h1, h2, h3, h4, h5, h6, div');
    const result = [];
    
    textElements.forEach((element, index) => {
      const text = element.text.trim();
      if (text.length > 10) {
        result.push({
          language: defaultLanguage,
          utterance: text,
          intent: `${defaultIntent}.element_${index + 1}`,
          response: `Dari halaman web: ${text}`
        });
      }
    });
    
    return result;
  }

  /**
   * Parse file JSON
   */
  async parseJson(filePath, options = {}) {
    const data = await fs.readJSON(filePath);
    const result = [];
    
    if (Array.isArray(data)) {
      // Format array langsung
      data.forEach(item => {
        if (typeof item === 'object' && item.utterance) {
          result.push({
            language: item.language || options.defaultLanguage || 'id',
            utterance: item.utterance,
            intent: item.intent || 'json.unknown',
            response: item.response || null
          });
        }
      });
    } else if (typeof data === 'object') {
      // Format object dengan key sebagai intent
      Object.entries(data).forEach(([intent, items]) => {
        if (Array.isArray(items)) {
          items.forEach(item => {
            if (typeof item === 'string') {
              result.push({
                language: options.defaultLanguage || 'id',
                utterance: item,
                intent: intent,
                response: null
              });
            } else if (typeof item === 'object') {
              result.push({
                language: item.language || options.defaultLanguage || 'id',
                utterance: item.utterance || item.text || '',
                intent: intent,
                response: item.response || item.answer || null
              });
            }
          });
        }
      });
    }
    
    return result;
  }

  /**
   * Parse file CSV
   */
  async parseCsv(filePath, options = {}) {
    const data = await fs.readFile(filePath, 'utf8');
    const separator = options.separator || ',';
    const lines = data.split('\n').filter(line => line.trim() !== '');
    
    const result = [];
    const headers = lines[0].split(separator);
    
    // Cari kolom berdasarkan header
    const langCol = this.findColumn(headers, ['language', 'lang', 'bahasa']);
    const utteranceCol = this.findColumn(headers, ['utterance', 'question', 'input', 'pertanyaan', 'teks']);
    const intentCol = this.findColumn(headers, ['intent', 'category', 'kategori']);
    const responseCol = this.findColumn(headers, ['response', 'answer', 'jawaban', 'output']);
    
    // Skip header row
    for (let i = 1; i < lines.length; i++) {
      const row = lines[i].split(separator);
      if (row && row.length > 0) {
        result.push({
          language: row[langCol] || options.defaultLanguage || 'id',
          utterance: row[utteranceCol] || '',
          intent: row[intentCol] || `csv.row_${i}`,
          response: row[responseCol] || null
        });
      }
    }
    
    return result.filter(item => item.utterance.trim());
  }

  /**
   * Extract kalimat dari teks
   */
  extractSentences(text) {
    return text
      .split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 0);
  }

  /**
   * Cari kolom berdasarkan nama header
   */
  findColumn(headers, possibleNames) {
    for (let i = 0; i < headers.length; i++) {
      const header = headers[i].toLowerCase().trim();
      if (possibleNames.some(name => header.includes(name))) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Get daftar file yang didukung di folder data
   */
  async getSupportedFiles(dataDir = 'data') {
    if (!await fs.pathExists(dataDir)) {
      return [];
    }
    
    const files = await fs.readdir(dataDir);
    return files.filter(file => {
      const ext = path.extname(file).toLowerCase();
      return this.supportedExtensions.includes(ext);
    });
  }

  /**
   * Auto-detect format file dan parse semua file di folder data
   */
  async parseAllFiles(dataDir = 'data', options = {}) {
    const supportedFiles = await this.getSupportedFiles(dataDir);
    const allData = [];
    
    console.log(`📂 Found ${supportedFiles.length} supported files in ${dataDir}/`);
    
    for (const file of supportedFiles) {
      try {
        const filePath = path.join(dataDir, file);
        const fileData = await this.parseDocument(filePath, options);
        
        console.log(`✅ Parsed ${file}: ${fileData.length} entries`);
        allData.push(...fileData);
        
      } catch (error) {
        console.error(`❌ Error parsing ${file}:`, error.message);
      }
    }
    
    return allData;
  }
}

module.exports = DocumentParser;