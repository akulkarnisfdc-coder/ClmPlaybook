import { Router, Request, Response } from 'express';
import multer from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import { parseDocument } from '../services/documentParser';
import { UploadResponse, ParsedDocument } from '../types';

const router = Router();

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// In-memory document cache (documentId → ParsedDocument)
export const documentCache = new Map<string, ParsedDocument>();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ['.pdf', '.docx', '.doc', '.txt'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`File type not supported. Allowed: ${allowed.join(', ')}`));
    }
  },
});

router.post('/', upload.single('file'), async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }

  try {
    const doc = await parseDocument(req.file.path, req.file.originalname);

    // Cache the parsed document
    documentCache.set(doc.id, doc);

    // Clean up uploaded file
    fs.unlink(req.file.path, () => {});

    const response: UploadResponse = {
      documentId: doc.id,
      fileName: doc.fileName,
      totalChunks: doc.chunks.length,
      estimatedPages: doc.totalPages,
      fileSizeBytes: doc.fileSizeBytes,
    };

    res.json(response);
  } catch (error) {
    // Clean up on error
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, () => {});
    }
    const message = error instanceof Error ? error.message : 'Failed to parse document';
    res.status(422).json({ error: message });
  }
});

export default router;
