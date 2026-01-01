/**
 * Token 管理器测试
 * 测试 Token 估算、消息裁剪、缓存等功能
 */

import { describe, it, expect, beforeEach } from 'vitest';
import * as fc from 'fast-check';
import {
  estimateTokens,
  estimateMessageTokens,
  estimateMessagesTokens,
  getModelTokenLimit,
  getAvailableTokens,
  trimMessagesToLimit,
  smartTrimMessages,
  checkTokenLimit,
  getCachedTagSelection,
  cacheTagSelection,
  clearTagCache,
  MODEL_TOKEN_LIMITS,
  PROVIDER_DEFAULT_LIMITS,
} from './tokenManager';
import type { IChatMessage } from '../../types/ai';

// ============================================================================
// 辅助函数
// ============================================================================

/**
 * 创建测试消息
 */
function createMessage(text: string, role: 'user' | 'model' = 'user', image?: string): IChatMessage {
  return {
    id: Math.random().toString(36).slice(2),
    role,
    text,
    image,
    timestamp: Date.now(),
  };
}

// ============================================================================
// Token 估算测试
// ============================================================================

describe('Token Estimation', () => {
  describe('estimateTokens', () => {
    it('should return 0 for empty string', () => {
      expect(estimateTokens('')).toBe(0);
    });

    it('should estimate English text correctly', () => {
      // 英文约 4 字符 = 1 token
      const text = 'Hello world'; // 11 chars -> ~3 tokens
      const tokens = estimateTokens(text);
      expect(tokens).toBeGreaterThan(0);
      expect(tokens).toBeLessThan(10);
    });

    it('should estimate Chinese text correctly', () => {
      // 中文约 1.5 字符 = 1 token
      const text = '你好世界'; // 4 chars -> ~3 tokens
      const tokens = estimateTokens(text);
      expect(tokens).toBeGreaterThan(0);
      expect(tokens).toBeLessThan(10);
    });

    it('should handle mixed content', () => {
      const text = 'Hello 你好 World 世界';
      const tokens = estimateTokens(text);
      expect(tokens).toBeGreaterThan(0);
    });

    /**
     * Property: Token 估算应该与文本长度正相关
     */
    it('should increase with text length', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.string({ minLength: 1, maxLength: 100 }),
          (short, long) => {
            const shortText = short;
            const longText = short + long;
            return estimateTokens(longText) >= estimateTokens(shortText);
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property: Token 估算应该始终返回非负整数
     */
    it('should always return non-negative integer', () => {
      fc.assert(
        fc.property(
          fc.string(),
          (text) => {
            const tokens = estimateTokens(text);
            return Number.isInteger(tokens) && tokens >= 0;
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('estimateMessageTokens', () => {
    it('should include message overhead', () => {
      const msg = createMessage('Hi');
      const tokens = estimateMessageTokens(msg);
      // 应该大于纯文本估算 (因为有 overhead)
      expect(tokens).toBeGreaterThan(estimateTokens('Hi'));
    });

    it('should add tokens for images', () => {
      const msgWithoutImage = createMessage('Test');
      const msgWithImage = createMessage('Test', 'user', 'data:image/png;base64,xxx');
      
      expect(estimateMessageTokens(msgWithImage)).toBeGreaterThan(
        estimateMessageTokens(msgWithoutImage)
      );
    });
  });

  describe('estimateMessagesTokens', () => {
    it('should sum all message tokens', () => {
      const messages = [
        createMessage('Hello'),
        createMessage('Hi there', 'model'),
        createMessage('How are you?'),
      ];
      
      const total = estimateMessagesTokens(messages);
      const sum = messages.reduce((acc, m) => acc + estimateMessageTokens(m), 0);
      
      expect(total).toBe(sum);
    });

    it('should include system prompt tokens', () => {
      const messages = [createMessage('Hello')];
      const systemPrompt = 'You are a helpful assistant.';
      
      const withPrompt = estimateMessagesTokens(messages, systemPrompt);
      const withoutPrompt = estimateMessagesTokens(messages);
      
      expect(withPrompt).toBeGreaterThan(withoutPrompt);
    });
  });
});

// ============================================================================
// Token 限制测试
// ============================================================================

describe('Token Limits', () => {
  describe('getModelTokenLimit', () => {
    it('should return correct limit for known models', () => {
      expect(getModelTokenLimit('openai', 'gpt-4o')).toBe(MODEL_TOKEN_LIMITS['gpt-4o']);
      expect(getModelTokenLimit('gemini', 'gemini-1.5-flash')).toBe(MODEL_TOKEN_LIMITS['gemini-1.5-flash']);
    });

    it('should return provider default for unknown models', () => {
      expect(getModelTokenLimit('openai', 'unknown-model')).toBe(PROVIDER_DEFAULT_LIMITS['openai']);
      expect(getModelTokenLimit('gemini', 'unknown-model')).toBe(PROVIDER_DEFAULT_LIMITS['gemini']);
    });

    it('should handle fuzzy matching', () => {
      // 模型名可能包含版本号
      expect(getModelTokenLimit('openai', 'gpt-4o-2024-05-13')).toBe(MODEL_TOKEN_LIMITS['gpt-4o']);
    });
  });

  describe('getAvailableTokens', () => {
    it('should return less than total limit (safety margin)', () => {
      const total = getModelTokenLimit('openai', 'gpt-4o');
      const available = getAvailableTokens('openai', 'gpt-4o');
      
      expect(available).toBeLessThan(total);
      expect(available).toBeGreaterThan(total * 0.5); // 至少 50%
    });
  });

  describe('checkTokenLimit', () => {
    it('should return within limit for short messages', () => {
      const messages = [createMessage('Hello')];
      const result = checkTokenLimit(messages, 'openai', 'gpt-4o');
      
      expect(result.withinLimit).toBe(true);
      expect(result.currentTokens).toBeGreaterThan(0);
      expect(result.maxTokens).toBeGreaterThan(0);
    });
  });
});

// ============================================================================
// 消息裁剪测试
// ============================================================================

describe('Message Trimming', () => {
  describe('trimMessagesToLimit', () => {
    it('should return empty array for empty input', () => {
      expect(trimMessagesToLimit([], 1000)).toEqual([]);
    });

    it('should keep all messages if within limit', () => {
      const messages = [
        createMessage('Hello'),
        createMessage('Hi', 'model'),
      ];
      
      const result = trimMessagesToLimit(messages, 10000);
      expect(result.length).toBe(messages.length);
    });

    it('should trim old messages when over limit', () => {
      const messages = Array.from({ length: 100 }, (_, i) => 
        createMessage(`Message ${i} with some content to increase token count`)
      );
      
      const result = trimMessagesToLimit(messages, 500);
      expect(result.length).toBeLessThan(messages.length);
      // 应该保留最新的消息
      expect(result[result.length - 1]).toBe(messages[messages.length - 1]);
    });

    it('should keep at least one message', () => {
      const messages = [createMessage('Very long message '.repeat(100))];
      const result = trimMessagesToLimit(messages, 10);
      
      expect(result.length).toBe(1);
    });

    /**
     * Property: 裁剪后的消息应该是原消息的子集
     */
    it('should return subset of original messages', () => {
      fc.assert(
        fc.property(
          fc.array(fc.string({ minLength: 1, maxLength: 50 }), { minLength: 1, maxLength: 20 }),
          fc.integer({ min: 100, max: 10000 }),
          (texts, limit) => {
            const messages = texts.map(t => createMessage(t));
            const result = trimMessagesToLimit(messages, limit);
            
            // 结果应该是原数组的连续子数组
            return result.every(m => messages.includes(m));
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('smartTrimMessages', () => {
    it('should always keep last 2 messages if possible', () => {
      const messages = Array.from({ length: 10 }, (_, i) => 
        createMessage(`Message ${i}`)
      );
      
      const result = smartTrimMessages(messages, 500);
      
      // 应该包含最后 2 条消息
      expect(result).toContain(messages[messages.length - 1]);
      expect(result).toContain(messages[messages.length - 2]);
    });

    it('should keep only last message if very limited', () => {
      const messages = [
        createMessage('First message with lots of content '.repeat(10)),
        createMessage('Second message with lots of content '.repeat(10)),
      ];
      
      const result = smartTrimMessages(messages, 50);
      expect(result.length).toBe(1);
      expect(result[0]).toBe(messages[messages.length - 1]);
    });
  });
});

// ============================================================================
// Tag 缓存测试
// ============================================================================

describe('Tag Cache', () => {
  beforeEach(() => {
    clearTagCache();
  });

  it('should cache and retrieve tag selection', () => {
    const tags = { FACTION: '阵营', WEAPON: '武器' };
    const candidateKeys = ['FACTION', 'WEAPON'];
    const mode = 'chat';
    const result = ['FACTION', 'WEAPON'];
    
    // 缓存
    cacheTagSelection(tags, candidateKeys, mode, result);
    
    // 获取
    const cached = getCachedTagSelection(tags, candidateKeys, mode);
    expect(cached).toEqual(result);
  });

  it('should return null for non-existent cache', () => {
    const tags = { FACTION: '阵营' };
    const candidateKeys = ['FACTION'];
    const mode = 'chat';
    
    const cached = getCachedTagSelection(tags, candidateKeys, mode);
    expect(cached).toBeNull();
  });

  it('should differentiate by mode', () => {
    const tags = { FACTION: '阵营' };
    const candidateKeys = ['FACTION'];
    
    cacheTagSelection(tags, candidateKeys, 'chat', ['FACTION']);
    cacheTagSelection(tags, candidateKeys, 'extract', ['FACTION', 'WEAPON']);
    
    expect(getCachedTagSelection(tags, candidateKeys, 'chat')).toEqual(['FACTION']);
    expect(getCachedTagSelection(tags, candidateKeys, 'extract')).toEqual(['FACTION', 'WEAPON']);
  });

  it('should clear cache', () => {
    const tags = { FACTION: '阵营' };
    const candidateKeys = ['FACTION'];
    
    cacheTagSelection(tags, candidateKeys, 'chat', ['FACTION']);
    clearTagCache();
    
    expect(getCachedTagSelection(tags, candidateKeys, 'chat')).toBeNull();
  });
});
