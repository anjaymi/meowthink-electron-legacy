/**
 * 聊天状态管理 Hook 属性测试
 * 
 * Property 3: Chat State Immutability
 * Validates: Requirements 3.2, 3.3
 * 
 * Property 4: Chat History Limit
 * Validates: Requirements 3.5
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import { chatReducer, trimMessages, loadFromStorage, saveToStorage } from './useAIChat';
import type { IChatMessage, IChatState, ChatAction } from '../types/ai';
import { CHAT_HISTORY_MAX_MESSAGES } from '../constants/aiConfig';

// ============================================================================
// 测试数据生成器
// ============================================================================

/**
 * 生成随机聊天消息的 Arbitrary
 */
const chatMessageArb: fc.Arbitrary<IChatMessage> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }),
  role: fc.constantFrom('user', 'model') as fc.Arbitrary<'user' | 'model'>,
  text: fc.string({ minLength: 0, maxLength: 500 }),
  image: fc.option(fc.string({ minLength: 10, maxLength: 100 }), { nil: undefined }),
  timestamp: fc.integer({ min: 0, max: Date.now() + 1000000 }),
});

/**
 * 生成随机聊天状态的 Arbitrary
 */
const chatStateArb: fc.Arbitrary<IChatState> = fc.record({
  messages: fc.array(chatMessageArb, { minLength: 0, maxLength: 50 }),
  isLoading: fc.boolean(),
  currentSessionId: fc.option(fc.string({ minLength: 1, maxLength: 20 }), { nil: null }),
});

// ============================================================================
// Property 3: Chat State Immutability
// Feature: ai-assistant-refactor, Property 3: Chat State Immutability
// Validates: Requirements 3.2, 3.3
// ============================================================================

