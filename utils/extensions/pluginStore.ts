/**
 * Plugin Store - 插件商店服务
 * 从 GitHub 仓库获取可用插件列表，支持更新检测
 */

// ============================================================================
// Types
// ============================================================================

export interface PluginInfo {
  id: string;
  name: { en: string; zh: string };
  description: { en: string; zh: string };
  version: string;
  author: string;
  icon?: string;
  category: string;
  tags?: string[];
  repo: string;
  branch?: string;
  path?: string;
  downloadUrl?: string;
  homepage?: string;
  downloads?: number;
  stars?: number;
  updatedAt?: string;
}

export interface PluginIndex {
  version: string;
  updatedAt: string;
  plugins: PluginInfo[];
}

export interface InstalledPluginInfo {
  id: string;
  version: string;
  installedAt: string;
  path?: string;
}

export interface PluginInstallStatus {
  isInstalled: boolean;
  hasUpdate: boolean;
  localVersion?: string;
  remoteVersion?: string;
}

export interface InstallProgress {
  status: 'idle' | 'downloading' | 'extracting' | 'installing' | 'done' | 'error';
  progress: number;
  message?: string;
  error?: string;
}

export type InstallProgressCallback = (progress: InstallProgress) => void;

// ============================================================================
// Constants
// ============================================================================

const PLUGIN_INDEX_REPO = 'anjaymi/meowthink-plugins';
const PLUGIN_INDEX_BRANCH = 'main';
const PLUGIN_INDEX_FILE = 'index.json';

const CACHE_KEY = 'meowthink_plugin_store_cache';
const INSTALLED_PLUGINS_KEY = 'meowthink_installed_plugins_v2';
const CACHE_DURATION = 1000 * 60 * 30; // 30 minutes

// ============================================================================
// Environment Detection
// ============================================================================

const isTauriEnv = (): boolean => {
  if (typeof window === 'undefined') return false;
  const isTauriProtocol = window.location.protocol === 'tauri:' || 
    (window.location.protocol === 'https:' && window.location.hostname === 'tauri.localhost');
  const w = window as unknown as { __TAURI__?: unknown; __TAURI_INTERNALS__?: unknown };
  return isTauriProtocol || !!(w.__TAURI__ || w.__TAURI_INTERNALS__);
};

// ============================================================================
// HTTP Client (with Tauri support)
// ============================================================================

let tauriFetch: typeof fetch | null = null;
let tauriFetchInitialized = false;

const initTauriFetch = async () => {
  if (tauriFetchInitialized) return tauriFetch;
  tauriFetchInitialized = true;
  
  if (isTauriEnv()) {
    try {
      // Access Tauri's global http object
      const tauriGlobal = (window as unknown as { __TAURI__?: Record<string, unknown> }).__TAURI__;
      if (tauriGlobal?.http) {
        const httpModule = tauriGlobal.http as { fetch: typeof fetch };
        tauriFetch = httpModule.fetch;
        console.log('[PluginStore] Using Tauri HTTP fetch');
      }
    } catch (e) {
      console.warn('[PluginStore] Tauri HTTP plugin not available:', e);
    }
  }
  return tauriFetch;
};

const getHttpClient = async (): Promise<typeof fetch> => {
  const tauri = await initTauriFetch();
  return tauri || fetch;
};

// ============================================================================
// Cache Management
// ============================================================================

interface CacheData {
  timestamp: number;
  data: PluginIndex;
}

