/**
 * AI 服务层核心模块
 * 封装 OpenAI 和 Gemini API 调用逻辑
 * 实现认证、超时、重试、Key 轮换机制
 */

import type {
  IAIService,
  IAIResponse,
  IChatMessage,
  IChatOptions,
  IExtractedData,
  IAIConfig,
  IApiPoolEntry,
  AIMode,
} from '../../types/ai';

import {
  API_TIMEOUT_MS,
  API_MIN_GAP_MS,
  API_MAX_RETRIES,
  API_RETRY_BASE_DELAY_MS,
  API_RETRY_JITTER_MS,
  API_CACHE_TTL_MS,
  API_CACHE_MAX_SIZE,
  getErrorMessage,
} from '../../constants/aiConfig';

// 从 errorHandler 导入错误检测函数 (消除重复)
import {
  isQuotaError,
  isNetworkError,
  classifyError,
} from './errorHandler';

// 从 responseParser 导入 JSON 解析函数 (消除重复)
import { parseExtractedData } from './responseParser';

// 从 tokenManager 导入 Token 管理功能
import {
  estimateMessagesTokens,
  getAvailableTokens,
  smartTrimMessages,
} from './tokenManager';

// Tauri 环境检测 - 支持 Tauri 1.x 和 2.x
const isTauriEnv = (): boolean => {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { 
    __TAURI__?: unknown;
    __TAURI_IPC__?: unknown;
    __TAURI_INTERNALS__?: unknown;
  };
  return !!(w.__TAURI__ || w.__TAURI_IPC__ || w.__TAURI_INTERNALS__);
};

// Tauri HTTP 插件 - 用于打包后的跨域请求
let tauriFetch: ((input: string | URL | Request, init?: RequestInit) => Promise<Response>) | null = null;
let tauriFetchInitialized = false;
let tauriFetchPromise: Promise<typeof tauriFetch> | null = null;

// 动态加载 Tauri HTTP 插件 (带缓存的 Promise)
const initTauriFetch = async (): Promise<typeof tauriFetch> => {
  // 如果已经初始化完成，直接返回
  if (tauriFetchInitialized) return tauriFetch;
  
  // 如果正在初始化，等待现有的 Promise
  if (tauriFetchPromise) return tauriFetchPromise;
  
  // 开始初始化
  tauriFetchPromise = (async () => {
    const isTauri = isTauriEnv();
    console.log('[aiService] Environment check - isTauri:', isTauri);
    
    if (isTauri) {
      try {
        // 动态导入 Tauri HTTP 插件
        const httpPlugin = await import('@tauri-apps/plugin-http');
        tauriFetch = httpPlugin.fetch as typeof tauriFetch;
        console.log('[aiService] Tauri HTTP plugin loaded successfully');
      } catch (e) {
        console.error('[aiService] Tauri HTTP plugin load failed:', e);
        console.warn('[aiService] Falling back to native fetch - this may cause CORS issues');
        tauriFetch = null;
      }
    }
    
    tauriFetchInitialized = true;
    return tauriFetch;
  })();
  
  return tauriFetchPromise;
};

// 获取适合当前环境的 fetch 函数
const getHttpClient = async (): Promise<(input: string | URL | Request, init?: RequestInit) => Promise<Response>> => {
  const tauri = await initTauriFetch();
  if (tauri) {
    console.log('[aiService] Using Tauri HTTP plugin for request');
    return tauri;
  }
  console.log('[aiService] Using native fetch for request');
  return fetch;
};

// ============================================================================
// 内部类型定义
// ============================================================================

/**
 * 缓存条目
 */
interface ICacheEntry {
  ts: number;
  value: string;
}

// ============================================================================
// Gemini SDK 缓存 (避免重复动态导入)
// ============================================================================

/**
 * Gemini SDK 模块缓存
 * 缓存动态导入的结果，避免每次调用都重新导入
 */
let geminiSdkCache: {
  GoogleGenAI: typeof import('@google/genai').GoogleGenAI;
  Type: typeof import('@google/genai').Type;
} | null = null;

/**
 * 获取 Gemini SDK (带缓存)
 * @returns Gemini SDK 模块
 */
const getGeminiSdk = async () => {
  if (!geminiSdkCache) {
    const sdk = await import('@google/genai');
    geminiSdkCache = {
      GoogleGenAI: sdk.GoogleGenAI,
      Type: sdk.Type,
    };
  }
  return geminiSdkCache;
};

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 延迟执行
 * @param ms 毫秒数
 */
