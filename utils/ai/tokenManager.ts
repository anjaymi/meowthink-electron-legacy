/**
 * Token 管理器
 * 提供多模型兼容的 Token 估算和消息裁剪功能
 * 
 * 采用分层策略：
 * - Layer 1: 快速启发式估算 (默认，零依赖，适用所有模型)
 * - Layer 2: 精确计算 (可选，按需加载 gpt-tokenizer)
 */

import type { IChatMessage, AIProvider } from '../../types/ai';

// ============================================================================
// 常量配置
// ============================================================================

/**
 * 不同模型的 Token 限制配置
 * 预留 20% 余量用于响应
 */
export const MODEL_TOKEN_LIMITS: Record<string, number> = {
  // OpenAI
  'gpt-4o': 128000,
  'gpt-4o-mini': 128000,
  'gpt-4-turbo': 128000,
  'gpt-4': 8192,
  'gpt-3.5-turbo': 16385,
  'o1': 200000,
  'o1-mini': 128000,
  'o3': 200000,
  'o3-mini': 200000,
  
  // Gemini
  'gemini-1.5-pro': 1000000,
  'gemini-1.5-flash': 1000000,
  'gemini-2.0-flash': 1000000,
  'gemini-2.5-pro': 1000000,
  'gemini-2.5-flash': 1000000,
  
  // 智谱 GLM
  'glm-4': 128000,
  'glm-4-plus': 128000,
  'glm-4-air': 128000,
  'glm-4-flash': 128000,
  'glm-4v': 8192,
  
  // 默认值
  'default': 8192,
};

/**
 * Provider 默认 Token 限制
 */
export const PROVIDER_DEFAULT_LIMITS: Record<AIProvider, number> = {
  openai: 128000,
  gemini: 1000000,
  zhipu: 128000,
  volcano: 32000,
  custom: 8192,
  xiaomi_official: 32000,
};

/**
 * Token 估算系数
 * 基于实际测试数据调整
 */
const TOKEN_ESTIMATION = {
  // 中文字符平均 token 数 (约 1.5 字符 = 1 token)
  CHINESE_CHAR_RATIO: 1.5,
  // 英文字符平均 token 数 (约 4 字符 = 1 token)
  ENGLISH_CHAR_RATIO: 4,
  // 消息格式开销 (role, 分隔符等)
  MESSAGE_OVERHEAD: 4,
  // System Prompt 额外开销
  SYSTEM_PROMPT_OVERHEAD: 3,
  // 安全余量系数 (预留 20% 给响应)
  SAFETY_MARGIN: 0.8,
};

// ============================================================================
// Token 估算函数
// ============================================================================

/**
 * 估算文本的 Token 数量
 * 使用启发式算法，适用于中英文混合内容
 * 
 * @param text 输入文本
 * @returns 估算的 Token 数量
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  
  // 统计中文字符数 (包括中文标点)
  const chineseChars = (text.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g) || []).length;
  
  // 非中文字符数
  const otherChars = text.length - chineseChars;
  
  // 计算估算值
  // 中文: 约 1.5 字符 = 1 token
  // 英文: 约 4 字符 = 1 token
  const chineseTokens = Math.ceil(chineseChars / TOKEN_ESTIMATION.CHINESE_CHAR_RATIO);
  const otherTokens = Math.ceil(otherChars / TOKEN_ESTIMATION.ENGLISH_CHAR_RATIO);
  
  return chineseTokens + otherTokens;
}

/**
 * 估算单条消息的 Token 数量
 * 包含消息格式开销
 * 
 * @param message 聊天消息
 * @returns 估算的 Token 数量
 */
export function estimateMessageTokens(message: IChatMessage): number {
  let tokens = TOKEN_ESTIMATION.MESSAGE_OVERHEAD;
  
  // 文本内容
  tokens += estimateTokens(message.text);
  
  // 图片按固定 token 估算 (视觉模型通常有固定开销)
  if (message.image) {
    tokens += 85; // 低分辨率图片约 85 tokens
  }
  
  return tokens;
}

/**
 * 估算消息列表的总 Token 数量
 * 
 * @param messages 消息列表
 * @param systemPrompt 可选的 System Prompt
 * @returns 估算的总 Token 数量
 */
export function estimateMessagesTokens(
  messages: IChatMessage[],
  systemPrompt?: string
): number {
  let total = 0;
  
  // System Prompt
  if (systemPrompt) {
    total += estimateTokens(systemPrompt) + TOKEN_ESTIMATION.SYSTEM_PROMPT_OVERHEAD;
  }
  
  // 所有消息
  for (const msg of messages) {
    total += estimateMessageTokens(msg);
  }
  
  return total;
}

// ============================================================================
// Token 限制查询
// ============================================================================

/**
 * 获取模型的 Token 限制
 * 
 * @param provider AI 提供商
 * @param model 模型名称
 * @returns Token 限制数量
 */
