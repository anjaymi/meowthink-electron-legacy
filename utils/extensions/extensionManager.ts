/**
 * Extension Manager - 扩展管理器核心
 * 负责扩展的注册、加载、启用/禁用、生命周期管理
 */

import {
  IExtensionManifest,
  IExtensionInfo,
  ExtensionState,
  ExtensionEvent,
  ExtensionSource,
  IInstalledExtension,
  IExtensionStorage,
  IExtensionError,
  ExtensionErrorCode,
  CompatibilityResult,
  CompatibilityIssue,
  Disposable,
} from '../../types/extension';

// ============================================================================
// 常量
// ============================================================================

const STORAGE_KEY = 'meowthink_extensions';
const APP_VERSION = '0.56.0';

// ============================================================================
// 事件处理
// ============================================================================

type EventHandler = (extensionId: string, data?: unknown) => void;

interface EventEmitter {
  handlers: Map<ExtensionEvent, Set<EventHandler>>;
  on(event: ExtensionEvent, handler: EventHandler): Disposable;
  off(event: ExtensionEvent, handler: EventHandler): void;
  emit(event: ExtensionEvent, extensionId: string, data?: unknown): void;
}

function createEventEmitter(): EventEmitter {
  const handlers = new Map<ExtensionEvent, Set<EventHandler>>();
  
  return {
    handlers,
    on(event, handler) {
      if (!handlers.has(event)) {
        handlers.set(event, new Set());
      }
      handlers.get(event)!.add(handler);
      return {
        dispose: () => this.off(event, handler),
      };
    },
    off(event, handler) {
      handlers.get(event)?.delete(handler);
    },
    emit(event, extensionId, data) {
      handlers.get(event)?.forEach(h => {
        try {
          h(extensionId, data);
        } catch (e) {
          console.error(`[ExtensionManager] Event handler error:`, e);
        }
      });
    },
  };
}

// ============================================================================
// Extension Manager 接口
// ============================================================================

export interface IExtensionManager {
  // 扩展注册与加载
  register(manifest: IExtensionManifest, source?: ExtensionSource): Promise<void>;
  unregister(extensionId: string): Promise<void>;
  
  // 状态管理
  enable(extensionId: string): Promise<void>;
  disable(extensionId: string): Promise<void>;
  getState(extensionId: string): ExtensionState | undefined;
  getAllExtensions(): IExtensionInfo[];
  getExtension(extensionId: string): IExtensionInfo | undefined;
  
  // 获取已安装扩展的 manifest
  getInstalledManifest(extensionId: string): IExtensionManifest | undefined;
  
  // 事件
  on(event: ExtensionEvent, handler: EventHandler): Disposable;
  off(event: ExtensionEvent, handler: EventHandler): void;
  
  // 依赖解析
  resolveDependencies(extensionId: string): string[];
  checkCompatibility(manifest: IExtensionManifest): CompatibilityResult;
  
  // 持久化
  save(): void;
  load(): void;
  
  // 错误处理
  setError(extensionId: string, error: string): void;
  clearError(extensionId: string): void;
}

// ============================================================================
// Extension Manager 实现
// ============================================================================

class ExtensionManagerImpl implements IExtensionManager {
  private storage: IExtensionStorage = {
    installed: {},
    enabled: [],
    settings: {},
  };
  
  private states: Map<string, ExtensionState> = new Map();
  private errors: Map<string, string> = new Map();
  private emitter = createEventEmitter();
  private initialized = false;

  constructor() {
    this.load();
  }

  // -------------------------------------------------------------------------
  // 注册与卸载
  // -------------------------------------------------------------------------

