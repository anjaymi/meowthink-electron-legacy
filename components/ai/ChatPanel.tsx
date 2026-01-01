/**
 * 聊天面板组件
 * 集成 useAIChat Hook，实现消息列表显示
 * 
 * Requirements: 5.1
 */

import React, { useRef, useEffect, useMemo } from 'react';
import { Send, Loader, Trash2 } from 'lucide-react';
import { MessageBubble } from './MessageBubble';
import type { IChatMessage } from '../../types/ai';
import { MESSAGE_VIRTUALIZATION_THRESHOLD } from '../../constants/aiConfig';

// ============================================================================
// 类型定义
// ============================================================================

export interface IChatPanelProps {
  /** 消息列表 */
  messages: IChatMessage[];
  /** 是否正在加载 */
  isLoading: boolean;
  /** 输入框文本 */
  inputText: string;
  /** 输入框变化回调 */
  onInputChange: (text: string) => void;
  /** 发送消息回调 */
  onSend: () => void;
  /** 清空历史回调 */
  onClear: () => void;
  /** 复制消息回调 */
  onCopy?: (text: string) => void;
  /** 高亮文本回调 */
  onHighlight?: (text: string) => void;
  /** 添加到笔记回调 */
  onAddToNote?: (text: string) => void;
  /** 是否为 1999 主题 */
  is1999Theme?: boolean;
  /** 翻译函数 */
  t: (key: string) => string;
}

// ============================================================================
// 组件实现
// ============================================================================

/**
 * 聊天面板组件
 * 显示消息列表和输入框
 */
export const ChatPanel: React.FC<IChatPanelProps> = ({
  messages,
  isLoading,
  inputText,
  onInputChange,
  onSend,
  onClear,
  onCopy,
  onHighlight,
  onAddToNote,
  is1999Theme = false,
  t,
}) => {
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // 自动滚动到底部
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // 处理键盘事件
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  // 是否需要虚拟化 (>50 条消息)
  const shouldVirtualize = messages.length > MESSAGE_VIRTUALIZATION_THRESHOLD;

  // 虚拟化时只渲染最近的消息
  const visibleMessages = useMemo(() => {
    if (shouldVirtualize) {
      // 只渲染最近 50 条消息
      return messages.slice(-MESSAGE_VIRTUALIZATION_THRESHOLD);
    }
    return messages;
  }, [messages, shouldVirtualize]);

  return (
    <div className="flex flex-col h-full">
      {/* 消息列表 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {shouldVirtualize && (
          <div className="text-center text-white/30 text-xs py-2">
            {t('ai_older_messages_hidden')} ({messages.length - MESSAGE_VIRTUALIZATION_THRESHOLD} {t('ai_messages')})
          </div>
        )}

        {visibleMessages.map((message) => (
          <div key={message.id} className="group">
            <MessageBubble
              message={message}
              is1999Theme={is1999Theme}
              onCopy={onCopy}
              onHighlight={onHighlight}
              onAddToNote={onAddToNote}
              t={t}
            />
          </div>
        ))}

        {/* 加载指示器 */}
        {isLoading && (
          <div className="flex items-center gap-2 text-white/50">
            <Loader size={16} className="animate-spin" />
            <span className="text-sm">{t('ai_thinking')}</span>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* 输入区域 */}
      <div className={`p-4 border-t ${is1999Theme ? 'border-amber-700/30' : 'border-white/10'}`}>
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={inputText}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('ai_input_placeholder')}
            className={`flex-1 resize-none rounded-lg px-4 py-2 text-sm ${
              is1999Theme
                ? 'bg-stone-800/60 border border-amber-700/30 text-amber-100 placeholder-amber-700/50'
                : 'bg-white/5 border border-white/10 text-white placeholder-white/30'
            } focus:outline-none focus:ring-1 ${
              is1999Theme ? 'focus:ring-amber-500/50' : 'focus:ring-blue-500/50'
            }`}
            rows={2}
            disabled={isLoading}
          />

          <div className="flex flex-col gap-2">
            {/* 发送按钮 */}
            <button
              onClick={onSend}
              disabled={isLoading || !inputText.trim()}
              className={`p-2 rounded-lg transition-colors ${
                is1999Theme
                  ? 'bg-amber-600/80 hover:bg-amber-500/80 disabled:bg-stone-700/50'
                  : 'bg-blue-500/80 hover:bg-blue-400/80 disabled:bg-white/10'
              } disabled:cursor-not-allowed`}
              title={t('ai_send')}
            >
              {isLoading ? (
                <Loader size={18} className="animate-spin" />
              ) : (
                <Send size={18} />
              )}
            </button>

            {/* 清空按钮 */}
            <button
              onClick={onClear}
              disabled={isLoading || messages.length === 0}
              className={`p-2 rounded-lg transition-colors ${
                is1999Theme
                  ? 'bg-stone-700/50 hover:bg-red-900/50 disabled:opacity-30'
                  : 'bg-white/5 hover:bg-red-500/20 disabled:opacity-30'
              } disabled:cursor-not-allowed`}
              title={t('ai_clear')}
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatPanel;
