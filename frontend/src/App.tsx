
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  onAuthStateChanged,
  signOut,
  type User,
} from "firebase/auth";

import { doc, getDoc } from "firebase/firestore";

import { auth, db } from "./firebase";
import LoginPage from "./LoginPage";
import BusinessSetup from "./pages/BusinessSetup";

import { ChatMessages } from "./components/ChatMessages";
import { SettingsModal } from "./components/SettingsModal";
import { VoiceWorkspace } from "./components/VoiceWorkspace";
import { WelcomeScreen } from "./components/WelcomeScreen";

import {
  DEFAULT_CONFIG,
  INITIAL_CONVERSATIONS,
} from "./data/businessContext";

import type {
  AssistantConfig,
  AttachmentPayload,
  ChatMessage,
  Conversation,
  MessageMeta,
} from "./types/assistant";

const STORAGE_CONVERSATIONS_KEY = "meridian_ai_conversations_v2";
const STORAGE_CONFIG_KEY = "meridian_ai_config_v2";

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

async function fileToAttachmentPayload(
  file: File
): Promise<AttachmentPayload> {
  const name = file.name;
  const mimeType = file.type || "application/octet-stream";
  const size = file.size;

  const isTextLike =
    mimeType.startsWith("text/") ||
    /\.(csv|txt|json|md|tsv|log)$/i.test(name);

  if (isTextLike) {
    return {
      name,
      mimeType,
      size,
      textContent: await file.text(),
    };
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  let binary = "";
  const chunkSize = 0x8000;

  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, i + chunkSize)
    );
  }

  return {
    name,
    mimeType,
    size,
    base64Data: btoa(binary),
  };
}

const MODULES = [
  {
    name: "My Business",
    description: "Business profile and organization details",
    icon: "business",
  },
  {
    name: "Employees",
    description: "Manage employees and your team",
    icon: "groups",
  },
  {
    name: "Payroll",
    description: "Salary records and payslips",
    icon: "payments",
  },
  {
    name: "Attendance & Leave",
    description: "Attendance records and leave requests",
    icon: "event_available",
  },
  {
    name: "Expenses & Revenue",
    description: "Track income and business expenses",
    icon: "account_balance",
  },
  {
    name: "Projects & Operations",
    description: "Manage projects and daily operations",
    icon: "work",
  },
  {
    name: "Industry Modules",
    description: "Tools designed for your industry",
    icon: "extension",
  },
  {
    name: "Reports & Analytics",
    description: "Business reports and performance",
    icon: "analytics",
  },
  {
    name: "Documents",
    description: "Store and organize business documents",
    icon: "folder",
  },
];

