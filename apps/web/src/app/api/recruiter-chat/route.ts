import repository from '@/app/api/utils/repository/pgvector-repository';
import { generateText } from '@/app/api/utils/gemini';
import { embedText } from '@/app/api/utils/embeddings';

// GET -> chat history for a resume
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const resumeId = url.searchParams.get('resume_id');
    if (!resumeId) {
      return Response.json({ error: 'Missing resume_id.' }, { status: 400 });
    }
    const history = await repository.getChatHistory(resumeId);
    return Response.json({ history });
  } catch (error) {
    console.error('recruiter-chat history failed:', error);
    return Response.json({ error: 'Could not load chat history.' }, { status: 500 });
  }
}

// POST -> ask a question, RAG over that resume's chunks
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const resumeId: string = body.resume_id;
    const message: string = (body.message || '').trim();

    if (!resumeId || !message) {
      return Response.json({ error: 'Missing resume_id or message.' }, { status: 400 });
    }

    const resume = await repository.getResume(resumeId);
    if (!resume) {
      return Response.json({ error: 'Candidate not found.' }, { status: 404 });
    }

    // Semantic retrieval over this resume's chunks (vector search).
    const queryVec = embedText(message);
    const matches = await repository.searchResumeChunks(resumeId, queryVec, 6);

    const context = matches.length
      ? matches.map((m, i) => `[Excerpt ${i + 1}]: ${m.content}`).join('\n\n')
      : resume.raw_text.slice(0, 4000);

    const prompt = `You are an assistant helping a recruiter understand a specific candidate. Answer the recruiter's question using ONLY the evidence from the candidate's resume excerpts below. If the resume does not contain the answer, say so honestly and do not invent details. Be concise and factual. Quote brief snippets when helpful.

CANDIDATE: ${resume.candidate_name}

RESUME EXCERPTS:
${context}

RECRUITER QUESTION: ${message}`;

    const answer = await generateText(prompt);

    await repository.addChatMessage({
      id: crypto.randomUUID(),
      resume_id: resumeId,
      role: 'user',
      content: message,
    });
    await repository.addChatMessage({
      id: crypto.randomUUID(),
      resume_id: resumeId,
      role: 'assistant',
      content: answer,
    });

    return Response.json({
      answer,
      sources: matches.map((m) => ({
        content: m.content,
        similarity: Math.round(m.similarity * 100) / 100,
      })),
    });
  } catch (error) {
    console.error('recruiter-chat failed:', error);
    return Response.json({ error: 'Could not answer that question.' }, { status: 500 });
  }
}
