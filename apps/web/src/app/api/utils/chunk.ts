/**
 * Splits resume text into overlapping, semantically-coherent chunks for the
 * `resume_chunks` collection. Used for XAI highlighting and RAG retrieval.
 */
export function chunkText(text: string, targetWords = 90, overlapWords = 20): string[] {
  const clean = (text || '')
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!clean) return [];

  // Prefer splitting on blank lines / bullet boundaries first.
  const paragraphs = clean
    .split(/\n\s*\n|\n(?=[•\-*\u2022])/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer: string[] = [];
  let bufferWordCount = 0;

  const flush = () => {
    if (buffer.length === 0) return;
    chunks.push(buffer.join(' ').replace(/\s+/g, ' ').trim());
    buffer = [];
    bufferWordCount = 0;
  };

  for (const para of paragraphs) {
    const words = para.split(/\s+/);
    if (bufferWordCount + words.length > targetWords && bufferWordCount > 0) {
      flush();
    }
    if (words.length > targetWords) {
      // Hard-split very long paragraphs with overlap.
      for (let i = 0; i < words.length; i += targetWords - overlapWords) {
        const slice = words.slice(i, i + targetWords).join(' ');
        if (slice.trim()) chunks.push(slice.trim());
      }
    } else {
      buffer.push(para);
      bufferWordCount += words.length;
    }
  }
  flush();

  return chunks
    .map((c) => c.trim())
    .filter((c) => c.length > 15)
    .slice(0, 60);
}
