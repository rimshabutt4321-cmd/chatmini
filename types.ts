
export type Role = 'user' | 'assistant' | 'system';

export interface Message {
  id: string;
  role: Role;
  content: string;
  timestamp: number;
}

export interface Chat {
  id: string;
  title: string;
  messages: Message[];
  systemPrompt?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Settings {
  openRouterKey: string;
  modelName: string;
  darkMode: boolean;
  systemPrompt: string;
}

export interface OpenRouterResponse {
  choices: {
    message: {
      content: string;
    };
    delta?: {
      content?: string;
    };
  }[];
}
