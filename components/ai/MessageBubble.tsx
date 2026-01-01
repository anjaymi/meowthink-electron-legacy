/**
 * 消息气泡组件
 * 使用 React.memo 优化渲染性能
 * 
 * Requirements: 5.2
 */

import React, { memo, useCallback } from 'react';
import { motion, Variants } from 'framer-motion';
import { User, Bot, Copy, Highlighter, FileText } from 'lucide-react';
import type { IChatMessage } from '../../types/ai';
import { ANIMATION_CONFIG, iconButtonVariants } from '../../constants/animations';

// ============================================================================
// 动画配置
// ============================================================================

/**
 * 消息气泡入场动画 Variants
 */
const messageBubbleVariants: Variants = {
  initial: { 
    opacity: 0, 
    y: 10 
  },
  animate: { 
    opacity: 1, 
    y: 0,
    transition: { 
      duration: ANIMATION_CONFIG.micro.duration,
      ease: ANIMATION_CONFIG.micro.ease,
    },
  },
  exit: { 
    opacity: 0, 
    y: -10,
    transition: { 
      duration: ANIMATION_CONFIG.micro.duration,
    },
  },
};

// ============================================================================
// 类型定义
// ============================================================================

export interface IMessageBubbleProps {
  /** 消息数据 */
  message: IChatMessage;
  /** 是否为 1999 主题 */
  is1999Theme?: boolean;
  /** 复制消息回调 */
  onCopy?: (text: string) => void;
  /** 高亮文本回调 */
  onHighlight?: (text: string) => void;
  /** 添加到笔记回调 */
  onAddToNote?: (text: string) => void;
  /** 翻译文本 */
  t: (key: string) => string;
}

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 渲染带高亮的文本
 * 将 ==text== 格式的文本渲染为高亮样式
 * 
 * @param text 原始文本
 * @returns React 节点数组
 */
export const renderHighlightedText = (text: string): React.ReactNode[] => {
  const parts = text.split(/(==.*?==)/g);
  return parts.map((part, i) => {
    if (part.startsWith('==') && part.endsWith('==')) {
      const content = part.slice(2, -2);
      return (
        <span
          key={i}
          className="bg-yellow-300/40 text-yellow-100 px-1 rounded font-medium"
        >
          {content}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
};

/**
 * 格式化时间戳
 * @param timestamp 时间戳
 * @returns 格式化的时间字符串
 */
const formatTime = (timestamp: number): string => {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  });
};

// ============================================================================
// 组件实现
// ============================================================================

/**
 * 消息气泡组件
 * 使用 React.memo 避免不必要的重渲染
 */
const MessageBubbleComponent: React.FC<IMessageBubbleProps> = ({
  message,
  is1999Theme = false,
  onCopy,
  onHighlight,
  onAddToNote,
  t,
}) => {
  const isUser = message.role === 'user';

  // 复制消息
  const handleCopy = useCallback(() => {
    if (onCopy) {
      onCopy(message.text);
    } else {
      navigator.clipboard.writeText(message.text);
    }
  }, [message.text, onCopy]);

  // 高亮选中文本
  const handleHighlight = useCallback(() => {
    const selection = window.getSelection();
    const selectedText = selection?.toString().trim();
    if (selectedText && onHighlight) {
      onHighlight(selectedText);
    }
  }, [onHighlight]);

  // 添加到笔记
  const handleAddToNote = useCallback(() => {
    if (onAddToNote) {
      onAddToNote(message.text);
    }
  }, [message.text, onAddToNote]);

  return (
    <motion.div
      variants={messageBubbleVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
    >
      {/* 头像 */}
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
          isUser
            ? 'bg-blue-500/20 text-blue-400'
            : 'bg-emerald-500/20 text-emerald-400'
        }`}
      >
        {isUser ? <User size={16} /> : <Bot size={16} />}
      </div>

      {/* 消息内容 */}
      <div
        className={`max-w-[80%] ${
          isUser ? 'items-end' : 'items-start'
        }`}
      >
        <div
          className={`px-4 py-2 rounded-lg ${
            is1999Theme
              ? isUser
                ? 'bg-amber-900/40 border border-amber-700/50'
                : 'bg-stone-800/60 border border-stone-700/50'
              : isUser
              ? 'bg-blue-500/20 border border-blue-500/30'
              : 'bg-white/5 border border-white/10'
          }`}
        >
          {/* 图片预览 */}
          {message.image && (
            <img
              src={message.image}
              alt="Uploaded"
              className="max-w-[200px] max-h-[150px] rounded mb-2 object-cover"
            />
          )}

          {/* 文本内容 */}
          <div className="text-sm whitespace-pre-wrap break-words">
            {renderHighlightedText(message.text)}
          </div>

          {/* 时间戳 */}
          {message.timestamp && (
            <div className="text-xs text-white/30 mt-1">
              {formatTime(message.timestamp)}
            </div>
          )}
        </div>

        {/* AI 消息操作按钮 */}
        {!isUser && (
          <div className="flex gap-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <motion.button
              variants={iconButtonVariants}
              initial="initial"
              whileHover="whileHover"
              whileTap="whileTap"
              onClick={handleCopy}
              className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white/80"
              title={t('ai_copy')}
            >
              <Copy size={12} />
            </motion.button>
            <motion.button
              variants={iconButtonVariants}
              initial="initial"
              whileHover="whileHover"
              whileTap="whileTap"
              onClick={handleHighlight}
              className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white/80"
              title={t('ai_highlight')}
            >
              <Highlighter size={12} />
            </motion.button>
            <motion.button
              variants={iconButtonVariants}
              initial="initial"
              whileHover="whileHover"
              whileTap="whileTap"
              onClick={handleAddToNote}
              className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white/80"
              title={t('ai_add_to_note')}
            >
              <FileText size={12} />
            </motion.button>
          </div>
        )}
      </div>
    </motion.div>
  );
};

// 使用 React.memo 优化渲染
export const MessageBubble = memo(MessageBubbleComponent, (prevProps, nextProps) => {
  // 只有当消息内容变化时才重新渲染
  return (
    prevProps.message.id === nextProps.message.id &&
    prevProps.message.text === nextProps.message.text &&
    prevProps.is1999Theme === nextProps.is1999Theme
  );
});

export default MessageBubble;
