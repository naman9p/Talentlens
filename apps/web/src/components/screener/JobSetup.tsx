'use client';

import { useState, useCallback, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { FileText, Link2, Upload, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { parseFile } from '@/lib/file-parsing';
import type { Job } from './types';

const schema = z.object({
  title: z.string().optional(),
  text: z.string().optional(),
  url: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

type Mode = 'paste' | 'upload' | 'url';

export default function JobSetup({ onJobCreated }: { onJobCreated: (job: Job) => void }) {
  const [mode, setMode] = useState<Mode>('paste');
  const [submitting, setSubmitting] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { register, handleSubmit, setValue, watch } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', text: '', url: '' },
  });

  const textValue = watch('text');

  const handleFile = useCallback(
    async (file: File) => {
      setParsing(true);
      setFileName(file.name);
      try {
        console.log('[JobSetup] Parsing file:', file.name, file.type, file.size);
        const docs = await parseFile(file);
        console.log('[JobSetup] Parsed docs:', docs);
        const doc = docs[0];
        if (!doc) {
          toast.error('No document returned from parser.');
          setFileName(null);
          return;
        }
        if (doc.error) {
          toast.error(`Parse error: ${doc.error}`);
          setFileName(null);
          return;
        }
        if (!doc.text || doc.text.length < 20) {
          toast.error('Could not read text from that file. The file may be empty or corrupted.');
          console.warn(
            '[JobSetup] Extracted text too short:',
            doc.text?.length,
            doc.text?.slice(0, 100)
          );
          setFileName(null);
          return;
        }
        setValue('text', doc.text);
        toast.success(`Loaded "${file.name}" — ${doc.text.length.toLocaleString()} characters`);
      } catch (err) {
        console.error('[JobSetup] File parsing failed:', err);
        toast.error(
          `Failed to read the file: ${err instanceof Error ? err.message : 'unknown error'}`
        );
        setFileName(null);
      } finally {
        setParsing(false);
      }
    },
    [setValue]
  );

  const onSubmit = useCallback(
    async (values: FormValues) => {
      if (mode === 'url' && !values.url?.trim()) {
        toast.error('Please enter a job posting URL.');
        return;
      }
      if (mode !== 'url' && (!values.text || values.text.trim().length < 30)) {
        toast.error('Please provide a job description (at least a few lines).');
        return;
      }

      setSubmitting(true);
      try {
        const payload =
          mode === 'url'
            ? { url: values.url, title: values.title, source: 'url' }
            : { text: values.text, title: values.title, source: mode };

        const res = await fetch('/api/upload-job', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Failed to process job description');
        }
        toast.success('Job description analyzed');
        onJobCreated(data.job as Job);
      } catch (err) {
        console.error(err);
        toast.error(err instanceof Error ? err.message : 'Something went wrong');
      } finally {
        setSubmitting(false);
      }
    },
    [mode, onJobCreated]
  );

  const tabs: { id: Mode; label: string; icon: typeof FileText }[] = [
    { id: 'paste', label: 'Paste text', icon: FileText },
    { id: 'upload', label: 'Upload file', icon: Upload },
    { id: 'url', label: 'From URL', icon: Link2 },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
    >
      <div className="mb-1 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900">
          <Sparkles className="h-4 w-4 text-white" />
        </div>
        <h2 className="text-base font-semibold text-zinc-900">Set up the role</h2>
      </div>
      <p className="mb-5 text-sm text-zinc-500">
        Add the job description. Our AI extracts the core requirements, seniority and key
        responsibilities, then builds a semantic profile to screen against.
      </p>

      <div className="mb-4 inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = mode === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                active ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Label htmlFor="title" className="mb-1.5 block text-sm text-zinc-700">
            Job title <span className="text-zinc-400">(optional)</span>
          </Label>
          <Input id="title" placeholder="e.g. Senior Backend Engineer" {...register('title')} />
        </div>

        {mode === 'paste' && (
          <div>
            <Label htmlFor="text" className="mb-1.5 block text-sm text-zinc-700">
              Job description
            </Label>
            <Textarea
              id="text"
              placeholder="Paste the full job description here…"
              className="min-h-[180px] resize-y"
              {...register('text')}
            />
          </div>
        )}

        {mode === 'upload' && (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.doc,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-4 py-10 text-center transition-colors hover:border-zinc-400 hover:bg-zinc-100"
            >
              {parsing ? (
                <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
              ) : (
                <Upload className="h-6 w-6 text-zinc-400" />
              )}
              <span className="text-sm font-medium text-zinc-700">
                {fileName || 'Click to upload a PDF, DOCX or TXT'}
              </span>
              <span className="text-xs text-zinc-400">
                The text is read in your browser and never stored as a file
              </span>
            </button>
            {textValue && textValue.length > 20 && (
              <p className="mt-2 text-xs text-green-600">
                ✓ {textValue.length.toLocaleString()} characters loaded
              </p>
            )}
          </div>
        )}

        {mode === 'url' && (
          <div>
            <Label htmlFor="url" className="mb-1.5 block text-sm text-zinc-700">
              Job posting URL
            </Label>
            <Input id="url" placeholder="https://company.com/careers/role" {...register('url')} />
            <p className="mt-1.5 text-xs text-zinc-400">
              We fetch the page and extract the description automatically.
            </p>
          </div>
        )}

        <Button
          type="submit"
          disabled={submitting || parsing}
          className="w-full bg-zinc-900 text-white hover:bg-zinc-800"
        >
          {submitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Analyzing role…
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-4 w-4" />
              Analyze & continue
            </>
          )}
        </Button>
      </form>
    </motion.div>
  );
}
