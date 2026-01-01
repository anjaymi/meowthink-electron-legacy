/**
 * AI Image Generation Panel
 * 在思维扩展中的生图面板，支持自然语言描述和图片上传
 */

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Sparkles, 
  Send, 
  Image as ImageIcon, 
  Upload, 
  X, 
  Download,
  Trash2,
  Settings,
  RefreshCw,
  Copy,
  Check,
  AlertCircle,
  Plus,
  User,
  Maximize2,
  ChevronDown,
  ChevronUp,
  Layers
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
  id: string;
  url: string;
  prompt: string;
  timestamp: number;
  referenceImage?: string;
  aspectRatio?: string;
  resolution?: string;
}

// ============================================================================
// Constants
// ============================================================================

const STORAGE_KEY = 'meowthink_ext_meowthink.ai-image-gen';
const HISTORY_KEY = 'ai_image_gen_history';
const CONFIG_KEY = 'ai_image_gen_config';
const MODELS_KEY = 'ai_image_gen_models';
const ACTIVE_MODEL_KEY = 'ai_image_gen_active_model';

const ASPECT_RATIOS = [
  { value: '1:1', label: '1:1' },
  { value: '16:9', label: '16:9' },
  { value: '9:16', label: '9:16' },
  { value: '4:3', label: '4:3' },
  { value: '3:4', label: '3:4' },
];

const RESOLUTIONS = [
  { value: '1k', label: '1k', size: 1024 },
  { value: '2k', label: '2k', size: 2048 },
  { value: '4k', label: '4k', size: 4096 },
];

const DEFAULT_CONFIG: ImageModelConfig = {
  id: 'default',
  name: 'Default',
  provider: 'siliconflow',
  model: 'black-forest-labs/FLUX.1-schnell',
  apiKey: '',
  endpoint: 'https://api.siliconflow.cn/v1/images/generations',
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

let tauriFetch: typeof fetch | null = null;
let tauriFetchInitialized = false;

const initTauriFetch = async () => {
  if (tauriFetchInitialized) return tauriFetch;
  tauriFetchInitialized = true;
  if (isTauriEnv()) {
    try {
      const tauriGlobal = (window as unknown as { __TAURI__?: Record<string, unknown> }).__TAURI__;
      if (tauriGlobal?.http) {
        const httpModule = tauriGlobal.http as { fetch: typeof fetch };
        tauriFetch = httpModule.fetch;
      }
    } catch (e) {
      console.warn('[ImageGenPanel] Tauri HTTP not available');
    }
  }
  return tauriFetch;
};

const getHttpClient = async (): Promise<typeof fetch> => {
  const tauri = await initTauriFetch();
  return tauri || fetch;
};

// ============================================================================
// Storage Helpers
// ============================================================================

function loadConfig(): ImageModelConfig {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      // Migrate old config format
      if (parsed[CONFIG_KEY] && !parsed[CONFIG_KEY].id) {
        return { ...DEFAULT_CONFIG, ...parsed[CONFIG_KEY], id: 'default', name: 'Default' };
      }
      return parsed[CONFIG_KEY] || DEFAULT_CONFIG;
    }
  } catch {}
  return DEFAULT_CONFIG;
}

function loadModels(): ImageModelConfig[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      return parsed[MODELS_KEY] || [loadConfig()];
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
  } catch {}
}

function loadActiveModelId(): string {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      return parsed[ACTIVE_MODEL_KEY] || 'default';
    }
  } catch {}
  return 'default';
}

function saveActiveModelId(id: string): void {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    const parsed = data ? JSON.parse(data) : {};
    parsed[ACTIVE_MODEL_KEY] = id;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  } catch {}
}

function loadHistory(): GeneratedImage[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      return parsed[HISTORY_KEY] || [];
    }
  } catch {}
  return [];
}

function saveHistory(history: GeneratedImage[]): void {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    const parsed = data ? JSON.parse(data) : {};
    parsed[HISTORY_KEY] = history.slice(0, 20);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  } catch {}
}

// ============================================================================
// Image Generation
// ============================================================================

