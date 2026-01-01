/**
 * Prompt 管理器
 * 负责构建和管理 AI System Prompt
 * 支持模板变量替换: {lang}, {tags}, {roleContext}, {candidateTagKeys}
 */

import type { AIMode, IPromptBuilder, IPromptContext } from '../../types/ai';
import {
  PROMPT_TEMPLATES,
  buildTagHint,
  buildRoleContextHint,
  buildCandidateTagKeysHint,
  getImageAnalyzePrompt,
  STANDARD_SUBTYPES,
} from '../../constants/prompts';

// 导入 Tag 缓存功能
import {
  getCachedTagSelection,
  cacheTagSelection,
} from './tokenManager';

// ============================================================================
// 模板变量定义
// ============================================================================

/**
 * 支持的模板变量列表
 */
export const TEMPLATE_VARIABLES = [
  '{lang}',
  '{tags}',
  '{roleContext}',
  '{candidateTagKeys}',
] as const;

export type TemplateVariable = typeof TEMPLATE_VARIABLES[number];

// ============================================================================
// 标签分析器
// ============================================================================

/**
 * 标签相关性配置
 * 定义不同模式下优先使用的标签类型
 */
const TAG_RELEVANCE_CONFIG: Record<AIMode, string[]> = {
  chat: ['FACTION', 'TRAIT', 'PSYCH', 'WEAPON', 'OUTFIT'],
  extract: ['FACTION', 'WEAPON', 'OUTFIT', 'PSYCH', 'TRAIT', 'DATA', 'EYES', 'HAIR', 'EAR'],
  summarize: ['FACTION', 'TRAIT', 'WEAPON'],
};

/**
 * 标签分析器类
 * 负责智能选择和过滤相关标签
 */
export class TagAnalyzer {
  /**
   * 根据上下文智能选择相关标签
   * 使用缓存避免重复计算
   * @param tags 所有可用标签
   * @param candidateKeys 候选标签 Key 列表
   * @param mode AI 调用模式
   * @param maxTags 最大返回标签数量
   * @returns 筛选后的相关标签 Key 列表
   */
  selectRelevantTags(
    tags: Record<string, string>,
    candidateKeys: string[],
    mode: AIMode,
    maxTags: number = 10
  ): string[] {
    if (!tags || Object.keys(tags).length === 0) {
      return [];
    }

    if (!candidateKeys || candidateKeys.length === 0) {
      return [];
    }

    // 检查缓存
    const cached = getCachedTagSelection(tags, candidateKeys, mode);
    if (cached) {
      return cached.slice(0, maxTags);
    }

    // 过滤出在 tags 中存在的候选 Key
    const validKeys = candidateKeys.filter(key => key in tags);
    
    if (validKeys.length === 0) {
      return [];
    }

    // 根据模式优先级排序
    const priorityOrder = TAG_RELEVANCE_CONFIG[mode] || [];
    const sortedKeys = this.sortByPriority(validKeys, priorityOrder);

    // 缓存结果
    cacheTagSelection(tags, candidateKeys, mode, sortedKeys);

    // 限制返回数量
    return sortedKeys.slice(0, maxTags);
  }

  /**
   * 根据优先级排序标签
   * @param keys 标签 Key 列表
   * @param priorityOrder 优先级顺序
   * @returns 排序后的标签 Key 列表
   */
  private sortByPriority(keys: string[], priorityOrder: string[]): string[] {
    return [...keys].sort((a, b) => {
      const aIndex = priorityOrder.indexOf(a);
      const bIndex = priorityOrder.indexOf(b);
      
      // 如果都在优先级列表中，按优先级排序
      if (aIndex !== -1 && bIndex !== -1) {
        return aIndex - bIndex;
      }
      
      // 在优先级列表中的排在前面
      if (aIndex !== -1) return -1;
      if (bIndex !== -1) return 1;
      
      // 都不在优先级列表中，保持原顺序
      return 0;
    });
  }

  /**
   * 检查标签是否为标准子类型
   * @param key 标签 Key
   * @returns 是否为标准子类型
   */
  isStandardSubtype(key: string): boolean {
    return (STANDARD_SUBTYPES as readonly string[]).includes(key);
  }

  /**
   * 获取自定义标签 (非标准子类型)
   * @param keys 标签 Key 列表
   * @returns 自定义标签 Key 列表
   */
  getCustomTags(keys: string[]): string[] {
    return keys.filter(key => !this.isStandardSubtype(key));
  }

  /**
   * 合并标准标签和自定义标签
   * 确保自定义标签被包含在 extract 模式的 subtypes 列表中
   * @param candidateKeys 候选标签 Key 列表
   * @returns 需要添加到 subtypes 的自定义标签
   */
  getCustomSubtypesForExtract(candidateKeys: string[]): string[] {
    return this.getCustomTags(candidateKeys);
  }
}

// ============================================================================
// Prompt 管理器实现
// ============================================================================

/**
 * Prompt 管理器类
 * 实现 IPromptBuilder 接口，负责构建各模式的 System Prompt
 */
export class PromptManager implements IPromptBuilder {
  private tagAnalyzer: TagAnalyzer;

  constructor() {
    this.tagAnalyzer = new TagAnalyzer();
  }

  /**
   * 构建指定模式的 Prompt
   * @param mode AI 调用模式 (chat/extract/summarize)
   * @param context Prompt 上下文
   * @returns 构建完成的 Prompt 字符串
   */
  build(mode: AIMode, context: IPromptContext): string {
    const template = PROMPT_TEMPLATES[mode];
    if (!template) {
      throw new Error(`Unknown AI mode: ${mode}`);
    }
    return this.substituteVariables(template, context, mode);
  }

