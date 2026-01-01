/**
 * AI 工具模块统一导出
 */

// AI 服务层
export {
  AIService,
  createAIService,
  parseExtractedJson,
  isQuotaError,
  isNetworkError,
  isTimeoutError,
  isInvalidKeyError,
  classifyError,
  withBackoff,
} from './aiService';

// 错误处理
export {
  isParseError,
  isRetryableError,
  createAIError,
  logAIError,
  formatErrorForDisplay,
  getRecoverySuggestion,
  handleAIError,
  type IErrorHandleResult,
} from './errorHandler';

// Prompt 管理器
export {
  PromptManager,
  TagAnalyzer,
  createPromptManager,
  getPromptManager,
  buildPrompt,
  getImagePrompt,
  TEMPLATE_VARIABLES,
  type TemplateVariable,
} from './promptManager';

// 响应解析器
export {
  safeParseJson,
  parseExtractedData,
  parseChatResponse,
  isValidAttribute,
  isValidExtractedData,
  normalizeExtractedData,
  removeMarkdownWrapper,
  fixSmartQuotes,
  removeTrailingCommas,
  fixUnquotedKeys,
  fixSingleQuotes,
  extractJsonFromText,
  parseStrategies,
} from './responseParser';