export default function App() {
  // Authentication
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  // Business
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [businessLoading, setBusinessLoading] = useState(false);
  const [businessError, setBusinessError] = useState("");

  // Dashboard
  const [activeModule, setActiveModule] = useState("Overview");
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);

  // Assistant
  const [conversations, setConversations] = useState<Conversation[]>(
    () =>
      safeReadStorage<Conversation[]>(
        STORAGE_CONVERSATIONS_KEY,
        INITIAL_CONVERSATIONS
      )
  );

  const [config, setConfig] = useState<AssistantConfig>(() =>
    safeReadStorage<AssistantConfig>(
      STORAGE_CONFIG_KEY,
      DEFAULT_CONFIG
    )
  );

  const [activeConversationId, setActiveConversationId] =
    useState<string | null>(null);

  const [activeMode, setActiveMode] = useState<"text" | "voice">("text");
  const [composerText, setComposerText] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [showHistory, setShowHistory] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // Firebase authentication listener
  useEffect(() => {
    let isMounted = true;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!isMounted) return;

      setAuthError("");
      setBusinessError("");
      setCurrentUser(user);
      setBusinessId(null);

      if (!user) {
        setBusinessLoading(false);
        setAuthLoading(false);
        setIsAssistantOpen(false);
        return;
      }

      setAuthLoading(false);
      setBusinessLoading(true);

      try {
        const userRef = doc(db, "users", user.uid);
        const snapshot = await getDoc(userRef);

        if (!isMounted) return;

        if (snapshot.exists()) {
          const data = snapshot.data();

          setBusinessId(
            typeof data.businessId === "string"
              ? data.businessId
              : null
          );
        } else {
          setBusinessId(null);
        }
      } catch (error) {
        console.error("Business profile error:", error);

        if (isMounted) {
          setBusinessError(
            "Unable to load your business profile. Please try again."
          );
        }
      } finally {
        if (isMounted) {
          setBusinessLoading(false);
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Persist assistant data
  useEffect(() => {
    safeWriteStorage(STORAGE_CONVERSATIONS_KEY, conversations);
  }, [conversations]);

  useEffect(() => {
    safeWriteStorage(STORAGE_CONFIG_KEY, config);
  }, [config]);

  const activeConversation =
    conversations.find(
      (conversation) => conversation.id === activeConversationId
    ) || null;

  // Scroll chat to bottom
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop =
        chatScrollRef.current.scrollHeight;
    }
  }, [activeConversation?.messages.length, isAssistantOpen]);

  // Assistant streaming
  const streamAssistantReply = useCallback(
    async (
      convId: string,
      userMessage: string,
      historyBeforeUser: Array<{
        role: "user" | "assistant";
        content: string;
      }>,
      filesForMessage: File[]
    ) => {
      setIsStreaming(true);

      const assistantMsgId =
        `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      const thinkingMessage: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        isThinking: true,
        meta: {
          hasVerifiedData:
            config.authorizedLedger || filesForMessage.length > 0,
          hasRecommendations: true,
          hasMissingInfo: !config.authorizedLedger,
        },
      };

      setConversations((prev) =>
        prev.map((conversation) =>
          conversation.id === convId
            ? {
                ...conversation,
                messages: [
                  ...conversation.messages,
                  thinkingMessage,
                ],
              }
            : conversation
        )
      );

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const attachmentPayloads = await Promise.all(
          filesForMessage.map(fileToAttachmentPayload)
        );

        const endpoint =
          config.backendMode === "custom" && config.apiBaseUrl
            ? `${config.apiBaseUrl.replace(/\/$/, "")}/api/chat/stream`
            : "/api/chat/stream";

        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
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
          let errorMessage = `Backend returned HTTP ${response.status}`;

          try {
            const errorData = await response.json();
            errorMessage =
              errorData.error || errorData.detail || errorMessage;
          } catch {
            // Ignore invalid error response
          }

          throw new Error(errorMessage);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let buffer = "";
        let accumulatedText = "";
        let latestMeta: MessageMeta | undefined;

        const updateAssistantMessage = (
          patch: Partial<ChatMessage>
        ) => {
          setConversations((prev) =>
            prev.map((conversation) =>
              conversation.id !== convId
                ? conversation
                : {
                    ...conversation,
                    messages: conversation.messages.map((message) =>
                      message.id === assistantMsgId
                        ? { ...message, ...patch }
                        : message
                    ),
                  }
            )
          );
        };

        const processPayload = (payload: string) => {
          if (!payload || payload === "[DONE]") return;

          const parsed = JSON.parse(payload) as {
            type?: string;
            text?: string;
            error?: string;
            detail?: string;
            meta?: MessageMeta;
            contextModules?: string[];
          };

          if (parsed.type === "meta") {
            latestMeta = parsed.meta;
            updateAssistantMessage({ meta: latestMeta });
            return;
          }

          if (parsed.type === "error" || parsed.error || parsed.detail) {
            throw new Error(
              parsed.error || parsed.detail || "Assistant error."
            );
          }

          if (
            (parsed.type === "chunk" || !parsed.type) &&
            typeof parsed.text === "string"
          ) {
            accumulatedText += parsed.text;

            updateAssistantMessage({
              content: accumulatedText,
              isThinking: false,
              meta: latestMeta,
            });
          }
        };

        while (true) {
          const { done, value } = await reader.read();

          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split(/\r?\n\r?\n/);
          buffer = events.pop() || "";

          for (const event of events) {
            for (const line of event.split(/\r?\n/)) {
              const trimmed = line.trim();

              if (!trimmed.startsWith("data:")) continue;

              try {
                processPayload(trimmed.slice(5).trim());
              } catch (error) {
                if (!(error instanceof SyntaxError)) throw error;
                console.warn("Invalid SSE payload:", error);
              }
            }
          }
        }

        if (buffer.trim()) {
          for (const line of buffer.split(/\r?\n/)) {
            const trimmed = line.trim();

            if (trimmed.startsWith("data:")) {
              processPayload(trimmed.slice(5).trim());
            }
          }
        }

        if (!accumulatedText) {
          updateAssistantMessage({
            isThinking: false,
            isError: true,
            content: "No response text was received from the assistant.",
          });
        }
      } catch (error) {
        const stopped =
          error instanceof Error && error.name === "AbortError";

        const message = stopped
          ? "_Generation stopped by user._"
          : error instanceof Error
            ? error.message
            : "Failed to reach assistant backend.";

        setConversations((prev) =>
          prev.map((conversation) =>
            conversation.id !== convId
              ? conversation
              : {
                  ...conversation,
                  messages: conversation.messages.map((item) =>
                    item.id === assistantMsgId
                      ? {
                          ...item,
                          isThinking: false,
                          isError: !stopped,
                          content: item.content || message,
                        }
                      : item
                  ),
                }
          )
        );
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [config]
  );

  // Send message
  const sendMessage = useCallback(
    (textToSend: string, files: File[] = []) => {
      const trimmed = textToSend.trim();

      if ((!trimmed && files.length === 0) || isStreaming) return;

      const finalMessage =
        trimmed || "Please read and analyze the attached file.";

      const userMessage: ChatMessage = {
        id: `msg-${Date.now()}-u`,
        role: "user",
        content: finalMessage,
        attachments:
          files.length > 0 ? files.map((file) => file.name) : undefined,
      };

      if (!activeConversationId) {
        const newId = `conv-${Date.now()}`;

        const newConversation: Conversation = {
          id: newId,
          title:
            finalMessage.length > 42
              ? `${finalMessage.slice(0, 42)}...`
              : finalMessage,
          group: "Today",
          saved: false,
          contextModules: [
            "Sales & revenue",
            "Expenses",
            "Business reports",
          ],
          messages: [userMessage],
        };

        setConversations((prev) => [
          newConversation,
          ...prev,
        ]);

        setActiveConversationId(newId);

        if (activeMode === "voice") setActiveMode("text");

        streamAssistantReply(
          newId,
          finalMessage,
          [],
          files
        );
      } else {
        const existing = conversations.find(
          (conversation) =>
            conversation.id === activeConversationId
        );

        const history = (existing?.messages || []).map((message) => ({
          role: message.role,
          content: message.content,
        }));

        setConversations((prev) =>
          prev.map((conversation) =>
            conversation.id === activeConversationId
              ? {
                  ...conversation,
                  messages: [
                    ...conversation.messages,
                    userMessage,
                  ],
                }
              : conversation
          )
        );

        streamAssistantReply(
          activeConversationId,
          finalMessage,
          history,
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
    if (
      (!composerText.trim() && attachedFiles.length === 0) ||
      isStreaming
    ) {
      return;
    }

    const text = composerText.trim();
    const files = [...attachedFiles];

    setComposerText("");
    setAttachedFiles([]);

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    sendMessage(text, files);
  };

  const handleNewChat = () => {
    if (isStreaming) return;

    setActiveConversationId(null);
    setActiveMode("text");
    setShowHistory(false);
  };

  const handleSelectConversation = (id: string) => {
    setActiveConversationId(id);
    setActiveMode("text");
    setShowHistory(false);
  };

  const handleRegenerateOrRetry = (assistantIndex: number) => {
    if (!activeConversation || isStreaming) return;

    const previousUser =
      activeConversation.messages[assistantIndex - 1];

    if (!previousUser || previousUser.role !== "user") return;

    const history = activeConversation.messages
      .slice(0, assistantIndex - 1)
      .map((message) => ({
        role: message.role,
        content: message.content,
      }));

    setConversations((prev) =>
      prev.map((conversation) =>
        conversation.id === activeConversation.id
          ? {
              ...conversation,
              messages: conversation.messages.slice(
                0,
                assistantIndex
              ),
            }
          : conversation
      )
    );

    streamAssistantReply(
      activeConversation.id,
      previousUser.content,
      history,
      []
    );
  };

  const handleFeedback = (
    messageId: string,
    feedback: "up" | "down"
  ) => {
    if (!activeConversationId) return;

    setConversations((prev) =>
      prev.map((conversation) =>
        conversation.id !== activeConversationId
          ? conversation
          : {
              ...conversation,
              messages: conversation.messages.map((message) =>
                message.id === messageId
                  ? {
                      ...message,
                      feedback:
                        message.feedback === feedback
                          ? null
                          : feedback,
                    }
                  : message
              ),
            }
      )
    );
  };

  const handleLogout = async () => {
    try {
      abortControllerRef.current?.abort();
      await signOut(auth);

      setActiveConversationId(null);
      setActiveMode("text");
      setIsAssistantOpen(false);
    } catch (error) {
      console.error("Logout failed:", error);
      setAuthError("Unable to log out. Please try again.");
    }
  };

  // Loading
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-300">Loading Meridian...</p>
        </div>
      </div>
    );
  }

  // Login
  if (!currentUser) {
    return (
      <>
        {authError && (
          <div className="fixed top-4 left-4 right-4 z-50 bg-red-100 text-red-800 p-3 rounded-lg">
            {authError}
          </div>
        )}
        <LoginPage onLogin={() => {}} />
      </>
    );
  }

  // Business loading
  if (businessLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-300">Loading your business...</p>
        </div>
      </div>
    );
  }

  // Business profile error
  if (businessError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-700 rounded-2xl p-7">
          <h2 className="text-xl font-semibold mb-3">
            Profile unavailable
          </h2>

          <p className="text-slate-400 mb-6">{businessError}</p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="bg-blue-600 px-5 py-3 rounded-xl"
          >
            Try again
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="ml-3 border border-slate-700 px-5 py-3 rounded-xl"
          >
            Logout
          </button>
        </div>
      </div>
    );
  }

  // Business setup
  if (!businessId) {
    return (
      <BusinessSetup
        onComplete={(id) => {
          setBusinessId(id);
          setActiveModule("Overview");
        }}
      />
    );
  }

  // Dashboard + floating AI assistant
  return (
    <div className="min-h-screen bg-[#080b12] text-white">
      {/* Main header */}
      <header className="sticky top-0 z-30 bg-[#0c111c]/95 backdrop-blur-xl border-b border-white/10 px-5 md:px-10 py-4 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            MERIDIAN
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Business Management Workspace
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden md:block text-sm text-slate-400">
            {currentUser.displayName || currentUser.email}
          </span>

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="p-3 rounded-xl border border-white/10 hover:bg-white/5"
            title="Assistant settings"
          >
            <span className="material-symbols-outlined">
              settings
            </span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="px-4 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-sm"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Dashboard layout */}
      <div className="max-w-[1500px] mx-auto flex">
        {/* Navigation */}
        <aside className="hidden lg:block w-64 shrink-0 min-h-[calc(100vh-77px)] border-r border-white/10 p-5">
          <p className="text-xs font-semibold text-slate-500 tracking-widest mb-4">
            WORKSPACE
          </p>

          <button
            type="button"
            onClick={() => setActiveModule("Overview")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left mb-2 ${
              activeModule === "Overview"
                ? "bg-blue-600/20 text-blue-400"
                : "text-slate-400 hover:bg-white/5"
            }`}
          >
            <span className="material-symbols-outlined">
              dashboard
            </span>
            Overview
          </button>

          {MODULES.map((module) => (
            <button
              key={module.name}
              type="button"
              onClick={() => setActiveModule(module.name)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left mb-1 transition-colors ${
                activeModule === module.name
                  ? "bg-blue-600/20 text-blue-400"
                  : "text-slate-400 hover:bg-white/5"
              }`}
            >
              <span className="material-symbols-outlined">
                {module.icon}
              </span>
              <span className="text-sm">{module.name}</span>
            </button>
          ))}

          <div className="mt-8 border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={() => setIsAssistantOpen(true)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-blue-400 hover:bg-blue-500/10"
            >
              <span className="material-symbols-outlined">
                smart_toy
              </span>
              Meridian AI
            </button>
          </div>
        </aside>

        {/* Dashboard content */}
        <main className="flex-1 min-w-0 p-5 md:p-10 pb-32">
          <div className="mb-9">
            <p className="text-blue-400 text-sm font-semibold tracking-widest mb-2">
              OWNER WORKSPACE
            </p>

            <h2 className="text-3xl font-bold">
              {activeModule === "Overview"
                ? "Welcome to Meridian"
                : activeModule}
            </h2>

            <p className="text-slate-400 mt-2">
              {activeModule === "Overview"
                ? "Manage your business operations from one place."
                : `Your ${activeModule} workspace.`}
            </p>
          </div>

          {activeModule === "Overview" ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {MODULES.map((module) => (
                  <button
                    key={module.name}
                    type="button"
                    onClick={() => setActiveModule(module.name)}
                    className="text-left bg-[#111722] border border-white/10 hover:border-blue-500/60 rounded-2xl p-6 transition-all hover:-translate-y-1"
                  >
                    <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center mb-5">
                      <span className="material-symbols-outlined text-2xl">
                        {module.icon}
                      </span>
                    </div>

                    <h3 className="text-lg font-semibold">
                      {module.name}
                    </h3>

                    <p className="text-sm text-slate-400 mt-2">
                      {module.description}
                    </p>

                    <p className="text-xs text-blue-400 mt-5">
                      Open workspace →
                    </p>
                  </button>
                ))}
              </div>

              <section className="mt-9 bg-gradient-to-r from-blue-950/80 to-slate-900 border border-blue-900/50 rounded-2xl p-7">
                <div className="max-w-2xl">
                  <p className="text-blue-400 text-xs font-semibold tracking-widest">
                    YOUR BUSINESS ASSISTANT
                  </p>

                  <h3 className="text-2xl font-bold mt-3">
                    Your business. One intelligent assistant.
                  </h3>

                  <p className="text-slate-400 mt-2">
                    Ask questions, analyze documents and use voice
                    assistance with Meridian AI.
                  </p>

                  <button
                    type="button"
                    onClick={() => setIsAssistantOpen(true)}
                    className="mt-6 bg-blue-600 hover:bg-blue-500 px-6 py-3 rounded-xl font-semibold"
                  >
                    Chat with Meridian AI
                  </button>
                </div>
              </section>
            </>
          ) : (
            <div className="bg-[#111722] border border-white/10 rounded-2xl p-7 md:p-10">
              <div className="w-14 h-14 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center mb-5">
                <span className="material-symbols-outlined text-3xl">
                  {MODULES.find(
                    (module) => module.name === activeModule
                  )?.icon || "dashboard"}
                </span>
              </div>

              <h3 className="text-xl font-semibold">
                {activeModule}
              </h3>

              <p className="text-slate-400 mt-3">
                This module's functionality is being developed.
                Your workspace navigation is ready, but data entry,
                editing and reporting features have not yet been
                connected.
              </p>

              <button
                type="button"
                onClick={() => setActiveModule("Overview")}
                className="mt-6 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500"
              >
                Back to Overview
              </button>
            </div>
          )}
        </main>
      </div>

      <footer className="border-t border-white/10 py-5 px-6 text-center text-xs text-slate-500">
        Meridian Business Workspace
      </footer>

      {/* Floating assistant launcher */}
      {!isAssistantOpen && (
        <button
          type="button"
          onClick={() => setIsAssistantOpen(true)}
          className="fixed bottom-6 right-6 z-40 flex items-center gap-3 bg-blue-600 hover:bg-blue-500 text-white px-5 py-4 rounded-full shadow-2xl shadow-blue-950/50 transition-all hover:scale-105"
          aria-label="Open Meridian AI"
        >
          <span className="material-symbols-outlined text-2xl">
            smart_toy
          </span>
          <span className="font-semibold">Meridian AI</span>
          <span className="w-2 h-2 rounded-full bg-green-400" />
        </button>
      )}

      {/* Floating assistant panel */}
      {isAssistantOpen && (
        <section className="fixed z-50 bottom-4 right-4 left-4 sm:left-auto sm:right-6 sm:bottom-6 w-auto sm:w-[430px] h-[min(690px,85vh)] bg-[#101722] border border-white/15 rounded-2xl shadow-2xl shadow-black/60 flex flex-col overflow-hidden">
          {/* Panel header */}
          <header className="shrink-0 flex items-center justify-between px-4 py-3 bg-[#151f30] border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-white">
                  smart_toy
                </span>
              </div>

              <div>
                <h3 className="font-semibold text-white">
                  Meridian AI
                </h3>
                <p className="text-xs text-green-400">
                  Business Assistant
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleNewChat}
                className="p-2 rounded-lg text-slate-300 hover:bg-white/10"
                title="New chat"
              >
                <span className="material-symbols-outlined">
                  add
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowHistory((value) => !value)}
                className="p-2 rounded-lg text-slate-300 hover:bg-white/10"
                title="Chat history"
              >
                <span className="material-symbols-outlined">
                  history
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsAssistantOpen(false)}
                className="p-2 rounded-lg text-slate-300 hover:bg-white/10"
                title="Minimize assistant"
              >
                <span className="material-symbols-outlined">
                  close
                </span>
              </button>
            </div>
          </header>

          {/* Conversation history */}
          {showHistory && (
            <div className="shrink-0 max-h-44 overflow-y-auto bg-[#0c121c] border-b border-white/10 p-3">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">
                Recent conversations
              </p>

              {conversations.length === 0 ? (
                <p className="text-sm text-slate-400 p-2">
                  No conversations yet.
                </p>
              ) : (
                conversations.map((conversation) => (
                  <div
                    key={conversation.id}
                    className="flex items-center gap-2 mb-1"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleSelectConversation(conversation.id)
                      }
                      className="flex-1 min-w-0 text-left text-sm text-slate-300 hover:bg-white/5 rounded-lg p-2 truncate"
                    >
                      {conversation.title}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setConversations((prev) =>
                          prev.map((item) =>
                            item.id === conversation.id
                              ? { ...item, saved: !item.saved }
                              : item
                          )
                        )
                      }
                      title="Save conversation"
                      className="p-2 text-slate-400 hover:text-blue-400"
                    >
                      <span className="material-symbols-outlined text-base">
                        {conversation.saved
                          ? "bookmark"
                          : "bookmark_border"}
                      </span>
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Mode selector */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-2 border-b border-white/10">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setActiveMode("text")}
                className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                  activeMode === "text"
                    ? "bg-blue-600 text-white"
                    : "text-slate-400 hover:bg-white/5"
                }`}
              >
                <span className="material-symbols-outlined text-sm align-middle mr-1">
                  chat
                </span>
                TEXT
              </button>

              <button
                type="button"
                onClick={() => setActiveMode("voice")}
                className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                  activeMode === "voice"
                    ? "bg-blue-600 text-white"
                    : "text-slate-400 hover:bg-white/5"
                }`}
              >
                <span className="material-symbols-outlined text-sm align-middle mr-1">
                  mic
                </span>
                VOICE
              </button>
            </div>

            {isStreaming && (
              <span className="text-xs text-blue-400 animate-pulse">
                Generating...
              </span>
            )}
          </div>

          {/* Chat body */}
          <div
            ref={chatScrollRef}
            className="flex-1 min-h-0 overflow-y-auto p-4 bg-[#0b111b]"
          >
            {activeMode === "voice" ? (
              <VoiceWorkspace
                config={config}
                isActiveView={activeMode === "voice"}
              />
            ) : !activeConversation ? (
              <WelcomeScreen
                onSelectPrompt={(prompt) => sendMessage(prompt, [])}
              />
            ) : (
              <ChatMessages
                messages={activeConversation.messages}
                onRegenerate={handleRegenerateOrRetry}
                onRetry={handleRegenerateOrRetry}
                onFeedback={handleFeedback}
              />
            )}
          </div>

          {/* Text composer */}
          {activeMode === "text" && (
            <footer className="shrink-0 p-3 bg-[#151f30] border-t border-white/10">
              {attachedFiles.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2">
                  {attachedFiles.map((file, index) => (
                    <span
                      key={`${file.name}-${index}`}
                      className="flex items-center gap-1 bg-blue-500/10 text-blue-300 text-xs rounded-lg px-2 py-1"
                    >
                      <span className="truncate max-w-32">
                        {file.name}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setAttachedFiles((prev) =>
                            prev.filter((_, i) => i !== index)
                          )
                        }
                        className="hover:text-white"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.csv,.xlsx,.xls,.docx,.txt,.json,.md"
                multiple
                className="hidden"
                onChange={(event) => {
                  const files = event.target.files
                    ? Array.from(event.target.files)
                    : [];

                  if (files.length > 0) {
                    setAttachedFiles((prev) => [
                      ...prev,
                      ...files,
                    ]);
                  }

                  event.target.value = "";
                }}
              />

              <div className="flex items-end gap-2 bg-[#0b111b] border border-white/10 rounded-xl p-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 text-slate-400 hover:text-white"
                  title="Attach document"
                >
                  <span className="material-symbols-outlined">
                    attach_file
                  </span>
                </button>

                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={composerText}
                  onChange={(event) => {
                    setComposerText(event.target.value);

                    event.target.style.height = "auto";
                    event.target.style.height =
                      `${Math.min(event.target.scrollHeight, 120)}px`;
                  }}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey
                    ) {
                      event.preventDefault();
                      handleSendText();
                    }
                  }}
                  placeholder="Ask Meridian anything..."
                  className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-slate-500 resize-none outline-none border-0 focus:ring-0 py-2 max-h-28"
                />

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={() => abortControllerRef.current?.abort()}
                    className="p-2 rounded-lg bg-red-600 text-white"
                    title="Stop generation"
                  >
                    <span className="material-symbols-outlined">
                      stop
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSendText}
                    disabled={
                      !composerText.trim() &&
                      attachedFiles.length === 0
                    }
                    className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-40"
                    title="Send message"
                  >
                    <span className="material-symbols-outlined">
                      arrow_upward
                    </span>
                  </button>
                )}
              </div>

              <p className="text-[10px] text-center text-slate-500 mt-2">
                Meridian AI can make mistakes. Verify important business data.
              </p>
            </footer>
          )}
        </section>
      )}

      {/* Settings */}
      <SettingsModal
        isOpen={isSettingsOpen}
        config={config}
        onClose={() => setIsSettingsOpen(false)}
        onSave={(nextConfig) => setConfig(nextConfig)}
      />
    </div>
  );
}
