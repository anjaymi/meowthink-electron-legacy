/**
 * AI 响应解析器
 * 实现多策略 JSON 解析，处理 AI 返回的各种畸形 JSON
 * 
 * 支持的修复策略:
 * 1. 移除 markdown 代码块包裹
 * 2. 修复智能引号 (中文引号、弯引号)
 * 3. 移除尾逗号
 * 4. 修复未加引号的 key
 * 5. 处理单引号字符串
 */

import type { IParseResult, IExtractedData, IExtractedAttribute } from '../../types/ai';

// ============================================================================
// 类型定义
// ============================================================================

/**
 * 解析策略类型
 */
type ParseStrategy = (input: string) => string;

// ============================================================================
// 字符串清理策略
// ============================================================================

/**
 * 移除 markdown 代码块包裹
 * 处理 ```json ... ``` 或 ``` ... ``` 格式
 * @param input 原始字符串
 * @returns 清理后的字符串
 */
export const removeMarkdownWrapper = (input: string): string => {
  // 匹配 ```json 或 ``` 开头，``` 结尾的代码块
  const codeBlockRegex = /^```(?:json)?\s*\n?([\s\S]*?)\n?```$/;
  const match = input.trim().match(codeBlockRegex);
  if (match) {
    return match[1].trim();
  }
  return input.trim();
};

/**
 * 修复智能引号 (中文引号、弯引号)
 * 将各种非标准引号替换为标准双引号
 * @param input 原始字符串
 * @returns 修复后的字符串
 */
export const fixSmartQuotes = (input: string): string => {
  return input
    // 中文双引号 (使用 Unicode 码点)
    .replace(/\u201C/g, '"')
    .replace(/\u201D/g, '"')
    // 中文单引号
    .replace(/\u2018/g, "'")
    .replace(/\u2019/g, "'")
    // 弯引号
    .replace(/\u2039/g, '"')
    .replace(/\u203A/g, '"')
    .replace(/\u00AB/g, '"')
    .replace(/\u00BB/g, '"');
};

/**
 * 移除尾逗号
 * 处理数组和对象中的尾逗号问题
 * @param input 原始字符串
 * @returns 修复后的字符串
 */
export const removeTrailingCommas = (input: string): string => {
  // 移除对象中的尾逗号: ,} -> }
  // 移除数组中的尾逗号: ,] -> ]
  return input
    .replace(/,(\s*[}\]])/g, '$1');
};

/**
 * 修复未加引号的 key
 * 将 {key: value} 转换为 {"key": value}
 * @param input 原始字符串
 * @returns 修复后的字符串
 */
export const fixUnquotedKeys = (input: string): string => {
  // 匹配未加引号的 key (字母、数字、下划线开头)
  // 注意: 这是一个简化的实现，可能无法处理所有边缘情况
  return input.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)(\s*:)/g, '$1"$2"$3');
};

/**
 * 将单引号字符串转换为双引号
 * @param input 原始字符串
 * @returns 修复后的字符串
 */
export const fixSingleQuotes = (input: string): string => {
  // 简单策略: 将单引号替换为双引号
  // 注意: 这可能会影响字符串内容中的单引号，但对于大多数 AI 输出是安全的
  let result = '';
  let inString = false;
  let stringChar = '';
  
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    const prevChar = i > 0 ? input[i - 1] : '';
    
    if (!inString) {
      if (char === '"' || char === "'") {
        inString = true;
        stringChar = char;
        result += '"'; // 统一使用双引号
      } else {
        result += char;
      }
    } else {
      if (char === stringChar && prevChar !== '\\') {
        inString = false;
        result += '"'; // 统一使用双引号
      } else if (char === '"' && stringChar === "'") {
        // 在单引号字符串中遇到双引号，需要转义
        result += '\\"';
      } else {
        result += char;
      }
    }
  }
  
  return result;
};

/**
 * 提取 JSON 对象或数组
 * 从可能包含额外文本的响应中提取 JSON
 * @param input 原始字符串
 * @returns 提取的 JSON 字符串
 */
export const extractJsonFromText = (input: string): string => {
  // 尝试找到第一个 { 或 [ 和最后一个 } 或 ]
  const firstBrace = input.indexOf('{');
  const firstBracket = input.indexOf('[');
  const lastBrace = input.lastIndexOf('}');
  const lastBracket = input.lastIndexOf(']');
  
  // 确定 JSON 的起始位置
  let start = -1;
  let end = -1;
  let isObject = false;
  
  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    start = firstBrace;
    isObject = true;
  } else if (firstBracket !== -1) {
    start = firstBracket;
    isObject = false;
  }
  
  if (start === -1) {
    return input;
  }
  
  // 确定 JSON 的结束位置
  end = isObject ? lastBrace : lastBracket;
  
  if (end === -1 || end < start) {
    return input;
  }
  
  return input.substring(start, end + 1);
};

// ============================================================================
// 解析策略管道
// ============================================================================

/**
 * 所有清理策略，按优先级排序
 */
const CLEANUP_STRATEGIES: ParseStrategy[] = [
  removeMarkdownWrapper,
  extractJsonFromText,
  fixSmartQuotes,
  removeTrailingCommas,
];

