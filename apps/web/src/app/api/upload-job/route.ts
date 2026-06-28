import repository from '@/app/api/utils/repository/pgvector-repository';
import { extractJobDescription } from '@/app/api/utils/ai-analysis';
import { embedText } from '@/app/api/utils/embeddings';
import type { JobRecord } from '@/app/api/utils/repository/types';

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    let rawText: string = (body.text || '').trim();
    let source: string = body.source || 'text';

    if (!rawText && body.url) {
      source = 'url';
      try {
        const res = await fetch(body.url, {
          headers: { 'User-Agent': 'Mozilla/5.0 TalentLensBot' },
        });
        if (!res.ok) {
          throw new Error(`Could not fetch URL [${res.status}]`);
        }
        const html = await res.text();
        rawText = htmlToText(html);
      } catch (err) {
        console.error('URL fetch failed:', err);
        return Response.json(
          { error: 'Could not read the job description from that URL.' },
          { status: 400 }
        );
      }
    }

    if (!rawText || rawText.length < 30) {
      return Response.json(
        { error: 'Job description text is too short. Please provide more detail.' },
        { status: 400 }
      );
    }

    const extraction = await extractJobDescription(rawText);

    const job: JobRecord = {
      id: crypto.randomUUID(),
      title: body.title?.trim() || extraction.title || 'Untitled Role',
      raw_text: rawText.slice(0, 20000),
      source,
      core_requirements: extraction.core_requirements || [],
      nice_to_haves: extraction.nice_to_haves || [],
      seniority: extraction.seniority || 'Unspecified',
      key_responsibilities: extraction.key_responsibilities || [],
      summary: extraction.summary || '',
    };

    // The JD embedding combines the role profile for richer semantic matching.
    const embeddingSource = [
      job.title,
      job.summary,
      job.core_requirements.join(', '),
      job.nice_to_haves.join(', '),
      job.key_responsibilities.join(', '),
    ].join('\n');
    const embedding = embedText(embeddingSource);

    await repository.createJob(job, embedding);

    return Response.json({ job });
  } catch (error) {
    console.error('upload-job failed:', error);
    return Response.json(
      { error: 'Failed to process the job description. Please try again.' },
      { status: 500 }
    );
  }
}
