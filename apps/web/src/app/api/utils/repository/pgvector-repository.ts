/**
 * PostgreSQL + pgvector implementation of the VectorRepository interface.
 *
 * This is our "ChromaDB" on the Anything platform: a true vector database with
 * cosine similarity search (`<=>` operator), persistent storage that survives
 * restarts, and JSON metadata — organized into the collections requested:
 * `jobs`, `resumes`, `resume_chunks`, `chat_history`.
 *
 * To swap the backing store, implement `VectorRepository` with another client
 * and change only the export at the bottom of this file.
 */
import sql from '@/app/api/utils/sql';
import { toVectorLiteral } from '@/app/api/utils/embeddings';
import type {
  ChatMessageRecord,
  ChunkMatch,
  EducationItem,
  ExperienceItem,
  JobRecord,
  MatchingChunk,
  ResumeChunkRecord,
  ResumeRecord,
  VectorRepository,
} from './types';

function asArray<T>(value: unknown, fallback: T[] = []): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as T[]) : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function asObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return {};
    }
  }
  return {};
}

function rowToJob(row: Record<string, unknown>): JobRecord {
  return {
    id: row.id as string,
    title: row.title as string,
    raw_text: row.raw_text as string,
    source: row.source as string,
    core_requirements: asArray<string>(row.core_requirements),
    nice_to_haves: asArray<string>(row.nice_to_haves),
    seniority: row.seniority as string,
    key_responsibilities: asArray<string>(row.key_responsibilities),
    summary: (row.summary as string) || '',
    created_at: row.created_at ? String(row.created_at) : undefined,
  };
}

function rowToResume(row: Record<string, unknown>): ResumeRecord {
  return {
    id: row.id as string,
    job_id: row.job_id as string,
    file_name: (row.file_name as string) || '',
    candidate_name: (row.candidate_name as string) || 'Unknown Candidate',
    email: (row.email as string) || '',
    phone: (row.phone as string) || '',
    skills: asArray<string>(row.skills),
    experience: asArray<ExperienceItem>(row.experience),
    education: asArray<EducationItem>(row.education),
    parsed_json: asObject(row.parsed_json),
    years_experience: Number(row.years_experience) || 0,
    match_score: Number(row.match_score) || 0,
    skill_match: Number(row.skill_match) || 0,
    experience_relevance: Number(row.experience_relevance) || 0,
    vector_similarity: Number(row.vector_similarity) || 0,
    summary: (row.summary as string) || '',
    strong_skills: asArray<string>(row.strong_skills),
    missing_skills: asArray<string>(row.missing_skills),
    matching_chunks: asArray<MatchingChunk>(row.matching_chunks),
    raw_text: (row.raw_text as string) || '',
    created_at: row.created_at ? String(row.created_at) : undefined,
  };
}

class PgVectorRepository implements VectorRepository {
  async createJob(job: JobRecord, embedding: number[]): Promise<void> {
    await sql`
      INSERT INTO jobs (
        id, title, raw_text, source, core_requirements, nice_to_haves,
        seniority, key_responsibilities, summary, embedding
      ) VALUES (
        ${job.id}, ${job.title}, ${job.raw_text}, ${job.source},
        ${JSON.stringify(job.core_requirements)}::jsonb,
        ${JSON.stringify(job.nice_to_haves)}::jsonb,
        ${job.seniority},
        ${JSON.stringify(job.key_responsibilities)}::jsonb,
        ${job.summary},
        ${toVectorLiteral(embedding)}::vector
      )
    `;
  }

  async getJob(id: string): Promise<JobRecord | null> {
    const rows = await sql`SELECT * FROM jobs WHERE id = ${id} LIMIT 1`;
    return rows.length ? rowToJob(rows[0]) : null;
  }

  async listJobs(): Promise<JobRecord[]> {
    const rows = await sql`SELECT * FROM jobs ORDER BY created_at DESC`;
    return rows.map(rowToJob);
  }

