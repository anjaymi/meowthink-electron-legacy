/**
 * AI Image Generation Settings Tab
 * 外置插件 AI 生图的设置页面 - 支持多模型管理
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Sparkles, 
  Eye, 
  EyeOff, 
  Check, 
  AlertCircle,
  Trash2,
  Image,
  Loader,
  Zap,
  Plus
} from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

interface ImageModelConfig {
  id: string;
  name: string;
  provider: 'gemini' | 'siliconflow' | 'openrouter' | 'volcano' | 'custom';
  model: string;
  apiKey: string;
  endpoint: string;
}

interface GeneratedImage {
  url: string;
  prompt: string;
  timestamp: number;
}

// ============================================================================
// Constants
// ============================================================================

const STORAGE_KEY = 'meowthink_ext_meowthink.ai-image-gen';
const MODELS_KEY = 'ai_image_gen_models';

const DEFAULT_CONFIG: ImageModelConfig = {
  id: 'default',
  name: 'Default',
  provider: 'siliconflow',
  model: 'black-forest-labs/FLUX.1-schnell',
  apiKey: '',
  endpoint: 'https://api.siliconflow.cn/v1/images/generations',
};

const PROVIDER_OPTIONS = [
  { value: 'gemini', label: { en: 'Google Gemini', zh: 'Google Gemini' } },
  { value: 'siliconflow', label: { en: 'SiliconFlow', zh: '硅基流动' } },
  { value: 'openrouter', label: { en: 'OpenRouter', zh: 'OpenRouter' } },
  { value: 'volcano', label: { en: 'Volcano (Doubao)', zh: '火山引擎 (豆包)' } },
  { value: 'custom', label: { en: 'Custom', zh: '自定义' } },
];

const PROVIDER_PRESETS: Record<string, { model: string; endpoint: string; models?: string[] }> = {
  gemini: {
    model: 'gemini-2.0-flash-preview-image-generation',
    endpoint: '',
    // Common Gemini models that support image generation
    models: [
      'gemini-2.0-flash-preview-image-generation',
      'gemini-2.0-flash-exp',
      'gemini-1.5-pro',
      'gemini-1.5-flash',
      'imagen-3.0-generate-001',
    ],
  },
  siliconflow: {
    model: 'Qwen/Qwen2.5-VL-72B-Instruct',
    endpoint: 'https://api.siliconflow.cn/v1/images/generations',
    models: [
      'Qwen/Qwen2.5-VL-72B-Instruct',
      'Qwen/Qwen2-VL-72B-Instruct',
      'black-forest-labs/FLUX.1-schnell',
      'black-forest-labs/FLUX.1-dev',
      'stabilityai/stable-diffusion-3-medium',
      'Kwai-Kolors/Kolors',
    ],
  },
  openrouter: {
    model: 'black-forest-labs/flux-schnell',
    endpoint: 'https://openrouter.ai/api/v1/images/generations',
    models: [
      'black-forest-labs/flux-schnell',
      'black-forest-labs/flux-dev',
      'stability-ai/sdxl',
    ],
  },
  volcano: {
    model: 'doubao-seedream-3-0-t2i-250415',
    endpoint: 'https://ark.cn-beijing.volces.com/api/v3/images/generations',
    models: ['doubao-seedream-3-0-t2i-250415'],
  },
  custom: {
    model: '',
    endpoint: '',
  },
};

// ============================================================================
// Tauri Environment Detection
// ============================================================================

const isTauriEnv = (): boolean => {
  if (typeof window === 'undefined') return false;
  const isTauriProtocol = window.location.protocol === 'tauri:' || 
    (window.location.protocol === 'https:' && window.location.hostname === 'tauri.localhost');
  const w = window as unknown as { __TAURI__?: unknown; __TAURI_INTERNALS__?: unknown };
  return isTauriProtocol || !!(w.__TAURI__ || w.__TAURI_INTERNALS__);
};

const getHttpClient = async (): Promise<typeof fetch> => {
  console.log('[AIImageGenTab] Getting HTTP client, isTauri:', isTauriEnv());
  
  if (isTauriEnv()) {
    try {
      const w = window as unknown as { __TAURI__?: Record<string, unknown> };
      console.log('[AIImageGenTab] __TAURI__ available:', !!w.__TAURI__);
      
      if (w.__TAURI__?.http) {
        const httpModule = w.__TAURI__.http as { fetch: typeof fetch };
        console.log('[AIImageGenTab] Using Tauri HTTP fetch');
        return httpModule.fetch;
      } else {
        console.warn('[AIImageGenTab] __TAURI__.http not found, keys:', Object.keys(w.__TAURI__ || {}));
      }
    } catch (e) {
      console.warn('[AIImageGenTab] Tauri HTTP error:', e);
    }
  }
  
  console.log('[AIImageGenTab] Falling back to browser fetch');
  return fetch;
};

// ============================================================================
// Storage Helpers
// ============================================================================

function loadModels(): ImageModelConfig[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      const models = parsed[MODELS_KEY];
      if (models && models.length > 0) {
        return models;
      }
      // Migrate old config
      if (parsed.ai_image_gen_config) {
        const oldConfig = parsed.ai_image_gen_config;
        return [{
          ...DEFAULT_CONFIG,
          ...oldConfig,
          id: 'default',
          name: oldConfig.name || 'Default',
        }];
      }
    }
  } catch {}
  return [DEFAULT_CONFIG];
}

function saveModels(models: ImageModelConfig[]): void {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    const parsed = data ? JSON.parse(data) : {};
    parsed[MODELS_KEY] = models;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  } catch (e) {
    console.error('[AIImageGenTab] Failed to save models:', e);
  }
}

function loadHistory(): GeneratedImage[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      return parsed.ai_image_gen_history || [];
    }
  } catch {}
  return [];
}

function clearHistory(): void {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    const parsed = data ? JSON.parse(data) : {};
    parsed.ai_image_gen_history = [];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  } catch {}
}

// ============================================================================
// Component
// ============================================================================

interface AIImageGenTabProps {
  lang?: string;
}

export const AIImageGenTab: React.FC<AIImageGenTabProps> = ({ lang = 'zh' }) => {
  // Multi-model state
  const [models, setModels] = useState<ImageModelConfig[]>([DEFAULT_CONFIG]);
  const [selectedModelId, setSelectedModelId] = useState<string>('default');
  
  // Current editing config (derived from selected model)
  const [config, setConfig] = useState<ImageModelConfig>(DEFAULT_CONFIG);
  
  const [history, setHistory] = useState<GeneratedImage[]>([]);
  const [showApiKey, setShowApiKey] = useState(false);
  
  // Connection test state
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; msg: string } | null>(null);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);

  // Load config on mount
  useEffect(() => {
    const savedModels = loadModels();
    setModels(savedModels);
    if (savedModels.length > 0) {
      setConfig(savedModels[0]);
      setSelectedModelId(savedModels[0].id);
    }
    setHistory(loadHistory());
    
    // Load preset models for current provider
    const preset = PROVIDER_PRESETS[savedModels[0]?.provider || 'siliconflow'];
    if (preset?.models && preset.models.length > 0) {
      setFetchedModels(preset.models);
    }
  }, []);

  // Handle model selection
  const handleSelectModel = (modelId: string) => {
    const model = models.find(m => m.id === modelId);
    if (model) {
      setSelectedModelId(modelId);
      setConfig(model);
      setTestResult(null);
      const preset = PROVIDER_PRESETS[model.provider];
      if (preset?.models) {
        setFetchedModels(preset.models);
      }
    }
  };

  // Handle add new model
  const handleAddModel = () => {
    const newModel: ImageModelConfig = {
      ...DEFAULT_CONFIG,
      id: `model_${Date.now()}`,
      name: lang === 'zh' ? `模型 ${models.length + 1}` : `Model ${models.length + 1}`,
    };
    const newModels = [...models, newModel];
    setModels(newModels);
    saveModels(newModels);
    setSelectedModelId(newModel.id);
    setConfig(newModel);
  };

  // Handle delete model
  const handleDeleteModel = (modelId: string) => {
    if (models.length <= 1) return; // Keep at least one model
    const newModels = models.filter(m => m.id !== modelId);
    setModels(newModels);
    saveModels(newModels);
    if (selectedModelId === modelId && newModels.length > 0) {
      setSelectedModelId(newModels[0].id);
      setConfig(newModels[0]);
    }
  };

  // Handle provider change
  const handleProviderChange = (provider: ImageModelConfig['provider']) => {
    const preset = PROVIDER_PRESETS[provider];
    setConfig((prev: ImageModelConfig) => ({
      ...prev,
      provider,
      model: preset.model,
      endpoint: preset.endpoint,
    }));
    // Load preset models if available
    if (preset.models && preset.models.length > 0) {
      setFetchedModels(preset.models);
    } else {
      setFetchedModels([]);
    }
    // Clear test results when provider changes
    setTestResult(null);
  };

  // Auto-save when config changes (debounced)
  useEffect(() => {
    // Skip initial render
    if (!config.id) return;
    
    const timer = setTimeout(() => {
      const newModels = models.map(m => m.id === selectedModelId ? config : m);
      setModels(newModels);
      saveModels(newModels);
    }, 500);
    
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, selectedModelId, models]);

  // Handle clear history
  const handleClearHistory = () => {
    clearHistory();
    setHistory([]);
  };

  // Test connection and fetch models
  const testConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    setFetchedModels([]);

    console.log('[AIImageGenTab] Starting connection test...');
    console.log('[AIImageGenTab] Provider:', config.provider);
    console.log('[AIImageGenTab] API Key length:', config.apiKey?.length || 0);
    const httpClient = await getHttpClient();
    console.log('[AIImageGenTab] HTTP client obtained:', httpClient === fetch ? 'browser fetch' : 'tauri fetch');
    
    const isZh = lang === 'zh';

    try {
      if (!config.apiKey) {
        throw new Error(isZh ? '请先填写 API Key' : 'Please enter API Key first');
      }

      // Gemini provider - test with model list
      if (config.provider === 'gemini') {
        console.log('[AIImageGenTab] Testing Gemini connection...');
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${config.apiKey}`;
        
        try {
          const res = await httpClient(geminiUrl);
          
          if (!res.ok) {
            const errText = await res.text();
            throw new Error(`API Error ${res.status}: ${errText.slice(0, 200)}`);
          }
          
          const data = await res.json();
          console.log('[AIImageGenTab] Gemini models count:', data.models?.length);
          
          if (data.models && Array.isArray(data.models)) {
            // Filter models that support image generation
            // Look for models with generateContent + image output capability
            const imageModels = data.models
              .filter((m: { 
                name: string;
                supportedGenerationMethods?: string[];
                outputTokenLimit?: number;
              }) => {
                const name = m.name.replace('models/', '').toLowerCase();
                const supportsGenerate = m.supportedGenerationMethods?.includes('generateContent');
                
                // Include: imagen models, gemini with image-generation, gemini-2.x, gemini-exp
                // Also include gemini-1.5 pro/flash for vision tasks
                const isImageModel = 
                  name.includes('imagen') ||
                  name.includes('image-generation') ||
                  name.includes('gemini-2') ||
                  name.includes('gemini-exp') ||
                  // Gemini 1.5 Pro/Flash support vision
                  (name.includes('gemini-1.5') && (name.includes('pro') || name.includes('flash')));
                
                return supportsGenerate && isImageModel;
              })
              .map((m: { name: string }) => m.name.replace('models/', ''))
              .sort((a: string, b: string) => {
                // Sort: imagen first, then gemini-2, then others
                const aScore = a.includes('imagen') ? 0 : a.includes('gemini-2') ? 1 : 2;
                const bScore = b.includes('imagen') ? 0 : b.includes('gemini-2') ? 1 : 2;
                return aScore - bScore || a.localeCompare(b);
              });
            
            console.log('[AIImageGenTab] Gemini image models:', imageModels);
            
            if (imageModels.length > 0) {
              setFetchedModels(imageModels);
            } else {
              // Fallback: show common image generation models
              setFetchedModels([
                'gemini-2.0-flash-preview-image-generation',
                'gemini-2.0-flash-exp',
                'imagen-3.0-generate-001',
              ]);
            }
            
            setTestResult({
              success: true,
              msg: isZh 
                ? `连接成功！找到 ${imageModels.length || 3} 个可用模型`
                : `Connected! Found ${imageModels.length || 3} available models`
            });
            setIsTesting(false);
            return;
          }
          throw new Error(isZh ? '无法解析模型列表' : 'Cannot parse model list');
        } catch (e) {
          const errMsg = (e as Error).message;
          console.error('[AIImageGenTab] Gemini test error:', errMsg);
          throw new Error(errMsg);
        }
      }

      // SiliconFlow - fetch image models
      if (config.provider === 'siliconflow') {
        try {
          const res = await httpClient('https://api.siliconflow.cn/v1/models', {
            headers: { 'Authorization': `Bearer ${config.apiKey}` }
          });
          
          if (!res.ok) {
            const errText = await res.text();
            throw new Error(`API Error ${res.status}: ${errText}`);
          }
          
          const data = await res.json();
          console.log('[AIImageGenTab] SiliconFlow models response:', data);
          
          if (data.data && Array.isArray(data.data)) {
            const allModels = data.data.map((m: { id: string }) => m.id);
            console.log('[AIImageGenTab] All models:', allModels.length);
            
            // Filter image generation models
            const imageModels = allModels
              .filter((id: string) => {
                const lower = id.toLowerCase();
                return (
                  // Image generation models
                  lower.includes('flux') ||
                  lower.includes('stable-diffusion') ||
                  lower.includes('sdxl') ||
                  lower.includes('sd3') ||
                  lower.includes('imagen') ||
                  lower.includes('kolors') ||
                  lower.includes('playground') ||
                  lower.includes('dreamshaper') ||
                  lower.includes('realvis') ||
                  // Vision/multimodal models (can generate images)
                  lower.includes('qwen') && lower.includes('vl') ||
                  lower.includes('qwen2-vl') ||
                  lower.includes('qwen2.5-vl') ||
                  // Provider prefixes
                  lower.includes('black-forest') ||
                  lower.includes('stabilityai') ||
                  lower.includes('kwai')
                );
              })
              .sort((a: string, b: string) => {
                // Sort: Qwen VL first, then FLUX, then others
                const aLower = a.toLowerCase();
                const bLower = b.toLowerCase();
                const aScore = aLower.includes('qwen') ? 0 : aLower.includes('flux') ? 1 : 2;
                const bScore = bLower.includes('qwen') ? 0 : bLower.includes('flux') ? 1 : 2;
                return aScore - bScore || a.localeCompare(b);
              });
            
            console.log('[AIImageGenTab] Image models found:', imageModels);
            
            if (imageModels.length > 0) {
              setFetchedModels(imageModels);
              setTestResult({
                success: true,
                msg: isZh 
                  ? `连接成功！找到 ${imageModels.length} 个图像模型`
                  : `Connected! Found ${imageModels.length} image models`
              });
            } else {
              setTestResult({
                success: true,
                msg: isZh 
                  ? `连接成功！API Key 有效 (共 ${allModels.length} 个模型)`
                  : `Connected! API Key valid (${allModels.length} models total)`
              });
            }
            setIsTesting(false);
            return;
          }
          throw new Error(isZh ? '无法解析模型列表' : 'Cannot parse model list');
        } catch (e) {
          const errMsg = (e as Error).message;
          console.error('[AIImageGenTab] SiliconFlow error:', errMsg);
          throw new Error(errMsg);
        }
      }

      // OpenRouter - fetch models
      if (config.provider === 'openrouter') {
        try {
          const res = await httpClient('https://openrouter.ai/api/v1/models', {
            headers: { 'Authorization': `Bearer ${config.apiKey}` }
          });
          
          if (!res.ok) {
            const errText = await res.text();
            throw new Error(`API Error ${res.status}: ${errText.slice(0, 200)}`);
          }
          
          const data = await res.json();
          console.log('[AIImageGenTab] OpenRouter models count:', data.data?.length);
          
          if (data.data && Array.isArray(data.data)) {
            // Filter image generation models
            const imageModels = data.data
              .filter((m: { 
                id: string; 
                architecture?: { modality?: string };
                description?: string;
              }) => {
                const id = m.id.toLowerCase();
                const desc = (m.description || '').toLowerCase();
                
                return (
                  // Explicit image modality
                  m.architecture?.modality === 'image' ||
                  // Known image generation model names
                  id.includes('flux') ||
                  id.includes('stable-diffusion') ||
                  id.includes('sdxl') ||
                  id.includes('sd3') ||
                  id.includes('imagen') ||
                  id.includes('dall-e') ||
                  id.includes('midjourney') ||
                  // Vision/multimodal models
                  id.includes('vision') ||
                  (id.includes('gpt-4') && id.includes('vision')) ||
                  // Description hints
                  desc.includes('image generation') ||
                  desc.includes('text-to-image')
                );
              })
              .map((m: { id: string }) => m.id)
              .sort((a: string, b: string) => {
                // Sort: flux first, then stable-diffusion, then others
                const aLower = a.toLowerCase();
                const bLower = b.toLowerCase();
                const aScore = aLower.includes('flux') ? 0 : aLower.includes('stable') ? 1 : 2;
                const bScore = bLower.includes('flux') ? 0 : bLower.includes('stable') ? 1 : 2;
                return aScore - bScore || a.localeCompare(b);
              });
            
            console.log('[AIImageGenTab] OpenRouter image models:', imageModels);
            
            if (imageModels.length > 0) {
              setFetchedModels(imageModels);
              setTestResult({
                success: true,
                msg: isZh 
                  ? `连接成功！找到 ${imageModels.length} 个图像模型`
                  : `Connected! Found ${imageModels.length} image models`
              });
            } else {
              setTestResult({
                success: true,
                msg: isZh 
                  ? `连接成功！API Key 有效 (共 ${data.data.length} 个模型)`
                  : `Connected! API Key valid (${data.data.length} models total)`
              });
            }
            setIsTesting(false);
            return;
          }
          throw new Error(isZh ? '无法解析模型列表' : 'Cannot parse model list');
        } catch (e) {
          const errMsg = (e as Error).message;
          console.error('[AIImageGenTab] OpenRouter error:', errMsg);
          throw new Error(errMsg);
        }
      }

      // Volcano / Custom - verify endpoint and fetch models
      if (config.provider === 'volcano' || config.provider === 'custom') {
        if (!config.endpoint) {
          throw new Error(isZh ? '请填写 API 端点' : 'Please enter API endpoint');
        }
        
        try {
          // Try to fetch models list
          const baseUrl = config.endpoint.replace('/images/generations', '').replace('/chat/completions', '');
          const res = await httpClient(`${baseUrl}/models`, {
            headers: { 'Authorization': `Bearer ${config.apiKey}` }
          });
          
          if (res.ok) {
            const data = await res.json();
            console.log('[AIImageGenTab] Custom endpoint models:', data);
            
            if (data.data && Array.isArray(data.data)) {
              // Filter for image-related models if possible
              const allModels = data.data.map((m: { id: string }) => m.id);
              const imageModels = allModels.filter((id: string) => {
                const lower = id.toLowerCase();
                return (
                  lower.includes('image') ||
                  lower.includes('vision') ||
                  lower.includes('vl') ||
                  lower.includes('flux') ||
                  lower.includes('stable') ||
                  lower.includes('sdxl') ||
                  lower.includes('dall') ||
                  lower.includes('seedream') ||
                  lower.includes('doubao')
                );
              });
              
              // Use filtered list if found, otherwise show all
              const modelsToShow = imageModels.length > 0 ? imageModels : allModels;
              setFetchedModels(modelsToShow.sort());
              
              setTestResult({
                success: true,
                msg: isZh 
                  ? `连接成功！找到 ${modelsToShow.length} 个模型`
                  : `Connected! Found ${modelsToShow.length} models`
              });
              setIsTesting(false);
              return;
            }
          }
          
          // Models endpoint failed, try a simple health check
          const healthRes = await httpClient(config.endpoint, {
            method: 'POST',
            headers: { 
              'Authorization': `Bearer ${config.apiKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ model: config.model, prompt: 'test', n: 1 })
          });
          
          // Even 400 errors mean the endpoint is reachable
          if (healthRes.status < 500) {
            setTestResult({
              success: true,
              msg: isZh ? '端点可访问，请手动输入模型名称' : 'Endpoint reachable, please enter model name manually'
            });
            setIsTesting(false);
            return;
          }
          
          throw new Error(isZh ? '无法连接到端点' : 'Cannot connect to endpoint');
        } catch (e) {
          const errMsg = (e as Error).message;
          // If it's a network error, show helpful message
          if (errMsg.includes('fetch') || errMsg.includes('network')) {
            throw new Error(isZh ? '网络错误，请检查端点地址' : 'Network error, please check endpoint URL');
          }
          throw new Error(errMsg);
        }
      }

    } catch (e) {
      const error = e as Error;
      let msg = error.message || 'Unknown error';
      console.error('[AIImageGenTab] Test connection error:', error);
      console.error('[AIImageGenTab] Error name:', error.name);
      console.error('[AIImageGenTab] Error stack:', error.stack);
      
      // Handle different error types
      if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('fetch')) {
        msg += lang === 'zh' ? ' (可能是网络或跨域问题)' : ' (Network or CORS issue)';
      } else if (msg.includes('permission') || msg.includes('denied')) {
        msg += lang === 'zh' ? ' (Tauri HTTP 权限问题，请重启应用)' : ' (Tauri HTTP permission issue, please restart app)';
      } else if (!msg || msg === 'Unknown error') {
        msg = lang === 'zh' ? '连接失败，请检查网络和 API Key' : 'Connection failed, check network and API Key';
      }
      
      setTestResult({ success: false, msg });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
        <div style={{
          width: 40,
          height: 40,
          borderRadius: '10px',
          background: 'linear-gradient(135deg, var(--ef-accent-primary), var(--ef-accent-secondary))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <Sparkles size={22} color="#fff" />
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: '16px' }}>
            {lang === 'zh' ? 'AI 生图设置' : 'AI Image Generation Settings'}
          </div>
          <div style={{ fontSize: '12px', opacity: 0.6 }}>
            {lang === 'zh' ? '配置图像生成服务的 API - 支持多模型' : 'Configure image generation API - Multi-model support'}
          </div>
        </div>
      </div>

      {/* Model List */}
      <div style={{
        padding: '12px',
        background: 'var(--ef-bg-secondary, rgba(255,255,255,0.03))',
        borderRadius: '10px',
        border: '1px solid var(--ef-border-light)',
      }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          marginBottom: '10px' 
        }}>
          <div style={{ fontSize: '12px', fontWeight: 600, opacity: 0.7 }}>
            {lang === 'zh' ? '模型配置列表' : 'Model Configurations'}
          </div>
          <motion.button
            onClick={handleAddModel}
            style={{
              background: 'var(--ef-accent-primary)',
              color: '#000',
              border: 'none',
              borderRadius: '6px',
              padding: '4px 10px',
              fontSize: '11px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Plus size={12} />
            {lang === 'zh' ? '添加' : 'Add'}
          </motion.button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {models.map(m => (
            <motion.div
              key={m.id}
              onClick={() => handleSelectModel(m.id)}
              style={{
                padding: '10px 12px',
                background: selectedModelId === m.id 
                  ? 'var(--ef-accent-primary-10, rgba(255,215,0,0.1))' 
                  : 'var(--ef-bg-deep)',
                border: selectedModelId === m.id 
                  ? '1px solid var(--ef-accent-primary)' 
                  : '1px solid transparent',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              }}
              whileHover={{ background: selectedModelId === m.id 
                ? 'var(--ef-accent-primary-10, rgba(255,215,0,0.15))' 
                : 'var(--ef-bg-secondary)' 
              }}
            >
              <Sparkles size={14} style={{ 
                color: selectedModelId === m.id ? 'var(--ef-accent-primary)' : 'var(--ef-text-muted)',
                flexShrink: 0,
              }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ 
                  fontSize: '13px', 
                  fontWeight: 500,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {m.name || m.model}
                </div>
                <div style={{ 
                  fontSize: '10px', 
                  opacity: 0.5,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {m.provider} • {m.model}
                </div>
              </div>
              {models.length > 1 && (
                <motion.button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteModel(m.id);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    opacity: 0.4,
                    padding: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  whileHover={{ opacity: 1, color: '#ff4444' }}
                >
                  <Trash2 size={14} />
                </motion.button>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Model Name */}
      <div className="setting-row">
        <div>
          <div className="setting-label">
            {lang === 'zh' ? '配置名称' : 'Config Name'}
          </div>
          <div className="setting-desc">
            {lang === 'zh' ? '给这个模型配置起个名字' : 'Name for this model configuration'}
          </div>
        </div>
        <input
          type="text"
          value={config.name}
          onChange={(e) => setConfig(prev => ({ ...prev, name: e.target.value }))}
          placeholder={lang === 'zh' ? '例如: 我的 Gemini' : 'e.g. My Gemini'}
          className="input"
          style={{ width: '180px' }}
        />
      </div>

      {/* Provider Selection */}
      <div className="setting-row">
        <div>
          <div className="setting-label">
            {lang === 'zh' ? '服务商' : 'Provider'}
          </div>
          <div className="setting-desc">
            {lang === 'zh' ? '选择图像生成服务提供商' : 'Select image generation provider'}
          </div>
        </div>
        <select
          value={config.provider}
          onChange={(e) => handleProviderChange(e.target.value as ImageModelConfig['provider'])}
          className="input"
          style={{ width: '180px' }}
        >
          {PROVIDER_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>
              {lang === 'zh' ? opt.label.zh : opt.label.en}
            </option>
          ))}
        </select>
      </div>

      {/* API Key */}
      <div className="setting-row">
        <div>
          <div className="setting-label">API Key</div>
          <div className="setting-desc">
            {lang === 'zh' ? '服务商提供的 API 密钥' : 'API key from provider'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            type={showApiKey ? 'text' : 'password'}
            value={config.apiKey}
            onChange={(e) => setConfig(prev => ({ ...prev, apiKey: e.target.value }))}
            placeholder={lang === 'zh' ? '输入 API Key' : 'Enter API Key'}
            className="input"
            style={{ width: '200px' }}
          />
          <motion.button
            onClick={() => setShowApiKey(!showApiKey)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              opacity: 0.6,
              padding: '4px',
            }}
            whileHover={{ opacity: 1 }}
          >
            {showApiKey ? <EyeOff size={18} /> : <Eye size={18} />}
          </motion.button>
        </div>
      </div>

      {/* Model */}
      <div className="setting-row">
        <div>
          <div className="setting-label">
            {lang === 'zh' ? '模型' : 'Model'}
          </div>
          <div className="setting-desc">
            {lang === 'zh' ? '图像生成模型名称（可手动输入）' : 'Image generation model name (can type manually)'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            type="text"
            list="model-list"
            value={config.model}
            onChange={(e) => setConfig((prev: ImageModelConfig) => ({ ...prev, model: e.target.value }))}
            placeholder={lang === 'zh' ? '输入或选择模型名称' : 'Type or select model name'}
            className="input"
            style={{ width: '280px' }}
          />
          <datalist id="model-list">
            {fetchedModels.map((m: string) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>
      </div>

      {/* Endpoint (for non-Gemini) */}
      {config.provider !== 'gemini' && (
        <div className="setting-row">
          <div>
            <div className="setting-label">
              {lang === 'zh' ? 'API 端点' : 'API Endpoint'}
            </div>
            <div className="setting-desc">
              {lang === 'zh' ? '图像生成 API 地址' : 'Image generation API URL'}
            </div>
          </div>
          <input
            type="text"
            value={config.endpoint}
            onChange={(e) => setConfig(prev => ({ ...prev, endpoint: e.target.value }))}
            placeholder="https://..."
            className="input"
            style={{ width: '300px' }}
          />
        </div>
      )}

      {/* Test Connection Button */}
      <div className="setting-row">
        <div>
          <div className="setting-label">
            {lang === 'zh' ? '连接测试' : 'Connection Test'}
          </div>
          <div className="setting-desc">
            {lang === 'zh' ? '验证 API Key 并获取可用模型' : 'Verify API Key and fetch available models'}
          </div>
        </div>
        <motion.button
          className="btn"
          onClick={testConnection}
          disabled={isTesting || !config.apiKey}
          style={{
            padding: '8px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            opacity: (!config.apiKey || isTesting) ? 0.5 : 1,
          }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          {isTesting ? (
            <>
              <Loader size={14} className="spin" />
              {lang === 'zh' ? '测试中...' : 'Testing...'}
            </>
          ) : (
            <>
              <Zap size={14} />
              {lang === 'zh' ? '测试连接' : 'Test Connection'}
            </>
          )}
        </motion.button>
      </div>

      {/* Test Result */}
      {testResult && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            padding: '12px 16px',
            borderRadius: '8px',
            background: testResult.success 
              ? 'rgba(68, 255, 68, 0.1)' 
              : 'rgba(255, 68, 68, 0.1)',
            border: `1px solid ${testResult.success ? 'rgba(68, 255, 68, 0.3)' : 'rgba(255, 68, 68, 0.3)'}`,
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
          }}
        >
          {testResult.success ? (
            <Check size={16} style={{ color: '#44ff44', flexShrink: 0, marginTop: '2px' }} />
          ) : (
            <AlertCircle size={16} style={{ color: '#ff4444', flexShrink: 0, marginTop: '2px' }} />
          )}
          <span style={{ 
            fontSize: '13px',
            color: testResult.success ? '#44ff44' : '#ff4444',
            wordBreak: 'break-word',
          }}>
            {testResult.msg || (testResult.success ? (lang === 'zh' ? '连接成功' : 'Connected') : (lang === 'zh' ? '连接失败' : 'Connection failed'))}
          </span>
        </motion.div>
      )}

      {/* Fetched Models List */}
      {fetchedModels.length > 0 && (
        <div style={{
          padding: '12px 16px',
          background: 'var(--ef-bg-secondary, rgba(255,255,255,0.05))',
          borderRadius: '8px',
        }}>
          <div style={{ 
            fontSize: '11px', 
            fontWeight: 600, 
            marginBottom: '8px',
            opacity: 0.7,
            textTransform: 'uppercase',
            letterSpacing: '0.5px'
          }}>
            {lang === 'zh' ? '可用图像模型' : 'Available Image Models'} ({fetchedModels.length})
          </div>
          <div style={{ 
            display: 'flex', 
            flexWrap: 'wrap', 
            gap: '6px',
            maxHeight: '100px',
            overflowY: 'auto'
          }}>
            {fetchedModels.slice(0, 20).map(m => (
              <motion.div
                key={m}
                onClick={() => setConfig(prev => ({ ...prev, model: m }))}
                style={{
                  padding: '4px 10px',
                  fontSize: '11px',
                  background: config.model === m 
                    ? 'var(--ef-accent-primary)' 
                    : 'var(--ef-bg-deep)',
                  color: config.model === m ? '#000' : 'inherit',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontFamily: 'var(--font-code)',
                }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {m}
              </motion.div>
            ))}
            {fetchedModels.length > 20 && (
              <span style={{ fontSize: '11px', opacity: 0.5, padding: '4px' }}>
                +{fetchedModels.length - 20} more
              </span>
            )}
          </div>
        </div>
      )}

      {/* Usage Instructions */}
      <div style={{
        marginTop: '16px',
        padding: '16px',
        background: 'var(--ef-bg-secondary, rgba(255,255,255,0.05))',
        borderRadius: '10px',
        borderLeft: '3px solid var(--ef-accent-primary)',
      }}>
        <div style={{ fontWeight: 600, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={16} />
          {lang === 'zh' ? '使用方法' : 'How to Use'}
        </div>
        <ul style={{ fontSize: '13px', opacity: 0.8, margin: 0, paddingLeft: '20px', lineHeight: 1.8 }}>
          <li>{lang === 'zh' ? '右键画布空白处 → "AI 生成图片"' : 'Right-click canvas → "AI Generate Image"'}</li>
          <li>{lang === 'zh' ? '右键节点 → "生成图片" (使用节点文本作为提示词)' : 'Right-click node → "Generate Image" (uses node text as prompt)'}</li>
          <li>{lang === 'zh' ? '使用命令面板 (Ctrl+K) 搜索 "生成图片"' : 'Use Command Palette (Ctrl+K) and search "Generate Image"'}</li>
        </ul>
      </div>

      {/* Generation History */}
      {history.length > 0 && (
        <div style={{ marginTop: '16px' }}>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            marginBottom: '12px' 
          }}>
            <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Image size={16} />
              {lang === 'zh' ? '生成历史' : 'Generation History'}
              <span style={{ fontSize: '12px', opacity: 0.5 }}>({history.length})</span>
            </div>
            <motion.button
              onClick={handleClearHistory}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                opacity: 0.6,
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '12px',
              }}
              whileHover={{ opacity: 1 }}
            >
              <Trash2 size={14} />
              {lang === 'zh' ? '清空' : 'Clear'}
            </motion.button>
          </div>
          
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))',
            gap: '8px',
            maxHeight: '200px',
            overflowY: 'auto',
          }}>
            {history.slice(0, 12).map((img, idx) => (
              <div
                key={idx}
                style={{
                  aspectRatio: '1',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  background: 'var(--ef-bg-deep)',
                }}
                title={img.prompt}
              >
                <img
                  src={img.url}
                  alt={img.prompt}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AIImageGenTab;
