/**
 * Prompt 管理器属性测试
 * Property 2: Prompt Template Substitution
 * Validates: Requirements 2.2, 2.4
 * 
 * 测试模板变量替换、标签注入等核心功能
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  PromptManager,
  createPromptManager,
  buildPrompt,
  getImagePrompt,
  TEMPLATE_VARIABLES,
} from './promptManager';
import type { AIMode, IPromptContext } from '../../types/ai';

// ============================================================================
// Property 2: Prompt Template Substitution
// Feature: ai-assistant-refactor, Property 2: Prompt Template Substitution
// Validates: Requirements 2.2, 2.4
// ============================================================================

describe('Property 2: Prompt Template Substitution', () => {
  const promptManager = new PromptManager();

  /**
   * Property 2.1: 所有模板变量都被替换
   * *For any* prompt template containing variables {lang}, {tags}, {roleContext}, {candidateTagKeys},
   * the Prompt_Manager should correctly substitute all variables with provided context values,
   * producing a valid prompt string with no unsubstituted placeholders.
   */
  it('should substitute all template variables with provided context values', () => {
    fc.assert(
      fc.property(
        // 生成 AI 模式
        fc.constantFrom('chat', 'extract', 'summarize') as fc.Arbitrary<AIMode>,
        // 生成语言
        fc.constantFrom('zh', 'en') as fc.Arbitrary<'zh' | 'en'>,
        // 生成标签映射
        fc.dictionary(
          fc.string({ minLength: 1, maxLength: 10 }).filter(s => /^[A-Z_]+$/.test(s)),
          fc.string({ minLength: 1, maxLength: 20 }),
          { minKeys: 0, maxKeys: 5 }
        ),
        // 生成角色上下文
        fc.option(fc.json()),
        // 生成候选标签 Key 列表
        fc.array(
          fc.string({ minLength: 1, maxLength: 10 }).filter(s => /^[A-Z_]+$/.test(s)),
          { minLength: 0, maxLength: 5 }
        ),
        (mode, lang, tags, roleContext, candidateTagKeys) => {
          const context: IPromptContext = {
            lang,
            tags,
            roleContext: roleContext ?? undefined,
            candidateTagKeys,
          };

          const result = promptManager.build(mode, context);

          // 验证结果是非空字符串
          expect(typeof result).toBe('string');
          expect(result.length).toBeGreaterThan(0);

          // 验证没有未替换的模板变量
          const unsubstituted = promptManager.findUnsubstitutedVariables(result);
          expect(unsubstituted).toEqual([]);
          expect(promptManager.isValidPrompt(result)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 2.2: 语言变量正确替换
   * *For any* language setting, {lang} should be replaced with the correct language name
   */
  it('should correctly substitute {lang} variable with language name', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('chat', 'extract', 'summarize') as fc.Arbitrary<AIMode>,
        fc.constantFrom('zh', 'en') as fc.Arbitrary<'zh' | 'en'>,
        (mode, lang) => {
          const context: IPromptContext = { lang };
          const result = promptManager.build(mode, context);

          // 验证语言被正确替换
          const expectedLang = lang === 'zh' ? 'Chinese' : 'English';
          expect(result).toContain(expectedLang);
          
          // 验证 {lang} 占位符已被替换
          expect(result).not.toContain('{lang}');
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 2.3: 标签注入正确性
   * *For any* tags and candidateTagKeys, the tags hint should be correctly injected
   */
  it('should correctly inject tag hints when tags and candidateTagKeys are provided', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('chat', 'extract', 'summarize') as fc.Arbitrary<AIMode>,
        // 生成标签映射
        fc.dictionary(
          fc.constantFrom('FACTION', 'WEAPON', 'OUTFIT', 'TRAIT'),
          fc.string({ minLength: 1, maxLength: 20 }),
          { minKeys: 1, maxKeys: 4 }
        ),
        // 生成候选标签 Key 列表 (从标签映射的 key 中选择)
        fc.constantFrom('FACTION', 'WEAPON', 'OUTFIT', 'TRAIT'),
        (mode, tags, candidateKey) => {
          // 确保 candidateKey 在 tags 中存在
          const candidateTagKeys = Object.keys(tags).includes(candidateKey) 
            ? [candidateKey] 
            : Object.keys(tags).slice(0, 1);

          if (candidateTagKeys.length === 0) return; // 跳过空标签情况

          const context: IPromptContext = {
            lang: 'en',
            tags,
            candidateTagKeys,
          };

          const result = promptManager.build(mode, context);

          // 验证标签提示被注入
          expect(result).toContain('SUGGESTED TAGS');
          
          // 验证候选标签 Key 出现在结果中
          for (const key of candidateTagKeys) {
            expect(result).toContain(key);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 2.4: 空标签不注入
   * *For any* empty tags or candidateTagKeys, no tag hint should be injected
   */
  it('should not inject tag hints when tags or candidateTagKeys are empty', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('chat', 'extract', 'summarize') as fc.Arbitrary<AIMode>,
        fc.constantFrom('zh', 'en') as fc.Arbitrary<'zh' | 'en'>,
        fc.oneof(
          // 空 tags
          fc.constant({ tags: {}, candidateTagKeys: ['FACTION'] }),
          // 空 candidateTagKeys
          fc.constant({ tags: { FACTION: 'Test' }, candidateTagKeys: [] as string[] }),
          // 两者都空
          fc.constant({ tags: {}, candidateTagKeys: [] as string[] }),
          // 未定义
          fc.constant({ tags: undefined, candidateTagKeys: undefined })
        ),
        (mode, lang, tagConfig) => {
          const context: IPromptContext = {
            lang,
            tags: tagConfig.tags,
            candidateTagKeys: tagConfig.candidateTagKeys,
          };

          const result = promptManager.build(mode, context);

          // 验证没有标签提示
          expect(result).not.toContain('SUGGESTED TAGS');
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 2.5: 角色上下文正确注入
   * *For any* roleContext, it should be correctly injected into the prompt
   */
  it('should correctly inject roleContext when provided', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('chat', 'extract', 'summarize') as fc.Arbitrary<AIMode>,
        fc.json(),
        (mode, roleContextJson) => {
          const context: IPromptContext = {
            lang: 'en',
            roleContext: roleContextJson,
          };

          const result = promptManager.build(mode, context);

          // 验证角色上下文被注入
          expect(result).toContain('ROLE_CONTEXT_JSON');
          expect(result).toContain(roleContextJson);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 2.6: 空角色上下文不注入
   * *For any* undefined or empty roleContext, no role context hint should be injected
   */
  it('should not inject roleContext when undefined or empty', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('chat', 'extract', 'summarize') as fc.Arbitrary<AIMode>,
        fc.constantFrom(undefined, ''),
        (mode, roleContext) => {
          const context: IPromptContext = {
            lang: 'en',
            roleContext,
          };

          const result = promptManager.build(mode, context);

          // 验证没有角色上下文提示
          expect(result).not.toContain('ROLE_CONTEXT_JSON');
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 2.7: 候选标签 Key 在 extract 模式下正确注入
   * *For any* candidateTagKeys in extract mode, they should be appended to subtypes list
   */
  it('should inject candidateTagKeys into extract mode prompt', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.constantFrom('CUSTOM1', 'CUSTOM2', 'CUSTOM3'),
          { minLength: 1, maxLength: 3 }
        ),
        (candidateTagKeys) => {
          const context: IPromptContext = {
            lang: 'en',
            candidateTagKeys,
          };

          const result = promptManager.build('extract', context);

          // 验证候选标签 Key 被注入到 subtypes 列表
          for (const key of candidateTagKeys) {
            expect(result).toContain(key);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ============================================================================
// 工厂函数和便捷函数测试
// ============================================================================

describe('PromptManager Factory and Utility Functions', () => {
  /**
   * 工厂函数应返回有效的 IPromptBuilder 实例
   */
  it('createPromptManager should return a valid IPromptBuilder instance', () => {
    const manager = createPromptManager();
    
    expect(manager).toBeDefined();
    expect(typeof manager.build).toBe('function');
  });

  /**
   * buildPrompt 便捷函数应正确工作
   */
  it('buildPrompt should work correctly', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('chat', 'extract', 'summarize') as fc.Arbitrary<AIMode>,
        fc.constantFrom('zh', 'en') as fc.Arbitrary<'zh' | 'en'>,
        (mode, lang) => {
          const result = buildPrompt(mode, { lang });
          
          expect(typeof result).toBe('string');
          expect(result.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 30 }
    );
  });

  /**
   * getImagePrompt 应返回正确语言的图片分析 Prompt
   */
  it('getImagePrompt should return correct language prompt', () => {
    const zhPrompt = getImagePrompt('zh');
    const enPrompt = getImagePrompt('en');

    expect(zhPrompt).toContain('请分析这张图片');
    expect(enPrompt).toContain('Please analyze this image');
  });
});

// ============================================================================
// 边界情况测试
// ============================================================================

describe('PromptManager Edge Cases', () => {
  const promptManager = new PromptManager();

  /**
   * 未知模式应抛出错误
   */
  it('should throw error for unknown mode', () => {
    expect(() => {
      promptManager.build('unknown' as AIMode, { lang: 'en' });
    }).toThrow('Unknown AI mode: unknown');
  });

  /**
   * findUnsubstitutedVariables 应正确检测未替换的变量
   */
  it('should correctly detect unsubstituted variables', () => {
    const textWithVariables = 'Hello {lang}, your tags are {tags}';
    const unsubstituted = promptManager.findUnsubstitutedVariables(textWithVariables);
    
    expect(unsubstituted).toContain('{lang}');
    expect(unsubstituted).toContain('{tags}');
    expect(unsubstituted).not.toContain('{roleContext}');
  });

  /**
   * isValidPrompt 应正确验证 Prompt
   */
  it('should correctly validate prompts', () => {
    expect(promptManager.isValidPrompt('Hello World')).toBe(true);
    expect(promptManager.isValidPrompt('Hello {lang}')).toBe(false);
    expect(promptManager.isValidPrompt('Tags: {tags}')).toBe(false);
  });

  /**
   * TEMPLATE_VARIABLES 应包含所有支持的变量
   */
  it('TEMPLATE_VARIABLES should contain all supported variables', () => {
    expect(TEMPLATE_VARIABLES).toContain('{lang}');
    expect(TEMPLATE_VARIABLES).toContain('{tags}');
    expect(TEMPLATE_VARIABLES).toContain('{roleContext}');
    expect(TEMPLATE_VARIABLES).toContain('{candidateTagKeys}');
  });
});


// ============================================================================
// TagAnalyzer 标签分析器测试
// Feature: ai-assistant-refactor, Task 3.3: 实现标签注入逻辑
// Validates: Requirements 2.4
// ============================================================================

describe('TagAnalyzer - Intelligent Tag Selection', () => {
  /**
   * 智能标签选择应根据模式优先级排序
   */
  it('should select and sort tags based on mode priority', async () => {
    const { TagAnalyzer } = await import('./promptManager');
    const analyzer = new TagAnalyzer();
    
    fc.assert(
      fc.property(
        fc.constantFrom('chat', 'extract', 'summarize') as fc.Arbitrary<AIMode>,
        (mode) => {
          const tags = {
            FACTION: 'Test Faction',
            WEAPON: 'Test Weapon',
            OUTFIT: 'Test Outfit',
            TRAIT: 'Test Trait',
            PSYCH: 'Test Psych',
            DATA: 'Test Data',
          };
          const candidateKeys = ['DATA', 'WEAPON', 'FACTION', 'TRAIT'];

          const result = analyzer.selectRelevantTags(tags, candidateKeys, mode);

          // 验证返回的标签都在候选列表中
          for (const key of result) {
            expect(candidateKeys).toContain(key);
          }

          // 验证返回的标签都在 tags 中存在
          for (const key of result) {
            expect(tags).toHaveProperty(key);
          }
        }
      ),
      { numRuns: 30 }
    );
  });

  /**
   * 应限制返回的标签数量
   */
  it('should limit the number of returned tags', async () => {
    const { TagAnalyzer } = await import('./promptManager');
    const analyzer = new TagAnalyzer();
    
    const tags: Record<string, string> = {};
    const candidateKeys: string[] = [];
    
    // 创建 20 个标签
    for (let i = 0; i < 20; i++) {
      const key = `TAG_${i}`;
      tags[key] = `Label ${i}`;
      candidateKeys.push(key);
    }

    const result = analyzer.selectRelevantTags(tags, candidateKeys, 'chat', 5);

    expect(result.length).toBeLessThanOrEqual(5);
  });

  /**
   * 空标签或空候选列表应返回空数组
   */
  it('should return empty array for empty tags or candidateKeys', async () => {
    const { TagAnalyzer } = await import('./promptManager');
    const analyzer = new TagAnalyzer();
    
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant({ tags: {} as Record<string, string>, candidateKeys: ['FACTION'] as string[] }),
          fc.constant({ tags: { FACTION: 'Test' } as Record<string, string>, candidateKeys: [] as string[] }),
          fc.constant({ tags: {} as Record<string, string>, candidateKeys: [] as string[] })
        ),
        ({ tags, candidateKeys }) => {
          const result = analyzer.selectRelevantTags(tags, candidateKeys, 'chat');
          expect(result).toEqual([]);
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * 应正确识别标准子类型
   */
  it('should correctly identify standard subtypes', async () => {
    const { TagAnalyzer } = await import('./promptManager');
    const analyzer = new TagAnalyzer();
    
    const standardTypes = ['FACTION', 'WEAPON', 'OUTFIT', 'PSYCH', 'TRAIT', 'DATA', 'EYES', 'HAIR', 'EAR'];
    
    for (const type of standardTypes) {
      expect(analyzer.isStandardSubtype(type)).toBe(true);
    }

    expect(analyzer.isStandardSubtype('CUSTOM_TYPE')).toBe(false);
    expect(analyzer.isStandardSubtype('random')).toBe(false);
  });

  /**
   * 应正确获取自定义标签
   */
  it('should correctly get custom tags', async () => {
    const { TagAnalyzer } = await import('./promptManager');
    const analyzer = new TagAnalyzer();
    
    const keys = ['FACTION', 'CUSTOM1', 'WEAPON', 'CUSTOM2', 'TRAIT'];
    const customTags = analyzer.getCustomTags(keys);

    expect(customTags).toContain('CUSTOM1');
    expect(customTags).toContain('CUSTOM2');
    expect(customTags).not.toContain('FACTION');
    expect(customTags).not.toContain('WEAPON');
    expect(customTags).not.toContain('TRAIT');
  });

  /**
   * getCustomSubtypesForExtract 应返回自定义标签
   */
  it('should return custom subtypes for extract mode', async () => {
    const { TagAnalyzer } = await import('./promptManager');
    const analyzer = new TagAnalyzer();
    
    const candidateKeys = ['FACTION', 'MY_CUSTOM', 'WEAPON', 'ANOTHER_CUSTOM'];
    const result = analyzer.getCustomSubtypesForExtract(candidateKeys);

    expect(result).toContain('MY_CUSTOM');
    expect(result).toContain('ANOTHER_CUSTOM');
    expect(result).not.toContain('FACTION');
    expect(result).not.toContain('WEAPON');
  });
});
