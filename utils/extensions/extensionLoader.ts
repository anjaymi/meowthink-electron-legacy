/**
 * Extension Loader - 扩展加载器
 * 负责扩展的动态加载、激活和停用
 */

import {
  IExtensionManifest,
  IExtensionModule,
  IExtensionContext,
  IExtensionAPI,
  ExtensionErrorCode,
  IExtensionError,
  Disposable,
} from '../../types/extension';
import { getExtensionManager } from './extensionManager';

// ============================================================================
// 扩展实例缓存
// ============================================================================

interface LoadedExtension {
  manifest: IExtensionManifest;
  module: IExtensionModule;
  context: IExtensionContext;
  subscriptions: Disposable[];
}

const loadedExtensions = new Map<string, LoadedExtension>();

// 防止 React StrictMode 导致的重复初始化
let isInitializing = false;
let hasInitialized = false;

// ============================================================================
// Manifest 验证
// ============================================================================

export interface ManifestValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * 验证扩展清单
 */
export function validateManifest(manifest: unknown): ManifestValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!manifest || typeof manifest !== 'object') {
    return { valid: false, errors: ['Manifest must be an object'], warnings: [] };
  }

  const m = manifest as Record<string, unknown>;

  // 必填字段
  if (!m.id || typeof m.id !== 'string') {
    errors.push('Missing or invalid "id" field');
  } else if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(m.id)) {
    errors.push('Invalid "id" format. Use lowercase letters, numbers, hyphens, and dots (e.g., "author.extension-name")');
  }

  if (!m.name) {
    errors.push('Missing "name" field');
  }

  if (!m.version || typeof m.version !== 'string') {
    errors.push('Missing or invalid "version" field');
  } else if (!/^\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?$/.test(m.version)) {
    errors.push('Invalid "version" format. Use semantic versioning (e.g., "1.0.0")');
  }

  if (!m.description) {
    errors.push('Missing "description" field');
  }

  if (!m.author || typeof m.author !== 'string') {
    errors.push('Missing or invalid "author" field');
  }

  if (!m.category || typeof m.category !== 'string') {
    errors.push('Missing or invalid "category" field');
  } else {
    const validCategories = ['builtin', 'productivity', 'visualization', 'export', 'collaboration', 'theme', 'other'];
    if (!validCategories.includes(m.category)) {
      errors.push(`Invalid "category". Must be one of: ${validCategories.join(', ')}`);
    }
  }

  if (!m.main || typeof m.main !== 'string') {
    errors.push('Missing or invalid "main" field');
  }

  if (!m.engines || typeof m.engines !== 'object') {
    errors.push('Missing "engines" field');
  } else {
    const engines = m.engines as Record<string, unknown>;
    if (!engines.meowthink || typeof engines.meowthink !== 'string') {
      errors.push('Missing "engines.meowthink" field');
    }
  }

  // 可选字段验证
  if (m.permissions && !Array.isArray(m.permissions)) {
    errors.push('"permissions" must be an array');
  } else if (Array.isArray(m.permissions)) {
    const validPermissions = ['nodes', 'cables', 'storage', 'network', 'clipboard', 'filesystem'];
    for (const p of m.permissions) {
      if (!validPermissions.includes(p as string)) {
        warnings.push(`Unknown permission: ${p}`);
      }
    }
  }

  if (m.dependencies && typeof m.dependencies !== 'object') {
    errors.push('"dependencies" must be an object');
  }

  if (m.contributes && typeof m.contributes !== 'object') {
    errors.push('"contributes" must be an object');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

// ============================================================================
// 扩展加载
// ============================================================================

/**
 * 创建扩展上下文
 */
function createExtensionContext(extensionId: string, extensionPath: string): IExtensionContext {
  const subscriptions: Disposable[] = [];
  const globalState = new Map<string, unknown>();

  return {
    extensionId,
    extensionPath,
    subscriptions,
    globalState: {
      get<T>(key: string): T | undefined {
        return globalState.get(key) as T | undefined;
      },
      set<T>(key: string, value: T): void {
        globalState.set(key, value);
      },
    },
  };
}

/**
 * 加载扩展模块
 * 注意：实际实现需要根据运行环境（Web/Tauri）调整
 */
export async function loadExtensionModule(
  manifest: IExtensionManifest,
  api: IExtensionAPI
): Promise<void> {
  const extensionId = manifest.id;
  
  // 检查是否已加载
  if (loadedExtensions.has(extensionId)) {
    console.warn(`[ExtensionLoader] Extension already loaded: ${extensionId}`);
    return;
  }

  try {
    // 创建上下文
    const context = createExtensionContext(extensionId, manifest.main);

    // 对于内置扩展，使用动态导入
    // 对于外部扩展，需要实现沙箱加载机制
    let module: IExtensionModule;

    // 从扩展 ID 中提取扩展名（例如 'meowthink.keyboard-shortcuts' -> 'keyboard-shortcuts'）
    const extensionName = extensionId.split('.').pop() || extensionId;
    
    if (manifest.category === 'builtin') {
      // 内置扩展：直接导入
      module = await loadBuiltinExtension(extensionName);
    } else {
      // 外部扩展：尝试加载
      module = await loadExternalExtension(extensionName);
    }

    // 为每个扩展创建包装过的 API，使用正确的扩展 ID 注册 UI 贡献
    const { getUIRegistry } = await import('./uiRegistry');
    const uiRegistry = getUIRegistry();
    
    const wrappedApi: IExtensionAPI = {
      ...api,
      ui: {
        ...api.ui,
        // 使用扩展自己的 ID 注册命令
        registerCommand: (command) => {
          return uiRegistry.registerCommand(extensionId, command);
        },
        registerMenuItem: (item) => {
          return uiRegistry.registerMenuItem(extensionId, item);
        },
        registerToolbarButton: (button) => {
          return uiRegistry.registerToolbarButton(extensionId, button);
        },
        registerSidebarPanel: (panel) => {
          return uiRegistry.registerSidebarPanel(extensionId, panel);
        },
        registerNodeDecorator: (decorator) => {
          return uiRegistry.registerNodeDecorator(extensionId, decorator);
        },
      },
    };

    // 激活扩展（使用包装过的 API）
    await module.activate(context, wrappedApi);

    // 缓存
    loadedExtensions.set(extensionId, {
      manifest,
      module,
      context,
      subscriptions: context.subscriptions,
    });

    console.log(`[ExtensionLoader] Extension loaded: ${extensionId}`);
  } catch (error) {
    const manager = getExtensionManager();
    manager.setError(extensionId, `Failed to load: ${(error as Error).message}`);
    throw error;
  }
}

/**
 * 卸载扩展模块
 */
export async function unloadExtensionModule(extensionId: string): Promise<void> {
  const loaded = loadedExtensions.get(extensionId);
  if (!loaded) {
    return;
  }

  try {
    // 调用 deactivate
    if (loaded.module.deactivate) {
      await loaded.module.deactivate();
    }

    // 清理订阅
    for (const sub of loaded.subscriptions) {
      try {
        sub.dispose();
      } catch (e) {
        console.error(`[ExtensionLoader] Failed to dispose subscription:`, e);
      }
    }

    // 移除缓存
    loadedExtensions.delete(extensionId);

    console.log(`[ExtensionLoader] Extension unloaded: ${extensionId}`);
  } catch (error) {
    console.error(`[ExtensionLoader] Failed to unload ${extensionId}:`, error);
    throw error;
  }
}

/**
 * 检查扩展是否已加载
 */
export function isExtensionLoaded(extensionId: string): boolean {
  return loadedExtensions.has(extensionId);
}

/**
 * 获取已加载的扩展
 */
export function getLoadedExtension(extensionId: string): LoadedExtension | undefined {
  return loadedExtensions.get(extensionId);
}

/**
 * 获取所有已加载的扩展 ID
 */
export function getLoadedExtensionIds(): string[] {
  return Array.from(loadedExtensions.keys());
}

// ============================================================================
// 内置扩展加载
// ============================================================================

/**
 * 加载内置扩展
 * 使用动态导入加载内置扩展模块
 */
async function loadBuiltinExtension(extensionName: string): Promise<IExtensionModule> {
  // 内置扩展路径映射
  const builtinModules: Record<string, () => Promise<IExtensionModule>> = {
    'quick-export': () => import('../../extensions/builtin/quick-export/index').then(m => m.default || m),
    'markdown-exporter': () => import('../../extensions/builtin/markdown-exporter/index').then(m => m.default || m),
    'auto-layout': () => import('../../extensions/builtin/auto-layout/index').then(m => m.default || m),
    'keyboard-shortcuts': () => import('../../extensions/builtin/keyboard-shortcuts/index').then(m => m.default || m),
    'tag-manager': () => import('../../extensions/builtin/tag-manager/index').then(m => m.default || m),
  };

  const loader = builtinModules[extensionName];
  
  if (!loader) {
    console.warn(`[ExtensionLoader] Unknown builtin extension: ${extensionName}`);
    // 返回空模块作为占位符
    return {
      activate: () => {
        console.log(`[ExtensionLoader] Placeholder extension activated: ${extensionName}`);
      },
      deactivate: () => {
        console.log(`[ExtensionLoader] Placeholder extension deactivated: ${extensionName}`);
      },
    };
  }

  return loader();
}

/**
 * 加载外置扩展
 * 使用动态导入加载外置扩展模块
 */
async function loadExternalExtension(extensionName: string): Promise<IExtensionModule> {
  // 外置扩展路径映射
  const externalModules: Record<string, () => Promise<IExtensionModule>> = {
    'ai-image-gen': () => import('../../extensions/external/ai-image-gen/index').then(m => m.default || m),
  };

  const loader = externalModules[extensionName];
  
  if (!loader) {
    console.warn(`[ExtensionLoader] Unknown external extension: ${extensionName}`);
    // 返回空模块作为占位符
    return {
      activate: () => {
        console.log(`[ExtensionLoader] Placeholder extension activated: ${extensionName}`);
      },
      deactivate: () => {
        console.log(`[ExtensionLoader] Placeholder extension deactivated: ${extensionName}`);
      },
    };
  }

  return loader();
}

// ============================================================================
// 批量加载
// ============================================================================

/**
 * 加载所有已启用的扩展
 */
export async function loadEnabledExtensions(api: IExtensionAPI): Promise<void> {
  // 防止并发初始化
  if (isInitializing) {
    console.log('[ExtensionLoader] Already initializing, skipping');
    return;
  }
  
  // 如果已经初始化过，检查扩展是否真的已加载
  // 这样可以处理热重载的情况
  if (hasInitialized && loadedExtensions.size > 0) {
    console.log('[ExtensionLoader] Already initialized with', loadedExtensions.size, 'extensions');
    return;
  }
  
  isInitializing = true;
  
  try {
    const manager = getExtensionManager();
    const extensions = manager.getAllExtensions();
    
    // 按依赖顺序加载
    const enabledExtensions = extensions.filter(ext => ext.enabled);
    
    for (const ext of enabledExtensions) {
      try {
        const manifest = manager.getInstalledManifest(ext.id);
        if (manifest) {
          await loadExtensionModule(manifest, api);
        }
      } catch (error) {
        console.error(`[ExtensionLoader] Failed to load ${ext.id}:`, error);
        // 继续加载其他扩展
      }
    }
    
    hasInitialized = true;
  } finally {
    isInitializing = false;
  }
}

/**
 * 卸载所有扩展
 */
export async function unloadAllExtensions(): Promise<void> {
  const ids = getLoadedExtensionIds();
  
  // 逆序卸载（先卸载依赖者）
  for (const id of ids.reverse()) {
    try {
      await unloadExtensionModule(id);
    } catch (error) {
      console.error(`[ExtensionLoader] Failed to unload ${id}:`, error);
    }
  }
  
  // 重置初始化状态
  hasInitialized = false;
}

/**
 * 重置扩展加载器状态（用于测试或热重载）
 */
export function resetExtensionLoader(): void {
  loadedExtensions.clear();
  isInitializing = false;
  hasInitialized = false;
}
