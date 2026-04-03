/**
 * Gemini AI endpoints for the Word Add-in.
 *
 * POST /api/gemini/suggest  — returns a clause suggestion / review based on
 *                             highlighted text from the Word document.
 */
import { Router, Request, Response } from 'express';
import { GoogleGenerativeAI } from '@google/generative-ai';

const router = Router();

let geminiClient: GoogleGenerativeAI | null = null;

function getClient(): GoogleGenerativeAI {
  if (!geminiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY environment variable is not set');
    geminiClient = new GoogleGenerativeAI(apiKey);
  }
  return geminiClient;
}

/**
 * POST /api/gemini/suggest
 * Body: { clauseText: string, context?: string }
 * Response: { suggestion: string, explanation: string }
 *
 * The Word add-in calls this when a user highlights a paragraph and clicks
 * "AI Review". Gemini suggests fallback language or explains risks.
 */
router.post('/suggest', async (req: Request, res: Response) => {
  const { clauseText, context } = req.body as {
    clauseText: string;
    context?: string;
  };

  if (!clauseText || clauseText.trim().length === 0) {
    res.status(400).json({ error: 'clauseText is required' });
    return;
  }

  const prompt = `You are a senior legal counsel specialising in commercial contracts. A contract drafter has highlighted the following clause and wants your expert review.

CLAUSE TEXT:
${clauseText.trim()}

${context ? `ADDITIONAL CONTEXT:\n${context.trim()}\n` : ''}
Please:
1. Identify any legal risks or problematic language in the clause.
2. Suggest improved or alternative language that better protects the company.
3. Keep suggestions concise and practical (not academic).

Respond with ONLY a valid JSON object (no markdown, no extra text):
{
  "suggestion": "Your rewritten or improved clause text here",
  "explanation": "1-3 sentence explanation of the key risk(s) and why your suggestion addresses them"
}`;

  try {
    const model = getClient().getGenerativeModel({
      model: 'gemini-1.5-pro',
      generationConfig: { maxOutputTokens: 600 },
    });

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    let parsed: { suggestion: string; explanation: string };
    try {
      const cleaned = text.replace(/```json\n?|\n?```/g, '').trim();
      parsed = JSON.parse(cleaned);
    } catch {
      throw new Error(`Failed to parse Gemini response: ${text.substring(0, 200)}`);
    }

    res.json({
      suggestion: parsed.suggestion || '',
      explanation: parsed.explanation || '',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gemini request failed';
    res.status(500).json({ error: msg });
  }
});

export default router;
