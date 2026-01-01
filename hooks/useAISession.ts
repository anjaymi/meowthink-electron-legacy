/**
 * 会话管理 Hook
 * 实现会话保存、加载、删除功能
 * 
 * Requirements: 3.4
 */

import { useState, useCallback, useEffect } from 'react';
import type { ISavedSession, IChatMessage } from '../types/ai';
import { STORAGE_KEY_SESSIONS } from '../constants/aiConfig';

// ============================================================================
// 类型定义
// ============================================================================

/**
 * useAISession Hook 返回值接口
 */
export interface IUseAISessionReturn {
  /** 所有保存的会话列表 */
  sessions: ISavedSession[];
  /** 保存当前会话 */
  saveSession: (title: string, messages: IChatMessage[]) => ISavedSession;
  /** 删除会话 */
  deleteSession: (sessionId: string) => void;
  /** 获取单个会话 */
  getSession: (sessionId: string) => ISavedSession | undefined;
  /** 更新会话标题 */
  updateSessionTitle: (sessionId: string, newTitle: string) => void;
  /** 按日期筛选会话 */
  filterSessionsByDate: (startDate: number, endDate: number) => ISavedSession[];
  /** 刷新会话列表 */
  refreshSessions: () => void;
}

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 生成唯一会话 ID
 */
const generateSessionId = (): string => {
  return `session-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
};

/**
 * 验证会话数据完整性
 * @param session 待验证的会话数据
 * @returns 是否有效
 */
export const validateSession = (session: unknown): session is ISavedSession => {
  if (typeof session !== 'object' || session === null) {
    return false;
  }

  const s = session as Record<string, unknown>;

  // 验证必需字段
  if (typeof s.id !== 'string' || s.id.length === 0) {
    return false;
  }
  if (typeof s.title !== 'string') {
    return false;
  }
  if (typeof s.date !== 'number' || !Number.isFinite(s.date)) {
    return false;
  }
  if (!Array.isArray(s.messages)) {
    return false;
  }

  // 验证消息数组中的每条消息
  for (const msg of s.messages) {
    if (!validateMessage(msg)) {
      return false;
    }
  }

  return true;
};

/**
 * 验证消息数据完整性
 * @param message 待验证的消息数据
 * @returns 是否有效
 */
export const validateMessage = (message: unknown): message is IChatMessage => {
  if (typeof message !== 'object' || message === null) {
    return false;
  }

  const m = message as Record<string, unknown>;

  if (typeof m.id !== 'string' || m.id.length === 0) {
    return false;
  }
  if (m.role !== 'user' && m.role !== 'model') {
    return false;
  }
  if (typeof m.text !== 'string') {
    return false;
  }
  if (typeof m.timestamp !== 'number' || !Number.isFinite(m.timestamp)) {
    return false;
  }
  // image 是可选字段
  if (m.image !== undefined && typeof m.image !== 'string') {
    return false;
  }

  return true;
};

// ============================================================================
// localStorage 操作函数
// ============================================================================

/**
 * 从 localStorage 加载会话列表
 * @returns 验证后的会话列表
 */
export const loadSessionsFromStorage = (): ISavedSession[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_SESSIONS);
    if (!stored) return [];

    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];

    // 过滤并验证每个会话
    const validSessions = parsed.filter(validateSession);
    
    // 按日期降序排序 (最新的在前)
    validSessions.sort((a, b) => b.date - a.date);

    return validSessions;
  } catch (e) {
    console.error('Failed to load sessions from localStorage:', e);
    return [];
  }
};

/**
 * 保存会话列表到 localStorage
 * @param sessions 会话列表
 */
export const saveSessionsToStorage = (sessions: ISavedSession[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sessions));
  } catch (e) {
    console.error('Failed to save sessions to localStorage:', e);
  }
};

// ============================================================================
// Hook 实现
// ============================================================================

/**
 * AI 会话管理 Hook
 * 
 * 功能:
 * - 会话保存、加载、删除 (Requirements 3.4)
 * - 会话数据验证 (Requirements 3.4)
 * - 按日期筛选会话
 * 
 * @returns 会话管理方法和状态
 */
export const useAISession = (): IUseAISessionReturn => {
  // 会话列表状态
  const [sessions, setSessions] = useState<ISavedSession[]>(() => {
    return loadSessionsFromStorage();
  });

  // 当 sessions 变化时自动保存到 localStorage
  useEffect(() => {
    saveSessionsToStorage(sessions);
  }, [sessions]);

  /**
   * 保存当前会话
   * @param title 会话标题
   * @param messages 消息列表
   * @returns 新创建的会话对象
   */
  const saveSession = useCallback((title: string, messages: IChatMessage[]): ISavedSession => {
    const newSession: ISavedSession = {
      id: generateSessionId(),
      title: title.trim() || `会话 ${new Date().toLocaleString('zh-CN')}`,
      date: Date.now(),
      messages: [...messages], // 创建消息数组的副本
    };

    setSessions(prev => {
      // 添加新会话到列表开头
      const updated = [newSession, ...prev];
      return updated;
    });

    return newSession;
  }, []);

  /**
   * 删除会话
   * @param sessionId 要删除的会话 ID
   */
  const deleteSession = useCallback((sessionId: string): void => {
    setSessions(prev => prev.filter(s => s.id !== sessionId));
  }, []);

  /**
   * 获取单个会话
   * @param sessionId 会话 ID
   * @returns 会话对象或 undefined
   */
  const getSession = useCallback((sessionId: string): ISavedSession | undefined => {
    return sessions.find(s => s.id === sessionId);
  }, [sessions]);

  /**
   * 更新会话标题
   * @param sessionId 会话 ID
   * @param newTitle 新标题
   */
  const updateSessionTitle = useCallback((sessionId: string, newTitle: string): void => {
    setSessions(prev => prev.map(s => 
      s.id === sessionId 
        ? { ...s, title: newTitle.trim() || s.title }
        : s
    ));
  }, []);

  /**
   * 按日期范围筛选会话
   * @param startDate 开始时间戳
   * @param endDate 结束时间戳
   * @returns 筛选后的会话列表
   */
  const filterSessionsByDate = useCallback((startDate: number, endDate: number): ISavedSession[] => {
    return sessions.filter(s => s.date >= startDate && s.date <= endDate);
  }, [sessions]);

  /**
   * 刷新会话列表 (从 localStorage 重新加载)
   */
  const refreshSessions = useCallback((): void => {
    const loaded = loadSessionsFromStorage();
    setSessions(loaded);
  }, []);

  return {
    sessions,
    saveSession,
    deleteSession,
    getSession,
    updateSessionTitle,
    filterSessionsByDate,
    refreshSessions,
  };
};

export default useAISession;
