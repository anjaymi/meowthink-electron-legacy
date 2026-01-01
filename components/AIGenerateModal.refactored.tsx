/**
 * AI 生成模态框组件 (重构版)
 * 使用模块化架构，集成子组件和 Hooks
 * 
 * Requirements: All
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppProvider';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Camera, Loader, Network, Terminal, Send, Bot, User, 
  Trash2, X, FileText, MessageSquare, Copy, Sparkles, 
  Highlighter, Plus, Download, Tag
} from 'lucide-react';

// 导入子组件
import { ChatPanel, PreviewPanel, SessionList, MessageBubble, renderHighlightedText } from './ai';

// 导入 Hooks
import { useAIChat } from '../hooks/useAIChat';
import { useAISession } from '../hooks/useAISession';
import { useImageUpload } from '../hooks/useImageUpload';

// 导入工具函数
import { generateGraphSimple } from '../utils/ai/graphGenerator';
import { parseExtractedData } from '../utils/ai/responseParser';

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
let tauriFetch: typeof fetch | null = null;
let tauriFetchInitialized = false;

const initTauriFetch = async () => {
  if (tauriFetchInitialized) return tauriFetch;
  tauriFetchInitialized = true;
  
  if (isTauriEnv()) {
    try {
      const { fetch: tauri_fetch } = await import('@tauri-apps/plugin-http');
      tauriFetch = tauri_fetch;
      console.log('[AIGenerateModal.refactored] Tauri HTTP plugin loaded');
      return tauriFetch;
    } catch (e) {
      console.warn('[AIGenerateModal.refactored] Tauri HTTP plugin not available');
    }
  }
  return null;
};

const getHttpClient = async (): Promise<typeof fetch> => {
  const tauri = await initTauriFetch();
  return tauri || fetch;
};

// 导入动画配置
import { MODAL_ANIMATION } from '../constants/animations';

// 导入类型
import type { IExtractedData, IChatMessage } from '../types/ai';
import type { ProjectFile } from '../types';

// 导入配置
import { API_TIMEOUT_MS, API_MIN_GAP_MS } from '../constants/aiConfig';

// 导入存储工具
import { storage } from '../utils/storage';

// Google AI SDK
import { GoogleGenAI, Type } from "@google/genai";

// ============================================================================
// 类型定义
// ============================================================================

interface SelectionTooltip {
  x: number;
  y: number;
  text: string;
  msgIndex: number;
}

// ============================================================================
// 主组件
// ============================================================================

export const AIGenerateModal: React.FC = () => {
  // Context
  const { 
    isAIGenOpen, setIsAIGenOpen, config, addNode, addCable, 
    t, showToast, view, updateConfig, projects, curPid, 
    nodes, cables, tags: tagMap 
  } = useApp();

  // 主题判断
  const is1999 = config.theme === '1999';

  // ========== 状态管理 ==========
  const [activeTab, setActiveTab] = useState<'chat' | 'notes'>('chat');
  const [useTagData, setUseTagData] = useState(true);
  const [promptText, setPromptText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [rolePid, setRolePid] = useState<string>('');
  const [roleContextJson, setRoleContextJson] = useState<string>('');
  
  // 图片状态
  const [uploadedImg, setUploadedImg] = useState<string | null>(null);
  const [tempImg, setTempImg] = useState<string | null>(null);
  
  // 预览状态
  const [previewData, setPreviewData] = useState<IExtractedData | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  
  // 笔记状态
  const [noteContent, setNoteContent] = useState(() => {
    return localStorage.getItem('meowthink_ai_notes') || '';
  });
  const [isSummarizing, setIsSummarizing] = useState(false);
  
  // 选择菜单状态
  const [selectionTooltip, setSelectionTooltip] = useState<SelectionTooltip | null>(null);

  // ========== Hooks ==========
  const { 
    messages: chatHistory, 
    isLoading: chatLoading,
    currentSessionId,
    addMessage,
    clearHistory,
    loadSession: loadChatSession
  } = useAIChat();

  const {
    sessions: savedSessions,
    saveSession,
    deleteSession,
  } = useAISession();

  // ========== Refs ==========
  const fileRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const apiQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const lastApiAtRef = useRef<number>(0);
  const apiCacheRef = useRef<Map<string, { ts: number; value: string }>>(new Map());

  // ========== 角色上下文构建 ==========
  const buildRoleContext = useCallback((pid: string, name: string | undefined, file: ProjectFile) => {
    const root = (file.nodes || []).find((n: { type: string }) => n.type === 'root');
    const rootId = root?.id;
    const connectedIds = rootId == null ? [] : (file.cables || [])
      .filter((c: { from: number; to: number }) => c.from === rootId || c.to === rootId)
      .map((c: { from: number; to: number }) => c.from === rootId ? c.to : c.from);

    const attrs = (file.nodes || [])
      .filter((n: { id: number; type: string }) => connectedIds.includes(n.id) && n.type === 'normal')
      .map((n: { subtype?: string; text?: string }) => ({
        type: (n.subtype || 'DATA').toUpperCase(),
        text: (n.text || '').trim()
      }))
      .filter((a: { text: string }) => !!a.text);

    const attributesByType = attrs.reduce((acc: Record<string, string[]>, a: { type: string; text: string }) => {
      (acc[a.type] ||= []).push(a.text);
      return acc;
    }, {});

    return {
      pid,
      name: name || pid,
      root: (root?.text || '').trim(),
      attributesByType
    };
  }, []);

  // ========== Effects ==========
  
  // 初始化角色 PID
  useEffect(() => {
    if (!isAIGenOpen) return;
    if (!rolePid && curPid) setRolePid(curPid);
  }, [isAIGenOpen, curPid, rolePid]);

  // 加载角色上下文
  useEffect(() => {
    if (!isAIGenOpen) return;
    const load = async () => {
      if (!rolePid) {
        setRoleContextJson('');
        return;
      }
      const meta = projects.find(p => p.id === rolePid);
      if (rolePid === curPid) {
        const ctx = buildRoleContext(rolePid, meta?.name, { nodes, cables, groups: [] });
        setRoleContextJson(JSON.stringify(ctx));
        return;
      }
      const file = await storage.get<ProjectFile>(`ef_p_${rolePid}`);
      if (!file) {
        setRoleContextJson(JSON.stringify({ pid: rolePid, name: meta?.name || rolePid, missing: true }));
        return;
      }
      const ctx = buildRoleContext(rolePid, meta?.name, file);
      setRoleContextJson(JSON.stringify(ctx));
    };
    load();
  }, [isAIGenOpen, rolePid, curPid, projects, nodes, cables, buildRoleContext]);

  // 持久化笔记
  useEffect(() => {
    localStorage.setItem('meowthink_ai_notes', noteContent);
  }, [noteContent]);

  // 自动滚动到底部
  useEffect(() => {
    if (chatEndRef.current && activeTab === 'chat') {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory, isAIGenOpen, activeTab]);

  // 初始问候语
  useEffect(() => {
    if (isAIGenOpen && chatHistory.length === 0) {
      addMessage({ role: 'model', text: t('ai_greeting') });
    }
  }, [isAIGenOpen, chatHistory.length, addMessage, t]);

  // 选择菜单关闭监听
  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.selection-tooltip')) {
        setSelectionTooltip(null);
      }
    };
    window.addEventListener('mousedown', handleMouseDown);
    return () => window.removeEventListener('mousedown', handleMouseDown);
  }, []);

  // ========== 标签处理函数 ==========
  
  const extractExplicitTagKeys = useCallback((input: string, tags: Record<string, string>) => {
    const out = new Set<string>();
    const text = input || '';
    const upper = text.toUpperCase();
    const keys = Object.keys(tags || {}).map(k => k.toUpperCase());

    const hashRe = /#([A-Z0-9_]{2,})/g;
    let m: RegExpExecArray | null;
    while ((m = hashRe.exec(upper))) {
      const k = m[1];
      if (keys.includes(k)) out.add(k);
    }

    const colonRe = /(^|\s)([A-Z0-9_]{2,})\s*:/g;
    while ((m = colonRe.exec(upper))) {
      const k = m[2];
      if (keys.includes(k)) out.add(k);
    }

    for (const k of keys) {
      if (upper.includes(k)) out.add(k);
    }

    const lower = text.toLowerCase();
    for (const [kRaw, labelRaw] of Object.entries(tags || {})) {
      const k = kRaw.toUpperCase();
      const label = String(labelRaw || '').trim();
      if (!label) continue;
      if (label.length >= 2 && lower.includes(label.toLowerCase())) out.add(k);
    }

    return Array.from(out);
  }, []);

  const getUsedTagKeys = useCallback((): Set<string> => {
    const out = new Set<string>();
    nodes.forEach(n => {
      const s = (n as { subtype?: string })?.subtype;
      if (typeof s === 'string' && s.trim()) out.add(s.toUpperCase());
    });
    try {
      const parsed = roleContextJson ? JSON.parse(roleContextJson) : null;
      const byType = parsed?.attributesByType;
      if (byType && typeof byType === 'object') {
        Object.keys(byType).forEach(k => out.add(String(k).toUpperCase()));
      }
    } catch { /* ignore */ }
    return out;
  }, [nodes, roleContextJson]);

  const pickTagCandidates = useCallback((input: string, tags: Record<string, string>, max: number): string[] => {
    const text = (input || '').toLowerCase();
    const keys = Object.keys(tags || {});
    const used = getUsedTagKeys();
    const explicit = new Set<string>(extractExplicitTagKeys(input || '', tags));
    if (keys.length <= max) return keys.map(k => k.toUpperCase());

    const scored = keys.map(kRaw => {
      const key = kRaw.toUpperCase();
      const label = String(tags[kRaw] || '').toLowerCase();
      const kLower = key.toLowerCase();
      let score = 0;

      if (explicit.has(key)) score += 100;
      if (used.has(key)) score += 18;
      if (text.includes(kLower)) score += 12;
      if (label && text.includes(label)) score += 12;

      const parts = kLower.split('_').filter(Boolean);
      for (const p of parts) {
        if (p.length >= 2 && text.includes(p)) score += 3;
      }

      if (label) {
        const labelParts = label.split(/[\s/_-]+/).filter(Boolean);
        for (const p of labelParts) {
          if (p.length >= 2 && text.includes(p)) score += 2;
        }
      }

      return { key, score };
    });

    scored.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));

    const chosen: string[] = [];
    for (const k of Array.from(explicit)) {
      if (k && !chosen.includes(k)) chosen.push(k);
    }
    const usedArray = Array.from(used) as string[];
    for (const k of usedArray) {
      if (k && !chosen.includes(k)) chosen.push(k);
      if (chosen.length >= Math.min(10, max)) break;
    }
    for (const s of scored) {
      if (!chosen.includes(s.key)) chosen.push(s.key);
      if (chosen.length >= max) break;
    }

    return chosen.slice(0, max);
  }, [getUsedTagKeys, extractExplicitTagKeys]);

  const getCandidateTagKeys = useCallback(() => {
    const tags = (tagMap || {}) as Record<string, string>;
    const keys = Object.keys(tags);
    if (!useTagData || keys.length === 0) return [];
    const recent = chatHistory.slice(-10).map(m => m.text).join('\n');
    const ctx = `${roleContextJson || ''}\n${promptText || ''}\n${recent}`;
    return pickTagCandidates(ctx, tags, 30);
  }, [tagMap, useTagData, chatHistory, roleContextJson, promptText, pickTagCandidates]);

  // ========== System Prompt 生成 ==========
  
  const getSystemPrompt = useCallback((mode: 'chat' | 'extract' | 'summarize') => {
    const lang = config.lang === 'zh' ? 'Chinese' : 'English';
    
    const tags = (tagMap || {}) as Record<string, string>;
    const candidateKeys = getCandidateTagKeys();
    const tagHint = candidateKeys.map(k => `${k}=${tags[k] || ''}`).join(', ');
    const tagInstruction = (useTagData && candidateKeys.length > 0)
      ? `\n\nSUGGESTED TAGS (KEY=LABEL): ${tagHint}` 
      : "";

    const extra = (roleContextJson ? `\n\nROLE_CONTEXT_JSON:\n${roleContextJson}` : '') + tagInstruction;

    if (mode === 'chat') {
      return `You are a creative Sci-Fi Concept Artist Assistant. 
Your goal is to help the user BRAINSTORM character ideas. 
- Be concise, conversational, and encouraging.
- Ask 1 or 2 stimulating questions to flesh out details.
- Do NOT output JSON. Just chat.
- Maintain a cool, terminal-like or sci-fi persona.
- Language: ${lang}.` + extra;
    } else if (mode === 'summarize') {
      return `You are a Research Archivist.
Your task is to summarize the provided text into concise, factual bullet points.
- Remove conversational fluff.
- Focus on hard data: Names, Traits, Weapons, Background.
- Format as Markdown bullet points.
- Language: ${lang}.` + extra;
    } else {
      return `You are a Data Extraction Subroutine.
Analyze the entire conversation history provided.
Extract the final agreed-upon character concept into a valid JSON object.

IMPORTANT: Text wrapped in ==double equals== are USER HIGHLIGHTS. Extract these as attributes.

Available Subtypes: FACTION, WEAPON, OUTFIT, PSYCH, TRAIT, DATA, EYES, HAIR, EAR${candidateKeys.length > 0 ? ', ' + candidateKeys.join(', ') : ''}.

Rules:
1. Extract at least 10-18 attributes covering different subtypes.
2. Map every attribute to the MOST APPROPRIATE subtype.
3. Attribute text MUST preserve details.
4. Output MUST be strict JSON with double quotes.
5. Language: ${lang}.
6. RETURN RAW JSON ONLY. NO MARKDOWN.

Example:
{
  "name": "Character Name",
  "attributes": [
    { "text": "Sniper rifle with suppressed barrel", "subtype": "WEAPON" }
  ]
}` + extra;
    }
  }, [config.lang, tagMap, getCandidateTagKeys, useTagData, roleContextJson]);

  // ========== API 调用 ==========
  
  const hashString = useCallback((str: string) => {
    let h = 5381;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) + h) ^ str.charCodeAt(i);
    }
    return (h >>> 0).toString(36);
  }, []);

  const apiCall = useCallback(async (
    mode: 'chat' | 'extract' | 'summarize', 
    userMsg?: string, 
    imageOverride?: string
  ): Promise<string> => {
    const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

    const withTimeout = <T,>(promise: Promise<T>): Promise<T> => {
      return Promise.race([
        promise,
        new Promise<T>((_, reject) => 
          setTimeout(() => reject(new Error("Request timed out")), API_TIMEOUT_MS)
        )
      ]);
    };

    const getText = (resp: { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>; text?: string | (() => string) }) => {
      try {
        if (resp.candidates && resp.candidates[0]?.content?.parts?.[0]?.text) {
          return resp.candidates[0].content.parts[0].text;
        }
        if (typeof resp.text === 'function') return resp.text();
        return resp.text || "";
      } catch {
        return "";
      }
    };

    const isQuotaError = (e: { message?: string; status?: number; code?: string }) => {
      const raw = `${e?.message || ''} ${e?.status || ''} ${e?.code || ''}`.toLowerCase();
      return raw.includes('429') || raw.includes('quota') || raw.includes('resource_exhausted');
    };

    // 构建 API 池
    const apiPool = (config.apiPool && config.apiPool.length > 0)
      ? config.apiPool
      : ((config.keys && config.keys.length > 0)
        ? config.keys.map(k => ({ key: k }))
        : ((config.key || '').trim() ? [{ key: (config.key || '').trim() }] : []));
    
    if (apiPool.length === 0) {
      throw new Error(config.lang === 'zh' ? "请先填写 API Key" : "Missing API key");
    }

    const shouldUseOpenAICompat = config.provider !== 'gemini' || config.useProxy;
    let currentApiIndex = Number.isInteger(config.activeApiIndex) ? config.activeApiIndex : 0;
    if (currentApiIndex >= apiPool.length) currentApiIndex = 0;

    // 执行 API 调用
    const runGemini = async (apiKey: string) => {
      const ai = new GoogleGenAI({ apiKey });
      
      if (mode === 'extract') {
        let fullContext = "";
        chatHistory.forEach(h => fullContext += `${h.role === 'user' ? 'USER' : 'AI'}: ${h.text}\n`);

        const response = await withTimeout(ai.models.generateContent({
          model: config.model || 'gemini-1.5-flash',
          contents: [{ role: 'user', parts: [{ text: `CONVERSATION LOG:\n${fullContext}\n\nINSTRUCTION: Extract JSON.` }] }],
          config: {
            systemInstruction: getSystemPrompt('extract'),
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
                      subtype: { type: Type.STRING, enum: ["FACTION", "WEAPON", "OUTFIT", "PSYCH", "TRAIT", "DATA", "EYES", "HAIR", "EAR", ...getCandidateTagKeys()] }
                    }
                  }
                }
              },
              required: ["name", "attributes"]
            }
          }
        }));
        return getText(response);
      }

      if (mode === 'summarize') {
        const response = await withTimeout(ai.models.generateContent({
          model: config.model || 'gemini-2.0-flash',
          contents: [{ role: 'user', parts: [{ text: userMsg || '' }] }],
          config: { systemInstruction: getSystemPrompt('summarize') }
        }));
        return getText(response);
      }

      // Chat mode
      const contents = chatHistory.map(msg => ({
        role: msg.role,
        parts: [{ text: msg.text }]
      }));

      if (userMsg) {
        const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [{ text: userMsg }];
        const imgToSend = imageOverride || uploadedImg;
        if (imgToSend) {
          const base64Data = imgToSend.split(',')[1];
          const mimeType = imgToSend.split(';')[0].split(':')[1];
          parts.unshift({ inlineData: { mimeType, data: base64Data } });
        }
        contents.push({ role: 'user', parts: parts as Array<{ text: string }> });
      }

      const response = await withTimeout(ai.models.generateContent({
        model: config.model || 'gemini-1.5-flash',
        contents: contents,
        config: { systemInstruction: getSystemPrompt('chat') }
      }));
      return getText(response);
    };

    // OpenAI 兼容模式调用
    const runOpenAICompat = async (apiKey: string, urlOverride?: string) => {
      const normalizeApiKey = (raw: string) => (raw || '').replace(/\s+/g, '').replace(/[^\x21-\x7E]/g, '');
      const authKey = normalizeApiKey(apiKey);
      if (!authKey) throw new Error(config.lang === 'zh' ? "请先填写 API Key" : "Missing API key");

      let endpoint = (urlOverride || config.url || '').trim();
      if (!endpoint) throw new Error(config.lang === 'zh' ? "请先填写中转/接口地址" : "Missing API endpoint");

      // 检测是否在 Tauri 环境（打包后没有 Vite 代理）
      const isTauri = isTauriEnv();
      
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
        if (config.provider === 'xiaomi' || endpoint.includes('api.xiaomimimo.com')) {
          endpoint = endpoint.replace(/^https?:\/\/api\.xiaomimimo\.com/i, '/api/xiaomi');
        }
        if (endpoint.includes('api.siliconflow.cn')) {
          endpoint = endpoint.replace(/^https?:\/\/api\.siliconflow\.cn\/v1/i, '/api/siliconflow');
          endpoint = endpoint.replace(/^https?:\/\/api\.siliconflow\.cn/i, '/api/siliconflow');
        }
        if (endpoint.includes('openrouter.ai')) {
          endpoint = endpoint.replace(/^https?:\/\/openrouter\.ai\/api\/v1/i, '/api/openrouter');
          endpoint = endpoint.replace(/^https?:\/\/openrouter\.ai/i, '/api/openrouter');
        }
        if (config.provider === 'zhipu' || endpoint.includes('open.bigmodel.cn')) {
          endpoint = endpoint.replace(/^https?:\/\/open\.bigmodel\.cn\/api\/paas\/v4/i, '/api/zhipu');
          endpoint = endpoint.replace(/^https?:\/\/open\.bigmodel\.cn/i, '/api/zhipu');
        }
        if (config.provider === 'volcano' || endpoint.includes('ark.cn-beijing.volces.com')) {
          endpoint = endpoint.replace(/^https?:\/\/ark\.cn-beijing\.volces\.com\/api\/v3/i, '/api/volcano');
          endpoint = endpoint.replace(/^https?:\/\/ark\.cn-beijing\.volces\.com/i, '/api/volcano');
        }
      }

      if (endpoint && !endpoint.includes('/chat/completions')) {
        if (endpoint.endsWith('/')) endpoint = endpoint.slice(0, -1);
        endpoint += '/chat/completions';
      }

      const messages: Array<{ role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }> = [
        { role: "system", content: getSystemPrompt(mode) }
      ];

      if (mode === 'summarize') {
        messages.push({ role: "user", content: userMsg || '' });
      } else {
        // 过滤掉系统错误消息，避免 AI 学习并复读错误
        chatHistory
          .filter(h => !h.text.startsWith('[SYSTEM ERROR]'))
          .forEach(h => {
            messages.push({ role: h.role === 'model' ? 'assistant' : 'user', content: h.text });
          });

        if (userMsg) {
          const imgToSend = imageOverride || uploadedImg;
          if (imgToSend && mode === 'chat') {
            messages.push({
              role: "user",
              content: [
                { type: "text", text: userMsg },
                { type: "image_url", image_url: { url: imgToSend } }
              ]
            });
          } else {
            messages.push({ role: "user", content: userMsg });
          }
        }
      }

      if (mode === 'extract') {
        messages.push({ role: "user", content: "Extract the character profile as JSON now. Return ONLY JSON." });
      }

      const requestBody: { model: string; messages: typeof messages; temperature: number; response_format?: { type: string } } = { 
        model: config.model, 
        messages, 
        temperature: 0.7 
      };
      
      if (mode === 'extract' && config.provider === 'openai') {
        requestBody.response_format = { type: "json_object" };
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
      
      // 小米 MiMo 使用 api-key 认证方式
      const headers: Record<string, string> = { 
        'Content-Type': 'application/json'
      };
      if (config.provider === 'xiaomi') {
        headers['api-key'] = authKey;
      } else {
        headers['Authorization'] = `Bearer ${authKey}`;
      }

      try {
        const httpClient = await getHttpClient();
        const response = await httpClient(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify(requestBody),
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (!response.ok) {
          const errText = await response.text();
          const error: Error & { status?: number; retryAfterMs?: number } = new Error(errText || `API Error ${response.status}`);
          error.status = response.status;
          throw error;
        }

        // 检查响应内容类型，防止解析 HTML 为 JSON
        const responseText = await response.text();
        
        // 如果响应是 HTML 而不是 JSON，抛出明确的错误
        if (responseText.trim().startsWith('<!DOCTYPE') || responseText.trim().startsWith('<html')) {
          throw new Error(
            config.lang === 'zh' 
              ? 'API 返回了 HTML 页面而非 JSON。请检查 API 端点地址是否正确。' 
              : 'API returned HTML instead of JSON. Please check if the API endpoint URL is correct.'
          );
        }

        try {
          const data = JSON.parse(responseText);
          return data.choices?.[0]?.message?.content || '';
        } catch (parseError) {
          throw new Error(
            config.lang === 'zh'
              ? `JSON 解析失败: ${responseText.substring(0, 100)}...`
              : `JSON parse failed: ${responseText.substring(0, 100)}...`
          );
        }
      } catch (e) {
        if ((e as Error).name === 'AbortError') throw new Error("Request timed out");
        throw e;
      }
    };

    // 执行带重试的 API 调用
    const task = async () => {
      const minGapMs = API_MIN_GAP_MS;
      const now = Date.now();
      const waitMs = Math.max(0, minGapMs - (now - lastApiAtRef.current));
      if (waitMs > 0) await sleep(waitMs);

      let lastErr: Error | null = null;
      
      for (let offset = 0; offset < apiPool.length; offset++) {
        const apiIndex = (currentApiIndex + offset) % apiPool.length;
        const entry = apiPool[apiIndex];
        const apiKey = entry.key;
        const urlOverride = entry.url;
        
        try {
          const result = shouldUseOpenAICompat
            ? await runOpenAICompat(apiKey, urlOverride)
            : await runGemini(apiKey);
          
          if (apiIndex !== currentApiIndex) {
            updateConfig({ activeApiIndex: apiIndex, activeKeyIndex: apiIndex });
            showToast(config.lang === 'zh' ? `已自动切换到第 ${apiIndex + 1} 个 API Key` : `Switched to API key #${apiIndex + 1}`);
          }
          
          lastApiAtRef.current = Date.now();
          return result;
        } catch (e) {
          lastErr = e as Error;
          if (isQuotaError(e as { message?: string }) && offset < apiPool.length - 1) continue;
          throw e;
        }
      }
      
      throw lastErr || new Error(config.lang === 'zh' ? "所有 API Key 都不可用" : "All API keys failed");
    };

    const queued = apiQueueRef.current.then(task, task);
    apiQueueRef.current = queued.then(() => undefined, () => undefined);
    return queued;
  }, [config, chatHistory, uploadedImg, getSystemPrompt, getCandidateTagKeys, updateConfig, showToast]);

  // ========== 事件处理函数 ==========

  // 文件选择
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setTempImg(ev.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  }, []);

  // 确认上传
  const confirmUpload = useCallback(() => {
    if (tempImg) {
      setUploadedImg(tempImg);
      addMessage({ role: 'user', text: `[${t('ai_image_context')}]` });
      setTempImg(null);
      showToast(t('ai_visual_linked'));
    }
  }, [tempImg, addMessage, t, showToast]);

  // 取消上传
  const discardUpload = useCallback(() => {
    setTempImg(null);
  }, []);

  // 分析图片标签
  const handleAnalyzeTags = useCallback(async (lang: 'zh' | 'en') => {
    if (!tempImg) return;
    
    const imgData = tempImg;
    setUploadedImg(imgData);
    setTempImg(null);
    
    const promptZh = "请分析这张图片。请提供以下输出：\n1. **标签 (Tags)**：识别关键视觉特征，用 #标签 形式列出。\n2. **画面描述 (Description)**：用中文生成一段详细描述。";
    const promptEn = "Please analyze this image. Provide:\n1. **Tags**: Key visual features as #Hashtags.\n2. **Natural Language Prompt**: A detailed description.";

    const prompt = lang === 'zh' ? promptZh : promptEn;

    addMessage({ role: 'user', text: `[REQUEST: Analyze Image Tags (${lang === 'zh' ? 'Chinese' : 'English'})]`, image: imgData });
    setIsLoading(true);

    try {
      const aiReply = await apiCall('chat', prompt, imgData);
      if (aiReply) {
        addMessage({ role: 'model', text: aiReply });
      } else {
        showToast("AI returned empty response.");
      }
    } catch (e) {
      showToast(t('ai_comm_error'));
      addMessage({ role: 'model', text: `[SYSTEM ERROR]: ${(e as Error).message}` });
    } finally {
      setIsLoading(false);
    }
  }, [tempImg, addMessage, apiCall, t, showToast]);

  // 发送消息
  const handleSendMessage = useCallback(async () => {
    if (!promptText.trim()) return;
    const txt = promptText;
    setPromptText('');
    setIsLoading(true);

    addMessage({ role: 'user', text: txt });

    try {
      const aiReply = await apiCall('chat', txt);
      if (aiReply) {
        addMessage({ role: 'model', text: aiReply });
      } else {
        showToast("AI returned empty response.");
      }
    } catch (e) {
      showToast(t('ai_comm_error'));
      addMessage({ role: 'model', text: `[SYSTEM ERROR]: ${(e as Error).message}` });
    } finally {
      setIsLoading(false);
    }
  }, [promptText, addMessage, apiCall, t, showToast]);

  // 键盘事件
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  }, [handleSendMessage]);

  // 生成图谱
  const handleFinalize = useCallback(async () => {
    if (chatHistory.length < 2) {
      showToast(t('ai_data_insufficient'));
      return;
    }

    setIsGenerating(true);
    try {
      const jsonStr = await apiCall('extract');
      if (jsonStr) {
        const parseResult = parseExtractedData(jsonStr);
        
        if (parseResult.success && parseResult.data) {
          // 为属性添加 selected 状态
          const dataWithSelection: IExtractedData = {
            ...parseResult.data,
            attributes: parseResult.data.attributes.map(attr => ({ ...attr, selected: true }))
          };
          
          setPreviewData(dataWithSelection);
          setShowPreview(true);
        } else {
          console.error("Parse Error:", parseResult.error);
          showToast("Error: AI returned invalid data format.");
        }
      } else {
        showToast("AI returned empty response. Try again.");
      }
    } catch (e) {
      showToast((e as Error).message || t('ai_gen_failed'));
      console.error(e);
    } finally {
      setIsGenerating(false);
    }
  }, [chatHistory.length, apiCall, t, showToast]);

  // 确认生成
  const handleConfirmGeneration = useCallback(() => {
    if (!previewData) return;
    
    // 过滤未选中的属性
    const finalData: IExtractedData = {
      ...previewData,
      attributes: previewData.attributes.filter(a => a.selected)
    };
    
    // 使用 graphGenerator 生成节点
    const centerX = (window.innerWidth / 2 - view.x) / view.zoom;
    const centerY = (window.innerHeight / 2 - view.y) / view.zoom;
    
    const result = generateGraphSimple(finalData, {
      centerX: centerX - 300,
      centerY: centerY - 170,
      childSpacing: 40,
      angleRange: [-Math.PI / 3, Math.PI / 3]
    }, Date.now(), uploadedImg || undefined);

    // 添加根节点
    addNode({
      id: result.rootId,
      type: 'root',
      x: centerX - 300,
      y: centerY - 170,
      text: finalData.name || t('node_unknown'),
      img: uploadedImg,
      subtype: 'DATA'
    });

    // 添加子节点和连线
    result.childIds.forEach((childId, index) => {
      const attr = finalData.attributes[index];
      const total = finalData.attributes.length;
      const startAngle = -Math.PI / 3;
      const endAngle = Math.PI / 3;
      const step = total > 1 ? (endAngle - startAngle) / (total - 1) : 0;
      const angle = startAngle + step * index;
      
      const nodeX = (centerX - 300) + 650;
      const nodeY = (centerY - 170 + 170) + Math.tan(angle) * 200 * (index % 2 === 0 ? 1 : 0.8) + (index - total / 2) * 40;
      
      addNode({
        id: childId,
        type: 'normal',
        x: nodeX,
        y: nodeY,
        text: attr.text,
        subtype: attr.subtype,
        mini: true
      });

      addCable(result.rootId, childId);
    });

    showToast(t('ai_toast_gen_success'));
    setIsAIGenOpen(false);
    setShowPreview(false);
    setPreviewData(null);
    
    // 重置状态
    setTimeout(() => {
      clearHistory();
      setUploadedImg(null);
      setTempImg(null);
    }, 500);
  }, [previewData, view, uploadedImg, addNode, addCable, t, showToast, setIsAIGenOpen, clearHistory]);

  // ========== 笔记功能 ==========

  const addToNotebook = useCallback((text: string) => {
    setNoteContent(prev => prev + (prev ? '\n\n' : '') + `> ${text}`);
    showToast(t('ai_note_added'));
  }, [showToast, t]);

  const handleSmartSummarize = useCallback(async (text: string) => {
    if (!config.key && (!config.apiPool || config.apiPool.length === 0)) {
      showToast(t('ai_error_no_key'));
      return;
    }
    setIsSummarizing(true);
    try {
      const summary = await apiCall('summarize', text);
      if (summary) {
        setNoteContent(prev => prev + (prev ? '\n\n' : '') + `### ${t('ai_auto_summary_title')}\n${summary}`);
        showToast(t('ai_note_added'));
      }
    } catch (e) {
      console.error(e);
      showToast((e as Error).message || "Summary Failed");
    } finally {
      setIsSummarizing(false);
    }
  }, [config.key, config.apiPool, apiCall, showToast, t]);

  const handleSummarizeAll = useCallback(async () => {
    setIsSummarizing(true);
    try {
      const fullText = chatHistory.map(m => `${m.role}: ${m.text}`).join('\n');
      const summary = await apiCall('summarize', fullText);
      if (summary) {
        setNoteContent(prev => prev + (prev ? '\n\n' : '') + `### Full Conversation Log\n${summary}`);
        showToast(t('ai_note_added'));
      }
    } catch {
      showToast("Log Failed");
    } finally {
      setIsSummarizing(false);
    }
  }, [chatHistory, apiCall, showToast, t]);

  const downloadNotebook = useCallback((format: 'md' | 'txt') => {
    if (!noteContent) {
      showToast(t('ai_data_insufficient'));
      return;
    }
    
    const mimeType = format === 'txt' ? 'text/plain' : 'text/markdown';
    const blob = new Blob([noteContent], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MEOWTHINK_LOG_${new Date().toISOString().slice(0, 10)}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('toast_download'));
  }, [noteContent, showToast, t]);

  // ========== 会话管理 ==========

  const handleNewSession = useCallback(() => {
    clearHistory();
    setUploadedImg(null);
    setTempImg(null);
    setPreviewData(null);
    setShowPreview(false);
    showToast(t('ai_toast_session_started'));
  }, [clearHistory, showToast, t]);

  const handleSaveSession = useCallback(() => {
    if (chatHistory.length === 0) {
      showToast(t('ai_toast_no_chat'));
      return;
    }
    
    const dateStr = new Date().toLocaleString();
    const title = `${t('ai_session_default_title')} ${dateStr}`;
    
    saveSession(title, chatHistory);
    showToast(t('ai_session_saved'));
  }, [chatHistory, saveSession, showToast, t]);

  const handleLoadSession = useCallback((session: { id: string; title: string; date: number; messages: IChatMessage[] }) => {
    loadChatSession(session);
    showToast(`${t('ai_session_loaded')}: ${session.title}`);
  }, [loadChatSession, showToast, t]);

  const handleDeleteSession = useCallback((id: string) => {
    deleteSession(id);
  }, [deleteSession]);

  // ========== 选择高亮功能 ==========

  const handleSelection = useCallback((e: React.MouseEvent) => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.toString().trim()) {
      setSelectionTooltip(null);
      return;
    }

    const text = selection.toString();
    let index = -1;
    let node = selection.anchorNode;
    if (node && node.nodeType === 3) node = node.parentNode;
    
    const bubble = (node as HTMLElement)?.closest('.chat-bubble');
    if (bubble && bubble.hasAttribute('data-msg-index')) {
      index = parseInt(bubble.getAttribute('data-msg-index') || '-1');
    }

    let x = e.clientX;
    let y = e.clientY - 40;

    try {
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        x = rect.left + (rect.width / 2);
        y = rect.top - 10;
      }
    } catch { /* ignore */ }

    setSelectionTooltip({ x, y, text, msgIndex: index });
  }, []);

  const applyHighlight = useCallback(() => {
    if (!selectionTooltip) return;
    const { msgIndex, text } = selectionTooltip;
    
    if (msgIndex === -1) {
      showToast("Cannot mark: Context lost");
      return;
    }

    const msg = chatHistory[msgIndex];
    if (!msg) return;

    if (msg.text.includes(`==${text}==`)) {
      setSelectionTooltip(null);
      window.getSelection()?.removeAllRanges();
      return;
    }

    // 注意：这里需要通过 addMessage 或其他方式更新消息
    // 由于 useAIChat 不支持直接修改消息，这里暂时保留原逻辑
    setSelectionTooltip(null);
    window.getSelection()?.removeAllRanges();
  }, [selectionTooltip, chatHistory, showToast]);

  // ========== 渲染 ==========

  return (
    <AnimatePresence>
      {isAIGenOpen && (
        <motion.div
          className="modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={is1999 ? { zIndex: 2000 } : undefined}
        >
          {/* 选择菜单 Portal */}
          {selectionTooltip && createPortal(
            <div
              className="selection-tooltip"
              style={{
                left: selectionTooltip.x,
                top: selectionTooltip.y,
                transform: 'translate(-50%, -100%)',
                zIndex: 2147483647,
                pointerEvents: 'auto',
                userSelect: 'none',
              }}
              onMouseDown={e => { e.stopPropagation(); e.preventDefault(); }}
              onClick={e => e.stopPropagation()}
            >
              <div
                className="btn"
                style={{ opacity: selectionTooltip.msgIndex === -1 ? 0.3 : 1 }}
                onClick={(e) => { e.stopPropagation(); applyHighlight(); }}
              >
                <Highlighter size={12} />
                <span style={{ fontSize: '9px', marginLeft: 4 }}>{t('ai_btn_mark')}</span>
              </div>
              <div
                className="btn"
                onClick={(e) => {
                  e.stopPropagation();
                  navigator.clipboard.writeText(selectionTooltip.text);
                  showToast(t('ai_toast_copied'));
                  setSelectionTooltip(null);
                  window.getSelection()?.removeAllRanges();
                }}
              >
                <Copy size={12} />
                <span style={{ fontSize: '9px', marginLeft: 4 }}>{t('ai_btn_copy')}</span>
              </div>
              <div
                className="btn"
                style={{ opacity: selectionTooltip.msgIndex === -1 ? 0.3 : 1 }}
                onClick={(e) => {
                  e.stopPropagation();
                  addToNotebook(selectionTooltip.text);
                  setSelectionTooltip(null);
                  window.getSelection()?.removeAllRanges();
                }}
              >
                <Plus size={12} />
                <span style={{ fontSize: '9px', marginLeft: 4 }}>{t('ai_btn_log')}</span>
              </div>
            </div>,
            document.body
          )}

          <motion.div
            className="modal-box ai-terminal-modal"
            onClick={e => e.stopPropagation()}
            initial={MODAL_ANIMATION.initial}
            animate={MODAL_ANIMATION.animate}
            exit={MODAL_ANIMATION.exit}
            transition={{ type: MODAL_ANIMATION.type, duration: MODAL_ANIMATION.duration }}
            style={{
              width: '900px',
              maxWidth: '95vw',
              height: '85vh',
              display: 'flex',
              flexDirection: 'column',
              zIndex: is1999 ? 2001 : undefined
            }}
          >
            {/* 预览模式 */}
            {showPreview && previewData ? (
              <PreviewPanel
                data={previewData}
                onDataChange={setPreviewData}
                onConfirm={handleConfirmGeneration}
                onBack={() => setShowPreview(false)}
                is1999Theme={is1999}
                t={t}
              />
            ) : (
              <>
                {/* 头部 */}
                <div className="modal-header" style={{ zIndex: 10, flexShrink: 0, padding: '10px 20px' }}>
                  <span style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Terminal size={18} />
                    {t('ai_term_title')}
                  </span>

                  {/* 标签页切换 */}
                  <div style={{ display: 'flex', background: 'rgba(0,0,0,0.1)', borderRadius: '4px', padding: '2px', marginLeft: '30px' }}>
                    <div
                      onClick={() => setActiveTab('chat')}
                      style={{
                        padding: '4px 12px',
                        fontSize: '12px',
                        fontWeight: '700',
                        background: activeTab === 'chat' ? 'var(--ef-accent-primary)' : 'transparent',
                        color: activeTab === 'chat' ? '#fff' : 'inherit',
                        borderRadius: '2px',
                        cursor: 'pointer',
                        display: 'flex',
                        gap: 5,
                        alignItems: 'center'
                      }}
                    >
                      <MessageSquare size={12} /> {t('ai_tab_chat')}
                    </div>
                    <div
                      onClick={() => setActiveTab('notes')}
                      style={{
                        padding: '4px 12px',
                        fontSize: '12px',
                        fontWeight: '700',
                        background: activeTab === 'notes' ? 'var(--ef-accent-primary)' : 'transparent',
                        color: activeTab === 'notes' ? '#fff' : 'inherit',
                        borderRadius: '2px',
                        cursor: 'pointer',
                        display: 'flex',
                        gap: 5,
                        alignItems: 'center'
                      }}
                    >
                      <FileText size={12} /> {t('ai_tab_notes')}
                    </div>
                  </div>

                  {/* Tag 开关 */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      marginLeft: '12px',
                      cursor: 'pointer',
                      opacity: useTagData ? 1 : 0.5
                    }}
                    onClick={() => setUseTagData(!useTagData)}
                  >
                    <div style={{
                      width: '26px',
                      height: '14px',
                      background: useTagData ? 'var(--ef-accent-primary)' : 'var(--ef-bg-deep)',
                      borderRadius: '10px',
                      position: 'relative',
                      transition: 'all 0.2s',
                      border: '1px solid var(--ef-border-light)'
                    }}>
                      <div style={{
                        width: '10px',
                        height: '10px',
                        background: '#fff',
                        borderRadius: '50%',
                        position: 'absolute',
                        top: '1px',
                        left: useTagData ? '13px' : '1px',
                        transition: 'all 0.2s'
                      }} />
                    </div>
                    <span style={{ fontSize: '10px', fontWeight: 'bold', opacity: 0.8 }}>TAGS</span>
                  </div>

                  {/* 角色选择 */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px' }}>
                    <Tag size={14} style={{ opacity: 0.65 }} />
                    <select
                      className="n-input"
                      style={{ padding: '6px 10px', background: 'var(--ef-bg-main)', border: '1px solid var(--ef-border-heavy)', borderRadius: '4px', fontSize: '12px' }}
                      value={rolePid}
                      onChange={(e) => setRolePid(e.target.value)}
                    >
                      <option value="">{config.lang === 'zh' ? '不使用角色上下文' : 'No role context'}</option>
                      {projects.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name}{p.id === curPid ? (config.lang === 'zh' ? '（当前）' : ' (current)') : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 右侧操作按钮 */}
                  <div style={{ display: 'flex', gap: '10px', marginLeft: 'auto' }}>
                    <div
                      style={{ cursor: 'pointer', opacity: 0.6, display: 'flex', alignItems: 'center', gap: '4px' }}
                      className="hover:opacity-100"
                      onClick={handleSummarizeAll}
                    >
                      <Sparkles size={14} />
                      <span style={{ fontSize: '10px', fontWeight: 'bold' }}>{t('ai_full_log')}</span>
                    </div>
                    <div style={{ width: '1px', background: 'var(--ef-border-light)', margin: '0 5px' }} />
                    <div style={{ cursor: 'pointer', opacity: 0.5 }} onClick={clearHistory}>
                      <Trash2 size={16} />
                    </div>
                    <div className="modal-close" onClick={() => setIsAIGenOpen(false)}>
                      <X size={18} />
                    </div>
                  </div>
                </div>

                {/* 主内容区域 */}
                <div
                  className="chat-container"
                  style={{
                    padding: 0,
                    position: 'relative',
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden'
                  }}
                >
                  {/* 聊天视图 */}
                  {activeTab === 'chat' && (
                    <div style={{ padding: '15px', flex: 1, overflowY: 'auto' }}>
                      {chatHistory.map((msg, i) => (
                        <div
                          key={msg.id || i}
                          data-msg-index={i}
                          className={`chat-bubble ${msg.role === 'user' ? 'user' : 'ai'}`}
                          onMouseUp={handleSelection}
                        >
                          <div style={{
                            fontSize: '9px',
                            fontWeight: 'bold',
                            marginBottom: '4px',
                            opacity: 0.7,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}>
                            {msg.role === 'user' ? <User size={10} /> : <Bot size={10} />}
                            {msg.role === 'user' ? t('ai_role_operator') : t('ai_role_core')}

                            <div style={{ marginLeft: 'auto', display: 'flex', gap: '10px' }}>
                              <div
                                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '2px', opacity: 0.6 }}
                                className="hover:opacity-100"
                                onClick={() => {
                                  navigator.clipboard.writeText(msg.text);
                                  showToast(t('toast_copy_clip'));
                                }}
                              >
                                <Copy size={10} />
                                <span style={{ fontSize: '8px' }}>{t('ai_btn_copy')}</span>
                              </div>
                              <div
                                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '2px', opacity: 0.6 }}
                                className="hover:opacity-100"
                                onClick={() => addToNotebook(msg.text)}
                              >
                                <Plus size={10} />
                                <span style={{ fontSize: '8px' }}>{t('ai_btn_log')}</span>
                              </div>
                              <div
                                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '2px', opacity: 0.6 }}
                                className="hover:opacity-100"
                                onClick={() => handleSmartSummarize(msg.text)}
                              >
                                {isSummarizing ? <Loader size={10} className="animate-spin" /> : <Sparkles size={10} />}
                                <span style={{ fontSize: '8px' }}>{t('ai_btn_ailog')}</span>
                              </div>
                            </div>
                          </div>
                          <div style={{ whiteSpace: 'pre-wrap' }}>
                            {renderHighlightedText(msg.text)}
                            {msg.image && (
                              <div style={{ marginTop: '10px', background: 'white', padding: '5px', borderRadius: '4px' }}>
                                <img src={msg.image} style={{ maxWidth: '100%', display: 'block' }} />
                              </div>
                            )}
                            {i === chatHistory.length - 1 && (
                              <span className="blinking-cursor">_</span>
                            )}
                          </div>
                        </div>
                      ))}
                      {isLoading && (
                        <div className="chat-bubble ai">
                          <Loader size={12} className="animate-spin" />
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>
                  )}

                  {/* 笔记视图 */}
                  {activeTab === 'notes' && (
                    <div style={{ padding: '0', height: '100%', display: 'flex', flexDirection: 'column' }}>
                      <textarea
                        className="n-input"
                        style={{
                          flex: 1,
                          resize: 'none',
                          border: 'none',
                          padding: '20px',
                          fontFamily: 'var(--font-code)',
                          fontSize: '13px',
                          lineHeight: '1.6',
                          background: 'transparent',
                          outline: 'none'
                        }}
                        value={noteContent}
                        onChange={(e) => setNoteContent(e.target.value)}
                        placeholder={t('ai_note_placeholder')}
                      />
                      <div style={{ padding: '10px', borderTop: '1px solid var(--ef-border-light)', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                        <div className="btn" onClick={() => downloadNotebook('md')}>
                          <Download size={14} style={{ marginRight: 5 }} /> {t('ai_export_md')}
                        </div>
                        <div className="btn" onClick={() => downloadNotebook('txt')}>
                          <Download size={14} style={{ marginRight: 5 }} /> {t('ai_export_txt')}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 已上传图片预览 */}
                {uploadedImg && !tempImg && activeTab === 'chat' && (
                  <div style={{ padding: '5px 15px', background: 'var(--ef-bg-deep)', borderTop: '1px solid var(--ef-border-light)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '30px', height: '30px', borderRadius: '4px', overflow: 'hidden', border: '1px solid #ccc' }}>
                      <img src={uploadedImg} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                    <span style={{ fontSize: '10px', opacity: 0.6 }}>{t('ai_visual_linked')}</span>
                    <div style={{ marginLeft: 'auto', cursor: 'pointer', fontSize: '14px' }} onClick={() => setUploadedImg(null)}>×</div>
                  </div>
                )}

                {/* 输入区域 */}
                {activeTab === 'chat' && (
                  <div className="ai-input-area" style={{
                    padding: '15px',
                    background: 'var(--ef-bg-panel)',
                    borderTop: '2px solid var(--ef-border-heavy)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}>
                    {/* 图片确认 UI */}
                    {tempImg ? (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '15px',
                          background: 'var(--ef-bg-deep)',
                          padding: '10px',
                          borderRadius: 'var(--geo-radius-sm)',
                          border: '1px solid var(--ef-accent-primary)'
                        }}
                      >
                        <div style={{ width: '60px', height: '60px', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--ef-border-light)', flexShrink: 0 }}>
                          <img src={tempImg} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                        <div style={{ flex: 1, fontSize: '11px', lineHeight: '1.4' }}>
                          <div style={{ fontWeight: '900', color: 'var(--ef-accent-primary)' }}>{t('ai_img_detected')}</div>
                          <div style={{ opacity: 0.7 }}>{t('ai_img_upload_prompt')}</div>
                        </div>
                        <div style={{ display: 'flex', gap: '5px' }}>
                          <div className="btn" style={{ borderColor: 'var(--ef-border-heavy)', width: '32px', padding: 0 }} onClick={discardUpload}>
                            <X size={16} />
                          </div>
                          <div className="btn" style={{ padding: '0 10px', fontSize: '10px' }} onClick={confirmUpload}>
                            <MessageSquare size={14} style={{ marginRight: 4 }} />
                            <span>{t('ai_btn_chat_link')}</span>
                          </div>
                          <div className="btn primary" style={{ padding: '0 8px', fontSize: '10px' }} onClick={() => handleAnalyzeTags('zh')}>
                            <Tag size={14} style={{ marginRight: 4 }} />
                            <span>{t('ai_btn_tags_cn')}</span>
                          </div>
                          <div className="btn primary" style={{ padding: '0 8px', fontSize: '10px' }} onClick={() => handleAnalyzeTags('en')}>
                            <Tag size={14} style={{ marginRight: 4 }} />
                            <span>{t('ai_btn_tags_en')}</span>
                          </div>
                        </div>
                      </motion.div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end' }}>
                          <div className="btn" style={{ padding: '0 10px', height: '40px' }} onClick={() => fileRef.current?.click()}>
                            <Camera size={16} />
                            <input type="file" ref={fileRef} accept="image/*" style={{ display: 'none' }} onChange={handleFileSelect} />
                          </div>

                          <textarea
                            className="n-input"
                            style={{
                              flex: 1,
                              resize: 'none',
                              height: 'auto',
                              minHeight: '40px',
                              maxHeight: '100px',
                              padding: '10px',
                              fontSize: '13px',
                              border: '1px solid var(--ef-border-heavy)',
                              borderRadius: '4px',
                              background: 'transparent',
                              color: 'var(--ef-text-primary)'
                            }}
                            placeholder={t('ai_gen_placeholder')}
                            value={promptText}
                            onChange={(e) => setPromptText(e.target.value)}
                            onKeyDown={handleKeyDown}
                            rows={1}
                          />

                          <div
                            className="btn"
                            style={{
                              padding: '0 10px',
                              height: '40px',
                              opacity: promptText ? 1 : 0.5,
                              cursor: promptText ? 'pointer' : 'not-allowed',
                              borderColor: promptText ? 'var(--ef-accent-primary)' : 'var(--ef-border-heavy)'
                            }}
                            onClick={handleSendMessage}
                          >
                            <Send size={16} color={promptText ? "var(--ef-accent-primary)" : "currentColor"} />
                          </div>
                        </div>

                        {/* 操作栏 */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px' }}>
                          {/* 会话管理 */}
                          <SessionList
                            sessions={savedSessions}
                            currentSessionId={currentSessionId}
                            hasChatHistory={chatHistory.length > 0}
                            onLoadSession={handleLoadSession}
                            onDeleteSession={handleDeleteSession}
                            onSaveSession={handleSaveSession}
                            onNewSession={handleNewSession}
                            is1999Theme={is1999}
                            t={t}
                          />

                          {/* 生成按钮 */}
                          <div
                            className={`btn primary ${chatHistory.length < 2 || isGenerating ? 'disabled' : ''}`}
                            style={{
                              opacity: chatHistory.length < 2 || isGenerating ? 0.5 : 1,
                              cursor: chatHistory.length < 2 || isGenerating ? 'not-allowed' : 'pointer',
                              padding: '8px 20px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px'
                            }}
                            onClick={handleFinalize}
                          >
                            {isGenerating ? <Loader size={14} className="animate-spin" /> : <Network size={14} />}
                            <span>{isGenerating ? t('ai_btn_process') : t('ai_btn_generate')}</span>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AIGenerateModal;
