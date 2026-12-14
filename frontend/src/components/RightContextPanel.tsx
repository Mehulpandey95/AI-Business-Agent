import React from 'react';
import { CONNECTED_MODULES } from '../data/businessContext.ts';
import type { AssistantConfig } from '../types/assistant.ts';

interface RightContextPanelProps {
  activeContextModules: string[];
  hasActiveConversation: boolean;
  config: AssistantConfig;
  isDesktopOpen: boolean;
  isMobileOpen: boolean;
  onClose: () => void;
  onToggleAuthorizedLedger: () => void;
}

export const RightContextPanel: React.FC<RightContextPanelProps> = ({
  activeContextModules,
  hasActiveConversation,
  config,
  isDesktopOpen,
  isMobileOpen,
  onClose,
  onToggleAuthorizedLedger,
}) => {
  const isAuthorized = config.authorizedLedger;

  return (
    <aside
      aria-label="Business context"
      className={[
        'fixed xl:sticky top-0 right-0 z-40 h-screen w-[300px] shrink-0 bg-light-surface-container-low border-l border-light-outline-variant flex flex-col transition-transform duration-panel-toggle ease-panel-toggle',
        isMobileOpen ? 'translate-x-0' : 'translate-x-full xl:translate-x-0',
        !isDesktopOpen ? 'xl:hidden' : '',
      ].join(' ')}
    >
      {/* Panel Header */}
      <div className="p-gutter-lg border-b border-light-outline-variant flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
            domain
          </span>
          <h2 className="font-title text-title-sm text-light-on-surface">Business context</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse business context panel"
          className="inline-flex items-center justify-center w-8 h-8 rounded-sm text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            close
          </span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto subtle-scroll p-gutter-lg flex flex-col gap-gutter-lg">
        {/* Business Identity & Reporting Period */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-start justify-between gap-gutter-sm">
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant block">
                Business
              </span>
              <p className="font-title text-title-sm text-light-on-surface">
                Northstar Retail Group
              </p>
            </div>
            <span className="px-gutter-sm py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm shrink-0">
              Verified
            </span>
          </div>

          <div className="grid grid-cols-1 gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant">
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant block">
                Category
              </span>
              <p className="font-body text-body-sm text-light-on-surface">
                Multi-Channel Retail &amp; Wholesale
              </p>
            </div>
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant block">
                Current reporting period
              </span>
              <p className="font-body text-body-sm text-light-on-surface tabular-nums">
                Dec 1 – Dec 13, 2026 (MTD)
              </p>
            </div>
          </div>
        </section>

        {/* Data Availability Status */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h3 className="font-title text-title-sm text-light-on-surface">Data availability</h3>
            <span
              className={[
                'inline-flex items-center gap-gutter-xs font-label text-label-sm px-gutter-sm py-0.5 rounded-full shrink-0',
                isAuthorized
                  ? 'text-on-success-container bg-success-container'
                  : 'text-on-warning-container bg-warning-container',
              ].join(' ')}
            >
              {isAuthorized ? 'Authorized' : 'Awaiting auth'}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {isAuthorized
              ? 'Connected to your verified Meridian business ledger. Restricted modules and unavailable periods are labeled as missing information.'
              : 'Financial figures are withheld until ledger authorization is enabled or a business document is attached.'}
          </p>
          <button
            type="button"
            onClick={onToggleAuthorizedLedger}
            className="mt-gutter-xs w-full px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-sm text-light-on-surface transition-colors duration-state-change"
          >
            {isAuthorized ? 'Switch to strict awaiting-auth mode' : 'Authorize business ledger'}
          </button>
        </section>

        {/* Connected Business Modules */}
        <section className="flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-sm text-light-on-surface">Connected modules</h3>
          <ul className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md divide-y divide-light-outline-variant">
            {CONNECTED_MODULES.map((mod) => {
              const badgeClass =
                mod.status === 'Ready'
                  ? isAuthorized
                    ? 'text-on-success-container bg-success-container'
                    : 'text-on-warning-container bg-warning-container'
                  : mod.status === 'Restricted'
                    ? 'text-on-warning-container bg-warning-container'
                    : 'text-on-info-container bg-info-container';

              const label =
                mod.status === 'Ready' && !isAuthorized ? 'Awaiting auth' : mod.status;

              return (
                <li
                  key={mod.name}
                  className="px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm"
                >
                  <span className="font-body text-body-sm text-light-on-surface">{mod.name}</span>
                  <span
                    className={`font-label text-label-sm px-gutter-sm py-0.5 rounded-full shrink-0 ${badgeClass}`}
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Active Thread Context */}
        <section className="flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-sm text-light-on-surface">Active thread context</h3>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-wrap gap-gutter-xs">
            {hasActiveConversation && activeContextModules.length > 0 ? (
              activeContextModules.map((modName) => (
                <span
                  key={modName}
                  className="px-gutter-sm py-0.5 rounded-full bg-light-surface-container border border-light-outline-variant font-label text-label-sm text-light-on-surface"
                >
                  {modName}
                </span>
              ))
            ) : (
              <span className="font-body text-body-sm text-light-on-surface-variant">
                No records queried yet in this session.
              </span>
            )}
          </div>
        </section>
      </div>
    </aside>
  );
};