const sleep = (ms: number): Promise<void> => 
  new Promise(resolve => setTimeout(resolve, ms));

/**
 * 生成字符串哈希值 (用于缓存 Key)
 * @param str 输入字符串
 * @returns 哈希字符串
 */
const hashString = (str: string): string => {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) ^ str.charCodeAt(i);
  }
  return (h >>> 0).toString(36);
};

/**
 * 规范化 API Key (移除空白和非 ASCII 字符)
 * @param raw 原始 Key
 * @returns 规范化后的 Key
 */
const normalizeApiKey = (raw: string): string => 
  (raw || '').replace(/\s+/g, '').replace(/[^\x21-\x7E]/g, '');

// ============================================================================
// API 调用核心逻辑
// ============================================================================

/**
 * 带超时的 Promise 包装器
 * @param promise 原始 Promise
 * @param timeoutMs 超时时间
 * @returns 带超时的 Promise
 */
const withTimeout = <T>(promise: Promise<T>, timeoutMs: number = API_TIMEOUT_MS): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => 
      setTimeout(() => reject(new Error(`Request timed out (${timeoutMs}ms)`)), timeoutMs)
    ),
  ]);
};

/**
 * 带指数退避的重试包装器
 * @param fn 要执行的函数
 * @param maxRetries 最大重试次数
 * @returns 执行结果
 */
export const withBackoff = async <T>(
  fn: () => Promise<T>,
  maxRetries: number = API_MAX_RETRIES
): Promise<T> => {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (e: unknown) {
      const error = e as { retryAfterMs?: number };
      if (!isQuotaError(e) || attempt >= maxRetries) {
        throw e;
      }
      // 计算退避时间
      const retryAfterMs = typeof error?.retryAfterMs === 'number' ? error.retryAfterMs : 0;
      const base = API_RETRY_BASE_DELAY_MS * Math.pow(2, attempt);
      const jitter = Math.floor(Math.random() * API_RETRY_JITTER_MS);
      const waitMs = Math.max(0, retryAfterMs || (base + jitter));
      await sleep(waitMs);
      attempt++;
    }
  }
};

// ============================================================================
// AI 服务类
// ============================================================================

/**
 * AI 服务实现类
 * 提供统一的 AI API 调用接口
 */
export class AIService implements IAIService {
  private config: IAIConfig;
  private lang: 'zh' | 'en';
  private systemPromptBuilder: (mode: AIMode) => string;
  
  // 请求队列 (串行化请求)
  private apiQueue: Promise<unknown> = Promise.resolve();
  
  // 上次 API 调用时间 (用于防抖)
  private lastApiAt: number = 0;
  
  // 响应缓存
  private cache: Map<string, ICacheEntry> = new Map();
  
  // Key 轮换回调
  private onKeyRotation?: (newIndex: number) => void;

