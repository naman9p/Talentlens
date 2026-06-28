import repository from '@/app/api/utils/repository/pgvector-repository';
import { generateText } from '@/app/api/utils/gemini';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const resumeId: string = body.resume_id;
    if (!resumeId) {
      return Response.json({ error: 'Missing resume_id.' }, { status: 400 });
    }

    const resume = await repository.getResume(resumeId);
    if (!resume) {
      return Response.json({ error: 'Candidate not found.' }, { status: 404 });
    }
    const job = await repository.getJob(resume.job_id);

    const prompt = `You are a senior hiring manager preparing to interview a candidate. Produce a focused, practical interview guide in clean Markdown.

ROLE: ${job?.title || 'the role'} (${job?.seniority || 'n/a'})
CORE REQUIREMENTS: ${(job?.core_requirements || []).join('; ')}

CANDIDATE: ${resume.candidate_name}
STRONG SKILLS (validate depth): ${resume.strong_skills.join('; ') || 'n/a'}
MISSING / WEAK SKILLS (probe carefully): ${resume.missing_skills.join('; ') || 'n/a'}
EXPERIENCE SUMMARY: ${resume.summary}

Structure the guide with these Markdown sections:
## Interview Overview
A 2-sentence strategy for this specific candidate.
## Validate Strengths
3-4 pointed questions that confirm the candidate truly has each strong skill (with what a great answer looks like).
## Probe Gaps & Risks
3-4 questions that fairly assess the missing/weak skills without being a "gotcha".
## Behavioral & Culture
2 behavioral questions relevant to the seniority.
## Red Flags to Watch For
A short bullet list.
Keep it concise, professional, and ready to use.`;

    const guide = await generateText(prompt);
    return Response.json({ guide });
  } catch (error) {
    console.error('generate-interview-guide failed:', error);
    return Response.json({ error: 'Could not generate the interview guide.' }, { status: 500 });
  }
}
