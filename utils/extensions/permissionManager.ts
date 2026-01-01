/**
 * Permission Manager - 扩展权限管理器
 * 检查和管理扩展的权限请求
 */

import {
  ExtensionPermission,
  IExtensionManifest,
  Disposable,
} from '../../types/extension';

// ============================================================================
// 权限检查结果
// ============================================================================

export interface IPermissionCheckResult {
  granted: boolean;
  permission: ExtensionPermission;
  reason?: string;
}

// ============================================================================
// 权限管理器接口
// ============================================================================

export interface IPermissionManager {
  /** 检查扩展是否有指定权限 */
  checkPermission(extensionId: string, permission: ExtensionPermission): boolean;
  
  /** 检查多个权限 */
  checkPermissions(extensionId: string, permissions: ExtensionPermission[]): IPermissionCheckResult[];
  
  /** 获取扩展的所有权限 */
  getPermissions(extensionId: string): ExtensionPermission[];
  
  /** 注册扩展权限 */
  registerExtension(extensionId: string, permissions: ExtensionPermission[]): void;
  
  /** 注销扩展权限 */
  unregisterExtension(extensionId: string): void;
  
  /** 请求权限（显示提示） */
  requestPermission(
    extensionId: string,
    permission: ExtensionPermission,
    reason?: string
  ): Promise<boolean>;
  
  /** 设置权限请求处理器 */
  setPermissionRequestHandler(
    handler: (extensionId: string, permission: ExtensionPermission, reason?: string) => Promise<boolean>
  ): void;
  
  /** 获取权限描述 */
  getPermissionDescription(permission: ExtensionPermission): string;
  
  /** 监听权限变化 */
  onPermissionChange(handler: (extensionId: string, permissions: ExtensionPermission[]) => void): Disposable;
}

// ============================================================================
// 权限描述
// ============================================================================

const PERMISSION_DESCRIPTIONS: Record<ExtensionPermission, { zh: string; en: string }> = {
  nodes: {
    zh: '读取和修改节点数据',
    en: 'Read and modify node data',
  },
  cables: {
    zh: '读取和修改连线数据',
    en: 'Read and modify cable data',
  },
  storage: {
    zh: '使用本地存储保存数据',
    en: 'Use local storage to save data',
  },
  network: {
    zh: '访问网络资源',
    en: 'Access network resources',
  },
  clipboard: {
    zh: '读取和写入剪贴板',
    en: 'Read and write clipboard',
  },
  filesystem: {
    zh: '访问文件系统',
    en: 'Access file system',
  },
};

// ============================================================================
// 权限管理器实现
// ============================================================================

class PermissionManager implements IPermissionManager {
  private extensionPermissions: Map<string, Set<ExtensionPermission>> = new Map();
  private changeHandlers: Set<(extensionId: string, permissions: ExtensionPermission[]) => void> = new Set();
  private permissionRequestHandler: ((
    extensionId: string,
    permission: ExtensionPermission,
    reason?: string
  ) => Promise<boolean>) | null = null;

  checkPermission(extensionId: string, permission: ExtensionPermission): boolean {
    const permissions = this.extensionPermissions.get(extensionId);
    return permissions?.has(permission) ?? false;
  }

  checkPermissions(extensionId: string, permissions: ExtensionPermission[]): IPermissionCheckResult[] {
    return permissions.map(permission => ({
      granted: this.checkPermission(extensionId, permission),
      permission,
    }));
  }

  getPermissions(extensionId: string): ExtensionPermission[] {
    const permissions = this.extensionPermissions.get(extensionId);
    return permissions ? Array.from(permissions) : [];
  }

  registerExtension(extensionId: string, permissions: ExtensionPermission[]): void {
    this.extensionPermissions.set(extensionId, new Set(permissions));
    this.notifyChange(extensionId, permissions);
  }

  unregisterExtension(extensionId: string): void {
    if (this.extensionPermissions.delete(extensionId)) {
      this.notifyChange(extensionId, []);
    }
  }

  async requestPermission(
    extensionId: string,
    permission: ExtensionPermission,
    reason?: string
  ): Promise<boolean> {
    // 如果已有权限，直接返回
    if (this.checkPermission(extensionId, permission)) {
      return true;
    }

    // 使用自定义处理器或默认处理
    if (this.permissionRequestHandler) {
      const granted = await this.permissionRequestHandler(extensionId, permission, reason);
      if (granted) {
        const permissions = this.extensionPermissions.get(extensionId) || new Set();
        permissions.add(permission);
        this.extensionPermissions.set(extensionId, permissions);
        this.notifyChange(extensionId, Array.from(permissions));
      }
      return granted;
    }

    // 默认：使用 confirm 对话框
    const description = this.getPermissionDescription(permission);
    const message = reason
      ? `扩展 "${extensionId}" 请求权限：${description}\n\n原因：${reason}`
      : `扩展 "${extensionId}" 请求权限：${description}`;
    
    const granted = window.confirm(message);
    if (granted) {
      const permissions = this.extensionPermissions.get(extensionId) || new Set();
      permissions.add(permission);
      this.extensionPermissions.set(extensionId, permissions);
      this.notifyChange(extensionId, Array.from(permissions));
    }
    return granted;
  }

  setPermissionRequestHandler(
    handler: (extensionId: string, permission: ExtensionPermission, reason?: string) => Promise<boolean>
  ): void {
    this.permissionRequestHandler = handler;
  }

  getPermissionDescription(permission: ExtensionPermission): string {
    const desc = PERMISSION_DESCRIPTIONS[permission];
    // 简单的语言检测
    const isZh = typeof navigator !== 'undefined' && navigator.language.startsWith('zh');
    return isZh ? desc.zh : desc.en;
  }

  onPermissionChange(
    handler: (extensionId: string, permissions: ExtensionPermission[]) => void
  ): Disposable {
    this.changeHandlers.add(handler);
    return {
      dispose: () => this.changeHandlers.delete(handler),
    };
  }

  private notifyChange(extensionId: string, permissions: ExtensionPermission[]): void {
    this.changeHandlers.forEach(handler => {
      try {
        handler(extensionId, permissions);
      } catch (e) {
        console.error('[PermissionManager] Change handler error:', e);
      }
    });
  }
}

// ============================================================================
// 权限检查装饰器
// ============================================================================

/**
 * 创建权限检查包装器
 * 在执行操作前检查权限
 */
export function withPermissionCheck<T extends (...args: unknown[]) => unknown>(
  extensionId: string,
  permission: ExtensionPermission,
  fn: T,
  permissionManager: IPermissionManager
): T {
  return ((...args: unknown[]) => {
    if (!permissionManager.checkPermission(extensionId, permission)) {
      throw new Error(`Permission denied: ${permission}`);
    }
    return fn(...args);
  }) as T;
}

// ============================================================================
// 单例管理
// ============================================================================

let permissionManagerInstance: IPermissionManager | null = null;

/**
 * 获取权限管理器单例
 */
export function getPermissionManager(): IPermissionManager {
  if (!permissionManagerInstance) {
    permissionManagerInstance = new PermissionManager();
  }
  return permissionManagerInstance;
}

/**
 * 重置权限管理器（用于测试）
 */
export function resetPermissionManager(): void {
  permissionManagerInstance = null;
}