  /**
   * 获取图片分析 Prompt
   * @param lang 语言
   * @returns 图片分析 Prompt
   */
  getImageAnalyzePrompt(lang: 'zh' | 'en'): string {
    return getImageAnalyzePrompt(lang);
  }

  /**
   * 替换模板中的所有变量
   * @param template 模板字符串
   * @param context Prompt 上下文
   * @param mode AI 调用模式 (用于智能标签选择)
   * @returns 替换后的字符串
   */
  substituteVariables(template: string, context: IPromptContext, mode?: AIMode): string {
    let result = template;

    // 替换 {lang} - 语言
    result = this.safeReplace(result, '{lang}', this.formatLang(context.lang));

    // 替换 {tags} - 标签提示 (使用智能标签选择)
    const tagsHint = this.buildTagsHint(context, mode);
    result = this.safeReplace(result, '{tags}', tagsHint);

    // 替换 {roleContext} - 角色上下文
    const roleContextHint = buildRoleContextHint(context.roleContext);
    result = this.safeReplace(result, '{roleContext}', roleContextHint);

    // 替换 {candidateTagKeys} - 候选标签 Key 列表
    const candidateTagKeysHint = this.buildCandidateTagKeysHint(context);
    result = this.safeReplace(result, '{candidateTagKeys}', candidateTagKeysHint);

    return result;
  }

  /**
   * 安全替换字符串
   * 避免 JavaScript replace() 的特殊字符问题 ($&, $`, $', $n 等)
   * @param str 原字符串
   * @param search 搜索字符串
   * @param replacement 替换字符串
   * @returns 替换后的字符串
   */
  private safeReplace(str: string, search: string, replacement: string): string {
    // 使用 split + join 避免 replace() 的特殊字符问题
    return str.split(search).join(replacement);
  }

  /**
   * 检查模板中是否还有未替换的变量
   * @param text 要检查的文本
   * @returns 未替换的变量列表
   */
  findUnsubstitutedVariables(text: string): string[] {
    const unsubstituted: string[] = [];
    for (const variable of TEMPLATE_VARIABLES) {
      if (text.includes(variable)) {
        unsubstituted.push(variable);
      }
    }
    return unsubstituted;
  }

  /**
   * 验证 Prompt 是否有效 (无未替换变量)
   * @param prompt 要验证的 Prompt
   * @returns 是否有效
   */
  isValidPrompt(prompt: string): boolean {
    return this.findUnsubstitutedVariables(prompt).length === 0;
  }

  /**
   * 格式化语言显示
   * @param lang 语言代码
   * @returns 格式化的语言字符串
   */
  private formatLang(lang: 'zh' | 'en'): string {
    return lang === 'zh' ? 'Chinese' : 'English';
  }

  /**
   * 构建标签提示
   * 根据上下文智能选择相关标签
   * @param context Prompt 上下文
   * @param mode AI 调用模式 (用于智能标签选择)
   * @returns 标签提示字符串
   */
  private buildTagsHint(context: IPromptContext, mode?: AIMode): string {
    const { tags, candidateTagKeys } = context;
    
    // 如果没有标签或候选 Key，返回空字符串
    if (!tags || Object.keys(tags).length === 0) {
      return '';
    }
    
    if (!candidateTagKeys || candidateTagKeys.length === 0) {
      return '';
    }

    // 使用 TagAnalyzer 智能选择相关标签
    const relevantKeys = mode
      ? this.tagAnalyzer.selectRelevantTags(tags, candidateTagKeys, mode)
      : candidateTagKeys.filter(key => key in tags);

    if (relevantKeys.length === 0) {
      return '';
    }

    return buildTagHint(tags, relevantKeys);
  }

  /**
   * 构建候选标签 Key 提示
   * 用于 extract 模式，将自定义标签添加到 subtypes 列表
   * @param context Prompt 上下文
   * @returns 候选标签 Key 提示字符串
   */
  private buildCandidateTagKeysHint(context: IPromptContext): string {
    const { candidateTagKeys } = context;
    
    if (!candidateTagKeys || candidateTagKeys.length === 0) {
      return '';
    }

    // 获取自定义标签 (非标准子类型)
    const customTags = this.tagAnalyzer.getCustomSubtypesForExtract(candidateTagKeys);
    
    return buildCandidateTagKeysHint(customTags);
  }
}

// ============================================================================
// 工厂函数
// ============================================================================

/**
 * 创建 Prompt 管理器实例
 * @returns PromptManager 实例
 */
export function createPromptManager(): IPromptBuilder {
  return new PromptManager();
}

// ============================================================================
// 便捷函数
// ============================================================================

// 默认实例 (单例模式)
let defaultInstance: PromptManager | null = null;

/**
 * 获取默认 Prompt 管理器实例
 * @returns 默认 PromptManager 实例
 */
export function getPromptManager(): PromptManager {
  if (!defaultInstance) {
    defaultInstance = new PromptManager();
  }
  return defaultInstance;
}

/**
 * 快速构建 Prompt
 * @param mode AI 调用模式
 * @param context Prompt 上下文
 * @returns 构建完成的 Prompt 字符串
 */
export function buildPrompt(mode: AIMode, context: IPromptContext): string {
  return getPromptManager().build(mode, context);
}

/**
 * 快速获取图片分析 Prompt
 * @param lang 语言
 * @returns 图片分析 Prompt
 */
export function getImagePrompt(lang: 'zh' | 'en'): string {
  return getPromptManager().getImageAnalyzePrompt(lang);
}