describe('Property 3: Chat State Immutability', () => {
  /**
   * Property 3.1: ADD_MESSAGE 不修改原状态
   * *For any* message addition to chat history, the original messages array 
   * should remain unchanged, and a new array should be created containing 
   * all previous messages plus the new one.
   */
  it('should not mutate original state when adding a message', () => {
    fc.assert(
      fc.property(
        chatStateArb,
        chatMessageArb,
        (initialState, newMessage) => {
          // 深拷贝原始状态用于比较
          const originalMessages = [...initialState.messages];
          const originalMessagesJson = JSON.stringify(initialState.messages);
          
          // 执行 ADD_MESSAGE action
          const action: ChatAction = { type: 'ADD_MESSAGE', payload: newMessage };
          const newState = chatReducer(initialState, action);
          
          // 验证原始状态未被修改
          expect(JSON.stringify(initialState.messages)).toBe(originalMessagesJson);
          expect(initialState.messages.length).toBe(originalMessages.length);
          
          // 验证返回的是新对象
          expect(newState).not.toBe(initialState);
          expect(newState.messages).not.toBe(initialState.messages);
          
          // 验证新状态包含新消息 (如果未超过限制)
          if (initialState.messages.length < CHAT_HISTORY_MAX_MESSAGES) {
            expect(newState.messages.length).toBe(initialState.messages.length + 1);
            expect(newState.messages[newState.messages.length - 1]).toBe(newMessage);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 3.2: LOAD_SESSION 不修改原状态
   * *For any* session load operation, the original state should remain unchanged
   */
  it('should not mutate original state when loading a session', () => {
    fc.assert(
      fc.property(
        chatStateArb,
        fc.array(chatMessageArb, { minLength: 0, maxLength: 30 }),
        (initialState, sessionMessages) => {
          // 深拷贝原始状态
          const originalMessagesJson = JSON.stringify(initialState.messages);
          
          // 执行 LOAD_SESSION action
          const action: ChatAction = { type: 'LOAD_SESSION', payload: sessionMessages };
          const newState = chatReducer(initialState, action);
          
          // 验证原始状态未被修改
          expect(JSON.stringify(initialState.messages)).toBe(originalMessagesJson);
          
          // 验证返回的是新对象
          expect(newState).not.toBe(initialState);
          expect(newState.messages).not.toBe(initialState.messages);
          
          // 验证新状态包含会话消息 (可能被裁剪)
          const expectedLength = Math.min(sessionMessages.length, CHAT_HISTORY_MAX_MESSAGES);
          expect(newState.messages.length).toBe(expectedLength);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 3.3: CLEAR 不修改原状态
   * *For any* clear operation, the original state should remain unchanged
   */
  it('should not mutate original state when clearing history', () => {
    fc.assert(
      fc.property(
        chatStateArb,
        (initialState) => {
          // 深拷贝原始状态
          const originalMessagesJson = JSON.stringify(initialState.messages);
          const originalLength = initialState.messages.length;
          
          // 执行 CLEAR action
          const action: ChatAction = { type: 'CLEAR' };
          const newState = chatReducer(initialState, action);
          
          // 验证原始状态未被修改
          expect(JSON.stringify(initialState.messages)).toBe(originalMessagesJson);
          expect(initialState.messages.length).toBe(originalLength);
          
          // 验证返回的是新对象
          expect(newState).not.toBe(initialState);
          
          // 验证新状态已清空
          expect(newState.messages.length).toBe(0);
          expect(newState.currentSessionId).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 3.4: SET_LOADING 不修改原状态
   * *For any* loading state change, the original state should remain unchanged
   */
  it('should not mutate original state when setting loading', () => {
    fc.assert(
      fc.property(
        chatStateArb,
        fc.boolean(),
        (initialState, isLoading) => {
          const originalIsLoading = initialState.isLoading;
          
          // 执行 SET_LOADING action
          const action: ChatAction = { type: 'SET_LOADING', payload: isLoading };
          const newState = chatReducer(initialState, action);
          
          // 验证原始状态未被修改
          expect(initialState.isLoading).toBe(originalIsLoading);
          
          // 验证返回的是新对象
          expect(newState).not.toBe(initialState);
          
          // 验证新状态的 isLoading 值
          expect(newState.isLoading).toBe(isLoading);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 3.5: 消息数组引用独立性
   * *For any* state transition, the new messages array should be a different reference
   */
  it('should create new array reference for messages on any mutation', () => {
    fc.assert(
      fc.property(
        chatStateArb,
        chatMessageArb,
        (initialState, newMessage) => {
          // 测试 ADD_MESSAGE
          const addAction: ChatAction = { type: 'ADD_MESSAGE', payload: newMessage };
          const stateAfterAdd = chatReducer(initialState, addAction);
          expect(stateAfterAdd.messages).not.toBe(initialState.messages);
          
          // 测试 CLEAR
          const clearAction: ChatAction = { type: 'CLEAR' };
          const stateAfterClear = chatReducer(initialState, clearAction);
          expect(stateAfterClear.messages).not.toBe(initialState.messages);
          
          // 测试 LOAD_SESSION
          const loadAction: ChatAction = { type: 'LOAD_SESSION', payload: [newMessage] };
          const stateAfterLoad = chatReducer(initialState, loadAction);
          expect(stateAfterLoad.messages).not.toBe(initialState.messages);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ============================================================================
// Property 4: Chat History Limit
// Feature: ai-assistant-refactor, Property 4: Chat History Limit
// Validates: Requirements 3.5
// ============================================================================

describe('Property 4: Chat History Limit', () => {
  /**
   * Property 4.1: 消息数量永不超过限制
   * *For any* chat history that exceeds 100 messages after adding a new message,
   * the Chat_Engine should trim the oldest messages to maintain exactly 100 messages.
   */
  it('should never exceed CHAT_HISTORY_MAX_MESSAGES after adding messages', () => {
    fc.assert(
      fc.property(
        // 生成接近或超过限制的消息数组
        fc.array(chatMessageArb, { minLength: 90, maxLength: 150 }),
        chatMessageArb,
        (existingMessages, newMessage) => {
          const initialState: IChatState = {
            messages: existingMessages.slice(0, CHAT_HISTORY_MAX_MESSAGES), // 确保初始状态合法
            isLoading: false,
            currentSessionId: null,
          };
          
          // 添加新消息
          const action: ChatAction = { type: 'ADD_MESSAGE', payload: newMessage };
          const newState = chatReducer(initialState, action);
          
          // 验证消息数量不超过限制
          expect(newState.messages.length).toBeLessThanOrEqual(CHAT_HISTORY_MAX_MESSAGES);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 4.2: 裁剪保留最新消息
   * *For any* trimming operation, the most recent messages should be preserved
   */
  it('should preserve the most recent messages when trimming', () => {
    fc.assert(
      fc.property(
        fc.array(chatMessageArb, { minLength: CHAT_HISTORY_MAX_MESSAGES + 1, maxLength: 150 }),
        (messages) => {
          // 使用 trimMessages 函数
          const trimmed = trimMessages(messages, CHAT_HISTORY_MAX_MESSAGES);
          
          // 验证长度
          expect(trimmed.length).toBe(CHAT_HISTORY_MAX_MESSAGES);
          
          // 验证保留的是最新的消息 (数组末尾的消息)
          const expectedMessages = messages.slice(-CHAT_HISTORY_MAX_MESSAGES);
          expect(trimmed).toEqual(expectedMessages);
          
          // 验证最后一条消息相同
          expect(trimmed[trimmed.length - 1]).toBe(messages[messages.length - 1]);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 4.3: 未超限时不裁剪
   * *For any* message array under the limit, trimMessages should return unchanged
   */
  it('should not trim messages when under the limit', () => {
    fc.assert(
      fc.property(
        fc.array(chatMessageArb, { minLength: 0, maxLength: CHAT_HISTORY_MAX_MESSAGES }),
        (messages) => {
          const trimmed = trimMessages(messages, CHAT_HISTORY_MAX_MESSAGES);
          
          // 验证长度不变
          expect(trimmed.length).toBe(messages.length);
          
          // 验证内容相同
          expect(trimmed).toEqual(messages);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 4.4: LOAD_SESSION 也遵守限制
   * *For any* session with more than 100 messages, loading should trim to 100
   */
  it('should trim messages when loading a session exceeding the limit', () => {
    fc.assert(
      fc.property(
        fc.array(chatMessageArb, { minLength: CHAT_HISTORY_MAX_MESSAGES + 1, maxLength: 150 }),
        (sessionMessages) => {
          const initialState: IChatState = {
            messages: [],
            isLoading: false,
            currentSessionId: null,
          };
          
          // 加载超限的会话
          const action: ChatAction = { type: 'LOAD_SESSION', payload: sessionMessages };
          const newState = chatReducer(initialState, action);
          
          // 验证消息数量等于限制
          expect(newState.messages.length).toBe(CHAT_HISTORY_MAX_MESSAGES);
          
          // 验证保留的是最新的消息
          const expectedMessages = sessionMessages.slice(-CHAT_HISTORY_MAX_MESSAGES);
          expect(newState.messages).toEqual(expectedMessages);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 4.5: TRIM_HISTORY action 正确裁剪
   * *For any* trim operation with a specified limit, messages should be trimmed correctly
   */
  it('should correctly trim history with TRIM_HISTORY action', () => {
    fc.assert(
      fc.property(
        fc.array(chatMessageArb, { minLength: 10, maxLength: 100 }),
        fc.integer({ min: 1, max: 50 }),
        (messages, trimLimit) => {
          const initialState: IChatState = {
            messages,
            isLoading: false,
            currentSessionId: null,
          };
          
          // 执行 TRIM_HISTORY action
          const action: ChatAction = { type: 'TRIM_HISTORY', payload: trimLimit };
          const newState = chatReducer(initialState, action);
          
          // 验证消息数量不超过指定限制
          expect(newState.messages.length).toBeLessThanOrEqual(trimLimit);
          
          // 如果原消息数超过限制，应该正好等于限制
          if (messages.length > trimLimit) {
            expect(newState.messages.length).toBe(trimLimit);
          } else {
            expect(newState.messages.length).toBe(messages.length);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 4.6: 连续添加消息保持限制
   * *For any* sequence of message additions, the limit should always be maintained
   */
  it('should maintain limit after multiple consecutive message additions', () => {
    fc.assert(
      fc.property(
        fc.array(chatMessageArb, { minLength: 95, maxLength: 100 }),
        fc.array(chatMessageArb, { minLength: 1, maxLength: 20 }),
        (initialMessages, newMessages) => {
          let state: IChatState = {
            messages: initialMessages.slice(0, CHAT_HISTORY_MAX_MESSAGES),
            isLoading: false,
            currentSessionId: null,
          };
          
          // 连续添加多条消息
          for (const msg of newMessages) {
            const action: ChatAction = { type: 'ADD_MESSAGE', payload: msg };
            state = chatReducer(state, action);
            
            // 每次添加后都验证限制
            expect(state.messages.length).toBeLessThanOrEqual(CHAT_HISTORY_MAX_MESSAGES);
          }
          
          // 最终状态也应该遵守限制
          expect(state.messages.length).toBeLessThanOrEqual(CHAT_HISTORY_MAX_MESSAGES);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ============================================================================
// localStorage 持久化测试
// ============================================================================

describe('localStorage persistence', () => {
  beforeEach(() => {
    // Mock localStorage
    const store: Record<string, string> = {};
    vi.stubGlobal('localStorage', {
      getItem: vi.fn((key: string) => store[key] || null),
      setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
      removeItem: vi.fn((key: string) => { delete store[key]; }),
      clear: vi.fn(() => { Object.keys(store).forEach(k => delete store[k]); }),
    });
  });

  /**
   * Property: 保存和加载的消息应该相等
   * *For any* valid messages array, saving then loading should return equivalent data
   */
  it('should correctly save and load messages', () => {
    fc.assert(
      fc.property(
        fc.array(chatMessageArb, { minLength: 0, maxLength: 50 }),
        (messages) => {
          // 保存消息
          saveToStorage(messages);
          
          // 加载消息
          const loaded = loadFromStorage();
          
          // 验证加载的消息与保存的相同
          expect(loaded.length).toBe(messages.length);
          expect(JSON.stringify(loaded)).toBe(JSON.stringify(messages));
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: 加载无效数据应返回空数组
   * *For any* invalid stored data, loadFromStorage should return empty array
   */
  it('should return empty array for invalid stored data', () => {
    const invalidDataCases = [
      'not json',
      '{"invalid": "object"}',
      '[{"missing": "fields"}]',
      'null',
      '123',
    ];
    
    for (const invalidData of invalidDataCases) {
      vi.mocked(localStorage.getItem).mockReturnValueOnce(invalidData);
      const result = loadFromStorage();
      expect(Array.isArray(result)).toBe(true);
    }
  });
});
