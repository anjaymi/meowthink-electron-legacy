import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppProvider';
import { motion, AnimatePresence } from 'framer-motion';
import { Theme, AppMode } from '../types';
import { Bot, Flame, Settings2, Cpu, Check, Tag, Loader, Network, Eye, EyeOff, User, Image, Plus, Puzzle, Keyboard, Sparkles } from 'lucide-react';
import { DEFAULT_TAGS, CHARACTER_TAGS, SCENE_TAGS, getDefaultTagsByMode } from '../constants/i18n';
import { MODAL_ANIMATION } from '../constants/animations';
import { ExtensionsTab } from './settings/ExtensionsTab';
import { KeyboardShortcutsTab } from './settings/KeyboardShortcutsTab';
import { AIImageGenTab } from './settings/AIImageGenTab';
import { useExtensionsOptional } from '../context/ExtensionProvider';

// Tauri 环境检测 - 支持 Tauri 1.x 和 2.x
// 注意：打包后需要检测 tauri:// 协议，因为全局变量可能延迟注入
const isTauriEnv = (): boolean => {
  if (typeof window === 'undefined') return false;
  
  // 方法1: 检测 tauri:// 协议 (最可靠，打包后一定是这个协议)
  const isTauriProtocol = window.location.protocol === 'tauri:' || 
                          window.location.protocol === 'https:' && window.location.hostname === 'tauri.localhost';
  
  // 方法2: 检测全局变量
  const w = window as unknown as { 
    __TAURI__?: unknown;
    __TAURI_IPC__?: unknown;
    __TAURI_INTERNALS__?: unknown;
  };
  const hasTauriGlobal = !!(w.__TAURI__ || w.__TAURI_IPC__ || w.__TAURI_INTERNALS__);
  
  const result = isTauriProtocol || hasTauriGlobal;
  console.log('[isTauriEnv] protocol:', window.location.protocol, 'hostname:', window.location.hostname, 
              '__TAURI__:', !!w.__TAURI__, '__TAURI_INTERNALS__:', !!w.__TAURI_INTERNALS__, 'result:', result);
  return result;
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
      console.log('[SettingsModal] Tauri HTTP plugin loaded successfully');
      return tauriFetch;
    } catch (e) {
      console.warn('[SettingsModal] Tauri HTTP plugin not available:', e);
    }
  }
  return null;
};

const getHttpClient = async (): Promise<typeof fetch> => {
  const tauri = await initTauriFetch();
  return tauri || fetch;
};