  constructor(
    config: IAIConfig,
    lang: 'zh' | 'en',
    systemPromptBuilder: (mode: AIMode) => string,
    onKeyRotation?: (newIndex: number) => void
  ) {
    this.config = config;
    this.lang = lang;
    this.systemPromptBuilder = systemPromptBuilder;
    this.onKeyRotation = onKeyRotation;
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<IAIConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 更新语言
   */
  updateLang(lang: 'zh' | 'en'): void {
    this.lang = lang;
  }

  /**
   * 获取有效的 API Pool
   * 兼容多种配置格式
   */
  private getEffectivePool(): IApiPoolEntry[] {
    const { apiPool, keys, key } = this.config;
    
    // 优先使用 apiPool
    if (apiPool && apiPool.length > 0) {
      return apiPool.filter(entry => !!entry.key);
    }
    
    // 兼容 keys 数组
    if (keys && keys.length > 0) {
      return keys.map(k => ({ key: k })).filter(entry => !!entry.key);
    }
    
    // 兼容单个 key
    const singleKey = (key || '').trim();
    if (singleKey) {
      return [{ key: singleKey }];
    }
    
    return [];
  }

  /**
   * 生成缓存 Key
   */
  private getCacheKey(mode: AIMode, userMsg: string, hasImage: boolean, contextHash: string): string {
    const { provider, model } = this.config;
    const payload = `${provider}|${model}|${this.lang}|${mode}|${userMsg}|img:${hasImage ? '1' : '0'}|ctx:${contextHash}`;
    return `${provider}:${mode}:${hashString(payload)}`;
  }

  /**
   * 获取缓存
   */
  private getCached(key: string): string | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.ts > API_CACHE_TTL_MS) {
      this.cache.delete(key);
      return null;
    }
    return entry.value;
  }

  /**
   * 设置缓存
   */
  private setCached(key: string, value: string): void {
    this.cache.set(key, { ts: Date.now(), value });
    // 清理过期缓存
    if (this.cache.size > API_CACHE_MAX_SIZE) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
  }

  /**
   * 执行 OpenAI 兼容 API 调用
   */
  private async runOpenAICompat(
    apiKey: string,
    urlOverride: string | undefined,
    mode: AIMode,
    messages: Array<{ role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }>
  ): Promise<string> {
    const authKey = normalizeApiKey(apiKey);
    if (!authKey) {
      throw new Error(getErrorMessage('MISSING_KEY', this.lang));
    }

    let endpoint = (urlOverride || this.config.url || '').trim();
    if (!endpoint) {
      throw new Error(getErrorMessage('MISSING_ENDPOINT', this.lang));
    }

    // 检测是否在 Tauri 环境（打包后没有 Vite 代理）
    const isTauri = isTauriEnv();
    console.log('[aiService] runOpenAICompat - isTauri:', isTauri, 'original endpoint:', endpoint);
    
    // 处理特殊 provider 的 URL 转换
    // 在 Tauri 环境下，需要将代理路径转换回原始 API 地址
    // 在开发环境下，需要将原始 API 地址转换为代理路径
    
    if (isTauri) {
      // Tauri 环境：代理路径 → 原始 API 地址
      if (endpoint.startsWith('/api/xiaomi')) {
        endpoint = endpoint.replace(/^\/api\/xiaomi/, 'https://api.xiaomimimo.com');
      }
      if (endpoint.startsWith('/api/siliconflow')) {
        endpoint = endpoint.replace(/^\/api\/siliconflow/, 'https://api.siliconflow.cn/v1');
      }
      if (endpoint.startsWith('/api/openrouter')) {
        endpoint = endpoint.replace(/^\/api\/openrouter/, 'https://openrouter.ai/api/v1');
      }
      if (endpoint.startsWith('/api/zhipu')) {
        endpoint = endpoint.replace(/^\/api\/zhipu/, 'https://open.bigmodel.cn/api/paas/v4');
      }
      if (endpoint.startsWith('/api/volcano')) {
        endpoint = endpoint.replace(/^\/api\/volcano/, 'https://ark.cn-beijing.volces.com/api/v3');
      }
    } else {
      // 开发环境：原始 API 地址 → 代理路径
      // SiliconFlow 代理
      if (endpoint.includes('api.siliconflow.cn')) {
        endpoint = endpoint.replace(/^https?:\/\/api\.siliconflow\.cn\/v1/i, '/api/siliconflow');
        endpoint = endpoint.replace(/^https?:\/\/api\.siliconflow\.cn/i, '/api/siliconflow');
      }
      // Xiaomi MiMo 官方代理
      if (this.config.provider === 'xiaomi' || endpoint.includes('api.xiaomimimo.com')) {
        endpoint = endpoint.replace(/^https?:\/\/api\.xiaomimimo\.com/i, '/api/xiaomi');
      }
      // OpenRouter 代理
      if (endpoint.includes('openrouter.ai')) {
        endpoint = endpoint.replace(/^https?:\/\/openrouter\.ai\/api\/v1/i, '/api/openrouter');
        endpoint = endpoint.replace(/^https?:\/\/openrouter\.ai/i, '/api/openrouter');
      }
      // 智谱 AI 代理
      if (this.config.provider === 'zhipu' || endpoint.includes('open.bigmodel.cn')) {
        endpoint = endpoint.replace(/^https?:\/\/open\.bigmodel\.cn\/api\/paas\/v4/i, '/api/zhipu');
        endpoint = endpoint.replace(/^https?:\/\/open\.bigmodel\.cn/i, '/api/zhipu');
      }
      // 火山引擎代理
      if (this.config.provider === 'volcano' || endpoint.includes('ark.cn-beijing.volces.com')) {
        endpoint = endpoint.replace(/^https?:\/\/ark\.cn-beijing\.volces\.com\/api\/v3/i, '/api/volcano');
        endpoint = endpoint.replace(/^https?:\/\/ark\.cn-beijing\.volces\.com/i, '/api/volcano');
      }
    }

    // 确保 endpoint 包含 /chat/completions
    if (!endpoint.includes('/chat/completions')) {
      if (endpoint.endsWith('/')) endpoint = endpoint.slice(0, -1);
      endpoint += '/chat/completions';
    }

    console.log('[aiService] Final endpoint:', endpoint, 'provider:', this.config.provider);

    // 构建请求体
    const requestBody: Record<string, unknown> = {
      model: this.config.model,
      messages,
      temperature: 0.7,
    };

    // extract 模式下启用 JSON 响应格式
    if (mode === 'extract' && this.config.provider === 'openai') {
      requestBody.response_format = { type: 'json_object' };
    }

    // 构建请求头
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    // 小米 MiMo 使用 api-key 认证方式
    if (this.config.provider === 'xiaomi') {
      headers['api-key'] = authKey;
    } else {
      headers['Authorization'] = `Bearer ${authKey}`;
    }

    // 执行请求 - 使用适合当前环境的 HTTP 客户端
    const httpClient = await getHttpClient();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    try {
      const response = await httpClient(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        const errText = await response.text();
        const error: Error & { status?: number; retryAfterMs?: number } = new Error(errText || `API Error ${response.status}`);
        error.status = response.status;
        
        // 解析 retry-after 头
        const retryAfter = response.headers.get('retry-after');
        if (retryAfter) {
          const sec = Number.parseFloat(retryAfter);
          if (Number.isFinite(sec) && sec > 0) {
            error.retryAfterMs = Math.floor(sec * 1000);
          }
        }
        throw error;
      }

      // 检查响应内容类型，防止解析 HTML 为 JSON
      const contentType = response.headers.get('content-type') || '';
      const responseText = await response.text();
      
      const trimmedResponse = responseText.trim();
      
      // 如果响应是 HTML 而不是 JSON，抛出明确的错误
      if (trimmedResponse.startsWith('<!DOCTYPE') || trimmedResponse.startsWith('<html')) {
        throw new Error(
          this.lang === 'zh' 
            ? 'API 返回了 HTML 页面而非 JSON。请检查 API 端点地址是否正确。' 
            : 'API returned HTML instead of JSON. Please check if the API endpoint URL is correct.'
        );
      }
      
      // 如果 content-type 不是 JSON 但内容看起来像 JSON，仍然尝试解析
      if (!contentType.includes('application/json') && !responseText.trim().startsWith('{') && !responseText.trim().startsWith('[')) {
        throw new Error(
          this.lang === 'zh'
            ? `API 返回了非 JSON 格式的响应 (${contentType})`
            : `API returned non-JSON response (${contentType})`
        );
      }

      try {
        const data = JSON.parse(responseText);
        return data.choices?.[0]?.message?.content || '';
      } catch (parseError) {
        throw new Error(
          this.lang === 'zh'
            ? `JSON 解析失败: ${responseText.substring(0, 100)}...`
            : `JSON parse failed: ${responseText.substring(0, 100)}...`
        );
      }
    } catch (e: unknown) {
      const error = e as { name?: string };
      if (error?.name === 'AbortError') {
        throw new Error(`Request timed out (${API_TIMEOUT_MS}ms)`);
      }
      throw e;
    }
  }

  /**
   * 执行 Gemini API 调用
   * 注意: 使用缓存的动态导入
   */
  private async runGemini(
    apiKey: string,
    mode: AIMode,
    contents: Array<{ role: string; parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> }>,
    candidateTagKeys: string[] = []
  ): Promise<string> {
    // 使用缓存的 Gemini SDK
    const { GoogleGenAI, Type } = await getGeminiSdk();
    const ai = new GoogleGenAI({ apiKey });
    const systemPrompt = this.systemPromptBuilder(mode);

    const getText = (resp: unknown): string => {
      try {
        const r = resp as { 
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          text?: string | (() => string);
        };
        if (r.candidates?.[0]?.content?.parts?.[0]?.text) {
          return r.candidates[0].content.parts[0].text;
        }
        if (typeof r.text === 'function') return r.text();
        return (r.text as string) || '';
      } catch (e) {
        console.error('Failed to extract text from Gemini response', e);
        return '';
      }
    };

    if (mode === 'extract') {
      // 构建完整对话上下文
      let fullContext = '';
      contents.forEach(c => {
        fullContext += `${c.role === 'user' ? 'USER' : 'AI'}: ${c.parts[0]?.text || ''}\n`;
      });

      const response = await withTimeout(ai.models.generateContent({
        model: this.config.model || 'gemini-1.5-flash',
        contents: [{ role: 'user', parts: [{ text: `CONVERSATION LOG:\n${fullContext}\n\nINSTRUCTION: Extract JSON.` }] }],
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              attributes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    text: { type: Type.STRING },
                    subtype: {
                      type: Type.STRING,
                      enum: ['FACTION', 'WEAPON', 'OUTFIT', 'PSYCH', 'TRAIT', 'DATA', 'EYES', 'HAIR', 'EAR', ...candidateTagKeys],
                    },
                  },
                },
              },
            },
            required: ['name', 'attributes'],
          },
        },
      }));
      return getText(response);
    }

    if (mode === 'summarize') {
      const response = await withTimeout(ai.models.generateContent({
        model: this.config.model || 'gemini-2.0-flash',
        contents,
        config: { systemInstruction: systemPrompt },
      }));
      return getText(response);
    }

    // chat 模式
    const response = await withTimeout(ai.models.generateContent({
      model: this.config.model || 'gemini-1.5-flash',
      contents,
      config: { systemInstruction: systemPrompt },
    }));
    return getText(response);
  }

  /**
   * 核心 API 调用方法
   * 实现 Key 轮换、缓存、防抖、Token 裁剪等逻辑
   */
  private async executeApiCall(
    mode: AIMode,
    messages: IChatMessage[],
    userMsg?: string,
    image?: string,
    candidateTagKeys: string[] = []
  ): Promise<string> {
    const effectivePool = this.getEffectivePool();
    if (effectivePool.length === 0) {
      throw new Error(getErrorMessage('MISSING_KEY', this.lang));
    }

    // Token 管理: 获取可用 token 数并裁剪消息
    const systemPrompt = this.systemPromptBuilder(mode);
    const maxTokens = getAvailableTokens(this.config.provider, this.config.model);
    const trimmedMessages = smartTrimMessages(messages, maxTokens, systemPrompt);
    
    // 如果消息被裁剪，记录日志
    if (trimmedMessages.length < messages.length) {
      const originalTokens = estimateMessagesTokens(messages, systemPrompt);
      const trimmedTokens = estimateMessagesTokens(trimmedMessages, systemPrompt);
      console.log(`[TokenManager] Trimmed messages: ${messages.length} -> ${trimmedMessages.length}, tokens: ${originalTokens} -> ${trimmedTokens}`);
    }

    // 生成缓存 Key (使用裁剪后的消息)
    const contextHash = hashString(trimmedMessages.slice(-12).map(m => `${m.role}:${m.text}`).join('\n'));
    const cacheKey = this.getCacheKey(mode, userMsg || '', !!image, contextHash);
    
    // 检查缓存
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    // 防抖: 确保请求间隔
    const now = Date.now();
    const waitMs = Math.max(0, API_MIN_GAP_MS - (now - this.lastApiAt));
    if (waitMs > 0) await sleep(waitMs);

    // 确定起始 Key 索引
    let currentApiIndex = Number.isInteger(this.config.activeApiIndex) ? this.config.activeApiIndex : 0;
    if (currentApiIndex >= effectivePool.length) currentApiIndex = 0;

    let lastErr: unknown = null;
    const shouldUseOpenAICompat = this.config.provider !== 'gemini' || this.config.useProxy;

    // 遍历 API Pool 尝试调用
    for (let offset = 0; offset < effectivePool.length; offset++) {
      const apiIndex = (currentApiIndex + offset) % effectivePool.length;
      const entry = effectivePool[apiIndex];
      const apiKey = entry.key;
      const urlOverride = entry.url;

      try {
        let result: string;

        if (shouldUseOpenAICompat) {
          // 构建 OpenAI 格式消息 (使用裁剪后的消息)
          const openaiMessages = this.buildOpenAIMessages(mode, trimmedMessages, userMsg, image);
          result = await withBackoff(() => this.runOpenAICompat(apiKey, urlOverride, mode, openaiMessages));
        } else {
          // 构建 Gemini 格式内容 (使用裁剪后的消息)
          const geminiContents = this.buildGeminiContents(trimmedMessages, userMsg, image);
          result = await withBackoff(() => this.runGemini(apiKey, mode, geminiContents, candidateTagKeys));
        }

        // Key 轮换成功通知
        if (apiIndex !== currentApiIndex && this.onKeyRotation) {
          this.onKeyRotation(apiIndex);
        }

        // 更新时间戳和缓存
        this.lastApiAt = Date.now();
        if (typeof result === 'string' && result.trim()) {
          this.setCached(cacheKey, result);
        }

        return result;
      } catch (e: unknown) {
        lastErr = e;
        // 如果是配额或网络错误，尝试下一个 Key
        if ((isQuotaError(e) || isNetworkError(e)) && offset < effectivePool.length - 1) {
          continue;
        }
        throw e;
      }
    }

    throw lastErr || new Error(getErrorMessage('ALL_KEYS_FAILED', this.lang));
  }

  /**
   * 构建 OpenAI 格式消息
   */
  private buildOpenAIMessages(
    mode: AIMode,
    messages: IChatMessage[],
    userMsg?: string,
    image?: string
  ): Array<{ role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }> {
    const systemPrompt = this.systemPromptBuilder(mode);
    const result: Array<{ role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }> = [
      { role: 'system', content: systemPrompt },
    ];

    if (mode === 'summarize') {
      result.push({ role: 'user', content: userMsg || '' });
      return result;
    }

    // 添加历史消息
    messages.forEach(h => {
      result.push({
        role: h.role === 'model' ? 'assistant' : 'user',
        content: h.text,
      });
    });

    // 添加当前用户消息
    if (userMsg) {
      if (image && mode === 'chat') {
        result.push({
          role: 'user',
          content: [
            { type: 'text', text: userMsg },
            { type: 'image_url', image_url: { url: image } },
          ],
        });
      } else {
        result.push({ role: 'user', content: userMsg });
      }
    }

    // extract 模式添加提取指令
    if (mode === 'extract') {
      result.push({ role: 'user', content: 'Extract the character profile as JSON now. Return ONLY JSON.' });
    }

    return result;
  }

  /**
   * 构建 Gemini 格式内容
   */
  private buildGeminiContents(
    messages: IChatMessage[],
    userMsg?: string,
    image?: string
  ): Array<{ role: string; parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> }> {
    const contents: Array<{ role: string; parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> }> = messages.map(msg => ({
      role: msg.role,
      parts: [{ text: msg.text }],
    }));

    if (userMsg) {
      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [{ text: userMsg }];
      
      if (image) {
        const base64Data = image.split(',')[1];
        const mimeType = image.split(';')[0].split(':')[1];
        parts.unshift({ inlineData: { mimeType, data: base64Data } });
      }
      
      contents.push({ role: 'user', parts });
    }

    return contents;
  }

  /**
   * 将 API 调用加入队列 (串行化)
   */
  private queueApiCall<T>(task: () => Promise<T>): Promise<T> {
    const queued = this.apiQueue.then(task, task);
    this.apiQueue = queued.then(() => undefined, () => undefined);
    return queued;
  }

  // ============================================================================
  // 公共 API 方法
  // ============================================================================

  /**
   * 聊天对话
   */
  async chat(messages: IChatMessage[], options?: IChatOptions): Promise<IAIResponse> {
    try {
      const content = await this.queueApiCall(() =>
        this.executeApiCall('chat', messages, messages[messages.length - 1]?.text, options?.image)
      );
      return { success: true, content };
    } catch (e) {
      return { success: false, error: classifyError(e, this.lang) };
    }
  }

  /**
   * 提取数据
   */
  async extract(history: IChatMessage[], candidateTagKeys: string[] = []): Promise<IExtractedData> {
    const content = await this.queueApiCall(() =>
      this.executeApiCall('extract', history, undefined, undefined, candidateTagKeys)
    );
    
    // 使用 responseParser 的解析函数
    const parsed = parseExtractedData(content);
    if (!parsed.success || !parsed.data) {
      throw new Error(getErrorMessage('PARSE_ERROR', this.lang));
    }
    
    return parsed.data;
  }

  /**
   * 总结文本
   */
  async summarize(text: string): Promise<string> {
    const content = await this.queueApiCall(() =>
      this.executeApiCall('summarize', [], text)
    );
    return content;
  }
}

// ============================================================================
// 工厂函数
// ============================================================================

/**
 * 创建 AI 服务实例
 */
export function createAIService(
  config: IAIConfig,
  lang: 'zh' | 'en',
  systemPromptBuilder: (mode: AIMode) => string,
  onKeyRotation?: (newIndex: number) => void
): AIService {
  return new AIService(config, lang, systemPromptBuilder, onKeyRotation);
}
