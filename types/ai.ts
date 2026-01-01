/**
 * AI 相关类型定义
 * 定义所有 AI 辅助功能的接口和类型
 */

// ============================================================================
// 基础类型
// ============================================================================

/**
 * 支持的 AI 提供商
 */
export type AIProvider = 'openai' | 'gemini' | 'volcano' | 'zhipu' | 'siliconflow' | 'openrouter' | 'xiaomi' | 'custom';

/**
 * 支持的语言
 */
export type AILang = 'zh' | 'en';

/**
 * AI 调用模式
 */
export type AIMode = 'chat' | 'extract' | 'summarize';

// ============================================================================
// 聊天消息相关
// ============================================================================

/**
 * 聊天消息接口
 */
export interface IChatMessage {
  /** 消息唯一标识 */
  id: string;
  /** 消息角色: user=用户, model=AI */
  role: 'user' | 'model';
  /** 消息文本内容 */
  text: string;
  /** 可选的 Base64 图片数据 */
  image?: string;
  /** 消息时间戳 */
  timestamp: number;
}

/**
 * 保存的会话接口
 */
export interface ISavedSession {
  /** 会话唯一标识 */
  id: string;
  /** 会话标题 */
  title: string;
  /** 会话创建/保存时间戳 */
  date: number;
  /** 会话中的所有消息 */
  messages: IChatMessage[];
}

// ============================================================================
// AI 提取数据相关
// ============================================================================

/**
 * 提取的属性接口
 */
export interface IExtractedAttribute {
  /** 属性文本内容 */
  text: string;
  /** 属性子类型 (如 FACTION, WEAPON, OUTFIT 等) */
  subtype: string;
  /** 是否被选中 (用于预览编辑) */
  selected?: boolean;
}

/**
 * AI 提取的数据接口
 */
export interface IExtractedData {
  /** 角色/实体名称 */
  name: string;
  /** 提取的属性列表 */
  attributes: IExtractedAttribute[];
}

// ============================================================================
// 错误处理相关
// ============================================================================

/**
 * AI 错误代码
 */
export type AIErrorCode = 
  | 'QUOTA_EXCEEDED'    // API 配额耗尽
  | 'NETWORK_ERROR'     // 网络连接失败
  | 'INVALID_KEY'       // API Key 无效
  | 'TIMEOUT'           // 请求超时
  | 'PARSE_ERROR'       // 响应解析失败
  | 'UNKNOWN';          // 未知错误

/**
 * AI 错误接口
 */
export interface IAIError {
  /** 错误代码 */
  code: AIErrorCode;
  /** 错误消息 */
  message: string;
  /** 重试等待时间 (毫秒) */
  retryAfterMs?: number;
  /** 原始错误对象 */
  originalError?: unknown;
}

// ============================================================================
// API 配置相关
// ============================================================================

/**
 * API Key 池条目
 */
export interface IApiPoolEntry {
  /** API Key */
  key: string;
  /** 可选的自定义 URL */
  url?: string;
}

/**
 * AI 配置接口
 */
export interface IAIConfig {
  /** AI 提供商 */
  provider: AIProvider;
  /** 模型名称 */
  model: string;
  /** API Key 池 */
  apiPool: IApiPoolEntry[];
  /** 当前活跃的 API 索引 */
  activeApiIndex: number;
  /** 是否使用代理 */
  useProxy: boolean;
  /** 单个 API Key (兼容旧配置) */
  key?: string;
  /** API Key 列表 (兼容旧配置) */
  keys?: string[];
  /** API URL (兼容旧配置) */
  url?: string;
}

// ============================================================================
// AI 服务相关
// ============================================================================

/**
 * 聊天选项接口
 */
export interface IChatOptions {
  /** 图片数据 (Base64) */
  image?: string;
  /** 温度参数 (0-1) */
  temperature?: number;
  /** 最大 token 数 */
  maxTokens?: number;
}

/**
 * AI 响应接口
 */
export interface IAIResponse {
  /** 是否成功 */
  success: boolean;
  /** 响应内容 */
  content?: string;
  /** 错误信息 */
  error?: IAIError;
}

/**
 * AI 服务接口
 */
export interface IAIService {
  /** 聊天对话 */
  chat(messages: IChatMessage[], options?: IChatOptions): Promise<IAIResponse>;
  /** 提取数据 */
  extract(history: IChatMessage[]): Promise<IExtractedData>;
  /** 总结文本 */
  summarize(text: string): Promise<string>;
}

// ============================================================================
// Prompt 相关
// ============================================================================

/**
 * Prompt 上下文接口
 */
export interface IPromptContext {
  /** 语言 */
  lang: AILang;
  /** 标签映射 (KEY -> Label) */
  tags?: Record<string, string>;
  /** 角色上下文 JSON */
  roleContext?: string;
  /** 候选标签 Key 列表 */
  candidateTagKeys?: string[];
}

/**
 * Prompt 构建器接口
 */
export interface IPromptBuilder {
  /** 构建 Prompt */
  build(mode: AIMode, context: IPromptContext): string;
}

// ============================================================================
// 图谱生成相关
// ============================================================================

/**
 * 图谱生成器配置
 */
export interface IGraphGeneratorConfig {
  /** 中心 X 坐标 */
  centerX: number;
  /** 中心 Y 坐标 */
  centerY: number;
  /** 子节点间距 */
  childSpacing: number;
  /** 扇形角度范围 [起始角度, 结束角度] */
  angleRange: [number, number];
}

/**
 * 生成的图谱数据
 */
export interface IGeneratedGraph {
  /** 根节点 ID */
  rootId: number;
  /** 子节点 ID 列表 */
  childIds: number[];
}

// ============================================================================
// 响应解析相关
// ============================================================================

/**
 * 解析结果接口
 */
export interface IParseResult<T> {
  /** 是否成功 */
  success: boolean;
  /** 解析后的数据 */
  data?: T;
  /** 错误信息 */
  error?: string;
}

// ============================================================================
// 聊天状态管理相关
// ============================================================================

/**
 * 聊天状态
 */
export interface IChatState {
  /** 消息列表 */
  messages: IChatMessage[];
  /** 是否正在加载 */
  isLoading: boolean;
  /** 当前会话 ID */
  currentSessionId: string | null;
}

/**
 * 聊天 Action 类型
 */
export type ChatAction =
  | { type: 'ADD_MESSAGE'; payload: IChatMessage }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'LOAD_SESSION'; payload: IChatMessage[] }
  | { type: 'SET_SESSION_ID'; payload: string | null }
  | { type: 'CLEAR' }
  | { type: 'TRIM_HISTORY'; payload: number };

/**
 * useAIChat Hook 返回值接口
 */
export interface IUseAIChatReturn {
  /** 消息列表 */
  messages: IChatMessage[];
  /** 是否正在加载 */
  isLoading: boolean;
  /** 当前会话 ID */
  currentSessionId: string | null;
  /** 发送消息 */
  sendMessage: (text: string, image?: string) => Promise<void>;
  /** 清空历史 */
  clearHistory: () => void;
  /** 加载会话 */
  loadSession: (session: ISavedSession) => void;
  /** 添加消息 (不触发 API 调用) */
  addMessage: (message: Omit<IChatMessage, 'id' | 'timestamp'>) => void;
}