/**
 * 高级修复策略 (可能改变语义，作为最后手段)
 */
const ADVANCED_STRATEGIES: ParseStrategy[] = [
  fixUnquotedKeys,
  fixSingleQuotes,
];

/**
 * 应用策略管道
 * @param input 原始字符串
 * @param strategies 策略列表
 * @returns 处理后的字符串
 */
const applyStrategies = (input: string, strategies: ParseStrategy[]): string => {
  return strategies.reduce((result, strategy) => strategy(result), input);
};

// ============================================================================
// 核心解析函数
// ============================================================================

/**
 * 安全解析 JSON
 * 尝试多种策略解析可能畸形的 JSON
 * @param raw 原始字符串
 * @returns 解析结果
 */
export function safeParseJson<T>(raw: string): IParseResult<T> {
  if (!raw || typeof raw !== 'string') {
    return {
      success: false,
      error: 'Input is empty or not a string',
    };
  }

  // 策略 1: 直接解析
  try {
    const data = JSON.parse(raw) as T;
    return { success: true, data };
  } catch {
    // 继续尝试其他策略
  }

  // 策略 2: 应用基础清理策略
  const cleaned = applyStrategies(raw, CLEANUP_STRATEGIES);
  try {
    const data = JSON.parse(cleaned) as T;
    return { success: true, data };
  } catch {
    // 继续尝试其他策略
  }

  // 策略 3: 应用高级修复策略
  const advanced = applyStrategies(cleaned, ADVANCED_STRATEGIES);
  try {
    const data = JSON.parse(advanced) as T;
    return { success: true, data };
  } catch (e) {
    // 所有策略都失败
    const error = e instanceof Error ? e.message : 'Unknown parse error';
    return {
      success: false,
      error: `Failed to parse JSON after all recovery attempts: ${error}`,
    };
  }
}

// ============================================================================
// 数据验证函数
// ============================================================================

/**
 * 验证是否为有效的 IExtractedAttribute
 * @param obj 待验证对象
 * @returns 是否有效
 */
export const isValidAttribute = (obj: unknown): obj is IExtractedAttribute => {
  if (!obj || typeof obj !== 'object') return false;
  const attr = obj as Record<string, unknown>;
  return (
    typeof attr.text === 'string' &&
    typeof attr.subtype === 'string'
  );
};

/**
 * 验证是否为有效的 IExtractedData
 * @param obj 待验证对象
 * @returns 是否有效
 */
export const isValidExtractedData = (obj: unknown): obj is IExtractedData => {
  if (!obj || typeof obj !== 'object') return false;
  const data = obj as Record<string, unknown>;
  
  // name 必须是字符串
  if (typeof data.name !== 'string') return false;
  
  // attributes 必须是数组
  if (!Array.isArray(data.attributes)) return false;
  
  // 每个 attribute 必须有效
  return data.attributes.every(isValidAttribute);
};

/**
 * 规范化提取的数据
 * 确保所有字段都有正确的类型和默认值
 * @param data 原始数据
 * @returns 规范化后的数据
 */
export const normalizeExtractedData = (data: IExtractedData): IExtractedData => {
  return {
    name: String(data.name || '').trim(),
    attributes: (data.attributes || []).map(attr => ({
      text: String(attr.text || '').trim(),
      subtype: String(attr.subtype || '').trim(),
      selected: attr.selected ?? true, // 默认选中
    })),
  };
};

// ============================================================================
// 专用解析函数
// ============================================================================

/**
 * 解析 AI 提取的数据
 * 专门用于解析 extract 模式的 AI 响应
 * @param raw 原始响应字符串
 * @returns 解析结果
 */
export function parseExtractedData(raw: string): IParseResult<IExtractedData> {
  // 首先尝试解析 JSON
  const parseResult = safeParseJson<unknown>(raw);
  
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error,
    };
  }

  // 验证数据结构
  if (!isValidExtractedData(parseResult.data)) {
    return {
      success: false,
      error: 'Parsed data does not match IExtractedData schema',
    };
  }

  // 规范化数据
  const normalized = normalizeExtractedData(parseResult.data);
  
  return {
    success: true,
    data: normalized,
  };
}

/**
 * 解析聊天响应
 * 用于解析可能包含 JSON 的聊天响应
 * @param raw 原始响应字符串
 * @returns 解析结果 (如果是纯文本则返回原文)
 */
export function parseChatResponse(raw: string): IParseResult<string | Record<string, unknown>> {
  if (!raw || typeof raw !== 'string') {
    return {
      success: false,
      error: 'Input is empty or not a string',
    };
  }

  // 检查是否可能是 JSON
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('```')) {
    const jsonResult = safeParseJson<Record<string, unknown>>(raw);
    if (jsonResult.success) {
      return jsonResult;
    }
  }

  // 返回原始文本
  return {
    success: true,
    data: raw,
  };
}

// ============================================================================
// 导出工具函数 (用于测试)
// ============================================================================

export const parseStrategies = {
  removeMarkdownWrapper,
  fixSmartQuotes,
  removeTrailingCommas,
  fixUnquotedKeys,
  fixSingleQuotes,
  extractJsonFromText,
};
