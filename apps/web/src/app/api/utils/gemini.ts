/**
 * Server-side helper for all Gemini calls.
 *
 * Two transport paths are supported so the app works in any environment:
 *
 *  1. DIRECT (preferred): if `GEMINI_API_KEY` is set, we call Google's
 *     Generative Language API directly with the recruiter's own key. This is
 *     the most reliable path and the one used for the hackathon demo.
 *  2. PLATFORM FALLBACK: if no key is configured, we fall back to the
 *     Anything Gemini integration (Bearer ANYTHING_PROJECT_TOKEN).
 *
 * All deep semantic reasoning (JD extraction, resume scoring, XAI, interview
 * guides, feedback emails, RAG answers) flows through here.
 */

type ChatMessage = { role: 'user' | 'system' | 'assistant'; content: string };

type JsonSchema = {
  name: string;
  schema: Record<string, unknown>;
};

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const PLATFORM_URL = `${process.env.NEXT_PUBLIC_CREATE_BASE_URL}/integrations/google-gemini-2-5-pro/`;
const DIRECT_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

/* -------------------------------------------------------------------------- */
/* Direct Google Generative Language API                                       */
/* -------------------------------------------------------------------------- */

/**
 * Google's `responseSchema` is a subset of OpenAPI and does NOT accept
 * `additionalProperties`. It also expects the `type` field as an upper-case
 * enum (STRING, OBJECT, ...). This sanitizes a JSON-Schema-ish object so it is
 * accepted by the Gemini REST API.
 */
function sanitizeSchema(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map(sanitizeSchema);
  }
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (key === 'additionalProperties') continue;
      if (key === 'type' && typeof value === 'string') {
        out[key] = value.toUpperCase();
      } else {
        out[key] = sanitizeSchema(value);
      }
    }
    return out;
  }
  return node;
}

async function callDirect(messages: ChatMessage[], jsonSchema?: JsonSchema): Promise<string> {
  const systemText = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n');

  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const generationConfig: Record<string, unknown> = {};
  if (jsonSchema) {
    generationConfig.responseMimeType = 'application/json';
    generationConfig.responseSchema = sanitizeSchema(jsonSchema.schema);
  }

  const body: Record<string, unknown> = { contents, generationConfig };
  if (systemText) {
    body.systemInstruction = { parts: [{ text: systemText }] };
  }

  const res = await fetch(`${DIRECT_URL}?key=${GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(
      `Gemini (direct) request failed [${res.status}] ${res.statusText}: ${text.slice(0, 400)}`
    );
  }

  const data = await res.json();
  const candidate = data?.candidates?.[0];
  const blockReason = data?.promptFeedback?.blockReason;
  if (blockReason) {
    throw new Error(`Gemini blocked the request: ${blockReason}`);
  }
  const content = candidate?.content?.parts?.map((p: { text?: string }) => p.text || '').join('');
  if (typeof content !== 'string' || content.length === 0) {
    throw new Error('Gemini (direct) returned an empty response');
  }
  return content;
}

/* -------------------------------------------------------------------------- */
/* Platform integration fallback                                               */
/* -------------------------------------------------------------------------- */

async function callPlatform(messages: ChatMessage[], jsonSchema?: JsonSchema): Promise<string> {
  const body: Record<string, unknown> = { messages, stream: false };
  if (jsonSchema) {
    body.json_schema = jsonSchema;
  }

  const res = await fetch(PLATFORM_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.ANYTHING_PROJECT_TOKEN}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(
      `Gemini (platform) request failed [${res.status}] ${res.statusText}: ${text.slice(0, 400)}`
    );
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') {
    throw new Error('Gemini (platform) returned an unexpected response shape');
  }
  return content;
}

async function callGemini(messages: ChatMessage[], jsonSchema?: JsonSchema): Promise<string> {
  if (GEMINI_API_KEY) {
    return callDirect(messages, jsonSchema);
  }
  return callPlatform(messages, jsonSchema);
}

/* -------------------------------------------------------------------------- */
/* Public helpers                                                              */
/* -------------------------------------------------------------------------- */

/** Generate free-form text from Gemini. */
export async function generateText(prompt: string, system?: string): Promise<string> {
  const messages: ChatMessage[] = [];
  if (system) messages.push({ role: 'system', content: system });
  messages.push({ role: 'user', content: prompt });
  return callGemini(messages);
}

/**
 * Generate structured JSON from Gemini and parse it.
 * Falls back to extracting the first JSON object if the model wraps output.
 */
export async function generateJson<T>(
  prompt: string,
  schema: JsonSchema,
  system?: string
): Promise<T> {
  const messages: ChatMessage[] = [];
  if (system) messages.push({ role: 'system', content: system });
  messages.push({ role: 'user', content: prompt });

  const raw = await callGemini(messages, schema);
  try {
    return JSON.parse(raw) as T;
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]) as T;
    }
    throw new Error('Failed to parse structured Gemini output');
  }
}

export type { ChatMessage, JsonSchema };
