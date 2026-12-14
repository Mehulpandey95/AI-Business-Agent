import React, { useEffect, useState } from 'react';
import type { AssistantConfig } from '../types/assistant.ts';

interface SettingsModalProps {
  isOpen: boolean;
  config: AssistantConfig;
  onClose: () => void;
  onSave: (nextConfig: AssistantConfig) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  config,
  onClose,
  onSave,
}) => {
  const [backendMode, setBackendMode] = useState<'builtin' | 'custom'>(config.backendMode);
  const [apiBaseUrl, setApiBaseUrl] = useState(config.apiBaseUrl);
  const [wsUrl, setWsUrl] = useState(config.wsUrl);
  const [strictVerification, setStrictVerification] = useState(config.strictVerification);
  const [authorizedLedger, setAuthorizedLedger] = useState(config.authorizedLedger);

  useEffect(() => {
    if (isOpen) {
      setBackendMode(config.backendMode);
      setApiBaseUrl(config.apiBaseUrl);
      setWsUrl(config.wsUrl);
      setStrictVerification(config.strictVerification);
      setAuthorizedLedger(config.authorizedLedger);
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const handleSave = () => {
    onSave({
      backendMode,
      apiBaseUrl: apiBaseUrl.trim(),
      wsUrl: wsUrl.trim(),
      strictVerification,
      authorizedLedger,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-lg bg-light-inverse-surface/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-lg shadow-xl p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-md">
          <h2 id="settings-modal-title" className="font-headline text-title-lg text-light-on-surface">
            AI Assistant settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 rounded-sm inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">Backend Connection</span>
            <div className="grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container border border-light-outline-variant gap-gutter-xs">
              <button
                type="button"
                onClick={() => setBackendMode('builtin')}
                className={[
                  'px-gutter-sm py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change',
                  backendMode === 'builtin'
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface',
                ].join(' ')}
              >
                Meridian Built-in
              </button>
              <button
                type="button"
                onClick={() => setBackendMode('custom')}
                className={[
                  'px-gutter-sm py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change',
                  backendMode === 'custom'
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface',
                ].join(' ')}
              >
                Custom FastAPI
              </button>
            </div>
          </div>

          {backendMode === 'custom' ? (
            <>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  FastAPI Backend Base URL
                </span>
                <input
                  type="url"
                  value={apiBaseUrl}
                  onChange={(e) => setApiBaseUrl(e.target.value)}
                  placeholder="http://127.0.0.1:8000"
                  className="w-full px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-sm font-mono text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Gemini Live WebSocket URL
                </span>
                <input
                  type="url"
                  value={wsUrl}
                  onChange={(e) => setWsUrl(e.target.value)}
                  placeholder="ws://127.0.0.1:8000/ws"
                  className="w-full px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-sm font-mono text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary outline-none"
                />
              </label>
            </>
          ) : (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Active server endpoints
              </span>
              <span className="font-mono text-body-sm text-light-on-surface">
                POST /api/chat/stream · SSE
              </span>
              <span className="font-mono text-body-sm text-light-on-surface">
                WS /ws · PCM 16kHz Gemini Live
              </span>
            </div>
          )}

          <label className="flex items-center justify-between pt-gutter-xs cursor-pointer">
            <div>
              <span className="font-label text-label-md text-light-on-surface block">
                Strict data verification
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Never estimate missing financial figures
              </span>
            </div>
            <input
              type="checkbox"
              checked={strictVerification}
              onChange={(e) => setStrictVerification(e.target.checked)}
              className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
          </label>

          <label className="flex items-center justify-between pt-gutter-xs cursor-pointer">
            <div>
              <span className="font-label text-label-md text-light-on-surface block">
                Authorized business ledger
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Include verified Northstar Retail Group MTD data
              </span>
            </div>
            <input
              type="checkbox"
              checked={authorizedLedger}
              onChange={(e) => setAuthorizedLedger(e.target.checked)}
              className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-lg py-gutter-sm rounded border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
          >
            Save settings
          </button>
        </div>
      </div>
    </div>
  );
};
