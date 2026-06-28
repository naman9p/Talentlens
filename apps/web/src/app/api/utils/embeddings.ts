/**
 * Lightweight, dependency-free embedding utility.
 *
 * On this platform there is no native Python runtime, so we cannot run the
 * Sentence-Transformers `all-MiniLM-L6-v2` model directly. Instead we generate
 * deterministic 384-dimensional vectors using a hashed bag-of-words model with
 * unigrams + bigrams and L2 normalization. These vectors live in the pgvector
 * store and power fast cosine retrieval (RAG over resume chunks + a secondary
 * similarity signal on the leaderboard). Deep semantic scoring is handled by
 * Gemini, giving us "vector DB retrieval + LLM reasoning" — a robust hybrid.
 *
 * The dimension (384) intentionally mirrors MiniLM so the vector-store schema
 * can be swapped to a real transformer embedding later with zero migration.
 */

export const EMBEDDING_DIM = 384;

const STOPWORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'for',
  'from',
  'has',
  'he',
  'in',
  'is',
  'it',
  'its',
  'of',
  'on',
  'that',
  'the',
  'to',
  'was',
  'were',
  'will',
  'with',
  'or',
  'this',
  'we',
  'you',
  'your',
  'our',
  'their',
  'they',
  'i',
  'me',
  'my',
  'but',
  'if',
  'so',
  'than',
  'then',
  'into',
  'over',
  'out',
]);

function tokenize(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

/** Deterministic 32-bit string hash (FNV-1a). */
function hashToken(token: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < token.length; i++) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Produce an L2-normalized 384-dim embedding for a piece of text.
 */
export function embedText(text: string): number[] {
  const vec = new Array<number>(EMBEDDING_DIM).fill(0);
  const tokens = tokenize(text);

  const addFeature = (feature: string, weight: number) => {
    const h = hashToken(feature);
    const idx = h % EMBEDDING_DIM;
    // Signed hashing reduces collisions cancelling signal.
    const sign = (h & 1) === 0 ? 1 : -1;
    vec[idx] += sign * weight;
  };

  // Unigrams
  for (const tok of tokens) {
    addFeature(tok, 1);
  }
  // Bigrams capture a little phrase-level meaning ("machine learning").
  for (let i = 0; i < tokens.length - 1; i++) {
    addFeature(`${tokens[i]}_${tokens[i + 1]}`, 0.5);
  }

  // L2 normalize so cosine similarity == dot product.
  let norm = 0;
  for (const v of vec) norm += v * v;
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < vec.length; i++) vec[i] = vec[i] / norm;
  }
  return vec;
}

/** Cosine similarity between two equal-length vectors (assumes normalized-ish). */
export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/** Format a JS number[] as a pgvector literal e.g. "[0.1,0.2,...]". */
export function toVectorLiteral(vec: number[]): string {
  return `[${vec.map((v) => (Number.isFinite(v) ? v.toFixed(6) : '0')).join(',')}]`;
}