  async register(manifest: IExtensionManifest, source: ExtensionSource = 'local'): Promise<void> {
    // 验证 manifest
    const validation = this.validateManifest(manifest);
    if (!validation.valid) {
      throw this.createError(
        ExtensionErrorCode.MANIFEST_INVALID,
        validation.errors.join('; '),
        manifest.id
      );
    }

    // 检查兼容性
    const compat = this.checkCompatibility(manifest);
    if (!compat.compatible) {
      const errorMsg = compat.issues
        .filter(i => i.severity === 'error')
        .map(i => i.message)
        .join('; ');
      throw this.createError(
        ExtensionErrorCode.DEPENDENCY_VERSION_MISMATCH,
        errorMsg,
        manifest.id
      );
    }

    // 注册扩展
    this.storage.installed[manifest.id] = {
      manifest,
      installedAt: Date.now(),
      updatedAt: Date.now(),
      source,
    };
    
    this.states.set(manifest.id, 'registered');
    this.save();
    this.emitter.emit('registered', manifest.id);
  }

  async unregister(extensionId: string): Promise<void> {
    if (!this.storage.installed[extensionId]) {
      return;
    }

    // 先禁用
    if (this.storage.enabled.includes(extensionId)) {
      await this.disable(extensionId);
    }

    // 删除
    delete this.storage.installed[extensionId];
    delete this.storage.settings[extensionId];
    this.states.delete(extensionId);
    this.errors.delete(extensionId);
    
    this.save();
  }

  // -------------------------------------------------------------------------
  // 启用与禁用
  // -------------------------------------------------------------------------

  async enable(extensionId: string): Promise<void> {
    const ext = this.storage.installed[extensionId];
    if (!ext) {
      throw this.createError(
        ExtensionErrorCode.MANIFEST_INVALID,
        `Extension not found: ${extensionId}`,
        extensionId
      );
    }

    if (this.storage.enabled.includes(extensionId)) {
      return; // 已启用
    }

    // 检查依赖
    const deps = this.resolveDependencies(extensionId);
    for (const depId of deps) {
      if (depId !== extensionId && !this.storage.enabled.includes(depId)) {
        throw this.createError(
          ExtensionErrorCode.DEPENDENCY_NOT_FOUND,
          `Dependency not enabled: ${depId}`,
          extensionId
        );
      }
    }

    this.storage.enabled.push(extensionId);
    this.states.set(extensionId, 'active');
    this.errors.delete(extensionId);
    this.save();
    this.emitter.emit('activated', extensionId);
  }

  async disable(extensionId: string): Promise<void> {
    const index = this.storage.enabled.indexOf(extensionId);
    if (index === -1) {
      return; // 未启用
    }

    // 检查是否有其他扩展依赖此扩展
    for (const [id, ext] of Object.entries(this.storage.installed)) {
      if (id === extensionId) continue;
      if (!this.storage.enabled.includes(id)) continue;
      
      const deps = ext.manifest.dependencies || {};
      if (extensionId in deps) {
        throw this.createError(
          ExtensionErrorCode.DEPENDENCY_NOT_FOUND,
          `Cannot disable: ${id} depends on this extension`,
          extensionId
        );
      }
    }

    this.storage.enabled.splice(index, 1);
    this.states.set(extensionId, 'disabled');
    this.save();
    this.emitter.emit('deactivated', extensionId);
  }

  // -------------------------------------------------------------------------
  // 状态查询
  // -------------------------------------------------------------------------

  getState(extensionId: string): ExtensionState | undefined {
    return this.states.get(extensionId);
  }

  getAllExtensions(): IExtensionInfo[] {
    return Object.entries(this.storage.installed).map(([id, ext]) => 
      this.toExtensionInfo(id, ext)
    );
  }

  getExtension(extensionId: string): IExtensionInfo | undefined {
    const ext = this.storage.installed[extensionId];
    if (!ext) return undefined;
    return this.toExtensionInfo(extensionId, ext);
  }