export function getModelTokenLimit(provider: AIProvider, model: string): number {
  // 先查找精确匹配
  if (model && MODEL_TOKEN_LIMITS[model]) {
    return MODEL_TOKEN_LIMITS[model];
  }
  
  // 模糊匹配 (处理版本号等)
  const modelLower = (model || '').toLowerCase();
  for (const [key, limit] of Object.entries(MODEL_TOKEN_LIMITS)) {
    if (modelLower.includes(key.toLowerCase())) {
      return limit;
    }
  }
  
  // 使用 Provider 默认值
  return PROVIDER_DEFAULT_LIMITS[provider] || MODEL_TOKEN_LIMITS['default'];
}

/**
 * 获取可用于输入的最大 Token 数
 * 预留安全余量给响应
 * 
 * @param provider AI 提供商
 * @param model 模型名称
 * @returns 可用 Token 数量
 */
export function getAvailableTokens(provider: AIProvider, model: string): number {
  const limit = getModelTokenLimit(provider, model);
  return Math.floor(limit * TOKEN_ESTIMATION.SAFETY_MARGIN);
}

// ============================================================================
// 消息裁剪
// ============================================================================

/**
 * 裁剪消息历史以适应 Token 限制
 * 保留最新消息，移除旧消息
 * 
 * @param messages 消息列表
 * @param maxTokens 最大 Token 数
 * @param systemPrompt 可选的 System Prompt
 * @returns 裁剪后的消息列表
 */
export function trimMessagesToLimit(
  messages: IChatMessage[],
  maxTokens: number,
  systemPrompt?: string
): IChatMessage[] {
  if (messages.length === 0) return [];
  
  // 计算 System Prompt 占用
  let reservedTokens = 0;
  if (systemPrompt) {
    reservedTokens = estimateTokens(systemPrompt) + TOKEN_ESTIMATION.SYSTEM_PROMPT_OVERHEAD;
  }
  
  const availableTokens = maxTokens - reservedTokens;
  
  // 如果可用 token 不足，至少保留最后一条消息
  if (availableTokens <= 0) {
    return messages.slice(-1);
  }
  
  // 从最新消息开始累加，直到超限
  let totalTokens = 0;
  let keepFromIndex = messages.length;
  
  for (let i = messages.length - 1; i >= 0; i--) {
    const msgTokens = estimateMessageTokens(messages[i]);
    if (totalTokens + msgTokens > availableTokens) {
      break;
    }
    totalTokens += msgTokens;
    keepFromIndex = i;
  }
  
  // 确保至少保留最后一条消息
  if (keepFromIndex >= messages.length) {
    return messages.slice(-1);
  }
  
  return messages.slice(keepFromIndex);
}

/**
 * 智能裁剪消息历史
 * 优先保留：最新消息、用户消息、包含图片的消息
 * 
 * @param messages 消息列表
 * @param maxTokens 最大 Token 数
 * @param systemPrompt 可选的 System Prompt
 * @returns 裁剪后的消息列表
 */
export function smartTrimMessages(
  messages: IChatMessage[],
  maxTokens: number,
  systemPrompt?: string
): IChatMessage[] {
  if (messages.length === 0) return [];
  
  // 计算 System Prompt 占用
  let reservedTokens = 0;
  if (systemPrompt) {
    reservedTokens = estimateTokens(systemPrompt) + TOKEN_ESTIMATION.SYSTEM_PROMPT_OVERHEAD;
  }
  
  const availableTokens = maxTokens - reservedTokens;
  if (availableTokens <= 0) {
    return messages.slice(-1);
  }
  
  // 必须保留的消息 (最后 2 条)
  const mustKeep = messages.slice(-2);
  const mustKeepTokens = mustKeep.reduce((sum, m) => sum + estimateMessageTokens(m), 0);
  
  if (mustKeepTokens >= availableTokens) {
    // 即使最后 2 条也超限，只保留最后 1 条
    return messages.slice(-1);
  }
  
  // 剩余可用 token
  let remainingTokens = availableTokens - mustKeepTokens;
  const result: IChatMessage[] = [];
  
  // 从旧到新遍历剩余消息
  const olderMessages = messages.slice(0, -2);
  for (const msg of olderMessages) {
    const msgTokens = estimateMessageTokens(msg);
    if (msgTokens <= remainingTokens) {
      result.push(msg);
      remainingTokens -= msgTokens;
    }
  }
  
  // 合并结果
  return [...result, ...mustKeep];
}

// ============================================================================
// Token 检查工具
// ============================================================================

/**
 * 检查消息是否在 Token 限制内
 * 
 * @param messages 消息列表
 * @param provider AI 提供商
 * @param model 模型名称
 * @param systemPrompt 可选的 System Prompt
 * @returns 是否在限制内，以及当前 Token 数
 */
export function checkTokenLimit(
  messages: IChatMessage[],
  provider: AIProvider,
  model: string,
  systemPrompt?: string
): { withinLimit: boolean; currentTokens: number; maxTokens: number; } {
  const maxTokens = getAvailableTokens(provider, model);
  const currentTokens = estimateMessagesTokens(messages, systemPrompt);
  
  return {
    withinLimit: currentTokens <= maxTokens,
    currentTokens,
    maxTokens,
  };
}

