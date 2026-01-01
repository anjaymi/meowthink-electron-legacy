/**
 * 历史记录管理 Hook - 撤销/重做系统
 * 用于管理节点和连线的操作历史
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { NodeData, CableData } from '../types';

// ============================================================================
// 类型定义
// ============================================================================

export interface HistoryState {
  nodes: NodeData[];
  cables: CableData[];
}

export interface HistoryEntry {
  state: HistoryState;
  timestamp: number;
  action?: string; // 可选的操作描述
}

export interface UseHistoryOptions {
  maxHistory?: number; // 最大历史记录数
  debounceMs?: number; // 防抖时间
}

export interface UseHistoryReturn {
  canUndo: boolean;
  canRedo: boolean;
  undo: () => HistoryState | null;
  redo: () => HistoryState | null;
  pushState: (state: HistoryState, action?: string) => void;
  clear: () => void;
  historyLength: number;
  futureLength: number;
}

// ============================================================================
// Hook 实现
// ============================================================================

export function useHistory(
  initialState: HistoryState,
  options: UseHistoryOptions = {}
): UseHistoryReturn {
  const { maxHistory = 50, debounceMs = 300 } = options;

  // 历史栈（过去的状态）
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  // 未来栈（撤销后的状态，用于重做）
  const [future, setFuture] = useState<HistoryEntry[]>([]);
  // 当前状态
  const currentStateRef = useRef<HistoryState>(initialState);
  // 防抖定时器
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 上次推送时间
  const lastPushTimeRef = useRef<number>(0);

  /**
   * 推送新状态到历史栈
   */
  const pushState = useCallback((state: HistoryState, action?: string) => {
    const now = Date.now();
    
    // 防抖：如果距离上次推送时间太短，跳过
    if (now - lastPushTimeRef.current < debounceMs) {
      // 更新当前状态但不推送到历史
      currentStateRef.current = state;
      return;
    }

    // 清除之前的防抖定时器
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // 推送当前状态到历史栈
    setHistory(prev => {
      const newEntry: HistoryEntry = {
        state: currentStateRef.current,
        timestamp: now,
        action,
      };
      
      // 限制历史记录数量
      const newHistory = [...prev, newEntry];
      if (newHistory.length > maxHistory) {
        return newHistory.slice(-maxHistory);
      }
      return newHistory;
    });

    // 清空未来栈（新操作后不能重做之前撤销的操作）
    setFuture([]);
    
    // 更新当前状态
    currentStateRef.current = state;
    lastPushTimeRef.current = now;
  }, [maxHistory, debounceMs]);

  /**
   * 撤销操作
   */
  const undo = useCallback((): HistoryState | null => {
    if (history.length === 0) return null;

    const lastEntry = history[history.length - 1];
    
    // 将当前状态推入未来栈
    setFuture(prev => [...prev, {
      state: currentStateRef.current,
      timestamp: Date.now(),
    }]);

    // 从历史栈弹出
    setHistory(prev => prev.slice(0, -1));

    // 更新当前状态
    currentStateRef.current = lastEntry.state;
    
    return lastEntry.state;
  }, [history]);

  /**
   * 重做操作
   */
  const redo = useCallback((): HistoryState | null => {
    if (future.length === 0) return null;

    const nextEntry = future[future.length - 1];
    
    // 将当前状态推入历史栈
    setHistory(prev => [...prev, {
      state: currentStateRef.current,
      timestamp: Date.now(),
    }]);

    // 从未来栈弹出
    setFuture(prev => prev.slice(0, -1));

    // 更新当前状态
    currentStateRef.current = nextEntry.state;
    
    return nextEntry.state;
  }, [future]);

  /**
   * 清空历史记录
   */
  const clear = useCallback(() => {
    setHistory([]);
    setFuture([]);
  }, []);

  // 清理定时器
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  return {
    canUndo: history.length > 0,
    canRedo: future.length > 0,
    undo,
    redo,
    pushState,
    clear,
    historyLength: history.length,
    futureLength: future.length,
  };
}

// ============================================================================
// 全局历史管理器（供扩展使用）
// ============================================================================

interface GlobalHistoryManager {
  pushState: (state: HistoryState, action?: string) => void;
  undo: () => HistoryState | null;
  redo: () => HistoryState | null;
  canUndo: () => boolean;
  canRedo: () => boolean;
}

let globalHistoryManager: GlobalHistoryManager | null = null;

export function setGlobalHistoryManager(manager: GlobalHistoryManager | null) {
  globalHistoryManager = manager;
}

export function getGlobalHistoryManager(): GlobalHistoryManager | null {
  return globalHistoryManager;
}
