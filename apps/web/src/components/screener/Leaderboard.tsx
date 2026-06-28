'use client';

import { useState, useMemo } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, Search, Users, Filter, Trophy } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Skeleton } from '@/components/ui/skeleton';
import { ScoreBadge, ScoreBar } from './ScoreVisuals';
import type { LeaderboardCandidate } from './types';

type SortKey =
  | 'match_score'
  | 'skill_match'
  | 'experience_relevance'
  | 'years_experience'
  | 'candidate_name';

export default function Leaderboard({
  candidates,
  loading,
  threshold,
  onThresholdChange,
  onSelect,
}: {
  candidates: LeaderboardCandidate[];
  loading: boolean;
  threshold: number;
  onThresholdChange: (v: number) => void;
  onSelect: (id: string) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>('match_score');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [search, setSearch] = useState('');

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'candidate_name' ? 'asc' : 'desc');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = candidates
      .filter((c) => c.match_score >= threshold)
      .filter((c) => {
        if (!q) return true;
        return (
          c.candidate_name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.skills.some((s) => s.toLowerCase().includes(q))
        );
      });

    const sorted = [...rows].sort((a, b) => {
      let av: number | string;
      let bv: number | string;
      if (sortKey === 'candidate_name') {
        av = a.candidate_name.toLowerCase();
        bv = b.candidate_name.toLowerCase();
      } else {
        av = a[sortKey];
        bv = b[sortKey];
      }
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [candidates, threshold, search, sortKey, sortDir]);

  const SortIcon = ({ k }: { k: SortKey }) => {
    if (sortKey !== k) return <ArrowUpDown className="h-3.5 w-3.5 text-zinc-300" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-zinc-700" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-zinc-700" />
    );
  };

  const headerCell = (label: string, k: SortKey, extra?: string) => (
    <button
      type="button"
      onClick={() => toggleSort(k)}
      className={`inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-zinc-500 hover:text-zinc-800 ${extra || ''}`}
    >
      {label}
      <SortIcon k={k} />
    </button>
  );

  const qualified = candidates.filter((c) => c.match_score >= threshold).length;

  return (
    <div className="rounded-xl border border-zinc-200 bg-white shadow-sm">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 border-b border-zinc-100 p-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500">
            <Trophy className="h-4 w-4 text-white" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-zinc-900">Candidate leaderboard</h2>
            <p className="flex items-center gap-1 text-xs text-zinc-500">
              <Users className="h-3 w-3" />
              {qualified} qualified of {candidates.length} screened
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, skill…"
              className="h-9 w-full pl-8 sm:w-56"
            />
          </div>
        </div>
      </div>

      {/* Threshold slider */}
      <div className="flex items-center gap-4 border-b border-zinc-100 bg-zinc-50/60 px-5 py-3">
        <div className="flex items-center gap-1.5 text-sm font-medium text-zinc-600">
          <Filter className="h-3.5 w-3.5" />
          Min match
        </div>
        <div className="max-w-xs flex-1">
          <Slider
            value={[threshold]}
            min={0}
            max={100}
            step={5}
            onValueChange={(v) => onThresholdChange(v[0])}
          />
        </div>
        <span className="w-10 text-right text-sm font-semibold tabular-nums text-zinc-900">
          {threshold}%
        </span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse">
          <thead>
            <tr className="border-b border-zinc-100">
              <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                #
              </th>
              <th className="px-3 py-3 text-left">{headerCell('Candidate', 'candidate_name')}</th>
              <th className="px-3 py-3 text-left">{headerCell('Overall', 'match_score')}</th>
              <th className="hidden px-3 py-3 text-left lg:table-cell">
                {headerCell('Skills', 'skill_match')}
              </th>
              <th className="hidden px-3 py-3 text-left lg:table-cell">
                {headerCell('Experience', 'experience_relevance')}
              </th>
              <th className="hidden px-3 py-3 text-left md:table-cell">
                {headerCell('Yrs', 'years_experience')}
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-zinc-50">
                  <td className="px-5 py-4">
                    <Skeleton className="h-4 w-4" />
                  </td>
                  <td className="px-3 py-4">
                    <Skeleton className="mb-1 h-4 w-32" />
                    <Skeleton className="h-3 w-40" />
                  </td>
                  <td className="px-3 py-4">
                    <Skeleton className="h-6 w-12" />
                  </td>
                  <td className="hidden px-3 py-4 lg:table-cell">
                    <Skeleton className="h-3 w-24" />
                  </td>
                  <td className="hidden px-3 py-4 lg:table-cell">
                    <Skeleton className="h-3 w-24" />
                  </td>
                  <td className="hidden px-3 py-4 md:table-cell">
                    <Skeleton className="h-4 w-8" />
                  </td>
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-16 text-center">
                  <p className="text-sm font-medium text-zinc-700">No candidates to show</p>
                  <p className="mt-1 text-xs text-zinc-400">
                    {candidates.length === 0
                      ? 'Upload resumes to populate the leaderboard.'
                      : 'Try lowering the minimum match threshold.'}
                  </p>
                </td>
              </tr>
            ) : (
              filtered.map((c, idx) => (
                <tr
                  key={c.id}
                  onClick={() => onSelect(c.id)}
                  className="group cursor-pointer border-b border-zinc-50 transition-colors hover:bg-zinc-50"
                >
                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        idx === 0
                          ? 'bg-amber-100 text-amber-700'
                          : idx === 1
                            ? 'bg-zinc-200 text-zinc-700'
                            : idx === 2
                              ? 'bg-orange-100 text-orange-700'
                              : 'text-zinc-400'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  </td>
                  <td className="px-3 py-4">
                    <div className="font-medium text-zinc-900 group-hover:text-zinc-950">
                      {c.candidate_name}
                    </div>
                    <div className="truncate text-xs text-zinc-400">{c.email || c.file_name}</div>
                  </td>
                  <td className="px-3 py-4">
                    <ScoreBadge score={c.match_score} />
                  </td>
                  <td className="hidden w-40 px-3 py-4 lg:table-cell">
                    <ScoreBar score={c.skill_match} />
                  </td>
                  <td className="hidden w-40 px-3 py-4 lg:table-cell">
                    <ScoreBar score={c.experience_relevance} />
                  </td>
                  <td className="hidden px-3 py-4 text-sm tabular-nums text-zinc-600 md:table-cell">
                    {c.years_experience}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
