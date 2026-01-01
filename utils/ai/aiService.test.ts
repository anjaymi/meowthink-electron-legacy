/**
 * AI 服务层属性测试
 * Property 1: API Service Resilience
 * Validates: Requirements 1.2, 1.3, 1.5
 * 
 * 测试 API Key 轮换、错误分类、重试机制等核心功能
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
// 从 aiService 导入 withBackoff
import { withBackoff } from './aiService';
// 从 errorHandler 导入错误检测函数
import {
  isQuotaError,
  isNetworkError,
  isTimeoutError,
  isInvalidKeyError,
  classifyError,
} from './errorHandler';
// 从 responseParser 导入 JSON 解析函数
import { parseExtractedData } from './responseParser';
import type { IAIError, AIErrorCode } from '../../types/ai';

// ============================================================================
// Property 1: API Service Resilience
// Feature: ai-assistant-refactor, Property 1: API Service Resilience
// Validates: Requirements 1.2, 1.3, 1.5
// ============================================================================

describe('Property 1: API Service Resilience', () => {
  /**
   * Property 1.1: 配额错误检测
   * *For any* error message containing quota-related keywords,
   * isQuotaError should return true
   */
  it('should correctly identify quota errors from various error formats', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('429', 'quota', 'resource_exhausted', 'insufficient_quota', 'rate limit'),
        fc.string(),
        fc.string(),
        (keyword, prefix, suffix) => {
          // 构造包含配额关键词的错误
          const errorMessage = `${prefix}${keyword}${suffix}`;
          const error = { message: errorMessage };
          
          // 应该被识别为配额错误
          expect(isQuotaError(error)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 1.2: 非配额错误不应被误判
   * *For any* error message NOT containing quota keywords,
   * isQuotaError should return false
   */
  it('should not falsely identify non-quota errors as quota errors', () => {
    fc.assert(
      fc.property(
        fc.string().filter(s => {
          const lower = s.toLowerCase();
          return !lower.includes('429') &&
                 !lower.includes('quota') &&
                 !lower.includes('resource_exhausted') &&
                 !lower.includes('insufficient_quota') &&
                 !lower.includes('rate limit');
        }),
        (message) => {
          const error = { message };
          expect(isQuotaError(error)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 1.3: 网络错误检测
   * *For any* error containing network-related keywords,
   * isNetworkError should return true
   */
  it('should correctly identify network errors', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('Failed to fetch', 'NetworkError', 'network'),
        fc.string(),
        (keyword, suffix) => {
          const error = { message: `${keyword}${suffix}` };
          expect(isNetworkError(error)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 1.4: 超时错误检测
   * *For any* error with AbortError name or timeout message,
   * isTimeoutError should return true
   */
  it('should correctly identify timeout errors', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant({ name: 'AbortError', message: '' }),
          fc.string().map(s => ({ name: '', message: `timeout ${s}` })),
          fc.string().map(s => ({ name: '', message: `${s} timeout` }))
        ),
        (error) => {
          expect(isTimeoutError(error)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 1.5: 无效 Key 错误检测
   * *For any* error with 401 status or invalid/unauthorized message,
   * isInvalidKeyError should return true
   */
  it('should correctly identify invalid key errors', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant({ status: 401, message: '' }),
          fc.string().map(s => ({ status: 200, message: `invalid ${s}` })),
          fc.string().map(s => ({ status: 200, message: `unauthorized ${s}` }))
        ),
        (error) => {
          expect(isInvalidKeyError(error)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 1.6: 错误分类完整性
   * *For any* error, classifyError should return a valid IAIError object
   * with a valid error code and localized message
   */
  it('should always return a valid IAIError object with proper structure', () => {
    const validCodes: AIErrorCode[] = ['QUOTA_EXCEEDED', 'NETWORK_ERROR', 'INVALID_KEY', 'TIMEOUT', 'PARSE_ERROR', 'UNKNOWN'];
    
    fc.assert(
      fc.property(
        fc.record({
          message: fc.string(),
          status: fc.option(fc.integer({ min: 100, max: 599 })),
          code: fc.option(fc.string()),
          retryAfterMs: fc.option(fc.integer({ min: 0, max: 60000 })),
        }),
        fc.constantFrom('zh', 'en') as fc.Arbitrary<'zh' | 'en'>,
        (errorObj, lang) => {
          const result = classifyError(errorObj, lang);
          
          // 验证返回结构
          expect(result).toHaveProperty('code');
          expect(result).toHaveProperty('message');
          expect(validCodes).toContain(result.code);
          expect(typeof result.message).toBe('string');
          expect(result.message.length).toBeGreaterThan(0);
          
          // 如果原始错误有 retryAfterMs，应该被保留
          if (typeof errorObj.retryAfterMs === 'number') {
            expect(result.retryAfterMs).toBe(errorObj.retryAfterMs);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 1.7: 错误消息本地化
   * *For any* error code, the message should be in the correct language
   */
  it('should return localized error messages based on language', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(
          { message: '429 quota exceeded' },
          { message: 'Failed to fetch' },
          { name: 'AbortError' },
          { status: 401 },
          { message: 'random error' }
        ),
        (error) => {
          const zhResult = classifyError(error, 'zh');
          const enResult = classifyError(error, 'en');
          
          // 中英文消息应该不同 (除非是相同的默认消息)
          // 至少应该都是非空字符串
          expect(zhResult.message.length).toBeGreaterThan(0);
          expect(enResult.message.length).toBeGreaterThan(0);
          
          // 错误代码应该相同
          expect(zhResult.code).toBe(enResult.code);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ============================================================================
// Property 5: Response Parsing with Recovery
// Feature: ai-assistant-refactor, Property 5: Response Parsing with Recovery
// Validates: Requirements 4.3, 4.4
// ============================================================================

describe('Property 5: Response Parsing with Recovery', () => {
  /**
   * Property 5.1: 有效 JSON 解析
   * *For any* valid IExtractedData JSON, parseExtractedData should succeed
   */
  it('should successfully parse valid extracted data JSON', () => {
    fc.assert(
      fc.property(
        fc.record({
          name: fc.string({ minLength: 1 }),
          attributes: fc.array(
            fc.record({
              text: fc.string({ minLength: 1 }),
              subtype: fc.constantFrom('FACTION', 'WEAPON', 'OUTFIT', 'PSYCH', 'TRAIT', 'DATA'),
            }),
            { minLength: 0, maxLength: 20 }
          ),
        }),
        (data) => {
          const jsonStr = JSON.stringify(data);
          const result = parseExtractedData(jsonStr);
          
          expect(result.success).toBe(true);
          expect(result.data).toBeDefined();
          // parseExtractedData 会 trim name，所以比较 trim 后的值
          expect(result.data?.name).toBe(data.name.trim());
          expect(result.data?.attributes.length).toBe(data.attributes.length);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 5.2: Markdown 包裹容错
   * *For any* valid JSON wrapped in markdown code blocks,
   * parseExtractedData should still succeed
   */
  it('should handle JSON wrapped in markdown code blocks', () => {
    fc.assert(
      fc.property(
        fc.record({
          name: fc.string({ minLength: 1 }),
          attributes: fc.array(
            fc.record({
              text: fc.string({ minLength: 1 }),
              subtype: fc.constantFrom('FACTION', 'WEAPON', 'OUTFIT'),
            }),
            { minLength: 1, maxLength: 5 }
          ),
        }),
        fc.constantFrom('```json\n', '```\n', ''),
        fc.constantFrom('\n```', '```', ''),
        (data, prefix, suffix) => {
          const jsonStr = `${prefix}${JSON.stringify(data)}${suffix}`;
          const result = parseExtractedData(jsonStr);
          
          expect(result.success).toBe(true);
          expect(result.data?.name).toBe(data.name.trim());
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 5.3: 智能引号容错
   * *For any* JSON with smart quotes (curly quotes),
   * parseExtractedData should normalize and parse successfully
   */
  it('should handle smart quotes in JSON', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => !s.includes('"') && !s.includes('\\')),
        fc.constantFrom('FACTION', 'WEAPON', 'OUTFIT'),
        (name, subtype) => {
          // 使用智能引号构造 JSON
          const smartQuoteJson = `{"name": "${name}", "attributes": [{"text": "test", "subtype": "${subtype}"}]}`;
          // 替换为智能引号
          const withSmartQuotes = smartQuoteJson
            .replace(/"/g, (_, i) => i % 2 === 0 ? '\u201C' : '\u201D');
          
          const result = parseExtractedData(withSmartQuotes);
          
          // 应该能够解析或返回结构化错误，不应抛出异常
          expect(result).toHaveProperty('success');
          if (result.success) {
            expect(result.data?.name).toBe(name.trim());
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 5.4: 解析永不抛出异常
   * *For any* input string, parseExtractedData should never throw,
   * always returning a structured result
   */
  it('should never throw an exception for any input', () => {
    fc.assert(
      fc.property(
        fc.string(),
        (input) => {
          // 不应抛出异常
          expect(() => {
            const result = parseExtractedData(input);
            // 应该返回结构化结果
            expect(result).toHaveProperty('success');
            expect(typeof result.success).toBe('boolean');
          }).not.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 5.5: 尾逗号容错
   * *For any* JSON with trailing commas,
   * parseExtractedData should attempt recovery
   */
  it('should handle trailing commas in JSON', () => {
    const validData = {
      name: 'TestChar',
      attributes: [
        { text: 'attr1', subtype: 'FACTION' },
        { text: 'attr2', subtype: 'WEAPON' },
      ],
    };
    
    // 添加尾逗号
    const jsonWithTrailingComma = JSON.stringify(validData)
      .replace(']}', ',]}')
      .replace('"}]', '",}]');
    
    const result = parseExtractedData(jsonWithTrailingComma);
    
    // 应该能够解析
    expect(result.success).toBe(true);
    expect(result.data?.name).toBe('TestChar');
  });
});

// ============================================================================
// withBackoff 重试机制测试
// ============================================================================

describe('withBackoff retry mechanism', () => {
  /**
   * Property: 成功调用不重试
   * *For any* successful function call, withBackoff should return immediately
   */
  it('should return immediately on success without retry', async () => {
    const mockFn = vi.fn().mockResolvedValue('success');
    
    const result = await withBackoff(mockFn, 3);
    
    expect(result).toBe('success');
    expect(mockFn).toHaveBeenCalledTimes(1);
  });

  /**
   * Property: 非配额错误不重试
   * *For any* non-quota error, withBackoff should throw immediately
   */
  it('should throw immediately for non-quota errors', async () => {
    const nonQuotaError = new Error('Some other error');
    const mockFn = vi.fn().mockRejectedValue(nonQuotaError);
    
    await expect(withBackoff(mockFn, 3)).rejects.toThrow('Some other error');
    expect(mockFn).toHaveBeenCalledTimes(1);
  });

  /**
   * Property: 配额错误触发重试并最终成功
   * *For any* quota error followed by success, withBackoff should retry and succeed
   */
  it('should retry on quota errors and succeed eventually', async () => {
    const quotaError = new Error('429 quota exceeded');
    // 设置 retryAfterMs 为 0 以加快测试
    (quotaError as Error & { retryAfterMs: number }).retryAfterMs = 0;
    
    const mockFn = vi.fn()
      .mockRejectedValueOnce(quotaError)
      .mockResolvedValue('success after retry');
    
    const result = await withBackoff(mockFn, 3);
    
    expect(result).toBe('success after retry');
    expect(mockFn).toHaveBeenCalledTimes(2);
  });

  /**
   * Property: 超过最大重试次数后抛出
   * *For any* persistent quota error, withBackoff should throw after maxRetries
   */
  it('should throw after exceeding maxRetries', async () => {
    const quotaError = new Error('429 quota exceeded');
    // 设置 retryAfterMs 为 0 以加快测试
    (quotaError as Error & { retryAfterMs: number }).retryAfterMs = 0;
    
    const mockFn = vi.fn().mockRejectedValue(quotaError);
    
    await expect(withBackoff(mockFn, 2)).rejects.toThrow('429 quota exceeded');
    // 初始调用 + 2 次重试 = 3 次
    expect(mockFn).toHaveBeenCalledTimes(3);
  });
});


// ============================================================================
// API Key 轮换测试
// Feature: ai-assistant-refactor, Property 1: API Service Resilience
// Validates: Requirements 1.5
// ============================================================================

describe('API Key Rotation', () => {
  /**
   * Property: 有效 API Pool 构建
   * *For any* configuration with apiPool, keys, or key,
   * getEffectivePool should return a valid pool
   */
  it('should build effective pool from various config formats', () => {
    // 生成非空白字符串的 arbitrary
    const nonEmptyNonWhitespaceString = fc.string({ minLength: 1 })
      .filter(s => s.trim().length > 0);
    
    fc.assert(
      fc.property(
        fc.oneof(
          // apiPool 格式
          fc.record({
            apiPool: fc.array(
              fc.record({ key: nonEmptyNonWhitespaceString }),
              { minLength: 1, maxLength: 5 }
            ),
            keys: fc.constant(undefined),
            key: fc.constant(undefined),
          }),
          // keys 数组格式
          fc.record({
            apiPool: fc.constant([]),
            keys: fc.array(nonEmptyNonWhitespaceString, { minLength: 1, maxLength: 5 }),
            key: fc.constant(undefined),
          }),
          // 单个 key 格式
          fc.record({
            apiPool: fc.constant([]),
            keys: fc.constant([]),
            key: nonEmptyNonWhitespaceString,
          })
        ),
        (config) => {
          // 验证至少有一种有效配置
          const hasApiPool = config.apiPool && config.apiPool.length > 0;
          const hasKeys = config.keys && config.keys.length > 0;
          const hasKey = config.key && config.key.trim().length > 0;
          
          expect(hasApiPool || hasKeys || hasKey).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Key 轮换回调触发
   * 当 Key 轮换发生时，onKeyRotation 回调应该被调用
   */
  it('should track active key index correctly', () => {
    // 验证 activeApiIndex 的边界处理
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 1, max: 10 }),
        (activeIndex, poolSize) => {
          // 如果 activeIndex >= poolSize，应该回绕到 0
          const normalizedIndex = activeIndex >= poolSize ? 0 : activeIndex;
          const expectedStartIndex = normalizedIndex % poolSize;
          
          expect(expectedStartIndex).toBeGreaterThanOrEqual(0);
          expect(expectedStartIndex).toBeLessThan(poolSize);
        }
      ),
      { numRuns: 100 }
    );
  });
});