function getCachedIndex(): PluginIndex | null {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;
    
    const { timestamp, data } = JSON.parse(cached) as CacheData;
    if (Date.now() - timestamp > CACHE_DURATION) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function setCachedIndex(data: PluginIndex): void {
  try {
    const cacheData: CacheData = { timestamp: Date.now(), data };
    localStorage.setItem(CACHE_KEY, JSON.stringify(cacheData));
  } catch (e) {
    console.warn('[PluginStore] Failed to cache index:', e);
  }
}

// ============================================================================
// Installed Plugins Management
// ============================================================================

export function getInstalledPluginsInfo(): Record<string, InstalledPluginInfo> {
  try {
    const data = localStorage.getItem(INSTALLED_PLUGINS_KEY);
    return data ? JSON.parse(data) : {};
  } catch {
    return {};
  }
}

export function getInstalledPlugins(): string[] {
  return Object.keys(getInstalledPluginsInfo());
}

export function saveInstalledPlugin(plugin: PluginInfo, installPath?: string): void {
  const installed = getInstalledPluginsInfo();
  installed[plugin.id] = {
    id: plugin.id,
    version: plugin.version,
    installedAt: new Date().toISOString(),
    path: installPath,
  };
  localStorage.setItem(INSTALLED_PLUGINS_KEY, JSON.stringify(installed));
}

export function removeInstalledPlugin(pluginId: string): void {
  const installed = getInstalledPluginsInfo();
  delete installed[pluginId];
  localStorage.setItem(INSTALLED_PLUGINS_KEY, JSON.stringify(installed));
}

export function getPluginInstallStatus(plugin: PluginInfo): PluginInstallStatus {
  const installed = getInstalledPluginsInfo();
  const localInfo = installed[plugin.id];
  
  if (!localInfo) {
    return { isInstalled: false, hasUpdate: false, remoteVersion: plugin.version };
  }
  
  const hasUpdate = compareVersions(plugin.version, localInfo.version) > 0;
  
  return {
    isInstalled: true,
    hasUpdate,
    localVersion: localInfo.version,
    remoteVersion: plugin.version,
  };
}

function compareVersions(a: string, b: string): number {
  const partsA = a.split('.').map(n => parseInt(n, 10) || 0);
  const partsB = b.split('.').map(n => parseInt(n, 10) || 0);
  
  for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
    const numA = partsA[i] || 0;
    const numB = partsB[i] || 0;
    if (numA > numB) return 1;
    if (numA < numB) return -1;
  }
  return 0;
}


// ============================================================================
// Plugin Index API
// ============================================================================

