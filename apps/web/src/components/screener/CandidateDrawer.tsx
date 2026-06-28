'use client';

import { useState, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Mail,
  Phone,
  Briefcase,
  GraduationCap,
  Sparkles,
  Quote,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  FileText,
  Loader2,
  Copy,
  Check,
  ClipboardList,
  Send,
} from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ScoreRing, ScoreBar } from './ScoreVisuals';
import MarkdownView from './MarkdownView';
import RecruiterChat from './RecruiterChat';
import type { CandidateDetail, Job } from './types';

type Tab = 'overview' | 'profile' | 'interview' | 'email' | 'chat';

const TABS: { id: Tab; label: string; icon: typeof Sparkles }[] = [
  { id: 'overview', label: 'Match & XAI', icon: Sparkles },
  { id: 'profile', label: 'Profile', icon: FileText },
  { id: 'interview', label: 'Interview', icon: ClipboardList },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
];

export default function CandidateDrawer({
  resumeId,
  open,
  onOpenChange,
}: {
  resumeId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [tab, setTab] = useState<Tab>('overview');

  useEffect(() => {
    if (open) setTab('overview');
  }, [open, resumeId]);

  const { data, isLoading } = useQuery({
    queryKey: ['candidate', resumeId],
    enabled: open && !!resumeId,
    queryFn: async () => {
      const res = await fetch(`/api/candidate/${resumeId}`);
      if (!res.ok) throw new Error('Failed to load candidate');
      return (await res.json()) as { candidate: CandidateDetail; job: Job | null };
    },
  });

  const candidate = data?.candidate;
  const job = data?.job || null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 overflow-hidden p-0 sm:max-w-2xl">
        {isLoading || !candidate ? (
          <div className="p-6">
            <Skeleton className="mb-3 h-8 w-48" />
            <Skeleton className="mb-2 h-4 w-64" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <div className="flex h-full flex-col">
            <DrawerHeader candidate={candidate} />

            {/* Tabs */}
            <div className="flex gap-1 border-b border-zinc-100 px-4">
              {TABS.map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`relative flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors ${
                      active ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-700'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                    {active && (
                      <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-zinc-900" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {tab === 'overview' && <OverviewTab candidate={candidate} job={job} />}
              {tab === 'profile' && <ProfileTab candidate={candidate} />}
              {tab === 'interview' && <InterviewTab resumeId={candidate.id} />}
              {tab === 'email' && <EmailTab resumeId={candidate.id} />}
              {tab === 'chat' && (
                <div className="h-[60vh]">
                  <RecruiterChat resumeId={candidate.id} />
                </div>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function DrawerHeader({ candidate }: { candidate: CandidateDetail }) {
  return (
    <SheetHeader className="border-b border-zinc-100 p-5">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-base font-semibold text-white">
          {candidate.candidate_name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <SheetTitle className="text-lg text-zinc-900">{candidate.candidate_name}</SheetTitle>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
            {candidate.email && (
              <span className="flex items-center gap-1">
                <Mail className="h-3 w-3" />
                {candidate.email}
              </span>
            )}
            {candidate.phone && (
              <span className="flex items-center gap-1">
                <Phone className="h-3 w-3" />
                {candidate.phone}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Briefcase className="h-3 w-3" />
              {candidate.years_experience} yrs experience
            </span>
          </div>
        </div>
        <div className="shrink-0 text-center">
          <ScoreRing score={candidate.match_score} size={56} />
          <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-zinc-400">
            Match
          </p>
        </div>
      </div>
    </SheetHeader>
  );
}

function OverviewTab({ candidate, job }: { candidate: CandidateDetail; job: Job | null }) {
  return (
    <div className="space-y-6">
      {candidate.summary && (
        <p className="rounded-lg border border-zinc-100 bg-zinc-50 p-3 text-sm leading-relaxed text-zinc-600">
          {candidate.summary}
        </p>
      )}

      {/* Score breakdown */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <ScoreCard label="Overall match" value={candidate.match_score} />
        <ScoreCard label="Skill match" value={candidate.skill_match} />
        <ScoreCard label="Experience relevance" value={candidate.experience_relevance} />
      </div>
      <div className="text-xs text-zinc-400">
        Vector similarity (pgvector): {candidate.vector_similarity}% · semantic embedding distance
        between this resume and the role profile.
      </div>

      {/* XAI: matching evidence */}
      <div>
        <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-zinc-800">
          <Quote className="h-4 w-4 text-zinc-500" />
          Why this candidate ranked here (Explainable AI)
        </div>
        <p className="mb-3 text-xs text-zinc-500">
          Excerpts from the resume that semantically match the job requirements.
        </p>
        <div className="space-y-2.5">
          {candidate.matching_chunks.length === 0 ? (
            <p className="text-sm text-zinc-400">No strong matches surfaced.</p>
          ) : (
            candidate.matching_chunks.map((chunk, i) => (
              <div key={i} className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-3">
                <p className="text-sm italic leading-relaxed text-zinc-700">“{chunk.text}”</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    {chunk.requirement}
                  </span>
                  <span className="text-[11px] tabular-nums text-emerald-600">
                    {Math.round((chunk.similarity || 0) * 100)}% match
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Skill gap */}
      <div>
        <div className="mb-3 text-sm font-semibold text-zinc-800">Skill gap analysis</div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Strong skills ({candidate.strong_skills.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {candidate.strong_skills.length === 0 ? (
                <span className="text-xs text-zinc-400">—</span>
              ) : (
                candidate.strong_skills.map((s) => (
                  <span
                    key={s}
                    className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700"
                  >
                    {s}
                  </span>
                ))
              )}
            </div>
          </div>
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-red-600">
              <AlertTriangle className="h-3.5 w-3.5" />
              Missing / weak ({candidate.missing_skills.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {candidate.missing_skills.length === 0 ? (
                <span className="text-xs text-zinc-400">None notable</span>
              ) : (
                candidate.missing_skills.map((s) => (
                  <span
                    key={s}
                    className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs text-red-600"
                  >
                    {s}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {job && (
        <div className="rounded-lg border border-zinc-100 p-3">
          <div className="mb-1 text-xs font-medium text-zinc-500">Screened against</div>
          <div className="text-sm font-medium text-zinc-800">
            {job.title} <span className="font-normal text-zinc-400">· {job.seniority}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function ScoreCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-zinc-100 bg-white p-3">
      <div className="mb-2 text-xs font-medium text-zinc-500">{label}</div>
      <ScoreBar score={value} />
      <div className="mt-1.5 text-lg font-semibold tabular-nums text-zinc-900">{value}%</div>
    </div>
  );
}

function ProfileTab({ candidate }: { candidate: CandidateDetail }) {
  return (
    <div className="space-y-6">
      <div>
        <div className="mb-2 text-sm font-semibold text-zinc-800">All skills</div>
        <div className="flex flex-wrap gap-1.5">
          {candidate.skills.length === 0 ? (
            <span className="text-xs text-zinc-400">No skills parsed</span>
          ) : (
            candidate.skills.map((s) => (
              <span
                key={s}
                className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs text-zinc-700"
              >
                {s}
              </span>
            ))
          )}
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-zinc-800">
          <Briefcase className="h-4 w-4 text-zinc-500" />
          Experience
        </div>
        <div className="space-y-3">
          {candidate.experience.length === 0 ? (
            <span className="text-xs text-zinc-400">No experience parsed</span>
          ) : (
            candidate.experience.map((exp, i) => (
              <div key={i} className="border-l-2 border-zinc-200 pl-3">
                <div className="text-sm font-medium text-zinc-900">{exp.title}</div>
                <div className="text-xs text-zinc-500">
                  {exp.company}
                  {exp.duration ? ` · ${exp.duration}` : ''}
                </div>
                {exp.description && (
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600">{exp.description}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-zinc-800">
          <GraduationCap className="h-4 w-4 text-zinc-500" />
          Education
        </div>
        <div className="space-y-2">
          {candidate.education.length === 0 ? (
            <span className="text-xs text-zinc-400">No education parsed</span>
          ) : (
            candidate.education.map((edu, i) => (
              <div key={i} className="text-sm">
                <div className="font-medium text-zinc-800">{edu.degree}</div>
                <div className="text-xs text-zinc-500">
                  {edu.institution}
                  {edu.year ? ` · ${edu.year}` : ''}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function InterviewTab({ resumeId }: { resumeId: string }) {
  const [guide, setGuide] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const generate = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/generate-interview-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume_id: resumeId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed');
      setGuide(data.guide);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate');
    } finally {
      setLoading(false);
    }
  }, [resumeId]);

  useEffect(() => {
    setGuide(null);
  }, [resumeId]);

  const copy = useCallback(() => {
    if (!guide) return;
    navigator.clipboard.writeText(guide);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 1500);
  }, [guide]);

  if (!guide && !loading) {
    return (
      <EmptyAction
        icon={ClipboardList}
        title="Tailored interview guide"
        description="Generate a custom interview script that validates this candidate's strengths and carefully probes their gaps."
        actionLabel="Generate interview guide"
        onAction={generate}
      />
    );
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-800">
          <ClipboardList className="h-4 w-4 text-zinc-500" />
          Interview guide
        </div>
        {guide && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={copy}>
              {copied ? (
                <Check className="mr-1 h-3.5 w-3.5" />
              ) : (
                <Copy className="mr-1 h-3.5 w-3.5" />
              )}
              Copy
            </Button>
            <Button variant="outline" size="sm" onClick={generate}>
              Regenerate
            </Button>
          </div>
        )}
      </div>
      {loading ? (
        <GeneratingState label="Building a tailored interview script…" />
      ) : (
        guide && <MarkdownView content={guide} />
      )}
    </div>
  );
}

function EmailTab({ resumeId }: { resumeId: string }) {
  const [decision, setDecision] = useState<'advance' | 'reject'>('reject');
  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const generate = useCallback(
    async (d: 'advance' | 'reject') => {
      setLoading(true);
      setEmail(null);
      try {
        const res = await fetch('/api/generate-feedback-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ resume_id: resumeId, decision: d }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Failed');
        setEmail(data.email);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to generate');
      } finally {
        setLoading(false);
      }
    },
    [resumeId]
  );

  useEffect(() => {
    setEmail(null);
  }, [resumeId]);

  const copy = useCallback(() => {
    if (!email) return;
    navigator.clipboard.writeText(email);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 1500);
  }, [email]);

  return (
    <div>
      <div className="mb-4">
        <div className="mb-2 text-sm font-semibold text-zinc-800">Candidate feedback email</div>
        <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-1">
          {(['reject', 'advance'] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDecision(d)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                decision === d
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {d === 'advance' ? 'Move forward' : 'Polite rejection'}
            </button>
          ))}
        </div>
      </div>

      {!email && !loading && (
        <EmptyAction
          icon={Send}
          title="Constructive feedback email"
          description="Draft a warm, professional email based on this candidate's skill-gap analysis — ready to copy and send."
          actionLabel={`Generate ${decision === 'advance' ? 'next-steps' : 'rejection'} email`}
          onAction={() => generate(decision)}
        />
      )}

      {loading && <GeneratingState label="Writing a thoughtful email…" />}

      {email && !loading && (
        <div>
          <div className="mb-2 flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={copy}>
              {copied ? (
                <Check className="mr-1 h-3.5 w-3.5" />
              ) : (
                <Copy className="mr-1 h-3.5 w-3.5" />
              )}
              Copy
            </Button>
            <Button variant="outline" size="sm" onClick={() => generate(decision)}>
              Regenerate
            </Button>
          </div>
          <div className="whitespace-pre-wrap rounded-lg border border-zinc-150 bg-zinc-50 p-4 text-sm leading-relaxed text-zinc-700">
            {email}
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyAction({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: typeof Sparkles;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 px-6 py-10 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100">
        <Icon className="h-5 w-5 text-zinc-600" />
      </div>
      <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
      <p className="mb-4 mt-1 max-w-sm text-xs leading-relaxed text-zinc-500">{description}</p>
      <Button onClick={onAction} className="bg-zinc-900 text-white hover:bg-zinc-800">
        <Sparkles className="mr-2 h-4 w-4" />
        {actionLabel}
      </Button>
    </div>
  );
}

function GeneratingState({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-zinc-500">
      <Loader2 className="h-6 w-6 animate-spin" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
