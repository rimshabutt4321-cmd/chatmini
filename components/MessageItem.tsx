
import React, { useMemo } from 'react';
import { Message } from '../types';
import { marked } from 'https://cdn.jsdelivr.net/npm/marked@4.3.0/lib/marked.esm.js';

interface MessageItemProps {
  message: Message;
}

const MessageItem: React.FC<MessageItemProps> = ({ message }) => {
  const isUser = message.role === 'user';
  
  const htmlContent = useMemo(() => {
    try {
      return marked.parse(message.content || '');
    } catch (e) {
      return message.content;
    }
  }, [message.content]);

  return (
    <div className={`flex gap-4 md:gap-6 mb-8 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      <div className={`
        w-8 h-8 rounded-full flex items-center justify-center shrink-0 
        ${isUser ? 'bg-blue-100 dark:bg-blue-900 text-blue-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}
      `}>
        {isUser ? (
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        ) : (
          <div className="w-5 h-5 bg-gradient-to-br from-blue-400 to-purple-500 rounded-sm" />
        )}
      </div>

      <div className={`flex-1 min-w-0 ${isUser ? 'text-right' : ''}`}>
        <div className={`
          inline-block max-w-full text-left
          ${isUser ? 'bg-gemini-userMsg dark:bg-slate-800 p-3 rounded-2xl rounded-tr-none' : 'w-full'}
        `}>
          {isUser ? (
            <div className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{message.content}</div>
          ) : (
            <div 
              className="markdown-content text-slate-800 dark:text-slate-200 leading-relaxed"
              dangerouslySetInnerHTML={{ __html: htmlContent }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default MessageItem;