export async function fetchPluginIndex(forceRefresh = false): Promise<PluginIndex> {
  if (!forceRefresh) {
    const cached = getCachedIndex();
    if (cached) {
      console.log('[PluginStore] Using cached index');
      return cached;
    }
  }

  const httpClient = await getHttpClient();
  const url = `https://raw.githubusercontent.com/${PLUGIN_INDEX_REPO}/${PLUGIN_INDEX_BRANCH}/${PLUGIN_INDEX_FILE}`;
  
  try {
    const response = await httpClient(url, {
      headers: { 'Accept': 'application/json', 'Cache-Control': 'no-cache' },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json() as PluginIndex;
    setCachedIndex(data);
    console.log('[PluginStore] Fetched index with', data.plugins.length, 'plugins');
    return data;
  } catch (e) {
    console.error('[PluginStore] Failed to fetch index:', e);
    return getFallbackIndex();
  }
}

function getFallbackIndex(): PluginIndex {
  return {
    version: '1.0.0',
    updatedAt: new Date().toISOString(),
    plugins: [
      {
        id: 'meowthink.ai-image-gen',
        name: { en: 'AI Image Generation', zh: 'AI 生图' },
        description: { 
          en: 'Generate images using AI models (Gemini, SiliconFlow, OpenRouter)', 
          zh: '使用 AI 模型生成图片（支持 Gemini、硅基流动、OpenRouter）' 
        },
        version: '1.0.0',
        author: 'MeowThink',
        icon: 'sparkles',
        category: 'productivity',
        tags: ['ai', 'image', 'generation'],
        repo: 'anjaymi/meowthink-plugins',
        path: 'ai-image-gen',
        downloads: 0,
        stars: 0,
      },
    ],
  };
}

// ============================================================================
// Plugin Installation
// ============================================================================

export async function installPlugin(
  plugin: PluginInfo,
  onProgress?: InstallProgressCallback
): Promise<{ success: boolean; message: string; needsRestart?: boolean }> {
  const isTauri = isTauriEnv();
  const branch = plugin.branch || 'main';
  const downloadUrl = plugin.downloadUrl || 
    `https://github.com/${plugin.repo}/archive/refs/heads/${branch}.zip`;
  
  console.log('[PluginStore] installPlugin called, isTauri:', isTauri);
  onProgress?.({ status: 'downloading', progress: 10, message: '准备下载...' });
  
  if (isTauri) {
    // In Tauri environment, try to use Tauri APIs for installation
    try {
      console.log('[PluginStore] Loading Tauri modules via window.__TAURI__...');
      
      // Access Tauri's global object (requires withGlobalTauri: true in tauri.conf.json)
      const tauriGlobal = (window as unknown as { __TAURI__?: Record<string, unknown> }).__TAURI__;
      
      if (!tauriGlobal) {
        throw new Error('Tauri 全局对象不可用');
      }
      
      // Get path and fs from global Tauri object
      const pathApi = tauriGlobal.path as {
        appDataDir: () => Promise<string>;
        join: (...paths: string[]) => Promise<string>;
      };
      
      const fs = tauriGlobal.fs as {
        exists: (path: string) => Promise<boolean>;
        mkdir: (path: string, options?: { recursive?: boolean }) => Promise<void>;
        remove: (path: string, options?: { recursive?: boolean }) => Promise<void>;
        writeFile: (path: string, data: Uint8Array) => Promise<void>;
      };
      
      if (!pathApi || !fs) {
        throw new Error('Tauri path/fs API 不可用');
      }
      
      console.log('[PluginStore] Tauri modules loaded successfully');
      
      onProgress?.({ status: 'downloading', progress: 30, message: '获取插件目录...' });
      
      // Get app data directory
      const appData = await pathApi.appDataDir();
      const pluginsDir = await pathApi.join(appData, 'extensions', 'external');
      
      // Ensure directory exists
      if (!(await fs.exists(pluginsDir))) {
        await fs.mkdir(pluginsDir, { recursive: true });
      }
      
      // Plugin folder name
      const pluginFolderName = plugin.path?.split('/').pop() || 
        plugin.id.split('.').pop() || 
        plugin.id;
      
      const pluginDir = await pathApi.join(pluginsDir, pluginFolderName);
      
      onProgress?.({ status: 'downloading', progress: 50, message: '下载插件文件...' });
      
      // Download plugin files from GitHub
      const httpClient = await getHttpClient();
      const remotePath = plugin.path ? `plugins/${plugin.path}` : `plugins/${pluginFolderName}`;
      
      // Get file list from GitHub API
      const apiUrl = `https://api.github.com/repos/${plugin.repo}/contents/${remotePath}?ref=${branch}`;
      const listResponse = await httpClient(apiUrl, {
        headers: { 'Accept': 'application/vnd.github.v3+json' },
      });
      
      if (!listResponse.ok) {
        throw new Error('无法获取插件文件列表');
      }
      
      const files = await listResponse.json() as Array<{ name: string; download_url: string; type: string }>;
      
      // Remove existing if updating
      if (await fs.exists(pluginDir)) {
        await fs.remove(pluginDir, { recursive: true });
      }
      await fs.mkdir(pluginDir, { recursive: true });
      
      // Download each file
      let downloaded = 0;
      for (const file of files) {
        if (file.type === 'file' && file.download_url) {
          onProgress?.({ 
            status: 'downloading', 
            progress: 50 + Math.round((downloaded / files.length) * 40),
            message: `下载: ${file.name}` 
          });
          
          const fileResponse = await httpClient(file.download_url);
          if (fileResponse.ok) {
            const content = await fileResponse.arrayBuffer();
            const filePath = await pathApi.join(pluginDir, file.name);
            await fs.writeFile(filePath, new Uint8Array(content));
          }
          downloaded++;
        }
      }
      
      // Save install info
      onProgress?.({ status: 'installing', progress: 95, message: '保存安装信息...' });
      saveInstalledPlugin(plugin, pluginDir);
      
      onProgress?.({ status: 'done', progress: 100, message: '安装完成！' });
      
      return {
        success: true,
        message: '插件安装成功！重启应用后生效。',
        needsRestart: true,
      };
      
    } catch (e) {
      console.error('[PluginStore] Tauri install failed:', e);
      // Fall through to manual install
    }
  }
  
  // Web mode or Tauri install failed - provide download URL
  onProgress?.({ status: 'done', progress: 100 });
  
  // Open download URL
  window.open(downloadUrl, '_blank');
  
  return {
    success: true,
    message: isTauri 
      ? '自动安装失败，已打开下载页面。请手动解压到插件目录。'
      : 'Web 版本需要手动安装。请下载并解压到 extensions/external/ 目录。',
    needsRestart: false,
  };
}

export async function uninstallPlugin(pluginId: string): Promise<{ success: boolean; message: string }> {
  if (!isTauriEnv()) {
    removeInstalledPlugin(pluginId);
    return { success: true, message: 'Web 版本需要手动删除插件文件夹' };
  }
  
  try {
    const tauriGlobal = (window as unknown as { __TAURI__?: Record<string, unknown> }).__TAURI__;
    if (!tauriGlobal?.fs) {
      removeInstalledPlugin(pluginId);
      return { success: true, message: '已从列表移除，请手动删除插件文件夹' };
    }
    
    const fs = tauriGlobal.fs as {
      exists: (path: string) => Promise<boolean>;
      remove: (path: string, options?: { recursive?: boolean }) => Promise<void>;
    };
    
    const installed = getInstalledPluginsInfo();
    const pluginInfo = installed[pluginId];
    
    if (pluginInfo?.path && await fs.exists(pluginInfo.path)) {
      await fs.remove(pluginInfo.path, { recursive: true });
    }
    
    removeInstalledPlugin(pluginId);
    
    return { success: true, message: '插件已卸载，重启应用后生效' };
  } catch (e) {
    removeInstalledPlugin(pluginId);
    return { success: true, message: '已从列表移除，请手动删除插件文件夹' };
  }
}

// ============================================================================
// Search & Filter
// ============================================================================

export function searchPlugins(plugins: PluginInfo[], query: string, lang: string): PluginInfo[] {
  if (!query.trim()) return plugins;
  
  const q = query.toLowerCase();
  return plugins.filter(p => {
    const name = lang === 'zh' ? p.name.zh : p.name.en;
    const desc = lang === 'zh' ? p.description.zh : p.description.en;
    return (
      name.toLowerCase().includes(q) ||
      desc.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q) ||
      p.author.toLowerCase().includes(q) ||
      p.tags?.some(t => t.toLowerCase().includes(q))
    );
  });
}

export function filterByCategory(plugins: PluginInfo[], category: string): PluginInfo[] {
  if (category === 'all') return plugins;
  return plugins.filter(p => p.category === category);
}

// ============================================================================
// Backward Compatibility
// ============================================================================

/** @deprecated Use saveInstalledPlugin instead */
export function markPluginInstalled(pluginId: string): void {
  const installed = getInstalledPluginsInfo();
  if (!installed[pluginId]) {
    installed[pluginId] = {
      id: pluginId,
      version: '0.0.0',
      installedAt: new Date().toISOString(),
    };
    localStorage.setItem(INSTALLED_PLUGINS_KEY, JSON.stringify(installed));
  }
}

/** @deprecated Use removeInstalledPlugin instead */
export function markPluginUninstalled(pluginId: string): void {
  removeInstalledPlugin(pluginId);
}

/** @deprecated Use installPlugin instead */
export async function downloadPlugin(plugin: PluginInfo): Promise<{ 
  success: boolean; 
  message: string;
  downloadUrl?: string;
}> {
  const branch = plugin.branch || 'main';
  const downloadUrl = `https://github.com/${plugin.repo}/archive/refs/heads/${branch}.zip`;
  
  return {
    success: true,
    message: isTauriEnv() 
      ? '请下载插件并解压到 extensions/external/ 目录，然后重启应用。'
      : 'Web 版本需要手动安装插件。',
    downloadUrl,
  };
}
