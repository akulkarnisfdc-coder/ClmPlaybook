import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';
import { v4 as uuidv4 } from 'uuid';
import { chunkText } from './chunkingService';
import { ParsedDocument } from '../types';
import * as fs from 'fs';
import * as path from 'path';

export async function parseDocument(filePath: string, fileName: string): Promise<ParsedDocument> {
  const startTime = Date.now();
  const stat = fs.statSync(filePath);
  const ext = path.extname(fileName).toLowerCase();

  let rawText = '';
  let totalPages = 0;

  if (ext === '.docx' || ext === '.doc') {
    const result = await mammoth.extractRawText({ path: filePath });
    rawText = result.value;
    totalPages = Math.ceil(rawText.length / 2500); // estimate
  } else if (ext === '.pdf') {
    const buffer = fs.readFileSync(filePath);
    const data = await pdfParse(buffer, {
      // Disable rendering to handle large files better
      max: 0,
    });
    rawText = data.text;
    totalPages = data.numpages || Math.ceil(rawText.length / 2500);
  } else if (ext === '.txt') {
    rawText = fs.readFileSync(filePath, 'utf-8');
    totalPages = Math.ceil(rawText.length / 2500);
  } else {
    throw new Error(`Unsupported file type: ${ext}. Supported: .pdf, .docx, .doc, .txt`);
  }

  if (!rawText || rawText.trim().length < 50) {
    throw new Error('Could not extract text from document. The file may be scanned/image-based or empty.');
  }

  const chunks = chunkText(rawText);

  return {
    id: uuidv4(),
    rawText,
    chunks,
    totalPages,
    fileName,
    fileSizeBytes: stat.size,
    parseTimeMs: Date.now() - startTime,
  };
}
