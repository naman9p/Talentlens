'use client';

import { Briefcase, CheckCircle2, Plus, Target, ListChecks } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Job } from './types';

export default function JobSummary({ job, onNewRole }: { job: Job; onNewRole: () => void }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-zinc-400">
            <Briefcase className="h-3 w-3" />
            Active role
          </div>
          <h3 className="mt-1 truncate text-base font-semibold text-zinc-900">{job.title}</h3>
          <span className="mt-1 inline-block rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">
            {job.seniority}
          </span>
        </div>
        <Button variant="outline" size="sm" onClick={onNewRole}>
          <Plus className="mr-1 h-3.5 w-3.5" />
          New
        </Button>
      </div>

      {job.summary && <p className="mb-4 text-xs leading-relaxed text-zinc-500">{job.summary}</p>}

      <Section
        icon={Target}
        title="Core requirements"
        items={job.core_requirements}
        tone="emerald"
      />
      <Section icon={CheckCircle2} title="Nice to have" items={job.nice_to_haves} tone="zinc" />
      <Section
        icon={ListChecks}
        title="Key responsibilities"
        items={job.key_responsibilities}
        tone="zinc"
        limit={4}
      />
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  items,
  tone,
  limit,
}: {
  icon: typeof Target;
  title: string;
  items: string[];
  tone: 'emerald' | 'zinc';
  limit?: number;
}) {
  if (!items || items.length === 0) return null;
  const shown = limit ? items.slice(0, limit) : items;
  const chip =
    tone === 'emerald'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : 'border-zinc-200 bg-zinc-50 text-zinc-600';
  return (
    <div className="mb-4 last:mb-0">
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-700">
        <Icon className="h-3.5 w-3.5 text-zinc-400" />
        {title}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {shown.map((item, i) => (
          <span key={`${item}-${i}`} className={`rounded-md border px-2 py-0.5 text-xs ${chip}`}>
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
