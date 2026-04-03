/**
 * Gemini AI client for the Word Add-in.
 * Calls the backend POST /api/gemini/suggest endpoint.
 */

const BACKEND_URL = 'http://localhost:3001';

export interface GeminiSuggestion {
  suggestion: string;
  explanation: string;
}

/**
 * Sends highlighted clause text to Gemini for review and redline suggestions.
 * @param clauseText  The selected text from the Word document
 * @param context     Optional surrounding context (e.g. contract type)
 */
export async function suggestClauseImprovement(
  clauseText: string,
  context?: string
): Promise<GeminiSuggestion> {
  const response = await fetch(`${BACKEND_URL}/api/gemini/suggest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clauseText, context }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(`Gemini request failed: ${(err as any).error || response.statusText}`);
  }

  return response.json() as Promise<GeminiSuggestion>;
}
