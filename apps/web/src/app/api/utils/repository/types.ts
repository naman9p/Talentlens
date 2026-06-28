/**
 * Repository Pattern interfaces.
 *
 * The application talks ONLY to these interfaces — never to the database
 * directly. The current implementation is backed by PostgreSQL + pgvector
 * (our vector database on this platform), but it can be swapped for Qdrant,
 * Pinecone, Weaviate, Milvus or ChromaDB by writing a new class that implements
 * `VectorRepository`. No call-site changes required.
 */

export interface JobRecord {
  id: string;
  title: string;
  raw_text: string;
  source: string;
  core_requirements: string[];
  nice_to_haves: string[];
  seniority: string;
  key_responsibilities: string[];
  summary: string;
  created_at?: string;
}

export interface ExperienceItem {
  title: string;
  company: string;
  duration: string;
  description: string;
}

export interface EducationItem {
  degree: string;
  institution: string;
  year: string;
}

export interface MatchingChunk {
  text: string;
  requirement: string;
  similarity: number;
}

export interface ResumeRecord {
  id: string;
  job_id: string;
  file_name: string;
  candidate_name: string;
  email: string;
  phone: string;
  skills: string[];
  experience: ExperienceItem[];
  education: EducationItem[];
  parsed_json: Record<string, unknown>;
  years_experience: number;
  match_score: number;
  skill_match: number;
  experience_relevance: number;
  vector_similarity: number;
  summary: string;
  strong_skills: string[];
  missing_skills: string[];
  matching_chunks: MatchingChunk[];
  raw_text: string;
  created_at?: string;
}

export interface ResumeChunkRecord {
  id: string;
  resume_id: string;
  job_id: string;
  chunk_index: number;
  content: string;
}

export interface ChatMessageRecord {
  id: string;
  resume_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at?: string;
}

export interface ChunkMatch {
  content: string;
  similarity: number;
  chunk_index: number;
}

export interface VectorRepository {
  // jobs collection
  createJob(job: JobRecord, embedding: number[]): Promise<void>;
  getJob(id: string): Promise<JobRecord | null>;
  listJobs(): Promise<JobRecord[]>;

  // resumes collection
  createResume(resume: ResumeRecord, embedding: number[]): Promise<void>;
  getResume(id: string): Promise<ResumeRecord | null>;
  listResumesForJob(jobId: string): Promise<ResumeRecord[]>;

  // resume_chunks collection
  addResumeChunks(chunks: ResumeChunkRecord[], embeddings: number[][]): Promise<void>;
  searchResumeChunks(
    resumeId: string,
    queryEmbedding: number[],
    limit: number
  ): Promise<ChunkMatch[]>;

  // chat_history collection
  addChatMessage(message: ChatMessageRecord): Promise<void>;
  getChatHistory(resumeId: string): Promise<ChatMessageRecord[]>;
}
