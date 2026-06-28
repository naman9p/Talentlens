export interface Job {
  id: string;
  title: string;
  seniority: string;
  summary: string;
  source: string;
  core_requirements: string[];
  nice_to_haves: string[];
  key_responsibilities: string[];
  raw_text?: string;
}

export interface LeaderboardCandidate {
  rank: number;
  id: string;
  candidate_name: string;
  email: string;
  file_name: string;
  match_score: number;
  skill_match: number;
  experience_relevance: number;
  vector_similarity: number;
  years_experience: number;
  skills: string[];
  strong_skills: string[];
  missing_skills: string[];
  summary: string;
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

export interface CandidateDetail {
  id: string;
  job_id: string;
  file_name: string;
  candidate_name: string;
  email: string;
  phone: string;
  skills: string[];
  experience: ExperienceItem[];
  education: EducationItem[];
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
}

export interface ProcessingItem {
  file_name: string;
  status: 'pending' | 'parsing' | 'processing' | 'done' | 'failed';
  error?: string;
  match_score?: number;
  candidate_name?: string;
}
