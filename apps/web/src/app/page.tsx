'use client';

import { useState, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { ScanSearch, Sparkles, Layers, Database, Loader2 } from 'lucide-react';
import JobSetup from '@/components/screener/JobSetup';
import JobSummary from '@/components/screener/JobSummary';
import ResumeUploader from '@/components/screener/ResumeUploader';
import Leaderboard from '@/components/screener/Leaderboard';
import CandidateDrawer from '@/components/screener/CandidateDrawer';
import type { Job, LeaderboardCandidate } from '@/components/screener/types';

const STORAGE_KEY = 'talentlens_job_id';

interface LeaderboardResponse {
  job: Job;
  total: number;
  qualified: number;
  candidates: LeaderboardCandidate[];
}

export default function Page() {
  const queryClient = useQueryClient();
  const [job, setJob] = useState<Job | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [threshold, setThreshold] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Restore the last active job after a refresh (data persists in pgvector).
  useEffect(() => {
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (stored) setJobId(stored);
    setHydrated(true);
  }, []);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['leaderboard', jobId],
    enabled: !!jobId,
    queryFn: async () => {
      const res = await fetch(`/api/leaderboard/${jobId}`);
      if (!res.ok) {
        if (res.status === 404) {
          window.localStorage.removeItem(STORAGE_KEY);
          setJobId(null);
        }
        throw new Error('Failed to load leaderboard');
      }
      return (await res.json()) as LeaderboardResponse;
    },
  });

  useEffect(() => {
    if (data?.job) setJob(data.job);
  }, [data]);

  const handleJobCreated = useCallback((newJob: Job) => {
    setJob(newJob);
    setJobId(newJob.id);
    window.localStorage.setItem(STORAGE_KEY, newJob.id);
  }, []);

  const handleNewRole = useCallback(() => {
    setJob(null);
    setJobId(null);
    setThreshold(0);
    window.localStorage.removeItem(STORAGE_KEY);
  }, []);

  const refetchLeaderboard = useCallback(() => {
    if (jobId) {
      queryClient.invalidateQueries({ queryKey: ['leaderboard', jobId] });
    }
  }, [jobId, queryClient]);

  const handleSelect = useCallback((id: string) => {
    setSelectedId(id);
    setDrawerOpen(true);
  }, []);

  const candidates = data?.candidates ?? [];
  const hasJob = !!job && !!jobId;

  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-900">
      <Header />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {!hydrated ? null : !jobId ? (
          <EmptyState onJobCreated={handleJobCreated} />
        ) : !hasJob ? (
          <div className="flex items-center justify-center py-32 text-zinc-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            <span className="text-sm">Loading workspace…</span>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]"
          >
            <div className="space-y-6">
              <JobSummary job={job} onNewRole={handleNewRole} />
              <ResumeUploader jobId={jobId} onComplete={refetchLeaderboard} />
            </div>

            <div>
              <Leaderboard
                candidates={candidates}
                loading={isLoading || (isFetching && candidates.length === 0)}
                threshold={threshold}
                onThresholdChange={setThreshold}
                onSelect={handleSelect}
              />
            </div>
          </motion.div>
        )}
      </main>

      <CandidateDrawer resumeId={selectedId} open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  );
}

function Header() {
  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const res = await fetch('/api/health');
      return res.json();
    },
    refetchInterval: 15000, // Poll every 15s
    retry: false,
  });

  const geminiOk = health?.gemini === 'connected';
  const dbOk = health?.database === 'connected';

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900">
            <ScanSearch className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-semibold leading-tight text-zinc-900">TalentLens</h1>
            <p className="text-[11px] leading-tight text-zinc-400">AI Semantic Resume Screener</p>
          </div>
        </div>
        <div className="hidden items-center gap-4 text-xs text-zinc-400 sm:flex">
          <span className="flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5" />
            pgvector
            <span
              className={`h-1.5 w-1.5 rounded-full ${dbOk ? 'bg-green-500' : 'bg-red-500'}`}
              title={dbOk ? 'Database connected' : 'Database error'}
            />
          </span>
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            Gemini AI
            <span
              className={`h-1.5 w-1.5 rounded-full ${geminiOk ? 'bg-green-500' : 'bg-red-500'}`}
              title={geminiOk ? 'AI connected' : health?.gemini || 'AI error'}
            />
          </span>
        </div>
      </div>
    </header>
  );
}

function EmptyState({ onJobCreated }: { onJobCreated: (job: Job) => void }) {
  const steps = [
    {
      icon: Sparkles,
      title: 'Define the role',
      desc: 'AI extracts requirements, seniority & responsibilities.',
    },
    {
      icon: Layers,
      title: 'Bulk-upload resumes',
      desc: 'Drop dozens of PDFs or a .zip — parsed & embedded in batches.',
    },
    {
      icon: ScanSearch,
      title: 'Rank semantically',
      desc: 'A leaderboard with explainable match scores & skill gaps.',
    },
  ];
  return (
    <div className="mx-auto max-w-3xl">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mb-8 text-center"
      >
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
          Screen hundreds of resumes in minutes
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-zinc-500">
          Upload a job description and bulk-upload candidate resumes. TalentLens ranks them by deep
          semantic fit — not keywords — and shows you exactly why.
        </p>
      </motion.div>

      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {steps.map((s, i) => {
          const Icon = s.icon;
          return (
            <div key={i} className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100">
                <Icon className="h-4 w-4 text-zinc-700" />
              </div>
              <div className="text-sm font-semibold text-zinc-900">{s.title}</div>
              <div className="mt-0.5 text-xs leading-relaxed text-zinc-500">{s.desc}</div>
            </div>
          );
        })}
      </div>

      <JobSetup onJobCreated={onJobCreated} />
    </div>
  );
}
