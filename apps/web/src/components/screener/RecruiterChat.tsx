'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Send, Loader2, Sparkles, MessageSquare } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTIONS = [
  'Does this candidate have cloud migration experience?',
  'Summarize their leadership experience.',
  'What is their strongest technical area?',
];

export default function RecruiterChat({ resumeId }: { resumeId: string }) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: history } = useQuery({
    queryKey: ['chat-history', resumeId],
    queryFn: async () => {
      const res = await fetch(`/api/recruiter-chat?resume_id=${encodeURIComponent(resumeId)}`);
      if (!res.ok) throw new Error('Failed to load history');
      const data = await res.json();
      return (data.history || []) as ChatMsg[];
    },
  });

  useEffect(() => {
    if (history) setMessages(history);
  }, [history]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, sending]);

  const send = useCallback(
    async (text: string) => {
      const question = text.trim();
      if (!question || sending) return;
      setInput('');
      setMessages((prev) => [...prev, { role: 'user', content: question }]);
      setSending(true);
      try {
        const res = await fetch('/api/recruiter-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ resume_id: resumeId, message: question }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Failed');
        setMessages((prev) => [...prev, { role: 'assistant', content: data.answer }]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: "Sorry, I couldn't answer that. Please try again.",
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [resumeId, sending]
  );

  return (
    <div className="flex h-full flex-col">
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-1 py-2">
        {messages.length === 0 && (
          <div className="rounded-lg border border-zinc-100 bg-zinc-50 p-4">
            <div className="mb-2 flex items-center gap-1.5 text-sm font-medium text-zinc-700">
              <MessageSquare className="h-4 w-4" />
              Ask anything about this candidate
            </div>
            <p className="mb-3 text-xs text-zinc-500">
              Grounded in their resume using semantic retrieval (RAG).
            </p>
            <div className="flex flex-col gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-left text-xs text-zinc-600 transition-colors hover:border-zinc-300 hover:text-zinc-900"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-zinc-900 text-white'
                  : 'border border-zinc-150 bg-zinc-50 text-zinc-800'
              }`}
            >
              {m.role === 'assistant' && (
                <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-zinc-400">
                  <Sparkles className="h-3 w-3" />
                  AI
                </div>
              )}
              <p className="whitespace-pre-wrap">{m.content}</p>
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl border border-zinc-150 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Searching resume…
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="mt-3 flex items-center gap-2 border-t border-zinc-100 pt-3"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about this candidate…"
          disabled={sending}
        />
        <Button
          type="submit"
          size="icon"
          disabled={sending || !input.trim()}
          className="shrink-0 bg-zinc-900 text-white hover:bg-zinc-800"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
