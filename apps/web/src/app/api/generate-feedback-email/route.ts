import repository from '@/app/api/utils/repository/pgvector-repository';
import { generateText } from '@/app/api/utils/gemini';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const resumeId: string = body.resume_id;
    const decision: 'advance' | 'reject' = body.decision === 'advance' ? 'advance' : 'reject';

    if (!resumeId) {
      return Response.json({ error: 'Missing resume_id.' }, { status: 400 });
    }

    const resume = await repository.getResume(resumeId);
    if (!resume) {
      return Response.json({ error: 'Candidate not found.' }, { status: 404 });
    }
    const job = await repository.getJob(resume.job_id);

    const tone =
      decision === 'advance'
        ? 'an encouraging email inviting the candidate to the next stage (a first interview). Be warm and specific about what impressed us.'
        : 'a polite, constructive rejection email. Be kind, respectful, and genuinely helpful. Do NOT be condescending. Gently reference 1-2 growth areas as optional development suggestions, and encourage them to apply again in the future.';

    const prompt = `You are a thoughtful recruiter writing ${tone}

Write a complete, ready-to-send email (with a subject line) addressed to ${resume.candidate_name} regarding the ${job?.title || 'open'} role.

Context (do not reveal internal scores or that AI was used):
- Candidate strengths: ${resume.strong_skills.join('; ') || 'general experience'}
- Potential growth areas: ${resume.missing_skills.join('; ') || 'none notable'}

Format:
Subject: <subject line>

<email body with greeting, 2-3 short paragraphs, and a professional sign-off from "The Recruiting Team">
Keep it concise and human. Avoid corporate cliché overload.`;

    const email = await generateText(prompt);
    return Response.json({ email, decision });
  } catch (error) {
    console.error('generate-feedback-email failed:', error);
    return Response.json({ error: 'Could not generate the feedback email.' }, { status: 500 });
  }
}
