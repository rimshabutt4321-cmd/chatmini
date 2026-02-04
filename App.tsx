
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Settings, Chat, Message, Role } from './types';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';
import SettingsModal from './components/SettingsModal';

const DEFAULT_SETTINGS: Settings = {
  openRouterKey: '',
  modelName: 'deepseek/deepseek-r1:free',
  darkMode: window.matchMedia('(prefers-color-scheme: dark)').matches,
  systemPrompt: 'You are a helpful AI assistant.',
};

const App: React.FC = () => {
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Initialize data from localStorage
  useEffect(() => {
    const savedChats = localStorage.getItem('ai_chats');
    const savedSettings = localStorage.getItem('ai_settings');

    if (savedChats) setChats(JSON.parse(savedChats));
    if (savedSettings) {
      const parsedSettings = JSON.parse(savedSettings);
      setSettings(prev => ({ ...prev, ...parsedSettings }));
      if (parsedSettings.darkMode) {
        document.documentElement.classList.add('dark');
      }
    }
  }, []);

  // Persistence
  useEffect(() => {
    localStorage.setItem('ai_chats', JSON.stringify(chats));
  }, [chats]);

  useEffect(() => {
    localStorage.setItem('ai_settings', JSON.stringify(settings));
    if (settings.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings]);

  const createNewChat = useCallback(() => {
    const newChat: Chat = {
      id: Date.now().toString(),
      title: 'New Chat',
      messages: [],
      systemPrompt: settings.systemPrompt,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setChats(prev => [newChat, ...prev]);
    setCurrentChatId(newChat.id);
    setIsSidebarOpen(false);
  }, [settings.systemPrompt]);

  const deleteChat = useCallback((id: string) => {
    setChats(prev => prev.filter(c => c.id !== id));
    if (currentChatId === id) setCurrentChatId(null);
  }, [currentChatId]);

  const renameChat = useCallback((id: string, newTitle: string) => {
    setChats(prev => prev.map(c => c.id === id ? { ...c, title: newTitle, updatedAt: Date.now() } : c));
  }, []);

  const sendMessage = async (content: string) => {
    if (!settings.openRouterKey) {
      setIsSettingsOpen(true);
      alert('Please enter your OpenRouter API Key in settings first.');
      return;
    }

    let activeChatId = currentChatId;
    let currentMessages: Message[] = [];

    // Auto-create chat if none selected
    if (!activeChatId) {
      const newId = Date.now().toString();
      const newChat: Chat = {
        id: newId,
        title: content.slice(0, 30) + (content.length > 30 ? '...' : ''),
        messages: [],
        systemPrompt: settings.systemPrompt,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setChats(prev => [newChat, ...prev]);
      setCurrentChatId(newId);
      activeChatId = newId;
    } else {
      const chat = chats.find(c => c.id === activeChatId);
      if (chat) currentMessages = chat.messages;
    }

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content,
      timestamp: Date.now(),
    };

    const updatedMessages = [...currentMessages, userMsg];
    
    // Update state immediately for UI response
    setChats(prev => prev.map(c => c.id === activeChatId ? { 
      ...c, 
      messages: updatedMessages,
      title: c.title === 'New Chat' ? content.slice(0, 30) : c.title,
      updatedAt: Date.now() 
    } : c));

    setIsGenerating(true);

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${settings.openRouterKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': window.location.origin,
          'X-Title': 'Gemini Clone',
        },
        body: JSON.stringify({
          model: settings.modelName,
          messages: [
            { role: 'system', content: settings.systemPrompt },
            ...updatedMessages.map(m => ({ role: m.role, content: m.content }))
          ],
          stream: true,
        }),
      });

      if (!response.ok) throw new Error('API request failed');

      const assistantMsgId = (Date.now() + 1).toString();
      let assistantContent = '';

      setChats(prev => prev.map(c => c.id === activeChatId ? {
        ...c,
        messages: [...c.messages, { id: assistantMsgId, role: 'assistant', content: '', timestamp: Date.now() }]
      } : c));

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n');
          
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const dataStr = line.replace('data: ', '');
              if (dataStr === '[DONE]') break;
              try {
                const data = JSON.parse(dataStr);
                const delta = data.choices[0]?.delta?.content || '';
                assistantContent += delta;
                
                // Throttle updates? For now just update
                setChats(prev => prev.map(c => c.id === activeChatId ? {
                  ...c,
                  messages: c.messages.map(m => m.id === assistantMsgId ? { ...m, content: assistantContent } : m)
                } : c));
              } catch (e) {
                // Ignore parse errors from partial chunks
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Generation error:', error);
      alert('Failed to generate response. Check your API key and network.');
    } finally {
      setIsGenerating(false);
    }
  };

  const currentChat = chats.find(c => c.id === currentChatId);

  return (
    <div className="flex min-h-screen bg-gemini-bg dark:bg-gemini-darkBg text-slate-900 dark:text-slate-100 relative">
      <Sidebar 
        chats={chats} 
        currentChatId={currentChatId} 
        onSelectChat={(id) => { setCurrentChatId(id); setIsSidebarOpen(false); }}
        onNewChat={createNewChat}
        onDeleteChat={deleteChat}
        onRenameChat={renameChat}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <div className="flex-1 flex flex-col w-full min-w-0">
        <header className="flex items-center justify-between p-4 md:px-6 md:py-4 sticky top-0 z-10 bg-gemini-bg dark:bg-gemini-darkBg bg-opacity-80 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg md:hidden"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg>
            </button>
            <h1 className="text-xl font-semibold tracking-tight text-slate-800 dark:text-slate-200">
              {currentChat ? currentChat.title : 'Gemini'}
            </h1>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setSettings(s => ({ ...s, darkMode: !s.darkMode }))}
              className="p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-full transition-colors"
              title="Toggle Dark Mode"
            >
              {settings.darkMode ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
              )}
            </button>
            <button 
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-full transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
          </div>
        </header>

        <ChatArea 
          messages={currentChat?.messages || []} 
          onSendMessage={sendMessage}
          isGenerating={isGenerating}
        />
      </div>

      {isSettingsOpen && (
        <SettingsModal 
          settings={settings} 
          onSave={(newSettings) => { setSettings(newSettings); setIsSettingsOpen(false); }}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}
    </div>
  );
};

export default App;
