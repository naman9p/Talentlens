import sql from '@/app/api/utils/sql';
import { generateText } from '@/app/api/utils/gemini';

export async function GET() {
  try {
    const rows = await sql`SELECT 1 AS ok`;
    const dbOk = rows?.[0]?.ok === 1;

    // Quick Gemini ping to verify AI is reachable (timeout after 8s).
    let geminiOk = false;
    let geminiError = '';
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      await Promise.race([
        generateText('Reply with just the word "ok"'),
        new Promise((_, reject) =>
          controller.signal.addEventListener('abort', () => reject(new Error('timeout')))
        ),
      ]);
      clearTimeout(timeout);
      geminiOk = true;
    } catch (err) {
      geminiError = err instanceof Error ? err.message : 'unreachable';
    }

    return Response.json({
      status: dbOk && geminiOk ? 'ok' : 'degraded',
      service: 'TalentLens Resume Screener API',
      vector_store: 'postgres+pgvector',
      collections: ['jobs', 'resumes', 'resume_chunks', 'chat_history'],
      database: dbOk ? 'connected' : 'error',
      gemini: geminiOk ? 'connected' : geminiError || 'error',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Health check failed:', error);
    return Response.json(
      {
        status: 'degraded',
        database: 'error',
        gemini: 'error',
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
