'use client';

import { useState, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { UploadCloud, FileText, CheckCircle2, XCircle, Loader2, FolderArchive } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { parseFiles, type ParsedDocument } from '@/lib/file-parsing';
import { ScoreBadge } from './ScoreVisuals';
import type { ProcessingItem } from './types';

const CONCURRENCY = 3;

export default function ResumeUploader({
  jobId,
  onComplete,
}: {
  jobId: string;
  onComplete: () => void;
}) {
  const [items, setItems] = useState<ProcessingItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const total = items.length;
  const finished = items.filter((i) => i.status === 'done' || i.status === 'failed').length;
  const progress = total > 0 ? Math.round((finished / total) * 100) : 0;

  const updateItem = useCallback((fileName: string, patch: Partial<ProcessingItem>) => {
    setItems((prev) =>
      prev.map((it) =>
        it.file_name === fileName && it.status !== 'done' && it.status !== 'failed'
          ? { ...it, ...patch }
          : it
      )
    );
  }, []);

  const processDoc = useCallback(
    async (doc: ParsedDocument) => {
      if (doc.error || !doc.text || doc.text.trim().length < 40) {
        setItems((prev) =>
          prev.map((it) =>
            it.file_name === doc.file_name
              ? {
                  ...it,
                  status: 'failed',
                  error: doc.error || 'No readable text',
                }
              : it
          )
        );
        return;
      }

      updateItem(doc.file_name, { status: 'processing' });
      try {
        const res = await fetch('/api/bulk-upload-resumes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            job_id: jobId,
            resumes: [{ file_name: doc.file_name, text: doc.text }],
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Processing failed');
        const result = data.results?.[0];
        if (!result || result.status === 'failed') {
          throw new Error(result?.error || 'Processing failed');
        }
        setItems((prev) =>
          prev.map((it) =>
            it.file_name === doc.file_name
              ? {
                  ...it,
                  status: 'done',
                  match_score: result.match_score,
                  candidate_name: result.candidate_name,
                }
              : it
          )
        );
      } catch (err) {
        setItems((prev) =>
          prev.map((it) =>
            it.file_name === doc.file_name
              ? {
                  ...it,
                  status: 'failed',
                  error: err instanceof Error ? err.message : 'Failed',
                }
              : it
          )
        );
      }
    },
    [jobId, updateItem]
  );

  const runBatch = useCallback(
    async (docs: ParsedDocument[]) => {
      // De-duplicate display names so progress tracks correctly.
      const seen = new Map<string, number>();
      const normalized = docs.map((d) => {
        const count = seen.get(d.file_name) || 0;
        seen.set(d.file_name, count + 1);
        return count === 0 ? d : { ...d, file_name: `${d.file_name} (${count + 1})` };
      });

      setItems(
        normalized.map((d) => ({
          file_name: d.file_name,
          status: d.error ? 'failed' : 'pending',
          error: d.error,
        }))
      );

      const queue = [...normalized];
      const workers: Promise<void>[] = [];
      const next = async (): Promise<void> => {
        const doc = queue.shift();
        if (!doc) return;
        await processDoc(doc);
        return next();
      };
      for (let i = 0; i < Math.min(CONCURRENCY, queue.length); i++) {
        workers.push(next());
      }
      await Promise.all(workers);
    },
    [processDoc]
  );

  const handleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      setBusy(true);
      try {
        toast.message('Reading files…', {
          description: 'Extracting text in your browser',
        });
        const docs = await parseFiles(files);
        if (docs.length === 0) {
          toast.error('No readable resumes found.');
          return;
        }
        await runBatch(docs);
        const ok = docs.filter((d) => !d.error).length;
        toast.success(`Processed ${ok} resume${ok === 1 ? '' : 's'}`);
        onComplete();
      } catch (err) {
        console.error(err);
        toast.error('Failed to process resumes.');
      } finally {
        setBusy(false);
      }
    },
    [runBatch, onComplete]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (e.dataTransfer.files?.length) {
        handleFiles(e.dataTransfer.files);
      }
    },
    [handleFiles]
  );

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
      <div className="mb-1 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900">
          <UploadCloud className="h-4 w-4 text-white" />
        </div>
        <h2 className="text-base font-semibold text-zinc-900">Upload resumes</h2>
      </div>
      <p className="mb-5 text-sm text-zinc-500">
        Drag in dozens of PDFs / DOCX files, or a single .zip. Each resume is parsed, embedded and
        scored against the role.
      </p>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.doc,.txt,.md,.zip"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => !busy && fileInputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-10 text-center transition-colors ${
          dragOver
            ? 'border-zinc-900 bg-zinc-100'
            : 'border-zinc-300 bg-zinc-50 hover:border-zinc-400 hover:bg-zinc-100'
        }`}
      >
        <div className="flex items-center gap-3 text-zinc-400">
          <FileText className="h-6 w-6" />
          <FolderArchive className="h-6 w-6" />
        </div>
        <span className="text-sm font-medium text-zinc-700">
          Drop files here or click to browse
        </span>
        <span className="text-xs text-zinc-400">
          PDF, DOCX, TXT or .zip — bulk upload supported
        </span>
      </div>

      {total > 0 && (
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-zinc-700">
              {busy ? 'Processing…' : 'Batch complete'}
            </span>
            <span className="tabular-nums text-zinc-500">
              {finished}/{total}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full bg-zinc-900 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="mt-4 max-h-64 space-y-1.5 overflow-y-auto pr-1">
            {items.map((it) => (
              <div
                key={it.file_name}
                className="flex items-center justify-between gap-3 rounded-lg border border-zinc-100 bg-zinc-50/60 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  {it.status === 'done' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                  ) : it.status === 'failed' ? (
                    <XCircle className="h-4 w-4 shrink-0 text-red-500" />
                  ) : it.status === 'processing' ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-zinc-500" />
                  ) : (
                    <FileText className="h-4 w-4 shrink-0 text-zinc-400" />
                  )}
                  <span className="truncate text-sm text-zinc-700">
                    {it.candidate_name || it.file_name}
                  </span>
                </div>
                {it.status === 'done' && typeof it.match_score === 'number' ? (
                  <ScoreBadge score={it.match_score} />
                ) : it.status === 'failed' ? (
                  <span className="shrink-0 text-xs text-red-500">{it.error || 'Failed'}</span>
                ) : (
                  <span className="shrink-0 text-xs capitalize text-zinc-400">{it.status}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {total > 0 && !busy && (
        <Button variant="outline" className="mt-4 w-full" onClick={() => setItems([])}>
          Clear list
        </Button>
      )}
    </div>
  );
}
