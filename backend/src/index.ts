import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import uploadRouter from './routes/upload';
import analyzeRouter from './routes/analyze';
import playbooksRouter from './routes/playbooks';
import salesforceRouter from './routes/salesforce';
import geminiRouter from './routes/gemini';

const app = express();
const PORT = process.env.PORT || 3001;

const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:5173',
  process.env.ADDIN_URL || 'https://localhost:3002',
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g. curl, mobile apps)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    hasApiKey: !!process.env.GEMINI_API_KEY,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/upload', uploadRouter);
app.use('/api/analyze', analyzeRouter);
app.use('/api/playbooks', playbooksRouter);
app.use('/api/sf', salesforceRouter);
app.use('/api/gemini', geminiRouter);

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Error]', err.message);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`\n🚀 CLM Playbook API running at http://localhost:${PORT}`);
  console.log(`   Gemini AI: ${process.env.GEMINI_API_KEY ? '✅ configured' : '❌ MISSING - set GEMINI_API_KEY in backend/.env'}`);
  console.log(`   Salesforce: SF_CLIENT_ID ${process.env.SF_CLIENT_ID ? '✅ configured' : '⚠️  not set (Word add-in login will fail)'}`);
  console.log(`   Docs: http://localhost:${PORT}/api/health\n`);
});

export default app;