export const SettingsModal: React.FC = () => {
    const { isSettingsOpen, setIsSettingsOpen, config, updateConfig, t, settingsTab } = useApp();
    const [activeTab, setActiveTab] = useState<'system'|'ai'|'tags'|'extensions'|'shortcuts'|'ai-image'>('system');
    
    // Check if AI Image Gen extension is enabled
    const extensionContext = useExtensionsOptional();
    const isAIImageGenEnabled = extensionContext?.extensions.some(
        ext => ext.id === 'meowthink.ai-image-gen' && ext.enabled
    ) ?? false;
    
    // Custom Tag State
    const [newTagKey, setNewTagKey] = useState('');
    const [newTagName, setNewTagName] = useState('');
    const [apiKeyDrafts, setApiKeyDrafts] = useState<string[]>([]);

    // NEW: Connection Testing State
    const [isTesting, setIsTesting] = useState(false);
    const [showKey, setShowKey] = useState(false);
    const [testResult, setTestResult] = useState<{success: boolean, msg: string} | null>(null);
    const [fetchedModels, setFetchedModels] = useState<string[]>([]);
    const [quotaInfo, setQuotaInfo] = useState<string | null>(null);

    const testConnection = async () => {
        setIsTesting(true);
        setTestResult(null);
        setFetchedModels([]);
        setQuotaInfo(null);

        // 获取适合当前环境的 HTTP 客户端
        const httpClient = await getHttpClient();

        try {
            const normalizeApiKey = (raw: string) => (raw || '').replace(/\s+/g, '').replace(/[^\x21-\x7E]/g, '');
            
            // 获取当前选中的 API 配置
            const idx = config.activeApiIndex || 0;
            const currentPoolEntry = config.apiPool?.[idx];
            
            // 使用当前配置卡片的独立配置
            const currentProvider = currentPoolEntry?.provider || config.provider || 'openai';
            const currentUrl = currentPoolEntry?.url || config.url || '';
            const currentModel = currentPoolEntry?.model || config.model || '';
            
            // 获取当前配置的 API Key
            let authKey = '';
            if (apiKeyDrafts.length > 0 && idx < apiKeyDrafts.length) {
                authKey = normalizeApiKey(apiKeyDrafts[idx]);
            }
            // Fallback to poolEntry key
            if (!authKey && currentPoolEntry?.key) {
                authKey = normalizeApiKey(currentPoolEntry.key);
            }
            // Fallback to config
            if (!authKey) {
                authKey = normalizeApiKey(config.key || '');
            }

            if (!authKey) throw new Error(t('toast_api_missing'));

            // 1. Determine Endpoint
            let endpoint = currentUrl.trim();
            let baseUrl = endpoint;

            // 检测是否在 Tauri 环境
            const isTauri = isTauriEnv();
            console.log('[SettingsModal] isTauri:', isTauri, 'currentProvider:', currentProvider, 'endpoint before:', endpoint);

            // Tauri 环境下的代理路径转换
            if (isTauri) {
                // 代理路径 → 原始 API 地址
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
                if (currentProvider === 'xiaomi' || endpoint.includes('api.xiaomimimo.com')) {
                    if (!endpoint) endpoint = '/api/xiaomi/v1/chat/completions';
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
                if (currentProvider === 'zhipu' || endpoint.includes('open.bigmodel.cn')) {
                    endpoint = endpoint.replace(/^https?:\/\/open\.bigmodel\.cn\/api\/paas\/v4/i, '/api/zhipu');
                    endpoint = endpoint.replace(/^https?:\/\/open\.bigmodel\.cn/i, '/api/zhipu');
                }
                if (currentProvider === 'volcano' || endpoint.includes('ark.cn-beijing.volces.com')) {
                    endpoint = endpoint.replace(/^https?:\/\/ark\.cn-beijing\.volces\.com\/api\/v3/i, '/api/volcano');
                    endpoint = endpoint.replace(/^https?:\/\/ark\.cn-beijing\.volces\.com/i, '/api/volcano');
                }
            }

            // 小米 MiMo 默认端点
            if (currentProvider === 'xiaomi' && !endpoint) {
                endpoint = isTauri ? 'https://api.xiaomimimo.com/v1/chat/completions' : '/api/xiaomi/v1/chat/completions';
            }

            console.log('[SettingsModal] endpoint after transform:', endpoint);

            if (currentProvider !== 'gemini' || config.useProxy) {
                if (!endpoint && currentProvider !== 'openai') throw new Error(t('err_no_endpoint'));
            }

            if (currentProvider === 'openai') {
                baseUrl = 'https://api.openai.com/v1';
            } else {
                baseUrl = endpoint;
                if (baseUrl.endsWith('/chat/completions')) {
                    baseUrl = baseUrl.replace('/chat/completions', '');
                } else if (baseUrl.endsWith('/')) {
                    baseUrl = baseUrl.slice(0, -1);
                }
            }

            const makeAuthHeaders = () => {
                const h: any = {};
                if (currentProvider === 'xiaomi') {
                    h['api-key'] = authKey;
                } else {
                    h['Authorization'] = `Bearer ${authKey}`;
                }
                return h;
            };

            // Extract Quota Helper
            const extractQuota = (headers: Headers) => {
                const remaining = headers.get('x-ratelimit-remaining-requests') || headers.get('x-ratelimit-remaining-tokens') || headers.get('x-quota-remaining');
                const limit = headers.get('x-ratelimit-limit-requests') || headers.get('x-quota-limit');
                if (remaining) {
                    setQuotaInfo(`${t('quota_remaining') || 'Remaining'}: ${remaining} ${limit ? '/ ' + limit : ''}`);
                }
            };

            // 2. GEMINI DIRECT (Google AI Studio) - Fetch Models & Quota
            if (currentProvider === 'gemini' && !config.useProxy) {
                let listSuccess = false;
                let modelCount = 0;

                // A. Try Listing Models
                try {
                    const geminiRes = await httpClient(`https://generativelanguage.googleapis.com/v1beta/models?key=${authKey}`);
                    if (geminiRes.ok) {
                        const data = await geminiRes.json();
                        if (data.models && Array.isArray(data.models)) {
                             const models = data.models
                                .filter((m: any) => m.supportedGenerationMethods && m.supportedGenerationMethods.includes("generateContent"))
                                .map((m: any) => m.name.replace('models/', ''))
                                .sort();
                             setFetchedModels(models);
                             modelCount = models.length;
                             listSuccess = true;
                        }
                    }
                } catch (e) {
                    console.log("Gemini model list failed", e);
                }

                // B. Try Dry Run (Generation) for Quota Headers
                try {
                     const dryRun = await httpClient(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${authKey}`, {
                         method: 'POST',
                         headers: { 'Content-Type': 'application/json' },
                         body: JSON.stringify({ contents: [{ parts: [{ text: "Hi" }] }] })
                     });
                     
                     extractQuota(dryRun.headers);
                     
                     if (dryRun.ok || listSuccess) {
                        const msg = listSuccess 
                            ? t('set_conn_success').replace('{count}', modelCount.toString())
                            : t('set_gemini_valid');
                        setTestResult({ success: true, msg });
                        setIsTesting(false);
                        return;
                     }
                } catch(e) {
                    console.log("Gemini dry run failed", e);
                }
                
                if (listSuccess) {
                    setTestResult({ success: true, msg: t('set_conn_success').replace('{count}', modelCount.toString()) });
                    setIsTesting(false);
                    return;
                }

                 // If all else fails
                 setTestResult({ success: true, msg: t('set_gemini_valid') });
                 setIsTesting(false);
                 return;
            }

            // 3. Try Fetching Models (Standard OpenAI /v1/models)
            if (currentProvider !== 'gemini' || config.useProxy) {
                try {
                    const res = await httpClient(`${baseUrl}/models`, {
                        method: 'GET',
                        headers: makeAuthHeaders()
                    });
                    
                    extractQuota(res.headers);

                    if (res.ok) {
                        const data = await res.json();
                        if (data.data && Array.isArray(data.data)) {
                            const modelIds = data.data.map((m: any) => m.id).sort();
                            setFetchedModels(modelIds);
                            setTestResult({ success: true, msg: t('set_conn_success').replace('{count}', modelIds.length.toString()) });
                            setIsTesting(false);
                            return;
                        }
                    }
                } catch (e) {
                    // Ignore model fetch error, try chat completion next
                    console.log("Model fetch failed, trying completion...", e);
                }
            }

            // 4. Fallback: Try a dry-run chat completion
            // This confirms the key works even if /models endpoint is blocked/unsupported
            let chatEndpoint = endpoint;
            if (chatEndpoint && !chatEndpoint.includes('/chat/completions')) {
                 if (chatEndpoint.endsWith('/')) chatEndpoint = chatEndpoint.slice(0, -1);
                 chatEndpoint += '/chat/completions';
            }

            const testBody = {
                model: currentModel || 'gpt-3.5-turbo',
                messages: [{ role: 'user', content: 'Hi' }],
                max_tokens: 1
            };

            const headers: any = { 'Content-Type': 'application/json', ...makeAuthHeaders() };

            const res = await httpClient(chatEndpoint, {
                method: 'POST',
                headers,
                body: JSON.stringify(testBody)
            });
            
            extractQuota(res.headers);

            if (!res.ok) {
                const errText = await res.text();
                throw new Error(`Error ${res.status}: ${errText}`);
            }

            setTestResult({ success: true, msg: t('set_conn_verified') });

        } catch (e: any) {
            let msg = e.message;
            if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('ERR_FAILED')) {
                msg += config.lang === 'zh' ? ' (可能是跨域/CORS问题，请尝试 OpenRouter 或使用本地代理)' : ' (Likely CORS issue, try OpenRouter or local proxy)';
            }
            setTestResult({ success: false, msg });
        } finally {
            setIsTesting(false);
        }
    };

    const addCustomTag = () => {
        if (!newTagKey || !newTagName) return;
        const key = newTagKey.toUpperCase().replace(/\s+/g, '_');
        const updatedTags = { ...config.customTags, [key]: newTagName };
        updateConfig({ customTags: updatedTags });
        setNewTagKey('');
        setNewTagName('');
    };

    const removeCustomTag = (key: string) => {
        const updatedTags = { ...config.customTags };
        delete updatedTags[key];
        updateConfig({ customTags: updatedTags });
    };

    const disableDefaultTag = (key: string) => {
        const prev = Array.isArray(config.disabledDefaultTags) ? config.disabledDefaultTags : [];
        if (prev.includes(key)) return;
        updateConfig({ disabledDefaultTags: [...prev, key] });
    };

    const enableDefaultTag = (key: string) => {
        const prev = Array.isArray(config.disabledDefaultTags) ? config.disabledDefaultTags : [];
        updateConfig({ disabledDefaultTags: prev.filter(k => k !== key) });
    };

    const commitApiKeyDrafts = (drafts: string[]) => {
        // 不再过滤空字符串，允许用户先填写其他字段再填 key
        if (drafts.length === 0) {
            updateConfig({ keys: [], key: '', apiPool: [], activeKeyIndex: 0, activeApiIndex: 0 });
            return;
        }
        const currentIndex = Number.isInteger(config.activeApiIndex)
            ? config.activeApiIndex
            : (Number.isInteger(config.activeKeyIndex) ? config.activeKeyIndex : 0);
        const nextActive = Math.min(Math.max(0, currentIndex), drafts.length - 1);
        // 保留现有的 name、model、provider、url 等字段
        const nextApiPool = drafts.map((k, i) => {
            const existing = config.apiPool && config.apiPool[i];
            return {
                key: (k || '').trim(),
                url: existing?.url || '',
                model: existing?.model || '',
                provider: existing?.provider || 'openai',
                name: existing?.name || ''
            };
        });
        // 只保存非空 key 到 keys 数组（兼容旧逻辑）
        const cleanedKeys = drafts.map(s => (s || '').trim()).filter(Boolean);
        updateConfig({
            apiPool: nextApiPool,
            activeApiIndex: nextActive,
            keys: cleanedKeys,
            key: cleanedKeys[0] || '',
            activeKeyIndex: nextActive
        });
    };

    // 添加新 API 配置的辅助函数
    const addNewApiConfig = () => {
        // 先确保 apiPool 与 apiKeyDrafts 长度一致
        const currentPool = [...(config.apiPool || [])];
        while (currentPool.length < apiKeyDrafts.length) {
            currentPool.push({ key: '', url: '', model: '', provider: 'openai', name: '' });
        }
        // 添加新条目
        const newPool = [...currentPool, {
            key: '',
            url: '',
            model: '',
            provider: 'openai' as const,
            name: ''
        }];
        const newDrafts = [...apiKeyDrafts, ''];
        const newIdx = newDrafts.length - 1;
        setApiKeyDrafts(newDrafts);
        updateConfig({ 
            apiPool: newPool, 
            activeApiIndex: newIdx, 
            activeKeyIndex: newIdx 
        });
    };

    // Sync internal tab state with global request when modal opens
    useEffect(() => {
        if (isSettingsOpen) {
            setActiveTab(settingsTab);
        }
    }, [isSettingsOpen, settingsTab]);

    useEffect(() => {
        if (!isSettingsOpen) return;
        // 从 apiPool 初始化，确保长度一致
        if (config.apiPool && config.apiPool.length > 0) {
            setApiKeyDrafts(config.apiPool.map(p => p.key || ''));
        } else if (config.keys && config.keys.length > 0) {
            setApiKeyDrafts(config.keys);
            // 同步创建 apiPool
            const newPool = config.keys.map(k => ({
                key: k,
                url: config.url || '',
                model: config.model || '',
                provider: config.provider || 'openai',
                name: ''
            }));
            updateConfig({ apiPool: newPool });
        } else if ((config.key || '').trim()) {
            setApiKeyDrafts([(config.key || '').trim()]);
            // 同步创建 apiPool
            updateConfig({ 
                apiPool: [{
                    key: (config.key || '').trim(),
                    url: config.url || '',
                    model: config.model || '',
                    provider: config.provider || 'openai',
                    name: ''
                }]
            });
        } else {
            setApiKeyDrafts([]);
        }
    }, [isSettingsOpen]);

    // 1999 Theme Contrast Fix - REMOVED (Moved to CSS)
    const is1999 = config.theme === '1999';
    const isZzz = config.theme === 'zzz';
    // const modalStyle = is1999 ? {
    //     background: '#141414',
    //     border: '2px solid #C8A050',
    //     color: '#E0E0E0'
    // } : {};
    const modalStyle = {};

    const themes: { id: Theme; name: string; colors: string[] }[] = [
        { id: 'lab', name: 'cmd_theme_lab', colors: ['#F2F2F5', '#FF4400'] },
        { id: 'ios', name: 'cmd_theme_ios', colors: ['#F2F2F7', '#007AFF'] },
        { id: 'zzz', name: 'cmd_theme_zzz', colors: ['#121212', '#C7EC25'] },
        { id: 'arknights', name: 'cmd_theme_arknights', colors: ['#141414', '#FFDE00'] },
        { id: '1999', name: 'cmd_theme_1999', colors: ['#1A262B', '#C8A050'] },
        { id: 'octopath', name: 'cmd_theme_octopath', colors: ['#2b221a', '#d4af37'] },
        { id: 'deathstranding', name: 'cmd_theme_ds', colors: ['#EBEBEB', '#333333'] },
        { id: 'splatoon', name: 'cmd_theme_splatoon', colors: ['#6045EA', '#D4FF00'] },
    ];

    const applyProviderPreset = (val: string) => {
        let updates: any = { provider: val, useProxy: false };
        if (val === 'gemini') {
            updates.model = 'gemini-1.5-flash'; 
            updates.url = ''; 
        } else if (val === 'openai') {
            updates.url = 'https://api.openai.com/v1/chat/completions';
            updates.model = 'gpt-4o';
        } else if (val === 'volcano') {
            updates.url = '/api/volcano/chat/completions';
            updates.model = 'doubao-1.5-pro-32k'; 
        } else if (val === 'zhipu') {
            updates.url = '/api/zhipu/chat/completions';
            updates.model = 'glm-4-flash';
        } else if (val === 'siliconflow') {
            updates.url = '/api/siliconflow/chat/completions';
            updates.model = 'deepseek-ai/DeepSeek-V3'; 
        } else if (val === 'openrouter') {
            updates.url = '/api/openrouter/chat/completions';
            updates.model = 'google/gemini-2.0-flash-exp:free';
        } else if (val === 'xiaomi') {
            updates.url = '/api/xiaomi/v1/chat/completions';
            updates.model = 'mimo-v2-flash';
        } else if (val === 'custom') {
            updates.url = '';
            updates.model = '';
        }
        updateConfig(updates);
    };

    return (
        <AnimatePresence>
        {isSettingsOpen && (
            <motion.div 
                className="modal-overlay" 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={is1999 ? { zIndex: 2000 } : undefined}
            >
                <motion.div 
                    className="modal-box wide" 
                    onClick={e => e.stopPropagation()}
                    initial={MODAL_ANIMATION.initial}
                    animate={MODAL_ANIMATION.animate}
                    exit={MODAL_ANIMATION.exit}
                    transition={{ type: MODAL_ANIMATION.type, duration: MODAL_ANIMATION.duration }}
                    style={is1999 ? { ...modalStyle, zIndex: 2001 } : modalStyle}
                >
                    {/* 1999 Styles removed - handled in CSS now */}
                    <div className="modal-header">
                        <span>{t('modal_config_title')}</span>
                        <div className="modal-close" onClick={() => setIsSettingsOpen(false)}>×</div>
                    </div>

                    {/* TOP TABS */}
                    <div className="tab-header">
                        <div className={`tab-item ${activeTab === 'system' ? 'active' : ''}`} onClick={() => setActiveTab('system')}>
                            <Settings2 size={16} style={{marginRight:5, verticalAlign:'text-bottom'}}/> 
                            {t('tab_system')}
                        </div>
                        <div className={`tab-item ${activeTab === 'ai' ? 'active' : ''}`} onClick={() => setActiveTab('ai')}>
                            <Cpu size={16} style={{marginRight:5, verticalAlign:'text-bottom'}}/> 
                            {t('tab_ai')}
                        </div>
                        <div className={`tab-item ${activeTab === 'tags' ? 'active' : ''}`} onClick={() => setActiveTab('tags')}>
                            <Tag size={16} style={{marginRight:5, verticalAlign:'text-bottom'}}/> 
                            {t('tab_tags')}
                        </div>
                        <div className={`tab-item ${activeTab === 'extensions' ? 'active' : ''}`} onClick={() => setActiveTab('extensions')}>
                            <Puzzle size={16} style={{marginRight:5, verticalAlign:'text-bottom'}}/> 
                            {config.lang === 'zh' ? '扩展' : 'Extensions'}
                        </div>
                        <div className={`tab-item ${activeTab === 'shortcuts' ? 'active' : ''}`} onClick={() => setActiveTab('shortcuts')}>
                            <Keyboard size={16} style={{marginRight:5, verticalAlign:'text-bottom'}}/> 
                            {config.lang === 'zh' ? '快捷键' : 'Shortcuts'}
                        </div>
                        {isAIImageGenEnabled && (
                            <div className={`tab-item ${activeTab === 'ai-image' ? 'active' : ''}`} onClick={() => setActiveTab('ai-image')}>
                                <Sparkles size={16} style={{marginRight:5, verticalAlign:'text-bottom'}}/> 
                                {config.lang === 'zh' ? 'AI 生图' : 'AI Image'}
                            </div>
                        )}
                    </div>

                    <div className="modal-content" style={{ paddingBottom: '80px' }}>
                        
                        {/* === SYSTEM TAB === */}
                        {activeTab === 'system' && (
                            <div className="animate-fade-in" style={{display:'flex', flexDirection:'column', gap:'10px'}}>
                                {/* Language */}
                                <div className="setting-row">
                                    <div>
                                        <div className="setting-label">{t('set_lang')}</div>
                                        <div className="setting-desc">{t('set_lang_desc')}</div>
                                    </div>
                                    <div className="toggle-group" style={{width: '100px'}}>
                                        <button 
                                            className={`toggle-btn ${config.lang === 'en' ? 'active' : ''}`} 
                                            onClick={() => updateConfig({ lang: 'en' })}
                                        >EN</button>
                                        <button 
                                            className={`toggle-btn ${config.lang === 'zh' ? 'active' : ''}`} 
                                            onClick={() => updateConfig({ lang: 'zh' })}
                                        >ZH</button>
                                    </div>
                                </div>

                                {/* Theme Grid */}
                                <div style={{padding:'15px 0'}}>
                                    <div className="setting-label" style={{marginBottom:'10px'}}>{t('set_theme')}</div>
                                    <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'8px'}}>
                                        {themes.map(th => (
                                            <div 
                                                key={th.id}
                                                onClick={() => updateConfig({ theme: th.id })}
                                                className="btn"
                                                style={{
                                                    justifyContent: 'flex-start',
                                                    background: config.theme === th.id ? 'var(--ef-bg-deep)' : 'transparent',
                                                    borderColor: config.theme === th.id ? 'var(--ef-accent-primary)' : 'var(--ef-border-light)',
                                                    opacity: config.theme === th.id ? 1 : 0.7
                                                }}
                                            >
                                                <div 
                                                    style={{ width: 12, height: 12, borderRadius: '50%', background: th.colors[0], border: `2px solid ${th.colors[1]}`, marginRight: 8 }}
                                                ></div>
                                                <span>{t(th.name)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Toolbar */}
                                <div className="setting-row">
                                    <div>
                                        <div className="setting-label">{t('set_toolbar')}</div>
                                        <div className="setting-desc">{t('set_toolbar_desc')}</div>
                                    </div>
                                    <label className="switch">
                                        <input 
                                            type="checkbox" 
                                            checked={config.enableTools}
                                            onChange={(e) => updateConfig({ enableTools: e.target.checked })}
                                        />
                                        <span className="slider"></span>
                                    </label>
                                </div>

                                {/* Collapse */}
                                <div className="setting-row">
                                    <div>
                                        <div className="setting-label">{t('set_collapse')}</div>
                                        <div className="setting-desc">{t('set_collapse_desc')}</div>
                                    </div>
                                    <label className="switch">
                                        <input 
                                            type="checkbox" 
                                            checked={config.enableCollapse}
                                            onChange={(e) => updateConfig({ enableCollapse: e.target.checked })}
                                        />
                                        <span className="slider"></span>
                                    </label>
                                </div>

                                {/* Simplify Text */}
                                <div className="setting-row">
                                    <div>
                                        <div className="setting-label">{t('set_simplify')}</div>
                                        <div className="setting-desc">{t('set_simplify_desc')}</div>
                                    </div>
                                    <label className="switch">
                                        <input 
                                            type="checkbox" 
                                            checked={!!config.simplifyText}
                                            onChange={(e) => updateConfig({ simplifyText: e.target.checked })}
                                        />
                                        <span className="slider"></span>
                                    </label>
                                </div>
                            </div>
                        )}

                        {/* === TAGS TAB === */}
                        {activeTab === 'tags' && (
                            <div className="animate-fade-in" style={{display:'flex', flexDirection:'column', gap:'20px'}}>
                                <div>
                                    <div className="setting-desc" style={{marginBottom:'15px'}}>{t('tag_desc')}</div>
                                    
                                    {/* 模式切换器 */}
                                    <div style={{
                                        display: 'flex',
                                        gap: '10px',
                                        marginBottom: '20px',
                                        padding: '12px',
                                        background: 'var(--ef-bg-deep)',
                                        borderRadius: '8px',
                                        border: '1px solid var(--ef-border-light)'
                                    }}>
                                        {/* 角色模式按钮 */}
                                        <div
                                            onClick={() => updateConfig({ mode: 'character' })}
                                            style={{
                                                flex: 1,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '8px',
                                                padding: '10px 16px',
                                                borderRadius: '6px',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s',
                                                background: config.mode === 'character' ? 'var(--ef-accent-primary)' : 'transparent',
                                                color: config.mode === 'character' ? '#000' : 'var(--ef-text-primary)',
                                                border: config.mode === 'character' ? 'none' : '1px solid var(--ef-border-light)',
                                                opacity: config.mode === 'character' ? 1 : 0.7
                                            }}
                                        >
                                            <User size={16} />
                                            <span style={{fontWeight: 700, fontSize: '12px'}}>
                                                {config.lang === 'zh' ? '角色模式' : 'CHARACTER'}
                                            </span>
                                        </div>
                                        
                                        {/* 场景模式按钮 */}
                                        <div
                                            onClick={() => updateConfig({ mode: 'scene' })}
                                            style={{
                                                flex: 1,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '8px',
                                                padding: '10px 16px',
                                                borderRadius: '6px',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s',
                                                background: config.mode === 'scene' ? 'var(--ef-accent-primary)' : 'transparent',
                                                color: config.mode === 'scene' ? '#000' : 'var(--ef-text-primary)',
                                                border: config.mode === 'scene' ? 'none' : '1px solid var(--ef-border-light)',
                                                opacity: config.mode === 'scene' ? 1 : 0.7
                                            }}
                                        >
                                            <Image size={16} />
                                            <span style={{fontWeight: 700, fontSize: '12px'}}>
                                                {config.lang === 'zh' ? '场景模式' : 'SCENE'}
                                            </span>
                                        </div>
                                    </div>
                                    
                                    {/* 模式说明 */}
                                    <div style={{
                                        fontSize: '11px',
                                        opacity: 0.6,
                                        marginBottom: '15px',
                                        padding: '8px 12px',
                                        background: 'var(--ef-bg-main)',
                                        borderRadius: '4px',
                                        borderLeft: '3px solid var(--ef-accent-primary)'
                                    }}>
                                        {config.mode === 'character' 
                                            ? (config.lang === 'zh' 
                                                ? '角色模式：适用于设计角色的外观、武器、阵营、性格等属性' 
                                                : 'Character Mode: Design character appearance, weapons, factions, personality traits')
                                            : (config.lang === 'zh' 
                                                ? '场景模式：适用于设计场景的镜头、光影、氛围、构图等元素' 
                                                : 'Scene Mode: Design camera angles, lighting, atmosphere, composition')
                                        }
                                    </div>
                                    
                                    {/* Default Tags - 根据模式动态显示 */}
                                    <div className="setting-label" style={{marginBottom:'10px', fontSize:'11px', opacity:0.6}}>{t('tag_section_default')}</div>
                                    <div style={{width:'100%', display:'flex', flexWrap:'wrap', gap:'6px', marginBottom:'20px'}}>
                                        {Object.entries(getDefaultTagsByMode(config.mode || 'character')).filter(([key]) => !(config.disabledDefaultTags || []).includes(key)).map(([key, val]) => (
                                            <div key={key} className="tag-pill" style={{
                                                display:'flex', alignItems:'center', gap:'5px', 
                                                padding:'4px 8px', background:'var(--ef-bg-deep)', 
                                                border:'1px solid var(--ef-border-light)', borderRadius:'4px',
                                                fontSize:'11px', fontFamily: 'var(--font-code)', opacity: 0.7
                                            }}>
                                                <span style={{fontWeight:800}}>{key}</span>
                                                <span style={{opacity:0.7, borderLeft:'1px solid #ffffff33', paddingLeft:'5px'}}>{val}</span>
                                                <div 
                                                    style={{cursor:'pointer', marginLeft:'5px', opacity:0.5, fontWeight:'bold'}}
                                                    onClick={() => disableDefaultTag(key)}
                                                >×</div>
                                            </div>
                                        ))}
                                    </div>

                                    {(config.disabledDefaultTags || []).length > 0 && (
                                        <div style={{marginTop:'-10px', marginBottom:'20px'}}>
                                            <div className="setting-label" style={{marginBottom:'10px', fontSize:'11px', opacity:0.6}}>
                                                {config.lang === 'zh' ? '已删除的默认标签（点击恢复）' : 'Deleted default tags (click to restore)'}
                                            </div>
                                            <div style={{width:'100%', display:'flex', flexWrap:'wrap', gap:'6px'}}>
                                                {Object.entries(getDefaultTagsByMode(config.mode || 'character')).filter(([key]) => (config.disabledDefaultTags || []).includes(key)).map(([key, val]) => (
                                                    <div
                                                        key={key}
                                                        className="tag-pill"
                                                        style={{
                                                            display:'flex', alignItems:'center', gap:'5px',
                                                            padding:'4px 8px', background:'var(--ef-bg-deep)',
                                                            border:'1px dashed var(--ef-border-light)', borderRadius:'4px',
                                                            fontSize:'11px', fontFamily: 'var(--font-code)', opacity: 0.55, cursor: 'pointer'
                                                        }}
                                                        onClick={() => enableDefaultTag(key)}
                                                    >
                                                        <span style={{fontWeight:800}}>{key}</span>
                                                        <span style={{opacity:0.7, borderLeft:'1px solid #ffffff33', paddingLeft:'5px'}}>{val}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Custom Tags */}
                                    <div className="setting-label" style={{marginBottom:'10px', fontSize:'11px', opacity:0.6}}>{t('tag_section_custom')}</div>
                                    
                                    {/* List */}
                                    <div style={{width:'100%', display:'flex', flexWrap:'wrap', gap:'6px', marginBottom:'15px'}}>
                                        {config.customTags && Object.keys(config.customTags).length > 0 ? (
                                            Object.entries(config.customTags).map(([key, val]) => (
                                                <div key={key} className="tag-pill" style={{
                                                    display:'flex', alignItems:'center', gap:'5px', 
                                                    padding:'4px 8px', background:'var(--ef-bg-deep)', 
                                                    border:'1px solid var(--ef-accent-primary)', borderRadius:'4px',
                                                    fontSize:'11px', fontFamily: 'var(--font-code)'
                                                }}>
                                                    <span style={{fontWeight:800, color: 'var(--ef-accent-primary)'}}>{key}</span>
                                                    <span style={{opacity:0.7, borderLeft:'1px solid #ffffff33', paddingLeft:'5px'}}>{val}</span>
                                                    <div 
                                                        style={{cursor:'pointer', marginLeft:'5px', opacity:0.5, fontWeight:'bold'}}
                                                        onClick={() => removeCustomTag(key)}
                                                    >×</div>
                                                </div>
                                            ))
                                        ) : (
                                            <div style={{fontSize:'12px', opacity:0.4, fontStyle:'italic', padding:'5px'}}>{t('set_no_tags')}</div>
                                        )}
                                    </div>

                                    {/* Add New */}
                                    <div style={{display:'flex', gap:'5px', width:'100%'}}>
                                        <input 
                                            className="n-input"
                                            style={{flex:1, padding:'8px', background:'var(--ef-bg-main)', border:'1px solid var(--ef-border-heavy)', borderRadius:'4px', fontSize:'12px', fontFamily:'var(--font-code)'}}
                                            placeholder={t('set_tag_key_ph')}
                                            value={newTagKey}
                                            onChange={e => setNewTagKey(e.target.value)}
                                        />
                                        <input 
                                            className="n-input"
                                            style={{flex:2, padding:'8px', background:'var(--ef-bg-main)', border:'1px solid var(--ef-border-heavy)', borderRadius:'4px', fontSize:'12px'}}
                                            placeholder={t('set_tag_name_ph')}
                                            value={newTagName}
                                            onChange={e => setNewTagName(e.target.value)}
                                        />
                                        <button 
                                            className="btn"
                                            style={{padding:'0 15px', background:'var(--ef-accent-primary)', color:'#000', border:'none', fontWeight: 800}}
                                            onClick={addCustomTag}
                                        >
                                            +
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* === AI TAB === */}
                        {activeTab === 'ai' && (
                             <div className="animate-fade-in" style={{display:'flex', flexDirection:'column', gap:'15px'}}>
                                {/* API 配置池 - 每个配置独立包含服务商、接口地址、Key、模型 */}
                                <div>
                                    <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10}}>
                                        <div className="setting-label" style={{marginBottom:0}}>
                                            {config.lang === 'zh' ? 'API 配置' : 'API Configurations'}
                                        </div>
                                        <div style={{display:'flex', alignItems:'center', gap:'12px'}}>
                                            {/* 翻页控制 */}
                                            {apiKeyDrafts.length > 1 && (
                                                <div style={{display:'flex', alignItems:'center', gap:'6px', fontSize:'11px'}}>
                                                    <div 
                                                        style={{
                                                            cursor: (config.activeApiIndex || 0) > 0 ? 'pointer' : 'not-allowed',
                                                            opacity: (config.activeApiIndex || 0) > 0 ? 0.8 : 0.3,
                                                            padding:'4px 8px',
                                                            background:'var(--ef-bg-main)',
                                                            borderRadius:'4px',
                                                            border:'1px solid var(--ef-border-light)'
                                                        }}
                                                        onClick={() => {
                                                            const current = config.activeApiIndex || 0;
                                                            if (current > 0) {
                                                                updateConfig({ activeApiIndex: current - 1, activeKeyIndex: current - 1 });
                                                            }
                                                        }}
                                                    >
                                                        ◀
                                                    </div>
                                                    <span style={{fontFamily:'var(--font-code)', fontWeight:'bold', minWidth:'50px', textAlign:'center'}}>
                                                        {(config.activeApiIndex || 0) + 1} / {apiKeyDrafts.length}
                                                    </span>
                                                    <div 
                                                        style={{
                                                            cursor: (config.activeApiIndex || 0) < apiKeyDrafts.length - 1 ? 'pointer' : 'not-allowed',
                                                            opacity: (config.activeApiIndex || 0) < apiKeyDrafts.length - 1 ? 0.8 : 0.3,
                                                            padding:'4px 8px',
                                                            background:'var(--ef-bg-main)',
                                                            borderRadius:'4px',
                                                            border:'1px solid var(--ef-border-light)'
                                                        }}
                                                        onClick={() => {
                                                            const current = config.activeApiIndex || 0;
                                                            if (current < apiKeyDrafts.length - 1) {
                                                                updateConfig({ activeApiIndex: current + 1, activeKeyIndex: current + 1 });
                                                            }
                                                        }}
                                                    >
                                                        ▶
                                                    </div>
                                                </div>
                                            )}
                                            <div 
                                                style={{cursor:'pointer', opacity:0.6, display:'flex', alignItems:'center', gap:'4px', fontSize:'11px'}}
                                                onClick={() => setShowKey(!showKey)}
                                            >
                                                {showKey ? <EyeOff size={12}/> : <Eye size={12}/>}
                                                {showKey ? 'Hide' : 'Show'}
                                            </div>
                                        </div>
                                    </div>
                                    
                                    {/* 只显示当前选中的配置卡片 */}
                                    <div style={{display:'flex', flexDirection:'column', gap:'12px'}}>
                                        {apiKeyDrafts.length > 0 ? (
                                            (() => {
                                                const idx = config.activeApiIndex || 0;
                                                const val = apiKeyDrafts[idx] || '';
                                                // 确保 poolEntry 始终有完整结构，即使 apiPool[idx] 不存在
                                                const rawPoolEntry = config.apiPool?.[idx];
                                                const poolEntry = {
                                                    key: rawPoolEntry?.key || val,
                                                    url: rawPoolEntry?.url || '',
                                                    model: rawPoolEntry?.model || '',
                                                    provider: rawPoolEntry?.provider || 'openai',
                                                    name: rawPoolEntry?.name || ''
                                                };
                                                const entryProvider = poolEntry.provider || 'openai';
                                                
                                                // 辅助函数：确保 apiPool 有足够长度且当前索引有完整结构
                                                const ensurePoolEntry = () => {
                                                    const pool = [...(config.apiPool || [])];
                                                    // 确保数组长度足够
                                                    while (pool.length <= idx) {
                                                        pool.push({ key: '', url: '', model: '', provider: 'openai', name: '' });
                                                    }
                                                    // 确保当前条目有完整结构
                                                    if (!pool[idx]) {
                                                        pool[idx] = { key: val, url: '', model: '', provider: 'openai', name: '' };
                                                    }
                                                    return pool;
                                                };
                                                return (
                                                    <div 
                                                        key={`${idx}-${apiKeyDrafts.length}`}
                                                        className="ai-settings-card"
                                                        style={{
                                                            padding: '14px',
                                                            background: (is1999 || isZzz) ? '#1a1a1a' : 'var(--ef-bg-deep)',
                                                            border: '2px solid var(--ef-accent-primary)',
                                                            borderRadius: '8px',
                                                            position: 'relative',
                                                            boxSizing: 'border-box',
                                                            width: '100%',
                                                            overflow: 'hidden'
                                                        }}
                                                    >
                                                        {/* 配置序号和删除按钮 */}
                                                        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'12px', flexWrap:'nowrap', gap:'8px'}}>
                                                            <div style={{display:'flex', alignItems:'center', gap:'8px', flex:'1', minWidth:0}}>
                                                                <span style={{
                                                                    fontSize:'10px', 
                                                                    fontWeight:'bold', 
                                                                    padding:'2px 8px', 
                                                                    background: 'var(--ef-accent-primary)',
                                                                    color: '#000',
                                                                    borderRadius:'4px',
                                                                    flexShrink: 0
                                                                }}>
                                                                    #{idx + 1}
                                                                </span>
                                                                <span style={{fontSize:'10px', opacity:0.7, color:'var(--ef-accent-primary)', flexShrink: 0}}>
                                                                    {config.lang === 'zh' ? '● 当前使用' : '● Active'}
                                                                </span>
                                                            </div>
                                                            <div style={{display:'flex', alignItems:'center', gap:'4px', flexShrink: 0}}>
                                                                {/* 添加新配置按钮 */}
                                                                <div
                                                                    style={{
                                                                        cursor:'pointer', 
                                                                        padding:'4px 8px',
                                                                        background:'var(--ef-accent-primary)',
                                                                        color:'#000',
                                                                        borderRadius:'4px',
                                                                        fontSize:'11px',
                                                                        fontWeight:'bold',
                                                                        display:'flex',
                                                                        alignItems:'center',
                                                                        gap:'4px'
                                                                    }}
                                                                    onClick={addNewApiConfig}
                                                                    title={config.lang === 'zh' ? '添加新配置' : 'Add new config'}
                                                                >
                                                                    <Plus size={12}/>
                                                                </div>
                                                                {/* 删除按钮 */}
                                                                <div
                                                                    style={{
                                                                        cursor: apiKeyDrafts.length > 1 ? 'pointer' : 'not-allowed', 
                                                                        opacity: apiKeyDrafts.length > 1 ? 0.6 : 0.3, 
                                                                        fontWeight:900, 
                                                                        padding:'4px 8px',
                                                                        background:'var(--ef-bg-main)',
                                                                        borderRadius:'4px',
                                                                        border:'1px solid var(--ef-border-light)'
                                                                    }}
                                                                    onClick={() => {
                                                                        if (apiKeyDrafts.length <= 1) return;
                                                                        const nextDrafts = apiKeyDrafts.filter((_, i) => i !== idx);
                                                                        const nextPool = (config.apiPool || []).filter((_, i) => i !== idx);
                                                                        setApiKeyDrafts(nextDrafts);
                                                                        // 调整当前索引
                                                                        const newIdx = Math.min(idx, nextDrafts.length - 1);
                                                                        updateConfig({ 
                                                                            apiPool: nextPool,
                                                                            activeApiIndex: newIdx, 
                                                                            activeKeyIndex: newIdx,
                                                                            keys: nextDrafts.filter(k => k.trim()),
                                                                            key: nextDrafts[0] || ''
                                                                        });
                                                                    }}
                                                                    title={config.lang === 'zh' ? '删除' : 'Remove'}
                                                                >
                                                                    ×
                                                                </div>
                                                            </div>
                                                        </div>
                                                        
                                                        {/* 显示名称 */}
                                                        <div style={{marginBottom:'10px'}}>
                                                            <div className="ai-config-label" style={{fontSize:'10px', marginBottom:'4px', color: (is1999 || isZzz) ? '#C7EC25' : 'var(--ef-text-secondary)', fontWeight:600}}>
                                                                {config.lang === 'zh' ? '配置名称' : 'Config Name'}
                                                            </div>
                                                            <input
                                                                className="n-input"
                                                                style={{
                                                                    width:'100%',
                                                                    padding:'8px 10px',
                                                                    background:'var(--ef-bg-main)',
                                                                    border:'1px solid var(--ef-border-light)',
                                                                    borderRadius:'4px',
                                                                    fontSize:'12px',
                                                                    fontWeight:'bold',
                                                                    boxSizing:'border-box'
                                                                }}
                                                                value={poolEntry.name || ''}
                                                                placeholder={config.lang === 'zh' ? '如：GPT-4o、Gemini Flash' : 'e.g., GPT-4o, Gemini Flash'}
                                                                onChange={(e) => {
                                                                    const newPool = ensurePoolEntry();
                                                                    newPool[idx] = { ...newPool[idx], name: e.target.value };
                                                                    updateConfig({ apiPool: newPool });
                                                                }}
                                                            />
                                                        </div>

                                                        {/* 服务商选择 */}
                                                        <div style={{marginBottom:'10px'}}>
                                                            <div className="ai-config-label" style={{fontSize:'10px', marginBottom:'4px', color: (is1999 || isZzz) ? '#C7EC25' : 'var(--ef-text-secondary)', fontWeight:600}}>
                                                                {config.lang === 'zh' ? '服务商' : 'Provider'}
                                                            </div>
                                                            <select 
                                                                className="n-input"
                                                                style={{
                                                                    width:'100%', 
                                                                    padding:'8px 10px', 
                                                                    background:'var(--ef-bg-main)', 
                                                                    border:'1px solid var(--ef-border-light)', 
                                                                    borderRadius:'4px',
                                                                    fontSize:'11px',
                                                                    boxSizing:'border-box'
                                                                }}
                                                                value={entryProvider}
                                                                onChange={e => {
                                                                    const newPool = ensurePoolEntry();
                                                                    const prov = e.target.value as any;
                                                                    // 根据服务商预设 URL 和模型
                                                                    let presetUrl = '';
                                                                    let presetModel = '';
                                                                    if (prov === 'openai') {
                                                                        presetUrl = 'https://api.openai.com/v1/chat/completions';
                                                                        presetModel = 'gpt-4o';
                                                                    } else if (prov === 'gemini') {
                                                                        presetUrl = '';
                                                                        presetModel = 'gemini-1.5-flash';
                                                                    } else if (prov === 'volcano') {
                                                                        presetUrl = '/api/volcano/chat/completions';
                                                                        presetModel = 'doubao-1.5-pro-32k';
                                                                    } else if (prov === 'zhipu') {
                                                                        presetUrl = '/api/zhipu/chat/completions';
                                                                        presetModel = 'glm-4-flash';
                                                                    } else if (prov === 'siliconflow') {
                                                                        presetUrl = '/api/siliconflow/chat/completions';
                                                                        presetModel = 'deepseek-ai/DeepSeek-V3';
                                                                    } else if (prov === 'openrouter') {
                                                                        presetUrl = '/api/openrouter/chat/completions';
                                                                        presetModel = 'google/gemini-2.0-flash-exp:free';
                                                                    } else if (prov === 'xiaomi') {
                                                                        presetUrl = '/api/xiaomi/v1/chat/completions';
                                                                        presetModel = 'mimo-v2-flash';
                                                                    } else if (prov === 'custom') {
                                                                        presetUrl = '';
                                                                        presetModel = '';
                                                                    }
                                                                    newPool[idx] = { ...newPool[idx], provider: prov, url: presetUrl, model: presetModel };
                                                                    updateConfig({ apiPool: newPool });
                                                                }}
                                                            >
                                                                <option value="openai">OpenAI (官方 / 中转)</option>
                                                                <option value="gemini">Google Gemini (直连)</option>
                                                                <option value="volcano">火山引擎 (豆包)</option>
                                                                <option value="zhipu">智谱 AI (ChatGLM)</option>
                                                                <option value="siliconflow">硅基流动 (SiliconFlow)</option>
                                                                <option value="openrouter">OpenRouter</option>
                                                                <option value="xiaomi">小米 MiMo (官方)</option>
                                                                <option value="custom">自定义 (OpenAI 兼容)</option>
                                                            </select>
                                                        </div>

                                                        {/* 接口地址 - Gemini 直连时不显示 */}
                                                        {entryProvider !== 'gemini' && (
                                                            <div style={{marginBottom:'10px'}}>
                                                                <div className="ai-config-label" style={{fontSize:'10px', marginBottom:'4px', color: (is1999 || isZzz) ? '#C7EC25' : 'var(--ef-text-secondary)', fontWeight:600}}>
                                                                    {config.lang === 'zh' ? '接口地址' : 'API Endpoint'}
                                                                </div>
                                                                <input
                                                                    className="n-input"
                                                                    style={{
                                                                        width:'100%',
                                                                        padding:'8px 10px',
                                                                        background:'var(--ef-bg-main)',
                                                                        border:'1px solid var(--ef-border-light)',
                                                                        borderRadius:'4px',
                                                                        fontFamily:'var(--font-code)',
                                                                        fontSize:'10px',
                                                                        boxSizing:'border-box'
                                                                    }}
                                                                    value={poolEntry.url || ''}
                                                                    placeholder="https://api.example.com/v1/chat/completions"
                                                                    onChange={(e) => {
                                                                        const newPool = ensurePoolEntry();
                                                                        newPool[idx] = { ...newPool[idx], url: e.target.value };
                                                                        updateConfig({ apiPool: newPool });
                                                                    }}
                                                                />
                                                            </div>
                                                        )}
                                                        
                                                        {/* API Key */}
                                                        <div style={{marginBottom:'10px'}}>
                                                            <div className="ai-config-label" style={{fontSize:'10px', marginBottom:'4px', color: (is1999 || isZzz) ? '#C7EC25' : 'var(--ef-text-secondary)', fontWeight:600}}>API Key</div>
                                                            <div style={{display:'flex', gap:'6px', alignItems:'center'}}>
                                                                <input
                                                                    type={showKey ? "text" : "password"}
                                                                    className="n-input"
                                                                    style={{
                                                                        flex: 1,
                                                                        padding:'8px 10px',
                                                                        background:'var(--ef-bg-main)',
                                                                        border:'1px solid var(--ef-border-light)',
                                                                        borderRadius:'4px',
                                                                        fontFamily:'var(--font-code)',
                                                                        fontSize:'11px',
                                                                        boxSizing:'border-box'
                                                                    }}
                                                                    value={val}
                                                                    placeholder="sk-..."
                                                                    onChange={(e) => {
                                                                        const next = [...apiKeyDrafts];
                                                                        next[idx] = e.target.value;
                                                                        setApiKeyDrafts(next);
                                                                        // 同时更新 apiPool 中的 key
                                                                        const newPool = ensurePoolEntry();
                                                                        newPool[idx] = { ...newPool[idx], key: e.target.value };
                                                                        updateConfig({ apiPool: newPool });
                                                                    }}
                                                                />
                                                                <div
                                                                    style={{
                                                                        padding:'8px 10px',
                                                                        background:'var(--ef-bg-main)',
                                                                        border:'1px solid var(--ef-border-light)',
                                                                        borderRadius:'4px',
                                                                        cursor:'pointer',
                                                                        display:'flex',
                                                                        alignItems:'center',
                                                                        justifyContent:'center'
                                                                    }}
                                                                    onClick={() => setShowKey(!showKey)}
                                                                    title={showKey ? 'Hide' : 'Show'}
                                                                >
                                                                    {showKey ? <EyeOff size={14} color={(is1999 || isZzz) ? '#C7EC25' : 'var(--ef-text-secondary)'}/> : <Eye size={14} color={(is1999 || isZzz) ? '#C7EC25' : 'var(--ef-text-secondary)'}/>}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        
                                                        {/* 模型名称 - 支持下拉选择和手动输入 */}
                                                        <div style={{marginBottom:'10px'}}>
                                                            <div className="ai-config-label" style={{fontSize:'10px', marginBottom:'4px', color: (is1999 || isZzz) ? '#C7EC25' : 'var(--ef-text-secondary)', fontWeight:600}}>
                                                                {config.lang === 'zh' ? '模型名称' : 'Model Name'}
                                                            </div>
                                                            <div style={{display:'flex', gap:'6px', alignItems:'center'}}>
                                                                <input
                                                                    className="n-input"
                                                                    list={`model-list-${idx}`}
                                                                    style={{
                                                                        flex: 1,
                                                                        padding:'8px 10px',
                                                                        background:'var(--ef-bg-main)',
                                                                        border:'1px solid var(--ef-border-light)',
                                                                        borderRadius:'4px',
                                                                        fontFamily:'var(--font-code)',
                                                                        fontSize:'11px',
                                                                        boxSizing:'border-box'
                                                                    }}
                                                                    value={poolEntry.model || ''}
                                                                    placeholder={config.lang === 'zh' ? '如：gpt-4o, gemini-1.5-flash' : 'e.g., gpt-4o, gemini-1.5-flash'}
                                                                    onChange={(e) => {
                                                                        const newPool = ensurePoolEntry();
                                                                        newPool[idx] = { ...newPool[idx], model: e.target.value };
                                                                        updateConfig({ apiPool: newPool });
                                                                    }}
                                                                />
                                                                {/* 下拉选择按钮 - 仅在有检测到模型时显示 */}
                                                                {fetchedModels.length > 0 && (
                                                                    <select
                                                                        className="n-input"
                                                                        style={{
                                                                            width:'auto',
                                                                            padding:'8px 10px',
                                                                            background:'var(--ef-bg-main)',
                                                                            border:'1px solid var(--ef-border-light)',
                                                                            borderRadius:'4px',
                                                                            fontSize:'11px',
                                                                            cursor:'pointer'
                                                                        }}
                                                                        value=""
                                                                        onChange={(e) => {
                                                                            if (e.target.value) {
                                                                                const newPool = ensurePoolEntry();
                                                                                newPool[idx] = { ...newPool[idx], model: e.target.value };
                                                                                updateConfig({ apiPool: newPool });
                                                                            }
                                                                        }}
                                                                    >
                                                                        <option value="">{config.lang === 'zh' ? '选择模型' : 'Select'}</option>
                                                                        {fetchedModels.map(m => (
                                                                            <option key={m} value={m}>{m}</option>
                                                                        ))}
                                                                    </select>
                                                                )}
                                                                {/* datalist 用于输入时自动补全 */}
                                                                <datalist id={`model-list-${idx}`}>
                                                                    {fetchedModels.map(m => (
                                                                        <option key={m} value={m} />
                                                                    ))}
                                                                </datalist>
                                                            </div>
                                                        </div>
                                                        
                                                        {/* 设为当前使用 - 移除，因为当前显示的就是活跃配置 */}
                                                    </div>
                                                );
                                            })()
                                        ) : (
                                            <div style={{fontSize:'12px', opacity:0.5, fontFamily:'var(--font-code)', padding:'30px', textAlign:'center', background:'var(--ef-bg-deep)', borderRadius:'8px'}}>
                                                {config.lang === 'zh' ? '未配置 API，点击下方按钮添加' : 'No API configured, click below to add'}
                                            </div>
                                        )}
                                    </div>

                                    {/* 添加按钮 - 仅在没有配置时显示 */}
                                    {apiKeyDrafts.length === 0 && (
                                        <button
                                            className="btn"
                                            style={{
                                                marginTop:'12px',
                                                padding:'12px 16px', 
                                                background:'var(--ef-accent-primary)', 
                                                color:'#000', 
                                                border:'none', 
                                                fontWeight: 700,
                                                borderRadius:'6px',
                                                display:'flex',
                                                alignItems:'center',
                                                justifyContent:'center',
                                                gap:'6px',
                                                width:'100%'
                                            }}
                                            onClick={addNewApiConfig}
                                        >
                                            <Plus size={14}/>
                                            {config.lang === 'zh' ? '添加 API 配置' : 'Add API Config'}
                                        </button>
                                    )}
                                    
                                    <div style={{fontSize:'11px', opacity:0.5, textAlign:'center', marginTop:'8px'}}>
                                        {config.lang === 'zh' 
                                            ? '可添加多个不同服务商的 API，在灵感终端中快速切换' 
                                            : 'Add multiple APIs from different providers, switch quickly in Brainstorm Terminal'}
                                    </div>
                                </div>

                                {/* 连接测试区域 */}
                                <div style={{
                                    padding:'12px',
                                    background:'var(--ef-bg-deep)',
                                    borderRadius:'8px',
                                    border:'1px solid var(--ef-border-light)'
                                }}>
                                    <div style={{display:'flex', alignItems:'center', gap:'10px'}}>
                                        <button 
                                            className="btn"
                                            style={{
                                                padding:'8px 16px', 
                                                background: isTesting ? '#555' : 'var(--ef-accent-primary)', 
                                                color: isTesting ? '#fff' : '#000', border:'none', fontSize:'12px', opacity: isTesting ? 0.7 : 1,
                                                borderRadius:'4px'
                                            }}
                                            onClick={testConnection}
                                            disabled={isTesting}
                                        >
                                            {isTesting ? <Loader className="spin" size={12}/> : <Network size={12} style={{marginRight:5}}/>}
                                            {t('ai_btn_detect')}
                                        </button>
                                        
                                        {testResult && (
                                            <div style={{
                                                fontSize:'11px', 
                                                color: testResult.success ? '#4CAF50' : '#FF5252',
                                                fontFamily: 'var(--font-code)',
                                                display: 'flex', alignItems: 'center', gap: '5px'
                                            }}>
                                                {testResult.success ? <Check size={12}/> : <Settings2 size={12}/>}
                                                {testResult.msg}
                                            </div>
                                        )}
                                    </div>
                                    
                                    {quotaInfo && (
                                        <div style={{
                                            marginTop: '8px',
                                            fontSize: '11px', 
                                            color: 'var(--ef-accent-primary)',
                                            fontFamily: 'var(--font-code)',
                                            opacity: 0.8
                                        }}>
                                            {quotaInfo}
                                        </div>
                                    )}
                                </div>
                             </div>
                        )}

                        {/* === EXTENSIONS TAB === */}
                        {activeTab === 'extensions' && (
                            <ExtensionsTab lang={config.lang} />
                        )}

                        {/* === SHORTCUTS TAB === */}
                        {activeTab === 'shortcuts' && (
                            <KeyboardShortcutsTab lang={config.lang} />
                        )}

                        {/* === AI IMAGE GEN TAB === */}
                        {activeTab === 'ai-image' && isAIImageGenEnabled && (
                            <AIImageGenTab lang={config.lang} />
                        )}
                    </div>
                    
                    <div 
                        className="btn primary"
                        style={{
                            position: 'absolute',
                            bottom: '20px',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            width: '50%',
                            height: '40px',
                            justifyContent: 'center', 
                            fontSize: '14px', fontWeight: 800, letterSpacing: '1px',
                            zIndex: 10
                        }}
                        onClick={() => setIsSettingsOpen(false)}
                    >
                        <Check size={18} strokeWidth={3} style={{marginRight: '8px'}} />
                        {t('ai_btn_save')}
                    </div>
                </motion.div>
            </motion.div>
        )}
        </AnimatePresence>
    );
}
