import React from 'react';
import { SUGGESTED_PROMPTS } from '../data/businessContext.ts';

interface WelcomeScreenProps {
  onSelectPrompt: (promptText: string) => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onSelectPrompt }) => {
  return (
    <section className="max-w-3xl mx-auto py-gutter-lg flex flex-col gap-section">
      <div className="text-center flex flex-col items-center gap-gutter-md pt-gutter-lg">
        <div className="w-12 h-12 rounded-md bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-primary">
          <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
            smart_toy
          </span>
        </div>
        <h2 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
          Good morning! How can I help your business today?
        </h2>
        <p className="font-body text-body-lg text-light-on-surface-variant max-w-xl text-pretty">
          Your intelligent business partner for insights, decisions and everyday operations.
        </p>
      </div>

      {/* 8 Clickable Suggested Prompts */}
      <div className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Suggested business prompts
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Click any prompt to begin
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          {SUGGESTED_PROMPTS.map((item) => (
            <button
              key={item.text}
              type="button"
              onClick={() => onSelectPrompt(item.text)}
              className="text-left bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg hover:border-light-primary hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary transition-colors duration-state-change flex items-start gap-gutter-md group"
            >
              <span className="w-9 h-9 rounded bg-light-surface-container-low border border-light-outline-variant text-light-primary flex items-center justify-center shrink-0 group-hover:bg-light-primary group-hover:text-light-on-primary transition-colors duration-state-change">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {item.icon}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-label text-label-sm text-light-on-surface-variant block mb-0.5">
                  {item.category}
                </span>
                <span className="font-title text-title-sm text-light-on-surface block">
                  {item.text}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
