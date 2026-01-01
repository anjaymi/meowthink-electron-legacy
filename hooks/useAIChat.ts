/**
 * 聊天状态管理 Hook
 * 使用 useReducer 管理聊天状态，实现消息添加、清空、加载功能
 * 
 * Requirements: 3.1, 3.2, 3.3, 3.5
 */

import { useReducer, useCallback, useEffect, useRef } from 'react';
import type {
  IChatMessage,
  IChatState,
  ChatAction,
  ISavedSession,
  IUseAIChatReturn,
} from '../types/ai';
import {
  CHAT_HISTORY_MAX_MESSAGES,
  STORAGE_KEY_CHAT_HISTORY,
} from '../constants/aiConfig';

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 生成唯一 ID
 * 使用时间戳 + 随机数确保唯一性
 */
const generateId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
};

/**
 * 裁剪消息历史到指定长度
 * 保留最新的消息，移除最旧的消息
 * @param messages 消息数组
 * @param maxLength 最大长度
 * @returns 裁剪后的消息数组 (新数组，不修改原数组)
 */
export const trimMessages = (messages: IChatMessage[], maxLength: number): IChatMessage[] => {
  if (messages.length <= maxLength) {
    return messages;
  }
  // 返回新数组，保留最新的 maxLength 条消息
  return messages.slice(-maxLength);
};

// ============================================================================
// Reducer 函数
// ============================================================================

/**
 * 聊天状态初始值
 */
const initialState: IChatState = {
  messages: [],
  isLoading: false,
  currentSessionId: null,
};

/**
 * 聊天状态 Reducer
 * 所有状态更新都是不可变的，返回新对象
 * 
 * @param state 当前状态
 * @param action 动作
 * @returns 新状态 (不修改原状态)
 */
export const chatReducer = (state: IChatState, action: ChatAction): IChatState => {
  switch (action.type) {
    case 'ADD_MESSAGE': {
      // 创建新的消息数组，不修改原数组
      const newMessages = [...state.messages, action.payload];
      // 如果超过限制，裁剪旧消息
      const trimmedMessages = trimMessages(newMessages, CHAT_HISTORY_MAX_MESSAGES);
      return {
        ...state,
        messages: trimmedMessages,
      };
    }

    case 'SET_LOADING': {
      return {
        ...state,
        isLoading: action.payload,
      };
    }

    case 'LOAD_SESSION': {
      // 加载会话时，确保消息数量不超过限制
      const trimmedMessages = trimMessages(action.payload, CHAT_HISTORY_MAX_MESSAGES);
      return {
        ...state,
        messages: trimmedMessages,
      };
    }

    case 'SET_SESSION_ID': {
      return {
        ...state,
        currentSessionId: action.payload,
      };
    }

    case 'CLEAR': {
      return {
        ...state,
        messages: [],
        currentSessionId: null,
      };
    }

    case 'TRIM_HISTORY': {
      const trimmedMessages = trimMessages(state.messages, action.payload);
      return {
        ...state,
        messages: trimmedMessages,
      };
    }

    default:
      return state;
  }
};

// ============================================================================
// localStorage 持久化函数
// ============================================================================

/**
 * 从 localStorage 加载聊天历史
 * @returns 加载的消息数组，如果失败返回空数组
 */
export const loadFromStorage = (): IChatMessage[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_CHAT_HISTORY);
    if (!stored) return [];
    
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    
    // 验证每条消息的结构
    const validMessages = parsed.filter((msg): msg is IChatMessage => {
      return (
        typeof msg === 'object' &&
        msg !== null &&
        typeof msg.id === 'string' &&
        (msg.role === 'user' || msg.role === 'model') &&
        typeof msg.text === 'string' &&
        typeof msg.timestamp === 'number'
      );
    });
    
    return validMessages;
  } catch (e) {
    console.error('Failed to load chat history from localStorage:', e);
    return [];
  }
};