async function generateImage(
  config: ImageModelConfig,
  prompt: string,
  referenceImage?: string,
  options?: { width?: number; height?: number; aspectRatio?: string }
): Promise<string> {
  if (!config.apiKey) {
    throw new Error('请先在设置中配置 API Key');
  }

  const httpClient = await getHttpClient();
  const { width = 1024, height = 1024, aspectRatio = '1:1' } = options || {};

  // Handle Gemini provider
  if (config.provider === 'gemini') {
    const { GoogleGenAI, Modality } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey: config.apiKey });
    const modelName = config.model || 'imagen-3.0-generate-001';
    
    console.log('[ImageGenPanel] Using Gemini model:', modelName);

    // Check if using Imagen model (dedicated image generation)
    if (modelName.includes('imagen')) {
      console.log('[ImageGenPanel] Using Imagen API for image generation');
      try {
        const response = await ai.models.generateImages({
          model: modelName,
          prompt: prompt,
          config: {
            numberOfImages: 1,
            aspectRatio: aspectRatio,
          },
        });

        const images = (response as unknown as { generatedImages?: Array<{ image?: { imageBytes?: string } }> })?.generatedImages;
        if (images && images.length > 0 && images[0].image?.imageBytes) {
          return `data:image/png;base64,${images[0].image.imageBytes}`;
        }
        throw new Error('未能获取生成的图片');
      } catch (e) {
        const err = e as Error;
        console.error('[ImageGenPanel] Imagen API error:', err);
        // Imagen API may require Vertex AI, provide helpful error
        if (err.message?.includes('404') || err.message?.includes('not found')) {
          throw new Error('Imagen 模型需要启用 Vertex AI。请使用 SiliconFlow 或其他服务商。');
        }
        throw err;
      }
    }

    // Use Gemini multimodal model (gemini-2.0-flash-preview-image-generation)
    console.log('[ImageGenPanel] Using Gemini multimodal API');
    
    // Check if model supports image generation
    if (!modelName.includes('image-generation') && !modelName.includes('exp')) {
      throw new Error(`模型 ${modelName} 不支持图像生成。请使用 imagen-3.0-generate-001 或 gemini-2.0-flash-preview-image-generation`);
    }
    
    const contents: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [
      { text: prompt }
    ];

    if (referenceImage) {
      const base64Data = referenceImage.split(',')[1];
      const mimeType = referenceImage.split(';')[0].split(':')[1];
      contents.unshift({ inlineData: { mimeType, data: base64Data } });
    }

    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: [{ role: 'user', parts: contents }],
        config: { responseModalities: [Modality.IMAGE, Modality.TEXT] },
      });

      const candidate = (response as unknown as { 
        candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { mimeType: string; data: string } }> } }> 
      })?.candidates?.[0];
      
      for (const part of candidate?.content?.parts || []) {
        if (part.inlineData) {
          return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
      }
      throw new Error('未能获取生成的图片');
    } catch (e) {
      const err = e as Error;
      console.error('[ImageGenPanel] Gemini API error:', err);
      if (err.message?.includes('only supports text')) {
        throw new Error(`模型 ${modelName} 只支持文本输出，不支持图像生成。请更换为支持图像生成的模型。`);
      }
      throw err;
    }
  }

  // OpenAI compatible API
  const requestBody: Record<string, unknown> = {
    model: config.model,
    prompt: prompt,
    n: 1,
    size: `${width}x${height}`,
  };

  if (referenceImage) {
    requestBody.image = referenceImage;
  }

  const response = await httpClient(config.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`API Error ${response.status}: ${errText}`);
  }

  const data = await response.json();

  if (data.data?.[0]) {
    return data.data[0].url || (data.data[0].b64_json ? `data:image/png;base64,${data.data[0].b64_json}` : '');
  } else if (data.images?.[0]) {
    return data.images[0].url || data.images[0];
  }

  throw new Error('未能获取生成的图片');
}

// ============================================================================
// Component
// ============================================================================

interface ImageGenPanelProps {
  lang?: string;
  onAddNode?: (data: { text: string; img: string }) => void;
  onSetAvatar?: (imageUrl: string) => void;
  onOpenSettings?: () => void;
}

