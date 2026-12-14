export type MessageRole = 'user' | 'assistant';

export interface MessageMeta {
  hasVerifiedData?: boolean;
  hasRecommendations?: boolean;
  hasMissingInfo?: boolean;
}

export interface AttachmentPayload {
  name: string;
  mimeType: string;
  size: number;
  textContent?: string;
  base64Data?: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  attachments?: string[];
  meta?: MessageMeta;
  isThinking?: boolean;
  isError?: boolean;
  feedback?: 'up' | 'down' | null;
}

export type ConversationGroup = 'Today' | 'Yesterday' | 'Previous 7 Days';

export interface Conversation {
  id: string;
  title: string;
  group: ConversationGroup;
  saved: boolean;
  contextModules: string[];
  messages: ChatMessage[];
}

export interface SuggestedPrompt {
  text: string;
  category: string;
  icon: string;
}

export type BusinessModuleStatus = 'Ready' | 'Restricted' | 'Uploadable';

export interface BusinessModule {
  name: string;
  status: BusinessModuleStatus;
}

export interface AssistantConfig {
  backendMode: 'builtin' | 'custom';
  apiBaseUrl: string;
  wsUrl: string;
  strictVerification: boolean;
  authorizedLedger: boolean;
}
