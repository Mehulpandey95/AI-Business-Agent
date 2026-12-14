
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChatMessages } from './components/ChatMessages.tsx';
import { LeftSidebar } from './components/LeftSidebar.tsx';
import { RightContextPanel } from './components/RightContextPanel.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { VoiceWorkspace } from './components/VoiceWorkspace.tsx';
import { WelcomeScreen } from './components/WelcomeScreen.tsx';
import { DEFAULT_CONFIG, INITIAL_CONVERSATIONS } from './data/businessContext.ts';
import type {
  AssistantConfig,
  AttachmentPayload,
  ChatMessage,
  Conversation,
  MessageMeta,
} from './types/assistant.ts';

const STORAGE_CONVERSATIONS_KEY = 'meridian_ai_conversations_v2';
const STORAGE_CONFIG_KEY = 'meridian_ai_config_v2';

function safeReadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage restrictions
  }
}

async function fileToAttachmentPayload(file: File): Promise<AttachmentPayload> {
  const name = file.name;
  const mimeType = file.type || 'application/octet-stream';
  const size = file.size;

  const isTextLike =
    mimeType.startsWith('text/') ||
    /\.(csv|txt|json|md|tsv|log)$/i.test(name);

  if (isTextLike) {
    const textContent = await file.text();
    return { name, mimeType: mimeType || 'text/plain', size, textContent };
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;

  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }

  const base64Data = btoa(binary);
  return { name, mimeType, size, base64Data };
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    safeReadStorage<Conversation[]>(STORAGE_CONVERSATIONS_KEY, INITIAL_CONVERSATIONS)
  );

  const [config, setConfig] = useState<AssistantConfig>(() =>
    safeReadStorage<AssistantConfig>(STORAGE_CONFIG_KEY, DEFAULT_CONFIG)
  );

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'all' | 'saved'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMode, setActiveMode] = useState<'text' | 'voice'>('text');

  const [isLeftDesktopCollapsed, setIsLeftDesktopCollapsed] = useState(false);
  const [isLeftMobileOpen, setIsLeftMobileOpen] = useState(false);
  const [isRightDesktopOpen, setIsRightDesktopOpen] = useState(true);
  const [isRightMobileOpen, setIsRightMobileOpen] = useState(false);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [composerText, setComposerText] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    safeWriteStorage(STORAGE_CONVERSATIONS_KEY, conversations);
  }, [conversations]);

  useEffect(() => {
    safeWriteStorage(STORAGE_CONFIG_KEY, config);
  }, [config]);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || null;

  const scrollToBottom = useCallback(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop =
        scrollContainerRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [activeConversation?.messages.length, scrollToBottom]);

  const closeMobileDrawers = useCallback(() => {
    setIsLeftMobileOpen(false);
    setIsRightMobileOpen(false);
  }, []);

  const streamAssistantReply = useCallback(
    async (
      convId: string,
      userMessage: string,
      historyBeforeUser: Array<{ role: 'user' | 'assistant'; content: string }>,
      filesForMessage: File[]
    ) => {
      setIsStreaming(true);

      const assistantMsgId =
        `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      const thinkingMsg: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        isThinking: true,
        meta: {
          hasVerifiedData: config.authorizedLedger || filesForMessage.length > 0,
          hasRecommendations: true,
          hasMissingInfo: !config.authorizedLedger,
        },
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? { ...c, messages: [...c.messages, thinkingMsg] }
            : c
        )
      );

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const attachmentPayloads = await Promise.all(
          filesForMessage.map((f) => fileToAttachmentPayload(f))
        );

        const endpoint =
          config.backendMode === 'custom' && config.apiBaseUrl
            ? `${config.apiBaseUrl.replace(/\/$/, '')}/api/chat/stream`
            : '/api/chat/stream';

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: userMessage,
            history: historyBeforeUser,
            attachments: attachmentPayloads,
            strictVerification: config.strictVerification,
            authorizedLedger: config.authorizedLedger,
          }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          let errDetail = `Backend returned HTTP ${response.status}`;

          try {
            const errJson = (await response.json()) as {
              error?: string;
              detail?: string;
            };

            errDetail = errJson.error || errJson.detail || errDetail;
          } catch {
            // Ignore response parsing errors
          }

          throw new Error(errDetail);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let buffer = '';
        let accumulatedText = '';
        let latestMeta: MessageMeta | undefined;

        const updateAssistantMessage = (patch: Partial<ChatMessage>) => {
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== convId) return c;

              return {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId ? { ...m, ...patch } : m
                ),
              };
            })
          );
        };

        const processPayload = (payloadStr: string) => {
          if (!payloadStr || payloadStr === '[DONE]') return;

          const parsed = JSON.parse(payloadStr) as {
            type?: string;
            text?: string;
            error?: string;
            detail?: string;
            meta?: MessageMeta;
            contextModules?: string[];
          };

          if (parsed.type === 'meta') {
            latestMeta = parsed.meta;

            if (parsed.contextModules?.length) {
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === convId
                    ? { ...c, contextModules: parsed.contextModules! }
                    : c
                )
              );
            }

            updateAssistantMessage({ meta: latestMeta });
            return;
          }

          if (parsed.type === 'error' || parsed.error || parsed.detail) {
            throw new Error(
              parsed.error || parsed.detail || 'Error streaming response.'
            );
          }

          // Supports both the existing FastAPI {"text":"..."} format
          // and the Stitch frontend {"type":"chunk","text":"..."} format.
          if (
            (parsed.type === 'chunk' || !parsed.type) &&
            typeof parsed.text === 'string'
          ) {
            accumulatedText += parsed.text;

            updateAssistantMessage({
              isThinking: false,
              content: accumulatedText,
              meta: latestMeta,
            });
          }
        };

        while (true) {
          const { done, value } = await reader.read();

          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split(/\r?\n\r?\n/);
          buffer = events.pop() || '';

          for (const rawEvent of events) {
            for (const line of rawEvent.split(/\r?\n/)) {
              const trimmed = line.trim();

              if (!trimmed.startsWith('data:')) continue;

              const payloadStr = trimmed.slice(5).trim();

              try {
                processPayload(payloadStr);
              } catch (parseErr) {
                if (parseErr instanceof SyntaxError) {
                  // Ignore malformed or non-JSON SSE messages.
                  console.warn('Ignoring invalid SSE payload:', payloadStr);
                } else {
                  throw parseErr;
                }
              }
            }
          }
        }

        // Process any final buffered event.
        if (buffer.trim()) {
          for (const line of buffer.split(/\r?\n/)) {
            const trimmed = line.trim();

            if (trimmed.startsWith('data:')) {
              try {
                processPayload(trimmed.slice(5).trim());
              } catch (parseErr) {
                if (!(parseErr instanceof SyntaxError)) throw parseErr;
              }
            }
          }
        }

        if (!accumulatedText) {
          updateAssistantMessage({
            isThinking: false,
            isError: true,
            content: 'No response text was received from the assistant.',
          });
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          setConversations((prev) =>
            prev.map((c) =>
              c.id !== convId
                ? c
                : {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            isThinking: false,
                            content: m.content || '_Generation stopped by user._',
                          }
                        : m
                    ),
                  }
            )
          );
        } else {
          const errorMessage =
            err instanceof Error
              ? err.message
              : 'Failed to reach assistant backend.';

          setConversations((prev) =>
            prev.map((c) =>
              c.id !== convId
                ? c
                : {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            isThinking: false,
                            isError: true,
                            content: errorMessage,
                          }
                        : m
                    ),
                  }
            )
          );
        }
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [config]
  );

  const sendMessage = useCallback(
    (textToSend: string, files: File[] = []) => {
      const trimmed = textToSend.trim();

      if (!trimmed || isStreaming) return;

      const userMsg: ChatMessage = {
        id: `msg-${Date.now()}-u`,
        role: 'user',
        content: trimmed,
        attachments: files.length > 0 ? files.map((f) => f.name) : undefined,
      };

      if (!activeConversationId) {
        const newId = `conv-${Date.now()}`;

        const newConv: Conversation = {
          id: newId,
          title: trimmed.length > 42 ? `${trimmed.slice(0, 42)}...` : trimmed,
          group: 'Today',
          saved: false,
          contextModules: ['Sales & revenue', 'Expenses', 'Business reports'],
          messages: [userMsg],
        };

        setConversations((prev) => [newConv, ...prev]);
        setActiveConversationId(newId);

        if (activeMode === 'voice') setActiveMode('text');

        streamAssistantReply(newId, trimmed, [], files);
      } else {
        const existing = conversations.find(
          (c) => c.id === activeConversationId
        );

        const historyBeforeUser = (existing?.messages || []).map((m) => ({
          role: m.role,
          content: m.content,
        }));

        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConversationId
              ? { ...c, messages: [...c.messages, userMsg] }
              : c
          )
        );

        streamAssistantReply(
          activeConversationId,
          trimmed,
          historyBeforeUser,
          files
        );
      }
    },
    [
      activeConversationId,
      activeMode,
      conversations,
      isStreaming,
      streamAssistantReply,
    ]
  );

  const handleSendText = () => {
    if (!composerText.trim() || isStreaming) return;

    const text = composerText;
    const files = [...attachedFiles];

    setComposerText('');
    setAttachedFiles([]);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    sendMessage(text, files);
  };

  const handleRegenerateOrRetry = (assistantIndex: number) => {
    if (!activeConversation || isStreaming) return;

    const prevUser = activeConversation.messages[assistantIndex - 1];

    if (!prevUser || prevUser.role !== 'user') return;

    const historyBeforeUser = activeConversation.messages
      .slice(0, assistantIndex - 1)
      .map((m) => ({ role: m.role, content: m.content }));

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? { ...c, messages: c.messages.slice(0, assistantIndex) }
          : c
      )
    );

    streamAssistantReply(
      activeConversation.id,
      prevUser.content,
      historyBeforeUser,
      []
    );
  };

  const handleFeedback = (messageId: string, feedback: 'up' | 'down') => {
    if (!activeConversationId) return;

    setConversations((prev) =>
      prev.map((c) =>
        c.id !== activeConversationId
          ? c
          : {
              ...c,
              messages: c.messages.map((m) =>
                m.id === messageId
                  ? {
                      ...m,
                      feedback: m.feedback === feedback ? null : feedback,
                    }
                  : m
              ),
            }
      )
    );
  };

  const handleToggleRightPanel = () => {
    if (window.innerWidth < 1280) {
      setIsRightMobileOpen((prev) => !prev);
    } else {
      setIsRightDesktopOpen((prev) => !prev);
    }
  };

  const handleCloseRightPanel = () => {
    if (window.innerWidth < 1280) {
      setIsRightMobileOpen(false);
    } else {
      setIsRightDesktopOpen(false);
    }
  };

  const handleCollapseLeft = () => {
    if (window.innerWidth < 1024) {
      setIsLeftMobileOpen(false);
    } else {
      setIsLeftDesktopCollapsed(true);
    }
  };

  const showBackdrop = isLeftMobileOpen || isRightMobileOpen;

  return (
    <div className="min-h-screen flex bg-light-surface-container-lowest text-light-on-surface relative overflow-x-hidden">
      {showBackdrop && (
        <div
          onClick={closeMobileDrawers}
          className="fixed inset-0 bg-light-inverse-surface/35 z-30 xl:hidden transition-opacity duration-panel-toggle"
        />
      )}

      <LeftSidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        filterTab={filterTab}
        searchQuery={searchQuery}
        isDesktopCollapsed={isLeftDesktopCollapsed}
        isMobileOpen={isLeftMobileOpen}
        onFilterTabChange={setFilterTab}
        onSearchChange={setSearchQuery}
        onNewChat={() => {
          setActiveConversationId(null);
          if (activeMode === 'voice') setActiveMode('text');
          closeMobileDrawers();
        }}
        onSelectConversation={(id) => {
          setActiveConversationId(id);
          if (activeMode === 'voice') setActiveMode('text');
          closeMobileDrawers();
        }}
        onToggleSave={(id) => {
          setConversations((prev) =>
            prev.map((c) =>
              c.id === id ? { ...c, saved: !c.saved } : c
            )
          );
        }}
        onRenameConversation={(id, title) => {
          setConversations((prev) =>
            prev.map((c) => (c.id === id ? { ...c, title } : c))
          );
        }}
        onDeleteConversation={(id) => {
          setConversations((prev) => prev.filter((c) => c.id !== id));

          if (activeConversationId === id) {
            setActiveConversationId(null);
          }
        }}
        onCollapseLeft={handleCollapseLeft}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <main className="flex-1 min-w-0 min-h-screen flex flex-col bg-light-surface-container-lowest">
        <header className="sticky top-0 z-20 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <button
              type="button"
              onClick={() => setIsLeftMobileOpen(true)}
              aria-label="Open conversation sidebar"
              className="inline-flex items-center justify-center w-9 h-9 rounded-sm text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change lg:hidden"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                menu
              </span>
            </button>

            {isLeftDesktopCollapsed && (
              <button
                type="button"
                onClick={() => setIsLeftDesktopCollapsed(false)}
                aria-label="Expand left sidebar"
                className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-sm text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  dock_to_left
                </span>
              </button>
            )}

            <div className="min-w-0 flex items-center gap-gutter-sm">
              <h1 className="font-title text-title-md text-light-on-surface truncate">
                {activeConversation ? activeConversation.title : 'New business briefing'}
              </h1>
              <span className="hidden sm:inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full bg-info-container text-on-info-container font-label text-label-sm shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-info" />
                <span>Enterprise Assistant</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={handleToggleRightPanel}
              aria-label="Toggle Business Context panel"
              aria-expanded={isRightDesktopOpen || isRightMobileOpen}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
                business_center
              </span>
              <span className="font-label text-label-md hidden sm:inline whitespace-nowrap">
                Business context
              </span>
            </button>
          </div>
        </header>

        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto subtle-scroll px-gutter-lg sm:px-gutter-xl py-gutter-xl"
        >
          {activeMode === 'voice' ? (
            <VoiceWorkspace config={config} isActiveView={activeMode === 'voice'} />
          ) : !activeConversation ? (
            <WelcomeScreen onSelectPrompt={(prompt) => sendMessage(prompt, [])} />
          ) : (
            <ChatMessages
              messages={activeConversation.messages}
              onRegenerate={handleRegenerateOrRetry}
              onRetry={handleRegenerateOrRetry}
              onFeedback={handleFeedback}
            />
          )}
        </div>

        <footer className="sticky bottom-0 z-20 bg-light-surface-container-lowest border-t border-light-outline-variant px-gutter-lg sm:px-gutter-xl py-gutter-md">
          <div className="max-w-3xl mx-auto flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-md">
              <div
                role="tablist"
                aria-label="Assistant interaction mode"
                className="inline-flex p-gutter-xs rounded-full bg-light-surface-container border border-light-outline-variant gap-gutter-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'text'}
                  onClick={() => setActiveMode('text')}
                  className={[
                    'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change',
                    activeMode === 'text'
                      ? 'bg-light-primary text-light-on-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface',
                  ].join(' ')}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    chat_bubble
                  </span>
                  <span className="font-label text-label-md whitespace-nowrap">
                    TEXT MODE
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'voice'}
                  onClick={() => setActiveMode('voice')}
                  className={[
                    'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change',
                    activeMode === 'voice'
                      ? 'bg-light-primary text-light-on-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface',
                  ].join(' ')}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    mic
                  </span>
                  <span className="font-label text-label-md whitespace-nowrap">
                    VOICE MODE
                  </span>
                </button>
              </div>

              <span className="hidden sm:inline-block font-body text-body-sm text-light-on-surface-variant">
                Enter to send · Shift+Enter for new line
              </span>
            </div>

            {activeMode === 'text' && (
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-sm focus-within:border-light-primary focus-within:bg-light-surface-container-lowest transition-colors duration-state-change shadow-sm">
                {attachedFiles.length > 0 && (
                  <div className="flex flex-wrap items-center gap-gutter-xs px-gutter-sm pt-gutter-xs pb-gutter-sm">
                    {attachedFiles.map((file, index) => (
                      <span
                        key={`${file.name}-${index}`}
                        className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded bg-light-surface-container border border-light-outline-variant font-label text-label-sm text-light-on-surface"
                      >
                        <span className="material-symbols-outlined text-[14px] text-light-primary" aria-hidden="true">
                          description
                        </span>
                        <span>{file.name}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${file.name}`}
                          onClick={() =>
                            setAttachedFiles((prev) =>
                              prev.filter((_, i) => i !== index)
                            )
                          }
                          className="ml-1 text-light-on-surface-variant hover:text-light-error"
                        >
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            close
                          </span>
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-end gap-gutter-sm">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.csv,.xlsx,.xls,.docx,.txt,.json,.md"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = e.target.files
                        ? Array.from(e.target.files)
                        : [];

                      if (files.length > 0) {
                        setAttachedFiles((prev) => [...prev, ...files]);
                      }

                      e.target.value = '';
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Attach business document"
                    title="Attach supported business document"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-sm text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container shrink-0 transition-colors duration-state-change"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      attach_file
                    </span>
                  </button>

                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={composerText}
                    onChange={(e) => {
                      setComposerText(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height =
                        `${Math.min(e.target.scrollHeight, 160)}px`;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendText();
                      }
                    }}
                    placeholder="Ask about revenue, expenses, inventory, customer payments, or reports..."
                    className="flex-1 bg-transparent border-0 focus:ring-0 focus:outline-none resize-none py-gutter-sm px-gutter-xs text-body-md text-light-on-surface placeholder:text-light-on-surface-variant max-h-40"
                  />

                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={() => abortControllerRef.current?.abort()}
                      className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-error-container text-light-on-error-container hover:opacity-90 shrink-0 transition-colors duration-state-change"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        stop_circle
                      </span>
                      <span className="font-label text-label-md">Stop</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSendText}
                      disabled={!composerText.trim()}
                      aria-label="Send message"
                      className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-45 disabled:pointer-events-none shrink-0 transition-colors duration-state-change shadow-sm"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_upward
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <p className="font-body text-body-sm text-light-on-surface-variant text-center">
              Verified business figures appear only when authorized by your backend. Never share passwords in chat.
            </p>
          </div>
        </footer>
      </main>

      <RightContextPanel
        activeContextModules={activeConversation?.contextModules || []}
        hasActiveConversation={Boolean(activeConversation)}
        config={config}
        isDesktopOpen={isRightDesktopOpen}
        isMobileOpen={isRightMobileOpen}
        onClose={handleCloseRightPanel}
        onToggleAuthorizedLedger={() =>
          setConfig((prev) => ({
            ...prev,
            authorizedLedger: !prev.authorizedLedger,
          }))
        }
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        config={config}
        onClose={() => setIsSettingsOpen(false)}
        onSave={(nextConfig) => setConfig(nextConfig)}
      />
    </div>
  );
}