export const ImageGenPanel: React.FC<ImageGenPanelProps> = ({ 
  lang = 'zh',
  onAddNode,
  onSetAvatar,
  onOpenSettings
}) => {
  const [prompt, setPrompt] = useState('');
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<GeneratedImage[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  // Multi-model support
  const [models, setModels] = useState<ImageModelConfig[]>([DEFAULT_CONFIG]);
  const [activeModelId, setActiveModelId] = useState<string>('default');
  const [showModelSelector, setShowModelSelector] = useState(false);
  
  // Generation options
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [resolution, setResolution] = useState('1k');
  const [showAspectMenu, setShowAspectMenu] = useState(false);
  const [showResolutionMenu, setShowResolutionMenu] = useState(false);
  
  // Preview modal state
  const [previewImage, setPreviewImage] = useState<GeneratedImage | null>(null);
  // Add menu state
  const [addMenuImage, setAddMenuImage] = useState<GeneratedImage | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Get active model config
  const activeModel = models.find(m => m.id === activeModelId) || models[0] || DEFAULT_CONFIG;

  // Load config and history on mount
  useEffect(() => {
    const loadedModels = loadModels();
    setModels(loadedModels.length > 0 ? loadedModels : [DEFAULT_CONFIG]);
    setActiveModelId(loadActiveModelId());
    setHistory(loadHistory());
  }, []);

  // Handle image upload
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setReferenceImage(event.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Handle paste
  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            setReferenceImage(event.target?.result as string);
          };
          reader.readAsDataURL(file);
          e.preventDefault();
          break;
        }
      }
    }
  };

  // Generate image
  const handleGenerate = async () => {
    if (!prompt.trim() && !referenceImage) return;
    
    setIsGenerating(true);
    setError(null);

    try {
      // Calculate size based on aspect ratio and resolution
      const resConfig = RESOLUTIONS.find(r => r.value === resolution) || RESOLUTIONS[0];
      const baseSize = resConfig.size;
      let width = baseSize;
      let height = baseSize;
      
      if (aspectRatio === '16:9') {
        width = baseSize;
        height = Math.round(baseSize * 9 / 16);
      } else if (aspectRatio === '9:16') {
        width = Math.round(baseSize * 9 / 16);
        height = baseSize;
      } else if (aspectRatio === '4:3') {
        width = baseSize;
        height = Math.round(baseSize * 3 / 4);
      } else if (aspectRatio === '3:4') {
        width = Math.round(baseSize * 3 / 4);
        height = baseSize;
      }

      const imageUrl = await generateImage(
        activeModel,
        prompt || (lang === 'zh' ? '根据参考图生成类似风格的图片' : 'Generate image in similar style'),
        referenceImage || undefined,
        { width, height, aspectRatio }
      );

      const newImage: GeneratedImage = {
        id: `img_${Date.now()}`,
        url: imageUrl,
        prompt: prompt || '(reference)',
        timestamp: Date.now(),
        referenceImage: referenceImage || undefined,
        aspectRatio,
        resolution,
      };

      const newHistory = [newImage, ...history].slice(0, 20);
      setHistory(newHistory);
      saveHistory(newHistory);

      // Clear input after success
      setPrompt('');
      setReferenceImage(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsGenerating(false);
    }
  };

  // Switch active model
  const handleSwitchModel = (modelId: string) => {
    setActiveModelId(modelId);
    saveActiveModelId(modelId);
    setShowModelSelector(false);
  };

  // Add to canvas
  const handleAddToCanvas = (img: GeneratedImage) => {
    if (onAddNode) {
      onAddNode({
        text: img.prompt.slice(0, 50) + (img.prompt.length > 50 ? '...' : ''),
        img: img.url,
      });
    }
  };

  // Copy image URL
  const handleCopy = async (img: GeneratedImage) => {
    try {
      await navigator.clipboard.writeText(img.url);
      setCopiedId(img.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {}
  };

  // Download image with file dialog
  const handleDownload = async (img: GeneratedImage) => {
    const isZh = lang === 'zh';
    
    try {
      // Check if in Tauri environment
      if (isTauriEnv()) {
        const tauriGlobal = (window as unknown as { __TAURI__?: Record<string, unknown> }).__TAURI__;
        
        if (tauriGlobal?.dialog && tauriGlobal?.fs) {
          const dialog = tauriGlobal.dialog as { 
            save: (options: { defaultPath?: string; filters?: Array<{ name: string; extensions: string[] }> }) => Promise<string | null> 
          };
          const fs = tauriGlobal.fs as { 
            writeFile: (path: string, contents: Uint8Array) => Promise<void>;
            writeBinaryFile: (path: string, contents: Uint8Array) => Promise<void>;
          };
          
          // Show save dialog
          const filePath = await dialog.save({
            defaultPath: `ai-image-${img.id}.png`,
            filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
          });
          
          if (filePath) {
            // Convert base64 or URL to binary
            let imageData: Uint8Array;
            
            if (img.url.startsWith('data:')) {
              // Base64 image
              const base64 = img.url.split(',')[1];
              const binary = atob(base64);
              imageData = new Uint8Array(binary.length);
              for (let i = 0; i < binary.length; i++) {
                imageData[i] = binary.charCodeAt(i);
              }
            } else {
              // URL image - fetch it
              const response = await fetch(img.url);
              const blob = await response.blob();
              imageData = new Uint8Array(await blob.arrayBuffer());
            }
            
            // Write file
            if (fs.writeBinaryFile) {
              await fs.writeBinaryFile(filePath, imageData);
            } else {
              await fs.writeFile(filePath, imageData);
            }
            
            console.log('[ImageGenPanel] Image saved to:', filePath);
            return;
          }
          return; // User cancelled
        }
      }
      
      // Fallback: browser download
      const link = document.createElement('a');
      link.href = img.url;
      link.download = `ai-image-${img.id}.png`;
      link.click();
    } catch (e) {
      console.error('[ImageGenPanel] Download error:', e);
      // Fallback to browser download
      const link = document.createElement('a');
      link.href = img.url;
      link.download = `ai-image-${img.id}.png`;
      link.click();
    }
  };

  // Delete from history
  const handleDelete = (id: string) => {
    const newHistory = history.filter(h => h.id !== id);
    setHistory(newHistory);
    saveHistory(newHistory);
  };

  const isZh = lang === 'zh';

  return (
    <div style={{ 
      height: '100%', 
      display: 'flex', 
      flexDirection: 'column',
      background: 'var(--ef-bg-main)'
    }}>
      {/* Header */}
      <div style={{
        padding: '16px 20px',
        borderBottom: '1px solid var(--ef-border-light)',
        background: 'var(--ef-bg-panel)',
        display: 'flex',
        alignItems: 'center',
        gap: '12px'
      }}>
        <div style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #ff6b6b, #ffd93d)',
          boxShadow: '0 0 8px rgba(255, 107, 107, 0.5)'
        }} />
        <span style={{
          fontSize: '11px',
          fontWeight: '700',
          letterSpacing: '0.5px',
          textTransform: 'uppercase',
          color: 'var(--ef-text-secondary)'
        }}>
          {isZh ? 'AI 生图' : 'AI Image Generation'}
        </span>
        <span style={{
          marginLeft: 'auto',
          fontSize: '10px',
          color: 'var(--ef-text-muted)',
        }}>
          {activeModel.provider.toUpperCase()}
        </span>
        {onOpenSettings && (
          <motion.div
            onClick={onOpenSettings}
            style={{ cursor: 'pointer', opacity: 0.6 }}
            whileHover={{ opacity: 1 }}
          >
            <Settings size={14} />
          </motion.div>
        )}
      </div>

      {/* Generated Images Gallery */}
      <div style={{ 
        flex: 1, 
        overflowY: 'auto',
        padding: '16px',
      }}>
        {history.length === 0 ? (
          <div style={{
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: 0.5,
            gap: '12px'
          }}>
            <Sparkles size={48} />
            <div style={{ fontSize: '13px', textAlign: 'center' }}>
              {isZh ? '输入描述或上传参考图\n开始生成图片' : 'Enter description or upload reference\nto start generating'}
            </div>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
            gap: '12px',
          }}>
            {history.map(img => (
              <motion.div
                key={img.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{
                  position: 'relative',
                  aspectRatio: '1',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  background: 'var(--ef-bg-deep)',
                  border: '1px solid var(--ef-border-light)',
                  cursor: 'pointer',
                }}
                onDoubleClick={() => setPreviewImage(img)}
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
                {/* Hover overlay */}
                <motion.div
                  initial={{ opacity: 0 }}
                  whileHover={{ opacity: 1 }}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'rgba(0,0,0,0.7)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '8px',
                  }}
                >
                  <div style={{ 
                    fontSize: '10px', 
                    lineHeight: 1.3,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                  }}>
                    {img.prompt}
                  </div>
                  <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', flexWrap: 'wrap' }}>
                    {/* Add button with menu */}
                    {(onAddNode || onSetAvatar) && (
                      <div style={{ position: 'relative' }}>
                        <motion.button
                          onClick={(e) => {
                            e.stopPropagation();
                            setAddMenuImage(addMenuImage?.id === img.id ? null : img);
                          }}
                          style={{
                            background: 'var(--ef-accent-primary)',
                            color: '#000',
                            border: 'none',
                            borderRadius: '4px',
                            padding: '4px 8px',
                            fontSize: '10px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <Plus size={10} />
                          {isZh ? '添加' : 'Add'}
                        </motion.button>
                        {/* Add menu dropdown */}
                        <AnimatePresence>
                          {addMenuImage?.id === img.id && (
                            <motion.div
                              initial={{ opacity: 0, y: -5, scale: 0.95 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: -5, scale: 0.95 }}
                              style={{
                                position: 'absolute',
                                bottom: '100%',
                                left: '50%',
                                transform: 'translateX(-50%)',
                                marginBottom: '4px',
                                background: 'var(--ef-bg-panel)',
                                border: '1px solid var(--ef-border-light)',
                                borderRadius: '6px',
                                padding: '4px',
                                minWidth: '120px',
                                zIndex: 100,
                                boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                              }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {onAddNode && (
                                <motion.div
                                  onClick={() => {
                                    handleAddToCanvas(img);
                                    setAddMenuImage(null);
                                  }}
                                  style={{
                                    padding: '6px 10px',
                                    fontSize: '11px',
                                    cursor: 'pointer',
                                    borderRadius: '4px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                  }}
                                  whileHover={{ background: 'var(--ef-bg-deep)' }}
                                >
                                  <ImageIcon size={12} />
                                  {isZh ? '创建图像节点' : 'Create Image Node'}
                                </motion.div>
                              )}
                              {onSetAvatar && (
                                <motion.div
                                  onClick={() => {
                                    onSetAvatar(img.url);
                                    setAddMenuImage(null);
                                  }}
                                  style={{
                                    padding: '6px 10px',
                                    fontSize: '11px',
                                    cursor: 'pointer',
                                    borderRadius: '4px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                  }}
                                  whileHover={{ background: 'var(--ef-bg-deep)' }}
                                >
                                  <User size={12} />
                                  {isZh ? '设为角色卡头像' : 'Set as Avatar'}
                                </motion.div>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}
                    <motion.button
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewImage(img);
                      }}
                      style={{
                        background: 'rgba(255,255,255,0.2)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '4px',
                        cursor: 'pointer',
                      }}
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      title={isZh ? '查看大图' : 'View full size'}
                    >
                      <Maximize2 size={12} />
                    </motion.button>
                    <motion.button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopy(img);
                      }}
                      style={{
                        background: 'rgba(255,255,255,0.2)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '4px',
                        cursor: 'pointer',
                      }}
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                    >
                      {copiedId === img.id ? <Check size={12} /> : <Copy size={12} />}
                    </motion.button>
                    <motion.button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownload(img);
                      }}
                      style={{
                        background: 'rgba(255,255,255,0.2)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '4px',
                        cursor: 'pointer',
                      }}
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                    >
                      <Download size={12} />
                    </motion.button>
                    <motion.button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(img.id);
                      }}
                      style={{
                        background: 'rgba(255,68,68,0.3)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '4px',
                        cursor: 'pointer',
                      }}
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                    >
                      <Trash2 size={12} />
                    </motion.button>
                  </div>
                </motion.div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Error Message */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            style={{
              margin: '0 16px',
              padding: '10px 12px',
              background: 'rgba(255, 68, 68, 0.1)',
              borderRadius: '6px',
              fontSize: '12px',
              color: '#ff4444',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <AlertCircle size={14} />
            {error}
            <X 
              size={14} 
              style={{ marginLeft: 'auto', cursor: 'pointer' }}
              onClick={() => setError(null)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reference Image Preview */}
      <AnimatePresence>
        {referenceImage && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            style={{
              padding: '8px 16px',
              borderTop: '1px solid var(--ef-border-light)',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '6px',
              overflow: 'hidden',
              border: '2px solid var(--ef-accent-primary)',
            }}>
              <img 
                src={referenceImage} 
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
            <div style={{ flex: 1, fontSize: '11px', opacity: 0.7 }}>
              {isZh ? '参考图已添加' : 'Reference image added'}
            </div>
            <motion.div
              onClick={() => setReferenceImage(null)}
              style={{ cursor: 'pointer', opacity: 0.6 }}
              whileHover={{ opacity: 1 }}
            >
              <X size={16} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input Area - New Style */}
      <div style={{
        borderTop: '1px solid var(--ef-border-light)',
        background: 'var(--ef-bg-panel)',
      }}>
        {/* Options Row */}
        <div style={{
          padding: '8px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          borderBottom: '1px solid var(--ef-border-light)',
        }}>
          {/* Aspect Ratio Selector */}
          <div style={{ position: 'relative' }}>
            <motion.button
              onClick={() => {
                setShowAspectMenu(!showAspectMenu);
                setShowResolutionMenu(false);
                setShowModelSelector(false);
              }}
              style={{
                background: 'var(--ef-bg-deep)',
                border: '1px solid var(--ef-border-light)',
                borderRadius: '6px',
                padding: '6px 10px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                fontWeight: 500,
              }}
              whileHover={{ borderColor: 'var(--ef-accent-primary)' }}
            >
              {aspectRatio}
              <ChevronDown size={12} />
            </motion.button>
            <AnimatePresence>
              {showAspectMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 5 }}
                  style={{
                    position: 'absolute',
                    bottom: '100%',
                    left: 0,
                    marginBottom: '4px',
                    background: 'var(--ef-bg-panel)',
                    border: '1px solid var(--ef-border-light)',
                    borderRadius: '8px',
                    padding: '4px',
                    minWidth: '80px',
                    zIndex: 100,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                  }}
                >
                  {ASPECT_RATIOS.map(ar => (
                    <motion.div
                      key={ar.value}
                      onClick={() => {
                        setAspectRatio(ar.value);
                        setShowAspectMenu(false);
                      }}
                      style={{
                        padding: '6px 10px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        borderRadius: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                      whileHover={{ background: 'var(--ef-bg-deep)' }}
                    >
                      {aspectRatio === ar.value && <span style={{ color: 'var(--ef-accent-primary)' }}>●</span>}
                      {ar.label}
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Resolution Selector */}
          <div style={{ position: 'relative' }}>
            <motion.button
              onClick={() => {
                setShowResolutionMenu(!showResolutionMenu);
                setShowAspectMenu(false);
                setShowModelSelector(false);
              }}
              style={{
                background: 'var(--ef-bg-deep)',
                border: '1px solid var(--ef-border-light)',
                borderRadius: '6px',
                padding: '6px 10px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                fontWeight: 500,
              }}
              whileHover={{ borderColor: 'var(--ef-accent-primary)' }}
            >
              {resolution}
              <ChevronDown size={12} />
            </motion.button>
            <AnimatePresence>
              {showResolutionMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 5 }}
                  style={{
                    position: 'absolute',
                    bottom: '100%',
                    left: 0,
                    marginBottom: '4px',
                    background: 'var(--ef-bg-panel)',
                    border: '1px solid var(--ef-border-light)',
                    borderRadius: '8px',
                    padding: '4px',
                    minWidth: '80px',
                    zIndex: 100,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                  }}
                >
                  {RESOLUTIONS.map(res => (
                    <motion.div
                      key={res.value}
                      onClick={() => {
                        setResolution(res.value);
                        setShowResolutionMenu(false);
                      }}
                      style={{
                        padding: '6px 10px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        borderRadius: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                      whileHover={{ background: 'var(--ef-bg-deep)' }}
                    >
                      {resolution === res.value && <span style={{ color: 'var(--ef-accent-primary)' }}>●</span>}
                      {res.label}
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Text Input Area */}
        <div style={{ padding: '12px 16px' }}>
          <textarea
            ref={textareaRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onPaste={handlePaste}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleGenerate();
              }
            }}
            placeholder={isZh ? '开启新的话题' : 'Start a new topic...'}
            style={{
              width: '100%',
              minHeight: '60px',
              maxHeight: '120px',
              resize: 'none',
              padding: '0',
              background: 'transparent',
              border: 'none',
              fontSize: '14px',
              lineHeight: 1.5,
              outline: 'none',
              color: 'inherit',
            }}
          />
        </div>

        {/* Bottom Toolbar */}
        <div style={{
          padding: '8px 16px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}>
          {/* Mode indicator */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 10px',
            background: 'var(--ef-bg-deep)',
            borderRadius: '6px',
            fontSize: '11px',
            color: 'var(--ef-text-secondary)',
          }}>
            <Layers size={12} />
            {isZh ? '图片生成模式' : 'Image Gen Mode'}
          </div>

          <div style={{ width: '1px', height: '20px', background: 'var(--ef-border-light)' }} />

          {/* Model Selector */}
          <div style={{ position: 'relative', flex: 1 }}>
            <motion.button
              onClick={() => {
                setShowModelSelector(!showModelSelector);
                setShowAspectMenu(false);
                setShowResolutionMenu(false);
              }}
              style={{
                background: 'var(--ef-bg-deep)',
                border: '1px solid var(--ef-border-light)',
                borderRadius: '6px',
                padding: '6px 12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12px',
                fontWeight: 500,
                maxWidth: '300px',
              }}
              whileHover={{ borderColor: 'var(--ef-accent-primary)' }}
            >
              <Sparkles size={12} style={{ color: 'var(--ef-accent-primary)' }} />
              <span style={{ 
                overflow: 'hidden', 
                textOverflow: 'ellipsis', 
                whiteSpace: 'nowrap',
                flex: 1,
                textAlign: 'left',
              }}>
                {activeModel.name || activeModel.model}
              </span>
              <ChevronUp size={12} />
            </motion.button>
            <AnimatePresence>
              {showModelSelector && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 5 }}
                  style={{
                    position: 'absolute',
                    bottom: '100%',
                    left: 0,
                    marginBottom: '4px',
                    background: 'var(--ef-bg-panel)',
                    border: '1px solid var(--ef-border-light)',
                    borderRadius: '8px',
                    padding: '4px',
                    minWidth: '250px',
                    maxWidth: '350px',
                    zIndex: 100,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                  }}
                >
                  {models.map(m => (
                    <motion.div
                      key={m.id}
                      onClick={() => handleSwitchModel(m.id)}
                      style={{
                        padding: '8px 12px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        borderRadius: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                      whileHover={{ background: 'var(--ef-bg-deep)' }}
                    >
                      <Sparkles size={12} style={{ 
                        color: activeModelId === m.id ? 'var(--ef-accent-primary)' : 'var(--ef-text-muted)' 
                      }} />
                      <div style={{ flex: 1, overflow: 'hidden' }}>
                        <div style={{ fontWeight: 500 }}>{m.name || m.model}</div>
                        <div style={{ fontSize: '10px', opacity: 0.6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {m.provider} • {m.model}
                        </div>
                      </div>
                      {activeModelId === m.id && (
                        <span style={{ color: 'var(--ef-accent-primary)', fontSize: '10px' }}>✓</span>
                      )}
                    </motion.div>
                  ))}
                  {onOpenSettings && (
                    <>
                      <div style={{ height: '1px', background: 'var(--ef-border-light)', margin: '4px 0' }} />
                      <motion.div
                        onClick={() => {
                          setShowModelSelector(false);
                          onOpenSettings();
                        }}
                        style={{
                          padding: '8px 12px',
                          fontSize: '12px',
                          cursor: 'pointer',
                          borderRadius: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          color: 'var(--ef-text-secondary)',
                        }}
                        whileHover={{ background: 'var(--ef-bg-deep)' }}
                      >
                        <Settings size={12} />
                        {isZh ? '管理模型配置' : 'Manage Models'}
                      </motion.div>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Upload Button */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleImageUpload}
          />
          <motion.button
            onClick={() => fileInputRef.current?.click()}
            style={{
              background: 'var(--ef-bg-deep)',
              border: '1px solid var(--ef-border-light)',
              borderRadius: '6px',
              padding: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            whileHover={{ borderColor: 'var(--ef-accent-primary)' }}
            whileTap={{ scale: 0.95 }}
            title={isZh ? '上传参考图' : 'Upload reference'}
          >
            <Upload size={16} />
          </motion.button>

          {/* Generate Button */}
          <motion.button
            onClick={handleGenerate}
            disabled={isGenerating || (!prompt.trim() && !referenceImage)}
            style={{
              background: isGenerating ? 'var(--ef-bg-deep)' : 'var(--ef-accent-primary)',
              color: isGenerating ? 'inherit' : '#000',
              border: 'none',
              borderRadius: '6px',
              padding: '8px 16px',
              cursor: isGenerating ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontWeight: 600,
              fontSize: '12px',
              opacity: (!prompt.trim() && !referenceImage) ? 0.5 : 1,
            }}
            whileHover={!isGenerating ? { scale: 1.02 } : {}}
            whileTap={!isGenerating ? { scale: 0.98 } : {}}
          >
            {isGenerating ? (
              <>
                <RefreshCw size={14} className="spin" />
              </>
            ) : (
              <>
                <Sparkles size={14} />
                {isZh ? '生成' : 'Gen'}
              </>
            )}
          </motion.button>
        </div>
      </div>

      {/* Image Preview Modal */}
      <AnimatePresence>
        {previewImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewImage(null)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.9)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9999,
              padding: '40px',
            }}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'relative',
                maxWidth: '90vw',
                maxHeight: '90vh',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              {/* Close button */}
              <motion.button
                onClick={() => setPreviewImage(null)}
                style={{
                  position: 'absolute',
                  top: '-40px',
                  right: '0',
                  background: 'rgba(255,255,255,0.1)',
                  border: 'none',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#fff',
                }}
                whileHover={{ background: 'rgba(255,255,255,0.2)' }}
              >
                <X size={18} />
              </motion.button>
              
              {/* Image */}
              <img
                src={previewImage.url}
                alt={previewImage.prompt}
                style={{
                  maxWidth: '100%',
                  maxHeight: 'calc(90vh - 80px)',
                  objectFit: 'contain',
                  borderRadius: '8px',
                }}
              />
              
              {/* Info bar */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 16px',
                background: 'rgba(255,255,255,0.05)',
                borderRadius: '8px',
              }}>
                <div style={{ flex: 1, fontSize: '12px', opacity: 0.8 }}>
                  {previewImage.prompt}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {(onAddNode || onSetAvatar) && (
                    <motion.button
                      onClick={() => {
                        if (onAddNode) {
                          handleAddToCanvas(previewImage);
                        }
                        setPreviewImage(null);
                      }}
                      style={{
                        background: 'var(--ef-accent-primary)',
                        color: '#000',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '8px 16px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <ImageIcon size={14} />
                      {isZh ? '添加到画布' : 'Add to Canvas'}
                    </motion.button>
                  )}
                  {onSetAvatar && (
                    <motion.button
                      onClick={() => {
                        onSetAvatar(previewImage.url);
                        setPreviewImage(null);
                      }}
                      style={{
                        background: 'rgba(255,255,255,0.1)',
                        color: '#fff',
                        border: '1px solid rgba(255,255,255,0.2)',
                        borderRadius: '6px',
                        padding: '8px 16px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                      whileHover={{ background: 'rgba(255,255,255,0.15)' }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <User size={14} />
                      {isZh ? '设为头像' : 'Set Avatar'}
                    </motion.button>
                  )}
                  <motion.button
                    onClick={() => handleDownload(previewImage)}
                    style={{
                      background: 'rgba(255,255,255,0.1)',
                      color: '#fff',
                      border: '1px solid rgba(255,255,255,0.2)',
                      borderRadius: '6px',
                      padding: '8px 16px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                    whileHover={{ background: 'rgba(255,255,255,0.15)' }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Download size={14} />
                    {isZh ? '下载' : 'Download'}
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ImageGenPanel;