/**
 * 保存聊天历史到 localStorage
 * @param messages 要保存的消息数组
 */
export const saveToStorage = (messages: IChatMessage[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY_CHAT_HISTORY, JSON.stringify(messages));
  } catch (e) {
    console.error('Failed to save chat history to localStorage:', e);
  }
};

// ============================================================================
// Hook 实现
// ============================================================================

/**
 * AI 聊天状态管理 Hook
 * 
 * 功能:
 * - 使用 useReducer 管理聊天状态 (Requirements 3.1)
 * - 不可变状态更新 (Requirements 3.2)
 * - localStorage 持久化 (Requirements 3.3)
 * - 历史消息限制 100 条 (Requirements 3.5)
 * 
 * @param onSendMessage 可选的发送消息回调，用于实际 API 调用
 * @returns 聊天状态和操作方法
 */
export const useAIChat = (
  onSendMessage?: (text: string, image?: string, messages?: IChatMessage[]) => Promise<string>
): IUseAIChatReturn => {
  // 使用 useReducer 管理复杂状态
  const [state, dispatch] = useReducer(chatReducer, initialState, (initial) => {
    // 初始化时从 localStorage 加载历史
    const storedMessages = loadFromStorage();
    return {
      ...initial,
      messages: trimMessages(storedMessages, CHAT_HISTORY_MAX_MESSAGES),
    };
  });

  // 用于跟踪是否是首次渲染 (避免初始化时重复保存)
  const isInitialMount = useRef(true);

  // 每次消息变化时自动保存到 localStorage (Requirements 3.3)
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    saveToStorage(state.messages);
  }, [state.messages]);

  /**
   * 添加消息 (不触发 API 调用)
   * 用于直接添加消息到历史，如加载 AI 响应
   */
  const addMessage = useCallback((message: Omit<IChatMessage, 'id' | 'timestamp'>) => {
    const fullMessage: IChatMessage = {
      ...message,
      id: generateId(),
      timestamp: Date.now(),
    };
    dispatch({ type: 'ADD_MESSAGE', payload: fullMessage });
  }, []);

  /**
   * 发送消息
   * 添加用户消息，调用 API，添加 AI 响应
   */
  const sendMessage = useCallback(async (text: string, image?: string) => {
    if (!text.trim() && !image) return;

    // 添加用户消息
    const userMessage: IChatMessage = {
      id: generateId(),
      role: 'user',
      text: text.trim(),
      image,
      timestamp: Date.now(),
    };
    dispatch({ type: 'ADD_MESSAGE', payload: userMessage });

    // 如果有发送回调，调用 API
    if (onSendMessage) {
      dispatch({ type: 'SET_LOADING', payload: true });
      try {
        // 传入当前消息列表 + 新消息
        const currentMessages = [...state.messages, userMessage];
        const response = await onSendMessage(text, image, currentMessages);
        
        // 添加 AI 响应
        const aiMessage: IChatMessage = {
          id: generateId(),
          role: 'model',
          text: response,
          timestamp: Date.now(),
        };
        dispatch({ type: 'ADD_MESSAGE', payload: aiMessage });
      } catch (e) {
        console.error('Failed to send message:', e);
        // 可以在这里添加错误消息到聊天
      } finally {
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    }
  }, [onSendMessage, state.messages]);

  /**
   * 清空聊天历史
   */
  const clearHistory = useCallback(() => {
    dispatch({ type: 'CLEAR' });
  }, []);

  /**
   * 加载保存的会话
   */
  const loadSession = useCallback((session: ISavedSession) => {
    dispatch({ type: 'LOAD_SESSION', payload: session.messages });
    dispatch({ type: 'SET_SESSION_ID', payload: session.id });
  }, []);

  return {
    messages: state.messages,
    isLoading: state.isLoading,
    currentSessionId: state.currentSessionId,
    sendMessage,
    clearHistory,
    loadSession,
    addMessage,
  };
};

export default useAIChat;