// ============================================================================
// 精确计算 (可选，按需加载)
// ============================================================================

/**
 * GPT Tokenizer 模块类型
 */
interface IGptTokenizer {
  encode: (text: string) => number[];
}

/**
 * GPT Tokenizer 缓存
 */
let gptTokenizerCache: IGptTokenizer | null = null;

/**
 * 使用 gpt-tokenizer 精确计算 Token 数量
 * 仅适用于 OpenAI 模型
 * 
 * @param text 输入文本
 * @returns 精确的 Token 数量，如果库不可用则返回估算值
 */
export async function getExactTokenCount(text: string): Promise<number> {
  try {
    if (!gptTokenizerCache) {
      // 动态导入，如果库未安装会抛出错误
      const module = await import('gpt-tokenizer' as string);
      gptTokenizerCache = module as IGptTokenizer;
    }
    return gptTokenizerCache.encode(text).length;
  } catch {
    // 库不可用，回退到估算
    console.warn('gpt-tokenizer not available, falling back to estimation');
    return estimateTokens(text);
  }
}

/**
 * 检查 gpt-tokenizer 是否可用
 */
export async function isExactTokenizerAvailable(): Promise<boolean> {
  try {
    await import('gpt-tokenizer' as string);
    return true;
  } catch {
    return false;
  }
}

// ============================================================================
// Tag 缓存管理
// ============================================================================

/**
 * Tag 选择结果缓存
 */
interface ITagCache {
  key: string;
  result: string[];
  timestamp: number;
}

const tagCache: Map<string, ITagCache> = new Map();
const TAG_CACHE_TTL_MS = 60000; // 1 分钟过期
const TAG_CACHE_MAX_SIZE = 20;

/**
 * 生成 Tag 缓存 Key
 */
function generateTagCacheKey(
  tags: Record<string, string>,
  candidateKeys: string[],
  mode: string
): string {
  const tagHash = Object.keys(tags).sort().join(',');
  const keyHash = candidateKeys.sort().join(',');
  return `${mode}:${tagHash}:${keyHash}`;
}

/**
 * 获取缓存的 Tag 选择结果
 * 
 * @param tags 标签映射
 * @param candidateKeys 候选 Key 列表
 * @param mode AI 模式
 * @returns 缓存的结果，如果不存在或过期则返回 null
 */
export function getCachedTagSelection(
  tags: Record<string, string>,
  candidateKeys: string[],
  mode: string
): string[] | null {
  const key = generateTagCacheKey(tags, candidateKeys, mode);
  const cached = tagCache.get(key);
  
  if (!cached) return null;
  
  // 检查是否过期
  if (Date.now() - cached.timestamp > TAG_CACHE_TTL_MS) {
    tagCache.delete(key);
    return null;
  }
  
  return cached.result;
}

/**
 * 缓存 Tag 选择结果
 * 
 * @param tags 标签映射
 * @param candidateKeys 候选 Key 列表
 * @param mode AI 模式
 * @param result 选择结果
 */
export function cacheTagSelection(
  tags: Record<string, string>,
  candidateKeys: string[],
  mode: string,
  result: string[]
): void {
  const key = generateTagCacheKey(tags, candidateKeys, mode);
  
  // 清理过期缓存
  if (tagCache.size >= TAG_CACHE_MAX_SIZE) {
    const now = Date.now();
    for (const [k, v] of tagCache.entries()) {
      if (now - v.timestamp > TAG_CACHE_TTL_MS) {
        tagCache.delete(k);
      }
    }
    // 如果还是满了，删除最旧的
    if (tagCache.size >= TAG_CACHE_MAX_SIZE) {
      const oldestKey = tagCache.keys().next().value;
      if (oldestKey) tagCache.delete(oldestKey);
    }
  }
  
  tagCache.set(key, {
    key,
    result,
    timestamp: Date.now(),
  });
}

/**
 * 清空 Tag 缓存
 */
export function clearTagCache(): void {
  tagCache.clear();
}

// ============================================================================
// 导出 Token 管理器实例
// ============================================================================

/**
 * Token 管理器接口
 */
export interface ITokenManager {
  estimateTokens: typeof estimateTokens;
  estimateMessagesTokens: typeof estimateMessagesTokens;
  getModelTokenLimit: typeof getModelTokenLimit;
  getAvailableTokens: typeof getAvailableTokens;
  trimMessagesToLimit: typeof trimMessagesToLimit;
  smartTrimMessages: typeof smartTrimMessages;
  checkTokenLimit: typeof checkTokenLimit;
  getExactTokenCount: typeof getExactTokenCount;
}

/**
 * 默认 Token 管理器
 */
export const tokenManager: ITokenManager = {
  estimateTokens,
  estimateMessagesTokens,
  getModelTokenLimit,
  getAvailableTokens,
  trimMessagesToLimit,
  smartTrimMessages,
  checkTokenLimit,
  getExactTokenCount,
};
