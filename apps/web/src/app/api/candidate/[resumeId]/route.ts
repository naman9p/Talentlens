import repository from '@/app/api/utils/repository/pgvector-repository';

export async function GET(request: Request, { params }: { params: Promise<{ resumeId: string }> }) {
  try {
    const { resumeId } = await params;
    const resume = await repository.getResume(resumeId);
    if (!resume) {
      return Response.json({ error: 'Candidate not found.' }, { status: 404 });
    }
    const job = await repository.getJob(resume.job_id);
    return Response.json({ candidate: resume, job });
  } catch (error) {
    console.error('candidate fetch failed:', error);
    return Response.json({ error: 'Could not load the candidate.' }, { status: 500 });
  }
}