  private toExtensionInfo(id: string, ext: IInstalledExtension): IExtensionInfo {
    const manifest = ext.manifest;
    const state = this.states.get(id) || 'registered';
    const enabled = this.storage.enabled.includes(id);
    
    return {
      id,
      name: this.resolveI18n(manifest.name),
      description: this.resolveI18n(manifest.description),
      usage: manifest.usage ? this.resolveI18n(manifest.usage) : undefined,
      version: manifest.version,
      author: manifest.author,
      icon: manifest.icon,
      category: manifest.category,
      state,
      enabled,
      hasSettings: !!(manifest.contributes?.settings?.length),
      permissions: manifest.permissions || [],
      source: ext.source,
      error: this.errors.get(id),
    };
  }

  // -------------------------------------------------------------------------
  // 事件
  // -------------------------------------------------------------------------

  on(event: ExtensionEvent, handler: EventHandler): Disposable {
    return this.emitter.on(event, handler);
  }

  off(event: ExtensionEvent, handler: EventHandler): void {
    this.emitter.off(event, handler);
  }

  // -------------------------------------------------------------------------
  // 依赖解析
  // -------------------------------------------------------------------------

  resolveDependencies(extensionId: string): string[] {
    const result: string[] = [];
    const visited = new Set<string>();
    const visiting = new Set<string>();

    const visit = (id: string) => {
      if (visited.has(id)) return;
      if (visiting.has(id)) {
        throw this.createError(
          ExtensionErrorCode.CIRCULAR_DEPENDENCY,
          `Circular dependency detected: ${id}`,
          extensionId
        );
      }

      visiting.add(id);
      
      const ext = this.storage.installed[id];
      if (ext?.manifest.dependencies) {
        for (const depId of Object.keys(ext.manifest.dependencies)) {
          visit(depId);
        }
      }

      visiting.delete(id);
      visited.add(id);
      result.push(id);
    };

    visit(extensionId);
    return result;
  }

  checkCompatibility(manifest: IExtensionManifest): CompatibilityResult {
    const issues: CompatibilityIssue[] = [];

    // 检查应用版本
    const requiredVersion = manifest.engines?.meowthink;
    if (requiredVersion && !this.satisfiesVersion(APP_VERSION, requiredVersion)) {
      issues.push({
        type: 'version',
        message: `Requires MeowThink ${requiredVersion}, current is ${APP_VERSION}`,
        severity: 'error',
      });
    }

    // 检查依赖
    if (manifest.dependencies) {
      for (const [depId, versionRange] of Object.entries(manifest.dependencies)) {
        const dep = this.storage.installed[depId];
        if (!dep) {
          issues.push({
            type: 'dependency',
            message: `Missing dependency: ${depId}`,
            severity: 'error',
          });
        } else if (!this.satisfiesVersion(dep.manifest.version, versionRange)) {
          issues.push({
            type: 'dependency',
            message: `Dependency ${depId} version mismatch: requires ${versionRange}, has ${dep.manifest.version}`,
            severity: 'error',
          });
        }
      }
    }

    return {
      compatible: issues.filter(i => i.severity === 'error').length === 0,
      issues,
    };
  }

  // -------------------------------------------------------------------------
  // 持久化
  // -------------------------------------------------------------------------

