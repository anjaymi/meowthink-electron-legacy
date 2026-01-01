/**
 * AI 错误处理模块
 * 定义错误分类、本地化消息和错误处理工具
 */

import type { IAIError, AIErrorCode, AILang } from '../../types/ai';
import { getErrorMessage } from '../../constants/aiConfig';

// ============================================================================
// 错误检测函数
// ============================================================================

/**
 * 检测是否为配额错误
 * @param error 错误对象
 * @returns 是否为配额错误
 */
export const isQuotaError = (error: unknown): boolean => {
  const e = error as { message?: string; status?: number; code?: string };
  const raw = `${e?.message || ''} ${e?.status || ''} ${e?.code || ''}`.toLowerCase();
  return (
    raw.includes('429') ||
    raw.includes('quota') ||
    raw.includes('resource_exhausted') ||
    raw.includes('insufficient_quota') ||
    raw.includes('rate limit')
  );
};

/**
 * 检测是否为网络错误
 * @param error 错误对象
 * @returns 是否为网络错误
 */
export const isNetworkError = (error: unknown): boolean => {
  const e = error as { message?: string };
  const msg = e?.message || '';
  return msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('network');
};

/**
 * 检测是否为超时错误
 * @param error 错误对象
 * @returns 是否为超时错误
 */
export const isTimeoutError = (error: unknown): boolean => {
  const e = error as { message?: string; name?: string };
  return e?.name === 'AbortError' || (e?.message || '').includes('timeout');
};

/**
 * 检测是否为无效 Key 错误
 * @param error 错误对象
 * @returns 是否为无效 Key 错误
 */
export const isInvalidKeyError = (error: unknown): boolean => {
  const e = error as { message?: string; status?: number };
  const msg = (e?.message || '').toLowerCase();
  return e?.status === 401 || msg.includes('invalid') || msg.includes('unauthorized');
};

/**
 * 检测是否为解析错误
 * @param error 错误对象
 * @returns 是否为解析错误
 */
export const isParseError = (error: unknown): boolean => {
  const e = error as { message?: string; name?: string };
  const msg = (e?.message || '').toLowerCase();
  return (
    e?.name === 'SyntaxError' ||
    msg.includes('json') ||
    msg.includes('parse') ||
    msg.includes('unexpected token')
  );
};

/**
 * 检测错误是否可重试
 * @param error 错误对象
 * @returns 是否可重试
 */
export const isRetryableError = (error: unknown): boolean => {
  return isQuotaError(error) || isNetworkError(error) || isTimeoutError(error);
};

// ============================================================================
// 错误分类与转换
// ============================================================================

/**
 * 分类错误并返回结构化错误对象
 * @param error 原始错误
 * @param lang 语言
 * @returns 结构化错误对象
 */
export const classifyError = (error: unknown, lang: AILang): IAIError => {
  let code: AIErrorCode = 'UNKNOWN';
  let retryAfterMs: number | undefined;

  // 提取 retry-after 信息
  const e = error as { retryAfterMs?: number; message?: string };
  if (typeof e?.retryAfterMs === 'number') {
    retryAfterMs = e.retryAfterMs;
  }

  // 分类错误
  if (isQuotaError(error)) {
    code = 'QUOTA_EXCEEDED';
  } else if (isNetworkError(error)) {
    code = 'NETWORK_ERROR';
  } else if (isTimeoutError(error)) {
    code = 'TIMEOUT';
  } else if (isInvalidKeyError(error)) {
    code = 'INVALID_KEY';
  } else if (isParseError(error)) {
    code = 'PARSE_ERROR';
  }

  return {
    code,
    message: getErrorMessage(code, lang),
    retryAfterMs,
    originalError: error,
  };
};

/**
 * 创建 AI 错误对象
 * @param code 错误代码
 * @param lang 语言
 * @param retryAfterMs 重试等待时间
 * @param originalError 原始错误
 * @returns AI 错误对象
 */
