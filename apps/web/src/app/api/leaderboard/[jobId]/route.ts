import repository from '@/app/api/utils/repository/pgvector-repository';

export async function GET(request: Request, { params }: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await params;
    const url = new URL(request.url);
    const threshold = Number(url.searchParams.get('threshold') || '0');

    const job = await repository.getJob(jobId);
    if (!job) {
      return Response.json({ error: 'Job not found.' }, { status: 404 });
    }

    const allResumes = await repository.listResumesForJob(jobId);

    const ranked = allResumes
      .filter((r) => r.match_score >= threshold)
      .sort((a, b) => b.match_score - a.match_score)
      .map((r, index) => ({
        rank: index + 1,
        id: r.id,
        candidate_name: r.candidate_name,
        email: r.email,
        file_name: r.file_name,
        match_score: r.match_score,
        skill_match: r.skill_match,
        experience_relevance: r.experience_relevance,
        vector_similarity: r.vector_similarity,
        years_experience: r.years_experience,
        skills: r.skills,
        strong_skills: r.strong_skills,
        missing_skills: r.missing_skills,
        summary: r.summary,
      }));

    return Response.json({
      job,
      total: allResumes.length,
      qualified: ranked.length,
      threshold,
      candidates: ranked,
    });
  } catch (error) {
    console.error('leaderboard failed:', error);
    return Response.json({ error: 'Could not load the leaderboard.' }, { status: 500 });
  }
}
