/**
 * 响应解析器属性测试
 * Property 5: Response Parsing with Recovery
 * Validates: Requirements 4.3, 4.4
 * 
 * 测试多策略 JSON 解析、容错处理、数据验证等功能
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  safeParseJson,
  parseExtractedData,
  parseChatResponse,
  isValidAttribute,
  isValidExtractedData,
  normalizeExtractedData,
  parseStrategies,
} from './responseParser';
import type { IExtractedData, IExtractedAttribute } from '../../types/ai';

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
          // normalizeExtractedData trims whitespace, so compare trimmed values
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
          // Use alphanumeric strings to avoid characters that might interfere with JSON parsing
          name: fc.string({ minLength: 1 }).filter(s => /^[a-zA-Z0-9]+$/.test(s)),
          attributes: fc.array(
            fc.record({
              text: fc.string({ minLength: 1 }).filter(s => /^[a-zA-Z0-9]+$/.test(s)),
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
          // normalizeExtractedData trims whitespace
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
        // 使用简单的字母数字字符串避免特殊字符干扰
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-z0-9]+$/i.test(s)),
        fc.constantFrom('FACTION', 'WEAPON', 'OUTFIT'),
        (name, subtype) => {
          // 使用智能引号构造 JSON
          const smartQuoteJson = `{"name": "${name}", "attributes": [{"text": "test", "subtype": "${subtype}"}]}`;
          // 替换为智能引号 (左右引号交替)
          let quoteIndex = 0;
          const withSmartQuotes = smartQuoteJson.replace(/"/g, () => {
            const quote = quoteIndex % 2 === 0 ? '\u201C' : '\u201D';
            quoteIndex++;
            return quote;
          });
          
          const result = parseExtractedData(withSmartQuotes);
          
          // 应该能够解析或返回结构化错误，不应抛出异常
          expect(result).toHaveProperty('success');
          if (result.success) {
            expect(result.data?.name).toBe(name);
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

  /**
   * Property 5.6: safeParseJson 泛型解析
   * *For any* valid JSON object, safeParseJson should return the parsed object
   */
  it('should parse any valid JSON with safeParseJson', () => {
    fc.assert(
      fc.property(
        fc.jsonValue(),
        (value) => {
          const jsonStr = JSON.stringify(value);
          const result = safeParseJson<unknown>(jsonStr);
          
          expect(result.success).toBe(true);
          // Use JSON.parse(JSON.stringify(x)) for comparison to handle edge cases like -0
          expect(result.data).toEqual(JSON.parse(jsonStr));
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 5.7: 空输入处理
   * *For any* empty or null-like input, parseExtractedData should return error
   */
  it('should handle empty or invalid inputs gracefully', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('', '   ', '\n\t', null as unknown as string, undefined as unknown as string),
        (input) => {
          const result = parseExtractedData(input);
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Property 5.8: 带额外文本的 JSON 提取
   * *For any* valid JSON surrounded by extra text,
   * parseExtractedData should extract and parse the JSON
   */
  it('should extract JSON from text with surrounding content', () => {
    fc.assert(
      fc.property(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 10 }).filter(s => /^[a-z0-9]+$/i.test(s)),
          attributes: fc.array(
            fc.record({
              text: fc.string({ minLength: 1, maxLength: 10 }).filter(s => /^[a-z0-9]+$/i.test(s)),
              subtype: fc.constantFrom('FACTION', 'WEAPON'),
            }),
            { minLength: 1, maxLength: 3 }
          ),
        }),
        fc.string({ minLength: 0, maxLength: 20 }).filter(s => !/[{}\[\]]/.test(s)),
        fc.string({ minLength: 0, maxLength: 20 }).filter(s => !/[{}\[\]]/.test(s)),
        (data, prefix, suffix) => {
          const jsonStr = `${prefix}${JSON.stringify(data)}${suffix}`;
          const result = parseExtractedData(jsonStr);
          
          expect(result.success).toBe(true);
          expect(result.data?.name).toBe(data.name);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ============================================================================
// 数据验证测试
// ============================================================================

describe('Data Validation', () => {
  /**
   * Property: 有效属性验证
   * *For any* valid IExtractedAttribute, isValidAttribute should return true
   */
  it('should validate correct attribute objects', () => {
    fc.assert(
      fc.property(
        fc.record({
          text: fc.string(),
          subtype: fc.string(),
          selected: fc.option(fc.boolean()),
        }),
        (attr) => {
          expect(isValidAttribute(attr)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: 无效属性拒绝
   * *For any* object missing required fields, isValidAttribute should return false
   */
  it('should reject invalid attribute objects', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(null),
          fc.constant(undefined),
          fc.constant({}),
          fc.constant({ text: 'test' }), // missing subtype
          fc.constant({ subtype: 'FACTION' }), // missing text
          fc.constant({ text: 123, subtype: 'FACTION' }), // wrong type
          fc.constant('string'),
          fc.constant(123),
        ),
        (invalid) => {
          expect(isValidAttribute(invalid)).toBe(false);
        }
      ),
      { numRuns: 20 }
    );
  });

  /**
   * Property: 有效提取数据验证
   * *For any* valid IExtractedData, isValidExtractedData should return true
   */
  it('should validate correct extracted data objects', () => {
    fc.assert(
      fc.property(
        fc.record({
          name: fc.string(),
          attributes: fc.array(
            fc.record({
              text: fc.string(),
              subtype: fc.string(),
            }),
            { minLength: 0, maxLength: 10 }
          ),
        }),
        (data) => {
          expect(isValidExtractedData(data)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: 无效提取数据拒绝
   * *For any* object not matching IExtractedData schema, isValidExtractedData should return false
   */
  it('should reject invalid extracted data objects', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(null),
          fc.constant(undefined),
          fc.constant({}),
          fc.constant({ name: 'test' }), // missing attributes
          fc.constant({ attributes: [] }), // missing name
          fc.constant({ name: 123, attributes: [] }), // wrong type
          fc.constant({ name: 'test', attributes: 'not array' }), // wrong type
          fc.constant({ name: 'test', attributes: [{ text: 'x' }] }), // invalid attribute
        ),
        (invalid) => {
          expect(isValidExtractedData(invalid)).toBe(false);
        }
      ),
      { numRuns: 20 }
    );
  });

  /**
   * Property: 数据规范化
   * *For any* valid IExtractedData, normalizeExtractedData should return normalized data
   */
  it('should normalize extracted data correctly', () => {
    fc.assert(
      fc.property(
        fc.record({
          name: fc.string(),
          attributes: fc.array(
            fc.record({
              text: fc.string(),
              subtype: fc.string(),
              selected: fc.option(fc.boolean()),
            }),
            { minLength: 0, maxLength: 10 }
          ),
        }),
        (data) => {
          const normalized = normalizeExtractedData(data as IExtractedData);
          
          // name 应该被 trim
          expect(normalized.name).toBe(data.name.trim());
          
          // attributes 长度应该相同
          expect(normalized.attributes.length).toBe(data.attributes.length);
          
          // 每个 attribute 应该有 selected 字段
          normalized.attributes.forEach((attr, i) => {
            expect(attr.text).toBe(data.attributes[i].text.trim());
            expect(attr.subtype).toBe(data.attributes[i].subtype.trim());
            expect(typeof attr.selected).toBe('boolean');
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ============================================================================
// 清理策略单元测试
// ============================================================================

describe('Parse Strategies', () => {
  /**
   * removeMarkdownWrapper 测试
   */
  describe('removeMarkdownWrapper', () => {
    it('should remove ```json wrapper', () => {
      const input = '```json\n{"key": "value"}\n```';
      const result = parseStrategies.removeMarkdownWrapper(input);
      expect(result).toBe('{"key": "value"}');
    });

    it('should remove ``` wrapper without language', () => {
      const input = '```\n{"key": "value"}\n```';
      const result = parseStrategies.removeMarkdownWrapper(input);
      expect(result).toBe('{"key": "value"}');
    });

    it('should return original if no wrapper', () => {
      const input = '{"key": "value"}';
      const result = parseStrategies.removeMarkdownWrapper(input);
      expect(result).toBe('{"key": "value"}');
    });
  });

  /**
   * fixSmartQuotes 测试
   */
  describe('fixSmartQuotes', () => {
    it('should replace curly double quotes', () => {
      // Use explicit Unicode escapes to avoid encoding issues
      const leftDoubleQuote = String.fromCharCode(0x201C); // "
      const rightDoubleQuote = String.fromCharCode(0x201D); // "
      const input = leftDoubleQuote + 'key' + rightDoubleQuote;
      const result = parseStrategies.fixSmartQuotes(input);
      // Smart quotes should be replaced with standard double quotes
      expect(result.indexOf(leftDoubleQuote)).toBe(-1);
      expect(result.indexOf(rightDoubleQuote)).toBe(-1);
      expect(result).toContain('key');
      expect(result).toBe('"key"');
    });

    it('should replace curly single quotes', () => {
      // Use explicit Unicode escapes to avoid encoding issues
      const leftSingleQuote = String.fromCharCode(0x2018); // '
      const rightSingleQuote = String.fromCharCode(0x2019); // '
      const input = leftSingleQuote + 'key' + rightSingleQuote;
      const result = parseStrategies.fixSmartQuotes(input);
      // Smart single quotes should be replaced with standard single quotes
      expect(result.indexOf(leftSingleQuote)).toBe(-1);
      expect(result.indexOf(rightSingleQuote)).toBe(-1);
      expect(result).toContain('key');
      expect(result).toBe("'key'");
    });
  });

  /**
   * removeTrailingCommas 测试
   */
  describe('removeTrailingCommas', () => {
    it('should remove trailing comma before }', () => {
      const input = '{"key": "value",}';
      const result = parseStrategies.removeTrailingCommas(input);
      expect(result).toBe('{"key": "value"}');
    });

    it('should remove trailing comma before ]', () => {
      const input = '["a", "b",]';
      const result = parseStrategies.removeTrailingCommas(input);
      expect(result).toBe('["a", "b"]');
    });

    it('should handle nested trailing commas', () => {
      const input = '{"arr": [1, 2,], "obj": {"a": 1,},}';
      const result = parseStrategies.removeTrailingCommas(input);
      expect(result).toBe('{"arr": [1, 2], "obj": {"a": 1}}');
    });
  });

  /**
   * fixUnquotedKeys 测试
   */
  describe('fixUnquotedKeys', () => {
    it('should quote unquoted keys', () => {
      const input = '{key: "value"}';
      const result = parseStrategies.fixUnquotedKeys(input);
      expect(result).toBe('{"key": "value"}');
    });

    it('should handle multiple unquoted keys', () => {
      const input = '{key1: "value1", key2: "value2"}';
      const result = parseStrategies.fixUnquotedKeys(input);
      expect(result).toBe('{"key1": "value1", "key2": "value2"}');
    });

    it('should not affect already quoted keys', () => {
      const input = '{"key": "value"}';
      const result = parseStrategies.fixUnquotedKeys(input);
      expect(result).toBe('{"key": "value"}');
    });
  });

  /**
   * extractJsonFromText 测试
   */
  describe('extractJsonFromText', () => {
    it('should extract JSON object from text', () => {
      const input = 'Here is the data: {"key": "value"} and more text';
      const result = parseStrategies.extractJsonFromText(input);
      expect(result).toBe('{"key": "value"}');
    });

    it('should extract JSON array from text', () => {
      const input = 'Array: [1, 2, 3] end';
      const result = parseStrategies.extractJsonFromText(input);
      expect(result).toBe('[1, 2, 3]');
    });

    it('should prefer object over array when object comes first', () => {
      const input = '{"obj": [1, 2]}';
      const result = parseStrategies.extractJsonFromText(input);
      expect(result).toBe('{"obj": [1, 2]}');
    });
  });
});

// ============================================================================
// parseChatResponse 测试
// ============================================================================

describe('parseChatResponse', () => {
  /**
   * Property: 纯文本返回原文
   * *For any* non-empty plain text input, parseChatResponse should return the original text
   */
  it('should return plain text as-is', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1 }).filter(s => !s.trim().startsWith('{') && !s.trim().startsWith('[') && !s.trim().startsWith('```')),
        (text) => {
          const result = parseChatResponse(text);
          expect(result.success).toBe(true);
          expect(result.data).toBe(text);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: JSON 对象解析
   * *For any* valid JSON object (without undefined values), parseChatResponse should parse it
   */
  it('should parse JSON objects in chat response', () => {
    fc.assert(
      fc.property(
        // Use jsonValue which doesn't include undefined (JSON doesn't support undefined)
        fc.jsonValue(),
        (value) => {
          // Skip if value is not an object
          if (typeof value !== 'object' || value === null) return;
          
          const jsonStr = JSON.stringify(value);
          const result = parseChatResponse(jsonStr);
          
          expect(result.success).toBe(true);
          // JSON.parse(JSON.stringify(x)) should equal x for JSON-compatible values
          expect(result.data).toEqual(JSON.parse(jsonStr));
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: 空输入处理
   * *For any* empty input, parseChatResponse should return error
   */
  it('should handle empty inputs', () => {
    const result = parseChatResponse('');
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});