export const createAIError = (
  code: AIErrorCode,
  lang: AILang,
  retryAfterMs?: number,
  originalError?: unknown
): IAIError => ({
  code,
  message: getErrorMessage(code, lang),
  retryAfterMs,
  originalError,
});

// ============================================================================
// 错误日志工具
// ============================================================================

/**
 * 记录 AI 错误到控制台
 * @param error AI 错误对象
 * @param context 上下文信息
 */
export const logAIError = (error: IAIError, context?: string): void => {
  const prefix = context ? `[AI Error - ${context}]` : '[AI Error]';
  console.error(`${prefix} Code: ${error.code}, Message: ${error.message}`);
  if (error.retryAfterMs) {
    console.error(`${prefix} Retry after: ${error.retryAfterMs}ms`);
  }
  if (error.originalError) {
    console.error(`${prefix} Original error:`, error.originalError);
  }
};

/**
 * 格式化错误用于用户显示
 * @param error AI 错误对象
 * @param lang 语言
 * @returns 格式化的错误消息
 */
export const formatErrorForDisplay = (error: IAIError, lang: AILang): string => {
  let message = error.message;
  
  // 如果有重试时间，添加提示
  if (error.retryAfterMs && error.retryAfterMs > 0) {
    const seconds = Math.ceil(error.retryAfterMs / 1000);
    const waitMsg = lang === 'zh' 
      ? `请等待 ${seconds} 秒后重试` 
      : `Please wait ${seconds} seconds before retrying`;
    message = `${message} ${waitMsg}`;
  }
  
  return message;
};

// ============================================================================
// 错误恢复建议
// ============================================================================

/**
 * 获取错误恢复建议
 * @param error AI 错误对象
 * @param lang 语言
 * @returns 恢复建议
 */
export const getRecoverySuggestion = (error: IAIError, lang: AILang): string => {
  const suggestions: Record<AIErrorCode, { zh: string; en: string }> = {
    QUOTA_EXCEEDED: {
      zh: '建议: 检查 API 配额或切换到其他 API Key',
      en: 'Suggestion: Check API quota or switch to another API key',
    },
    NETWORK_ERROR: {
      zh: '建议: 检查网络连接后重试',
      en: 'Suggestion: Check network connection and retry',
    },
    INVALID_KEY: {
      zh: '建议: 检查 API Key 是否正确配置',
      en: 'Suggestion: Verify API key configuration',
    },
    TIMEOUT: {
      zh: '建议: 稍后重试或检查网络状况',
      en: 'Suggestion: Retry later or check network conditions',
    },
    PARSE_ERROR: {
      zh: '建议: AI 返回格式异常，请重试',
      en: 'Suggestion: AI returned invalid format, please retry',
    },
    UNKNOWN: {
      zh: '建议: 请稍后重试',
      en: 'Suggestion: Please try again later',
    },
  };

  return suggestions[error.code][lang];
};

// ============================================================================
// 错误处理 Hook 辅助
// ============================================================================

/**
 * 错误处理结果
 */
export interface IErrorHandleResult {
  /** 是否应该重试 */
  shouldRetry: boolean;
  /** 是否应该切换 Key */
  shouldRotateKey: boolean;
  /** 用户显示消息 */
  displayMessage: string;
  /** 恢复建议 */
  suggestion: string;
  /** 结构化错误 */
  error: IAIError;
}

/**
 * 处理 AI 错误并返回处理结果
 * @param rawError 原始错误
 * @param lang 语言
 * @returns 错误处理结果
 */
export const handleAIError = (rawError: unknown, lang: AILang): IErrorHandleResult => {
  const error = classifyError(rawError, lang);
  
  return {
    shouldRetry: isRetryableError(rawError),
    shouldRotateKey: isQuotaError(rawError),
    displayMessage: formatErrorForDisplay(error, lang),
    suggestion: getRecoverySuggestion(error, lang),
    error,
  };
};
