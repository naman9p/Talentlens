import repository from '@/app/api/utils/repository/pgvector-repository';
import { analyzeResume } from '@/app/api/utils/ai-analysis';
import { embedText, cosineSimilarity } from '@/app/api/utils/embeddings';
import { chunkText } from '@/app/api/utils/chunk';
import type { JobRecord, ResumeRecord, ResumeChunkRecord } from '@/app/api/utils/repository/types';

function clamp(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function jobEmbedding(job: JobRecord): number[] {
  return embedText(
    [
      job.title,
      job.summary,
      job.core_requirements.join(', '),
      job.nice_to_haves.join(', '),
      job.key_responsibilities.join(', '),
    ].join('\n')
  );
}

interface IncomingResume {
  file_name: string;
  text: string;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const jobId: string = body.job_id;
    const incoming: IncomingResume[] = Array.isArray(body.resumes) ? body.resumes : [];

    if (!jobId) {
      return Response.json({ error: 'Missing job_id.' }, { status: 400 });
    }
    const job = await repository.getJob(jobId);
    if (!job) {
      return Response.json({ error: 'Job not found.' }, { status: 404 });
    }
    if (incoming.length === 0) {
      return Response.json({ error: 'No resumes provided.' }, { status: 400 });
    }

    const jobVec = jobEmbedding(job);
    const results: Array<{
      file_name: string;
      status: 'processed' | 'failed';
      resume_id?: string;
      candidate_name?: string;
      match_score?: number;
      error?: string;
    }> = [];

    for (const item of incoming) {
      const fileName = item.file_name || 'resume';
      const text = (item.text || '').trim();
      try {
        if (text.length < 40) {
          throw new Error('Resume text could not be read or is empty.');
        }

        const analysis = await analyzeResume(job, text);
        const resumeVec = embedText(`${analysis.skills.join(', ')}\n${text.slice(0, 6000)}`);
        const vectorSimilarity = Math.round(((cosineSimilarity(jobVec, resumeVec) + 1) / 2) * 100);

        const resumeId = crypto.randomUUID();
        const resume: ResumeRecord = {
          id: resumeId,
          job_id: jobId,
          file_name: fileName,
          candidate_name: analysis.candidate_name || 'Unknown Candidate',
          email: analysis.email || '',
          phone: analysis.phone || '',
          skills: analysis.skills || [],
          experience: analysis.experience || [],
          education: analysis.education || [],
          parsed_json: {
            candidate_name: analysis.candidate_name,
            email: analysis.email,
            phone: analysis.phone,
            skills: analysis.skills,
            experience: analysis.experience,
            education: analysis.education,
            years_experience: analysis.years_experience,
          },
          years_experience: Number(analysis.years_experience) || 0,
          match_score: clamp(analysis.match_score),
          skill_match: clamp(analysis.skill_match),
          experience_relevance: clamp(analysis.experience_relevance),
          vector_similarity: clamp(vectorSimilarity),
          summary: analysis.summary || '',
          strong_skills: analysis.strong_skills || [],
          missing_skills: analysis.missing_skills || [],
          matching_chunks: (analysis.matching_chunks || []).map((c) => ({
            text: c.text,
            requirement: c.requirement,
            similarity: Number(c.similarity) || 0,
          })),
          raw_text: text.slice(0, 30000),
        };

        await repository.createResume(resume, resumeVec);

        // Chunk + embed for RAG / XAI retrieval.
        const chunks = chunkText(text);
        if (chunks.length > 0) {
          const chunkRecords: ResumeChunkRecord[] = chunks.map((content, i) => ({
            id: crypto.randomUUID(),
            resume_id: resumeId,
            job_id: jobId,
            chunk_index: i,
            content,
          }));
          const chunkEmbeddings = chunks.map((c) => embedText(c));
          await repository.addResumeChunks(chunkRecords, chunkEmbeddings);
        }

        results.push({
          file_name: fileName,
          status: 'processed',
          resume_id: resumeId,
          candidate_name: resume.candidate_name,
          match_score: resume.match_score,
        });
      } catch (err) {
        console.error(`Failed to process resume ${fileName}:`, err);
        results.push({
          file_name: fileName,
          status: 'failed',
          error: err instanceof Error ? err.message : 'Processing failed',
        });
      }
    }

    return Response.json({ results });
  } catch (error) {
    console.error('bulk-upload-resumes failed:', error);
    return Response.json({ error: 'Batch processing failed. Please try again.' }, { status: 500 });
  }
}