  save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.storage));
    } catch (e) {
      console.error('[ExtensionManager] Failed to save:', e);
    }
  }

  load(): void {
    if (this.initialized) return;
    
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data) as IExtensionStorage;
        this.storage = {
          installed: parsed.installed || {},
          enabled: parsed.enabled || [],
          settings: parsed.settings || {},
        };
        
        // 清理已删除的扩展（这些扩展不再存在于代码中）
        const removedExtensions = [
          'meowthink.node-templates',
          'meowthink.relationship-analyzer',
          'meowthink.node-search',
          'meowthink.meow-paint',
          'meowthink.random-generator',
        ];
        
        for (const extId of removedExtensions) {
          if (this.storage.installed[extId]) {
            delete this.storage.installed[extId];
            console.log(`[ExtensionManager] Cleaned up removed extension: ${extId}`);
          }
          const enabledIndex = this.storage.enabled.indexOf(extId);
          if (enabledIndex !== -1) {
            this.storage.enabled.splice(enabledIndex, 1);
          }
          if (this.storage.settings[extId]) {
            delete this.storage.settings[extId];
          }
        }
        
        // 恢复状态
        for (const id of Object.keys(this.storage.installed)) {
          if (this.storage.enabled.includes(id)) {
            this.states.set(id, 'active');
          } else {
            this.states.set(id, 'disabled');
          }
        }
        
        // 保存清理后的数据
        this.save();
      }
    } catch (e) {
      console.error('[ExtensionManager] Failed to load:', e);
    }
    
    this.initialized = true;
  }

  // -------------------------------------------------------------------------
  // 辅助方法
  // -------------------------------------------------------------------------

  private validateManifest(manifest: IExtensionManifest): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!manifest.id || typeof manifest.id !== 'string') {
      errors.push('Missing or invalid id');
    }
    if (!manifest.name) {
      errors.push('Missing name');
    }
    if (!manifest.version || !/^\d+\.\d+\.\d+/.test(manifest.version)) {
      errors.push('Missing or invalid version (must be semver)');
    }
    if (!manifest.description) {
      errors.push('Missing description');
    }
    if (!manifest.author) {
      errors.push('Missing author');
    }
    if (!manifest.category) {
      errors.push('Missing category');
    }
    if (!manifest.main) {
      errors.push('Missing main entry point');
    }
    if (!manifest.engines?.meowthink) {
      errors.push('Missing engines.meowthink');
    }

    return { valid: errors.length === 0, errors };
  }

  private satisfiesVersion(version: string, range: string): boolean {
    // 简化版本检查：支持 >=x.y.z 格式
    const match = range.match(/^>=?(\d+)\.(\d+)\.(\d+)/);
    if (!match) return true; // 无法解析则通过
    
    const [, reqMajor, reqMinor, reqPatch] = match.map(Number);
    const [curMajor, curMinor, curPatch] = version.split('.').map(s => parseInt(s, 10));
    
    if (curMajor > reqMajor) return true;
    if (curMajor < reqMajor) return false;
    if (curMinor > reqMinor) return true;
    if (curMinor < reqMinor) return false;
    return curPatch >= reqPatch;
  }

  private resolveI18n(value: string | { en: string; zh: string; [k: string]: string }): string {
    if (typeof value === 'string') return value;
    // 简单实现：优先中文，否则英文
    return value.zh || value.en || Object.values(value)[0] || '';
  }

  private createError(code: ExtensionErrorCode, message: string, extensionId?: string): IExtensionError {
    const error: IExtensionError = { code, message, extensionId };
    if (extensionId) {
      this.errors.set(extensionId, message);
      this.states.set(extensionId, 'error');
      this.emitter.emit('error', extensionId, error);
    }
    return error;
  }

  // -------------------------------------------------------------------------
  // 错误处理
  // -------------------------------------------------------------------------

  setError(extensionId: string, error: string): void {
    this.errors.set(extensionId, error);
    this.states.set(extensionId, 'error');
    
    // 自动禁用出错的扩展
    const index = this.storage.enabled.indexOf(extensionId);
    if (index !== -1) {
      this.storage.enabled.splice(index, 1);
      this.save();
    }
    
    this.emitter.emit('error', extensionId, { message: error });
  }

  clearError(extensionId: string): void {
    this.errors.delete(extensionId);
    if (this.states.get(extensionId) === 'error') {
      this.states.set(extensionId, 'disabled');
    }
  }

  // -------------------------------------------------------------------------
  // 获取已安装扩展的 manifest
  // -------------------------------------------------------------------------

  getInstalledManifest(extensionId: string): IExtensionManifest | undefined {
    return this.storage.installed[extensionId]?.manifest;
  }
}

// ============================================================================
// 单例
// ============================================================================

let instance: ExtensionManagerImpl | null = null;

export function getExtensionManager(): IExtensionManager {
  if (!instance) {
    instance = new ExtensionManagerImpl();
  }
  return instance;
}

// 用于测试：重置单例
export function resetExtensionManager(): void {
  instance = null;
}
