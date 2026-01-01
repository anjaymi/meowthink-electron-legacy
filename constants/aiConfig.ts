/**
 * AI 默认配置常量
 * 定义 API 超时、重试次数、防抖间隔等参数
 */

// ============================================================================
// API 请求配置
// ============================================================================

/**
 * API 请求超时时间 (毫秒)
 * 60 秒超时，适用于复杂的 AI 生成任务
 */
export const API_TIMEOUT_MS = 60000;

/**
 * API 调用最小间隔 (毫秒)
 * 防止过于频繁的 API 调用，实现防抖效果
 */
export const API_MIN_GAP_MS = 900;

/**
 * API 重试最大次数
 * 遇到配额错误时的最大重试次数
 */
export const API_MAX_RETRIES = 2;

/**
 * 重试基础延迟 (毫秒)
 * 使用指数退避策略: base * 2^attempt
 */
export const API_RETRY_BASE_DELAY_MS = 800;

/**
 * 重试随机抖动范围 (毫秒)
 * 添加随机延迟避免请求同步
 */
export const API_RETRY_JITTER_MS = 250;

// ============================================================================
// 缓存配置
// ============================================================================

/**
 * API 响应缓存过期时间 (毫秒)
 * 90 秒内相同请求使用缓存
 */
export const API_CACHE_TTL_MS = 90000;

/**
 * API 缓存最大条目数
 * 超过此数量时清理最旧的缓存
 */
export const API_CACHE_MAX_SIZE = 40;

// ============================================================================
// 聊天历史配置
// ============================================================================

/**
 * 聊天历史最大消息数
 * 超过此数量时裁剪旧消息，防止内存问题
 */
export const CHAT_HISTORY_MAX_MESSAGES = 100;

/**
 * 用于构建缓存 Key 的最近消息数
 */
export const CHAT_HISTORY_CACHE_CONTEXT_SIZE = 12;

/**
 * 用于构建 Prompt 上下文的最近消息数
 */
export const CHAT_HISTORY_PROMPT_CONTEXT_SIZE = 10;

// ============================================================================
// 图片处理配置
// ============================================================================

/**
 * 图片最大大小 (字节)
 * 超过 1MB 需要压缩
 */
export const IMAGE_MAX_SIZE_BYTES = 1024 * 1024; // 1MB

/**
 * 图片压缩质量 (0-1)
 */
export const IMAGE_COMPRESSION_QUALITY = 0.8;

/**
 * 图片最大宽度 (像素)
 * 用于压缩时的尺寸限制
 */
export const IMAGE_MAX_WIDTH = 1920;

/**
 * 图片最大高度 (像素)
 */
export const IMAGE_MAX_HEIGHT = 1080;

// ============================================================================
// UI 配置
// ============================================================================

/**
 * 消息虚拟化阈值
 * 超过此数量的消息启用虚拟滚动
 */
export const MESSAGE_VIRTUALIZATION_THRESHOLD = 50;

/**
 * 虚拟列表预渲染数量
 */
export const VIRTUAL_LIST_OVERSCAN = 5;

// ============================================================================
// 默认模型配置
// ============================================================================

/**
 * 默认 Gemini 模型
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-1.5-flash';

/**
 * 默认 OpenAI 模型
 */
export const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';

/**
 * 默认温度参数
 */
export const DEFAULT_TEMPERATURE = 0.7;

// ============================================================================
// 标签选择配置
// ============================================================================

/**
 * 候选标签最大数量
 * 用于 Prompt 中的标签提示
 */
export const TAG_CANDIDATES_MAX = 30;

/**
 * 优先使用的标签数量
 * 从已使用的标签中优先选择
 */
export const TAG_PRIORITY_COUNT = 10;

// ============================================================================
// 节点生成配置
// ============================================================================

/**
 * 子节点扇形起始角度 (弧度)
 * -60 度
 */
export const NODE_LAYOUT_START_ANGLE = -Math.PI / 3;

/**
 * 子节点扇形结束角度 (弧度)
 * +60 度
 */
export const NODE_LAYOUT_END_ANGLE = Math.PI / 3;

/**
 * 子节点水平偏移
 */
export const NODE_LAYOUT_HORIZONTAL_OFFSET = 650;

/**
 * 子节点垂直间距系数
 */
export const NODE_LAYOUT_VERTICAL_SPACING = 40;

/**
 * 子节点角度偏移系数
 */
export const NODE_LAYOUT_ANGLE_MULTIPLIER = 200;

// ============================================================================
// localStorage Keys
// ============================================================================

/**
 * 聊天历史存储 Key
 */
export const STORAGE_KEY_CHAT_HISTORY = 'meowthink_ai_chat';

/**
 * 会话列表存储 Key
 */
export const STORAGE_KEY_SESSIONS = 'meowthink_ai_sessions';

/**
 * 笔记内容存储 Key
 */
export const STORAGE_KEY_NOTES = 'meowthink_ai_notes';

// ============================================================================
// 错误消息配置
// ============================================================================

/**
 * 错误消息映射 (中文)
 */
export const ERROR_MESSAGES_ZH: Record<string, string> = {
  QUOTA_EXCEEDED: 'API 配额已用完，正在切换...',
  NETWORK_ERROR: '网络连接失败，请检查网络',
  INVALID_KEY: 'API Key 无效，请检查配置',
  TIMEOUT: '请求超时，请稍后重试',
  PARSE_ERROR: 'AI 返回格式异常',
  MISSING_KEY: '请先填写 API Key',
  MISSING_ENDPOINT: '请先填写中转/接口地址',
  ALL_KEYS_FAILED: '所有 API Key 都不可用',
  UNKNOWN: '发生未知错误',
};

/**
 * 错误消息映射 (英文)
 */
export const ERROR_MESSAGES_EN: Record<string, string> = {
  QUOTA_EXCEEDED: 'API quota exceeded, switching...',
  NETWORK_ERROR: 'Network connection failed',
  INVALID_KEY: 'Invalid API key, please check configuration',
  TIMEOUT: 'Request timed out, please try again',
  PARSE_ERROR: 'AI returned invalid format',
  MISSING_KEY: 'Missing API key',
  MISSING_ENDPOINT: 'Missing API endpoint',
  ALL_KEYS_FAILED: 'All API keys failed',
  UNKNOWN: 'An unknown error occurred',
};

/**
 * 获取本地化错误消息
 * @param code 错误代码
 * @param lang 语言
 * @returns 本地化的错误消息
 */
export function getErrorMessage(code: string, lang: 'zh' | 'en'): string {
  const messages = lang === 'zh' ? ERROR_MESSAGES_ZH : ERROR_MESSAGES_EN;
  return messages[code] || messages['UNKNOWN'];
}