  async createResume(resume: ResumeRecord, embedding: number[]): Promise<void> {
    await sql`
      INSERT INTO resumes (
        id, job_id, file_name, candidate_name, email, phone, skills,
        experience, education, parsed_json, years_experience, match_score,
        skill_match, experience_relevance, vector_similarity, summary,
        strong_skills, missing_skills, matching_chunks, raw_text, embedding
      ) VALUES (
        ${resume.id}, ${resume.job_id}, ${resume.file_name}, ${resume.candidate_name},
        ${resume.email}, ${resume.phone},
        ${JSON.stringify(resume.skills)}::jsonb,
        ${JSON.stringify(resume.experience)}::jsonb,
        ${JSON.stringify(resume.education)}::jsonb,
        ${JSON.stringify(resume.parsed_json)}::jsonb,
        ${resume.years_experience}, ${resume.match_score}, ${resume.skill_match},
        ${resume.experience_relevance}, ${resume.vector_similarity}, ${resume.summary},
        ${JSON.stringify(resume.strong_skills)}::jsonb,
        ${JSON.stringify(resume.missing_skills)}::jsonb,
        ${JSON.stringify(resume.matching_chunks)}::jsonb,
        ${resume.raw_text},
        ${toVectorLiteral(embedding)}::vector
      )
    `;
  }

  async getResume(id: string): Promise<ResumeRecord | null> {
    const rows = await sql`SELECT * FROM resumes WHERE id = ${id} LIMIT 1`;
    return rows.length ? rowToResume(rows[0]) : null;
  }

  async listResumesForJob(jobId: string): Promise<ResumeRecord[]> {
    const rows = await sql`
      SELECT * FROM resumes WHERE job_id = ${jobId}
      ORDER BY match_score DESC, created_at ASC
    `;
    return rows.map(rowToResume);
  }

  async addResumeChunks(chunks: ResumeChunkRecord[], embeddings: number[][]): Promise<void> {
    if (chunks.length === 0) return;
    const queries = chunks.map(
      (chunk, i) =>
        sql`
        INSERT INTO resume_chunks (id, resume_id, job_id, chunk_index, content, embedding)
        VALUES (
          ${chunk.id}, ${chunk.resume_id}, ${chunk.job_id}, ${chunk.chunk_index},
          ${chunk.content}, ${toVectorLiteral(embeddings[i])}::vector
        )
      `
    );
    await sql.transaction(queries);
  }

  async searchResumeChunks(
    resumeId: string,
    queryEmbedding: number[],
    limit: number
  ): Promise<ChunkMatch[]> {
    const literal = toVectorLiteral(queryEmbedding);
    const rows = await sql`
      SELECT content, chunk_index, 1 - (embedding <=> ${literal}::vector) AS similarity
      FROM resume_chunks
      WHERE resume_id = ${resumeId}
      ORDER BY embedding <=> ${literal}::vector
      LIMIT ${limit}
    `;
    return rows.map((r: Record<string, unknown>) => ({
      content: r.content as string,
      chunk_index: Number(r.chunk_index) || 0,
      similarity: Number(r.similarity) || 0,
    }));
  }

  async addChatMessage(message: ChatMessageRecord): Promise<void> {
    await sql`
      INSERT INTO chat_history (id, resume_id, role, content)
      VALUES (${message.id}, ${message.resume_id}, ${message.role}, ${message.content})
    `;
  }

  async getChatHistory(resumeId: string): Promise<ChatMessageRecord[]> {
    const rows = await sql`
      SELECT * FROM chat_history WHERE resume_id = ${resumeId}
      ORDER BY created_at ASC
    `;
    return rows.map((r: Record<string, unknown>) => ({
      id: r.id as string,
      resume_id: r.resume_id as string,
      role: r.role as 'user' | 'assistant',
      content: r.content as string,
      created_at: r.created_at ? String(r.created_at) : undefined,
    }));
  }
}

// Swap this single line to change the backing vector store implementation.
const repository: VectorRepository = new PgVectorRepository();
export default repository;
