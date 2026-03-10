import { Router, Request, Response } from 'express';
import { documentCache } from './upload';
import { getPlaybookById } from '../services/playbookService';
import { analyzeAllClauses } from '../services/claudeService';
import { AnalysisReport, ClauseAnalysisResult, ProgressEvent } from '../types';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

router.post('/', async (req: Request, res: Response) => {
  const { documentId, playbookId } = req.body as { documentId: string; playbookId: string };

  if (!documentId || !playbookId) {
    res.status(400).json({ error: 'documentId and playbookId are required' });
    return;
  }

  const doc = documentCache.get(documentId);
  if (!doc) {
    res.status(404).json({ error: 'Document not found. Please re-upload the document.' });
    return;
  }

  const playbook = getPlaybookById(playbookId);
  if (!playbook) {
    res.status(404).json({ error: 'Playbook not found' });
    return;
  }

  if (playbook.clauses.length === 0) {
    res.status(400).json({ error: 'Playbook has no clauses to analyze' });
    return;
  }

  // Set up SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const sendEvent = (event: ProgressEvent) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  // Keep-alive ping
  const ping = setInterval(() => {
    res.write(': ping\n\n');
  }, 15000);

  try {
    const totalClauses = playbook.clauses.length;

    const clauseResults = await analyzeAllClauses(
      playbook.clauses,
      doc.chunks,
      (completed, currentClause) => {
        sendEvent({
          type: 'progress',
          progress: Math.round((completed / totalClauses) * 100),
          currentClause,
        });
      }
    );

    // Build report
    const matched = clauseResults.filter((r) => r.result === 'matched').length;
    const failed = clauseResults.filter((r) => r.result === 'failed').length;
    const partial = clauseResults.filter((r) => r.result === 'partial').length;

    // Score: matched = 100%, partial = 50%, failed = 0%
    const score = Math.round(((matched * 1 + partial * 0.5) / totalClauses) * 100);

    // Sort: critical first, then major, then minor; within group: failed first
    const severityOrder = { critical: 0, major: 1, minor: 2 };
    const resultOrder = { failed: 0, partial: 1, matched: 2 };

    const sortedClauses = [...clauseResults].sort((a, b) => {
      const sevDiff = severityOrder[a.severity] - severityOrder[b.severity];
      if (sevDiff !== 0) return sevDiff;
      return resultOrder[a.result] - resultOrder[b.result];
    });

    const report: AnalysisReport = {
      id: uuidv4(),
      fileName: doc.fileName,
      playbookId,
      playbookName: playbook.name,
      analyzedAt: new Date().toISOString(),
      totalClauses,
      matched,
      failed,
      partial,
      score,
      clauses: sortedClauses,
    };

    sendEvent({ type: 'complete', progress: 100, report });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Analysis failed';
    sendEvent({ type: 'error', progress: 0, error: message });
  } finally {
    clearInterval(ping);
    res.end();
  }
});

export default router;
