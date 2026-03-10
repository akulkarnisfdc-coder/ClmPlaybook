import { DocumentChunk } from '../types';

const CHUNK_SIZE = 2500;
const OVERLAP = 200;

export function chunkText(text: string): DocumentChunk[] {
  // Normalize whitespace
  const normalized = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

  if (normalized.length === 0) return [];

  const chunks: DocumentChunk[] = [];
  let start = 0;
  let index = 0;

  while (start < normalized.length) {
    let end = Math.min(start + CHUNK_SIZE, normalized.length);

    // Try to break at sentence or paragraph boundary
    if (end < normalized.length) {
      const breakPoints = ['\n\n', '. ', '.\n', '? ', '! ', '; '];
      let bestBreak = -1;

      for (const bp of breakPoints) {
        const pos = normalized.lastIndexOf(bp, end);
        if (pos > start + CHUNK_SIZE * 0.5) {
          bestBreak = pos + bp.length;
          break;
        }
      }

      if (bestBreak > 0) {
        end = bestBreak;
      }
    }

    const chunkText = normalized.slice(start, end).trim();
    if (chunkText.length > 0) {
      chunks.push({
        index,
        text: chunkText,
        startChar: start,
        endChar: end,
        approximateTokens: Math.ceil(chunkText.length / 4),
      });
      index++;
    }

    // Overlap: step back by OVERLAP chars so context continues
    start = Math.max(start + 1, end - OVERLAP);
  }

  return chunks;
}

export function getRelevantChunks(
  chunks: DocumentChunk[],
  keywords: string[],
  maxChunks = 8
): DocumentChunk[] {
  if (keywords.length === 0) return chunks.slice(0, maxChunks);

  const lower = keywords.map((k) => k.toLowerCase());

  const scored = chunks.map((chunk) => {
    const chunkLower = chunk.text.toLowerCase();
    let score = 0;
    for (const kw of lower) {
      const count = (chunkLower.match(new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
      score += count;
    }
    return { chunk, score };
  });

  const relevant = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score);

  if (relevant.length === 0) {
    // fallback: first 5 chunks
    return chunks.slice(0, Math.min(5, maxChunks));
  }

  return relevant.slice(0, maxChunks).map((s) => s.chunk);
}
