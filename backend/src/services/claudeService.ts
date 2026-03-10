import Anthropic from '@anthropic-ai/sdk';
import { ClauseAnalysisResult, DocumentChunk, PlaybookClause } from '../types';
import { getRelevantChunks } from './chunkingService';

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY environment variable is not set');
    }
    client = new Anthropic({ apiKey });
  }
  return client;
}

interface ClaudeRawResult {
  result: 'matched' | 'failed' | 'partial';
  confidence: number;
  explanation: string;
  relevantText: string;
}

export async function analyzeClause(
  clause: PlaybookClause,
  chunks: DocumentChunk[]
): Promise<ClauseAnalysisResult> {
  const relevantChunks = getRelevantChunks(chunks, clause.keywords, 8);
  const contractExcerpt = relevantChunks.map((c) => c.text).join('\n\n---\n\n');

  const prompt = `You are an expert contract analyst specializing in legal compliance. Your task is to determine whether a contract satisfies a specific clause requirement.

CLAUSE NAME: ${clause.name}

REQUIREMENT: ${clause.requirementText}

CONTRACT TEXT (relevant excerpts):
${contractExcerpt}

Analyze carefully whether the contract text satisfies this requirement. Consider:
- Explicit mentions of the requirement
- Implied satisfaction through related language
- Partial compliance (some but not all aspects addressed)
- Complete absence of relevant provisions

Respond with ONLY a valid JSON object in this exact format (no markdown, no extra text):
{
  "result": "matched",
  "confidence": 85,
  "explanation": "Brief explanation of your finding in 1-2 sentences",
  "relevantText": "The exact quote from the contract that is most relevant, or empty string if none found"
}

Where "result" must be exactly one of: "matched" (requirement fully satisfied), "partial" (requirement partially addressed), "failed" (requirement not met or absent).`;

  try {
    const anthropic = getClient();
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }],
    });

    const content = message.content[0];
    if (content.type !== 'text') throw new Error('Unexpected response type');

    let raw: ClaudeRawResult;
    try {
      // Strip markdown code blocks if present
      const cleaned = content.text.replace(/```json\n?|\n?```/g, '').trim();
      raw = JSON.parse(cleaned);
    } catch {
      throw new Error(`Failed to parse Claude response: ${content.text.substring(0, 200)}`);
    }

    // Validate result value
    const validResults = ['matched', 'failed', 'partial'];
    if (!validResults.includes(raw.result)) {
      raw.result = 'failed';
    }

    return {
      clauseId: clause.id,
      clauseName: clause.name,
      result: raw.result,
      confidence: Math.min(100, Math.max(0, Math.round(raw.confidence || 50))),
      explanation: raw.explanation || 'No explanation provided',
      relevantText: raw.relevantText || '',
      fallbackText: clause.fallbackText,
      severity: clause.severity,
      category: clause.category,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return {
      clauseId: clause.id,
      clauseName: clause.name,
      result: 'failed',
      confidence: 0,
      explanation: `Analysis error: ${message}`,
      relevantText: '',
      fallbackText: clause.fallbackText,
      severity: clause.severity,
      category: clause.category,
    };
  }
}

export async function analyzeAllClauses(
  clauses: PlaybookClause[],
  chunks: DocumentChunk[],
  onProgress: (completed: number, currentClause: string) => void
): Promise<ClauseAnalysisResult[]> {
  const pLimit = (await import('p-limit')).default;
  const limit = pLimit(3); // max 3 concurrent Claude calls

  const results: ClauseAnalysisResult[] = [];
  let completed = 0;

  const tasks = clauses.map((clause) =>
    limit(async () => {
      onProgress(completed, clause.name);
      const result = await analyzeClause(clause, chunks);
      completed++;
      onProgress(completed, clause.name);
      results.push(result);
      return result;
    })
  );

  await Promise.all(tasks);
  return results;
}
