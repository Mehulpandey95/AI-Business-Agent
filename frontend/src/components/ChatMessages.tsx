import React, { useState } from 'react';
import type { ChatMessage } from '../types/assistant.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';

interface ChatMessagesProps {
  messages: ChatMessage[];
  onRegenerate: (assistantIndex: number) => void;
  onRetry: (assistantIndex: number) => void;
  onFeedback: (messageId: string, feedback: 'up' | 'down') => void;
}

export const ChatMessages: React.FC<ChatMessagesProps> = ({
  messages,
  onRegenerate,
  onRetry,
  onFeedback,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (msg: ChatMessage) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(msg.content).catch(() => {});
    }
    setCopiedId(msg.id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === msg.id ? null : prev));
    }, 1500);
  };

  return (
    <section
      aria-live="polite"
      className="max-w-3xl mx-auto flex flex-col gap-gutter-xl pb-gutter-lg"
    >
      {messages.map((msg, idx) => {
        if (msg.role === 'user') {
          return (
            <div key={msg.id} className="flex justify-end">
              <div className="max-w-[82%] bg-light-primary text-light-on-primary rounded-lg rounded-br-sm px-gutter-lg py-gutter-md shadow-sm flex flex-col gap-gutter-sm">
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-gutter-xs">
                    {msg.attachments.map((fileName) => (
                      <span
                        key={fileName}
                        className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded bg-light-primary-container text-light-on-primary-container font-label text-label-sm"
                      >
                        <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                          description
                        </span>
                        <span>{fileName}</span>
                      </span>
                    ))}
                  </div>
                )}
                <p className="font-body text-body-md whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
          );
        }

        const isCopied = copiedId === msg.id;

        return (
          <div key={msg.id} className="flex items-start gap-gutter-md">
            <div className="w-8 h-8 rounded bg-light-surface-container-low border border-light-outline-variant text-light-primary flex items-center justify-center shrink-0 mt-1">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                smart_toy
              </span>
            </div>

            <div className="flex-1 min-w-0 flex flex-col gap-gutter-sm">
              {msg.meta &&
                (msg.meta.hasVerifiedData ||
                  msg.meta.hasRecommendations ||
                  msg.meta.hasMissingInfo) && (
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    {msg.meta.hasVerifiedData && (
                      <span className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          verified
                        </span>
                        Verified business data
                      </span>
                    )}
                    {msg.meta.hasRecommendations && (
                      <span className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-info-container text-on-info-container font-label text-label-sm">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          psychology
                        </span>
                        AI-generated recommendations
                      </span>
                    )}
                    {msg.meta.hasMissingInfo && (
                      <span className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          info
                        </span>
                        Missing information
                      </span>
                    )}
                  </div>
                )}

              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg rounded-tl-sm px-gutter-lg py-gutter-md shadow-sm">
                {msg.isThinking ? (
                  <div className="flex items-center gap-gutter-sm py-gutter-xs">
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Analysing business context
                    </span>
                    <span className="flex gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-light-primary typing-dot-1" />
                      <span className="w-1.5 h-1.5 rounded-full bg-light-primary typing-dot-2" />
                      <span className="w-1.5 h-1.5 rounded-full bg-light-primary typing-dot-3" />
                    </span>
                  </div>
                ) : msg.isError ? (
                  <div className="bg-light-error-container text-light-on-error-container rounded p-gutter-md flex items-center justify-between gap-gutter-md">
                    <span className="font-body text-body-sm">{msg.content}</span>
                    <button
                      type="button"
                      onClick={() => onRetry(idx)}
                      className="font-label text-label-md underline shrink-0"
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <MarkdownRenderer content={msg.content} />
                )}
              </div>

              {!msg.isThinking && !msg.isError && (
                <div className="flex flex-wrap items-center gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => handleCopy(msg)}
                    className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container font-label text-label-sm transition-colors duration-state-change"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      content_copy
                    </span>
                    <span>{isCopied ? 'Copied' : 'Copy'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRegenerate(idx)}
                    className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container font-label text-label-sm transition-colors duration-state-change"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      refresh
                    </span>
                    <span>Regenerate</span>
                  </button>

                  <button
                    type="button"
                    aria-label="Helpful"
                    onClick={() => onFeedback(msg.id, 'up')}
                    className={[
                      'inline-flex items-center justify-center w-7 h-7 rounded-sm transition-colors duration-state-change',
                      msg.feedback === 'up'
                        ? 'text-success bg-success-container'
                        : 'text-light-on-surface-variant hover:text-success hover:bg-success-container',
                    ].join(' ')}
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      thumb_up
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-label="Not helpful"
                    onClick={() => onFeedback(msg.id, 'down')}
                    className={[
                      'inline-flex items-center justify-center w-7 h-7 rounded-sm transition-colors duration-state-change',
                      msg.feedback === 'down'
                        ? 'text-light-error bg-light-error-container'
                        : 'text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container',
                    ].join(' ')}
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      thumb_down
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
};
