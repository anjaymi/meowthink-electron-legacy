/**
 * 会话管理 Hook 测试
 * 
 * Requirements: 3.4
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import {
  validateSession,
  validateMessage,
  loadSessionsFromStorage,
  saveSessionsToStorage,
} from './useAISession';
import type { ISavedSession, IChatMessage } from '../types/ai';

// ============================================================================
// 测试数据生成器
// ============================================================================

/**
 * 生成有效聊天消息的 Arbitrary
 */
const validMessageArb: fc.Arbitrary<IChatMessage> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 50 }),
  role: fc.constantFrom('user', 'model') as fc.Arbitrary<'user' | 'model'>,
  text: fc.string({ minLength: 0, maxLength: 500 }),
  image: fc.option(fc.string({ minLength: 10, maxLength: 100 }), { nil: undefined }),
  timestamp: fc.integer({ min: 0, max: Date.now() + 1000000 }),
});

/**
 * 生成有效会话的 Arbitrary
 */
const validSessionArb: fc.Arbitrary<ISavedSession> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 50 }),
  title: fc.string({ minLength: 0, maxLength: 100 }),
  date: fc.integer({ min: 0, max: Date.now() + 1000000 }),
  messages: fc.array(validMessageArb, { minLength: 0, maxLength: 20 }),
});

// ============================================================================
// 会话数据验证测试
// ============================================================================

describe('Session Data Validation', () => {
  /**
   * 有效会话应该通过验证
   */
  it('should validate valid sessions', () => {
    fc.assert(
      fc.property(validSessionArb, (session) => {
        expect(validateSession(session)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  /**
   * 有效消息应该通过验证
   */
  it('should validate valid messages', () => {
    fc.assert(
      fc.property(validMessageArb, (message) => {
        expect(validateMessage(message)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  /**
   * 无效会话应该被拒绝
   */
  it('should reject invalid sessions', () => {
    const invalidSessions = [
      null,
      undefined,
      'string',
      123,
      [],
      { id: '', title: 'test', date: 123, messages: [] }, // 空 id
      { id: 'test', title: 'test', date: 'invalid', messages: [] }, // 无效 date
      { id: 'test', title: 'test', date: 123, messages: 'invalid' }, // 无效 messages
      { id: 'test', title: 'test', date: NaN, messages: [] }, // NaN date
      { id: 'test', title: 'test', date: Infinity, messages: [] }, // Infinity date
      { title: 'test', date: 123, messages: [] }, // 缺少 id
      { id: 'test', date: 123, messages: [] }, // 缺少 title (应该失败)
    ];

    for (const invalid of invalidSessions) {
      expect(validateSession(invalid)).toBe(false);
    }
  });

  /**
   * 无效消息应该被拒绝
   */
  it('should reject invalid messages', () => {
    const invalidMessages = [
      null,
      undefined,
      'string',
      123,
      { id: '', role: 'user', text: 'test', timestamp: 123 }, // 空 id
      { id: 'test', role: 'invalid', text: 'test', timestamp: 123 }, // 无效 role
      { id: 'test', role: 'user', text: 123, timestamp: 123 }, // 无效 text 类型
      { id: 'test', role: 'user', text: 'test', timestamp: 'invalid' }, // 无效 timestamp
      { id: 'test', role: 'user', text: 'test', timestamp: NaN }, // NaN timestamp
      { role: 'user', text: 'test', timestamp: 123 }, // 缺少 id
      { id: 'test', role: 'user', text: 'test', image: 123, timestamp: 123 }, // 无效 image 类型
    ];

    for (const invalid of invalidMessages) {
      expect(validateMessage(invalid)).toBe(false);
    }
  });

  /**
   * 包含无效消息的会话应该被拒绝
   */
  it('should reject sessions with invalid messages', () => {
    const sessionWithInvalidMessage = {
      id: 'test-session',
      title: 'Test Session',
      date: Date.now(),
      messages: [
        { id: 'msg1', role: 'user', text: 'Hello', timestamp: Date.now() },
        { id: '', role: 'user', text: 'Invalid', timestamp: Date.now() }, // 无效消息
      ],
    };

    expect(validateSession(sessionWithInvalidMessage)).toBe(false);
  });
});

// ============================================================================
// localStorage 持久化测试
// ============================================================================

describe('Session localStorage persistence', () => {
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
   * 保存和加载的会话应该相等
   */
  it('should correctly save and load sessions', () => {
    fc.assert(
      fc.property(
        fc.array(validSessionArb, { minLength: 0, maxLength: 10 }),
        (sessions) => {
          // 保存会话
          saveSessionsToStorage(sessions);
          
          // 加载会话
          const loaded = loadSessionsFromStorage();
          
          // 验证加载的会话数量
          expect(loaded.length).toBe(sessions.length);
          
          // 验证内容 (注意: 加载后会按日期排序)
          const sortedOriginal = [...sessions].sort((a, b) => b.date - a.date);
          expect(JSON.stringify(loaded)).toBe(JSON.stringify(sortedOriginal));
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * 加载无效数据应返回空数组
   */
  it('should return empty array for invalid stored data', () => {
    const invalidDataCases = [
      'not json',
      '{"invalid": "object"}',
      'null',
      '123',
    ];

    for (const invalidData of invalidDataCases) {
      vi.mocked(localStorage.getItem).mockReturnValueOnce(invalidData);
      const result = loadSessionsFromStorage();
      expect(Array.isArray(result)).toBe(true);
    }
  });

  /**
   * 加载时应过滤无效会话
   */
  it('should filter out invalid sessions when loading', () => {
    const mixedData = [
      { id: 'valid1', title: 'Valid', date: 1000, messages: [] },
      { id: '', title: 'Invalid', date: 2000, messages: [] }, // 无效
      { id: 'valid2', title: 'Valid 2', date: 3000, messages: [] },
    ];

    vi.mocked(localStorage.getItem).mockReturnValueOnce(JSON.stringify(mixedData));
    const result = loadSessionsFromStorage();
    
    expect(result.length).toBe(2);
    expect(result.every(s => s.id.length > 0)).toBe(true);
  });

  /**
   * 加载后应按日期降序排序
   */
  it('should sort sessions by date descending after loading', () => {
    const sessions = [
      { id: 'old', title: 'Old', date: 1000, messages: [] },
      { id: 'new', title: 'New', date: 3000, messages: [] },
      { id: 'mid', title: 'Mid', date: 2000, messages: [] },
    ];

    vi.mocked(localStorage.getItem).mockReturnValueOnce(JSON.stringify(sessions));
    const result = loadSessionsFromStorage();
    
    expect(result[0].id).toBe('new');
    expect(result[1].id).toBe('mid');
    expect(result[2].id).toBe('old');
  });
});
