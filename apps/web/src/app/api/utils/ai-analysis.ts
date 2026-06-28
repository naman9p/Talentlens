/**
 * Gemini-powered semantic analysis: JD parsing and per-resume scoring.
 * These are the "deep semantic understanding" steps of the pipeline.
 */
import { generateJson } from '@/app/api/utils/gemini';
import type { JobRecord } from '@/app/api/utils/repository/types';

export interface JobExtraction {
  title: string;
  seniority: string;
  summary: string;
  core_requirements: string[];
  nice_to_haves: string[];
  key_responsibilities: string[];
}

export async function extractJobDescription(rawText: string): Promise<JobExtraction> {
  const text = rawText.slice(0, 14000);
  return generateJson<JobExtraction>(
    `You are an expert technical recruiter. Analyze the following job description and extract a structured profile. Be precise and concise. Each list item should be a short phrase (a skill, qualification, or responsibility), not a long sentence.\n\nJOB DESCRIPTION:\n"""\n${text}\n"""`,
    {
      name: 'job_extraction',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          seniority: {
            type: 'string',
            description:
              'One of: Intern, Junior, Mid-level, Senior, Lead, Principal, Manager, or Unspecified',
          },
          summary: {
            type: 'string',
            description: 'A 1-2 sentence summary of the role.',
          },
          core_requirements: {
            type: 'array',
            items: { type: 'string' },
            description: 'Must-have skills/qualifications.',
          },
          nice_to_haves: {
            type: 'array',
            items: { type: 'string' },
            description: 'Preferred but optional skills.',
          },
          key_responsibilities: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: [
          'title',
          'seniority',
          'summary',
          'core_requirements',
          'nice_to_haves',
          'key_responsibilities',
        ],
        additionalProperties: false,
      },
    }
  );
}

export interface ResumeAnalysis {
  candidate_name: string;
  email: string;
  phone: string;
  summary: string;
  skills: string[];
  years_experience: number;
  experience: {
    title: string;
    company: string;
    duration: string;
    description: string;
  }[];
  education: { degree: string; institution: string; year: string }[];
  match_score: number;
  skill_match: number;
  experience_relevance: number;
  strong_skills: string[];
  missing_skills: string[];
  matching_chunks: { text: string; requirement: string; similarity: number }[];
}

function jobContext(job: JobRecord): string {
  return [
    `ROLE: ${job.title} (${job.seniority})`,
    `SUMMARY: ${job.summary}`,
    `CORE REQUIREMENTS: ${job.core_requirements.join('; ')}`,
    `NICE TO HAVES: ${job.nice_to_haves.join('; ')}`,
    `KEY RESPONSIBILITIES: ${job.key_responsibilities.join('; ')}`,
  ].join('\n');
}

export async function analyzeResume(job: JobRecord, resumeText: string): Promise<ResumeAnalysis> {
  const text = resumeText.slice(0, 13000);
  return generateJson<ResumeAnalysis>(
    `You are an expert technical recruiter performing SEMANTIC screening (understanding meaning and transferable skills, not just keyword matching). Compare the candidate's resume against the job below and return a rigorous, structured evaluation.\n\nSCORING RULES (0-100 integers):\n- match_score: overall semantic fit for this specific role.\n- skill_match: how well the candidate's skills cover the CORE REQUIREMENTS.\n- experience_relevance: how relevant their actual work experience is to the responsibilities & seniority.\n- Be discerning: a perfect candidate is ~90-100, a strong-but-imperfect candidate ~70-85, a partial fit ~40-65, a poor fit below 40.\n- strong_skills: requirements the candidate clearly demonstrates.\n- missing_skills: core requirements the candidate lacks or only weakly shows.\n- matching_chunks: 3-6 SHORT verbatim (or near-verbatim) excerpts from the resume that best prove fit. For each, name the requirement it satisfies and a similarity 0-1.\n- If a field (email/phone) is absent, return an empty string. Estimate years_experience as a number.\n\n=== JOB ===\n${jobContext(job)}\n\n=== CANDIDATE RESUME ===\n"""\n${text}\n"""`,
    {
      name: 'resume_analysis',
      schema: {
        type: 'object',
        properties: {
          candidate_name: { type: 'string' },
          email: { type: 'string' },
          phone: { type: 'string' },
          summary: {
            type: 'string',
            description: '2-3 sentence recruiter-facing summary of the candidate.',
          },
          skills: { type: 'array', items: { type: 'string' } },
          years_experience: { type: 'number' },
          experience: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                company: { type: 'string' },
                duration: { type: 'string' },
                description: { type: 'string' },
              },
              required: ['title', 'company', 'duration', 'description'],
              additionalProperties: false,
            },
          },
          education: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                degree: { type: 'string' },
                institution: { type: 'string' },
                year: { type: 'string' },
              },
              required: ['degree', 'institution', 'year'],
              additionalProperties: false,
            },
          },
          match_score: { type: 'number' },
          skill_match: { type: 'number' },
          experience_relevance: { type: 'number' },
          strong_skills: { type: 'array', items: { type: 'string' } },
          missing_skills: { type: 'array', items: { type: 'string' } },
          matching_chunks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string' },
                requirement: { type: 'string' },
                similarity: { type: 'number' },
              },
              required: ['text', 'requirement', 'similarity'],
              additionalProperties: false,
            },
          },
        },
        required: [
          'candidate_name',
          'email',
          'phone',
          'summary',
          'skills',
          'years_experience',
          'experience',
          'education',
          'match_score',
          'skill_match',
          'experience_relevance',
          'strong_skills',
          'missing_skills',
          'matching_chunks',
        ],
        additionalProperties: false,
      },
    }
  );
}
