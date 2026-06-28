'use client';

import ReactMarkdown from 'react-markdown';

export default function MarkdownView({ content }: { content: string }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-zinc-700">
      <ReactMarkdown
        components={{
          h1: ({ children }) => (
            <h1 className="mt-4 text-base font-semibold text-zinc-900">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-4 border-b border-zinc-100 pb-1 text-sm font-semibold uppercase tracking-wide text-zinc-800">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-3 text-sm font-semibold text-zinc-800">{children}</h3>
          ),
          p: ({ children }) => <p className="text-zinc-700">{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-5 text-zinc-700">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-5 text-zinc-700">{children}</ol>
          ),
          li: ({ children }) => <li className="text-zinc-700">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-zinc-900">{children}</strong>
          ),
          code: ({ children }) => (
            <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs text-zinc-800">
              {children}
            </code>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
