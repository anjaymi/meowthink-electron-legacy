/**
 * Storage API - 扩展存储 API
 * 为每个扩展提供隔离的存储空间
 */

// ============================================================================
// 类型定义
// ============================================================================

export interface IExtensionStorageAPI {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T): void;
  delete(key: string): void;
  getAll(): Record<string, unknown>;
  clear(): void;
  keys(): string[];
  has(key: string): boolean;
}

// ============================================================================
// 存储前缀
// ============================================================================

const STORAGE_PREFIX = 'meowthink_ext_';

// ============================================================================
// 存储 API 工厂
// ============================================================================

/**
 * 创建扩展专属存储 API
 * 每个扩展的数据存储在独立的命名空间中
 */
export function createExtensionStorage(extensionId: string): IExtensionStorageAPI {
  const storageKey = `${STORAGE_PREFIX}${extensionId}`;

  // 加载存储数据
  const loadStorage = (): Record<string, unknown> => {
    try {
      const data = localStorage.getItem(storageKey);
      if (!data) return {};
      return JSON.parse(data);
    } catch (e) {
      console.error(`[StorageAPI] Failed to load storage for ${extensionId}:`, e);
      return {};
    }
  };

  // 保存存储数据
  const saveStorage = (data: Record<string, unknown>): void => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch (e) {
      console.error(`[StorageAPI] Failed to save storage for ${extensionId}:`, e);
      // 可能是配额超限
      if (e instanceof DOMException && e.name === 'QuotaExceededError') {
        throw new Error('Storage quota exceeded');
      }
      throw e;
    }
  };

  return {
    get<T>(key: string): T | undefined {
      const data = loadStorage();
      return data[key] as T | undefined;
    },

    set<T>(key: string, value: T): void {
      const data = loadStorage();
      data[key] = value;
      saveStorage(data);
    },

    delete(key: string): void {
      const data = loadStorage();
      delete data[key];
      saveStorage(data);
    },

    getAll(): Record<string, unknown> {
      return loadStorage();
    },

    clear(): void {
      try {
        localStorage.removeItem(storageKey);
      } catch (e) {
        console.error(`[StorageAPI] Failed to clear storage for ${extensionId}:`, e);
      }
    },

    keys(): string[] {
      const data = loadStorage();
      return Object.keys(data);
    },

    has(key: string): boolean {
      const data = loadStorage();
      return key in data;
    },
  };
}

// ============================================================================
// 全局存储管理
// ============================================================================

/**
 * 获取所有扩展的存储键
 */
export function getAllExtensionStorageKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(STORAGE_PREFIX)) {
      keys.push(key.slice(STORAGE_PREFIX.length));
    }
  }
  return keys;
}

/**
 * 清除指定扩展的存储
 */
export function clearExtensionStorage(extensionId: string): void {
  const storageKey = `${STORAGE_PREFIX}${extensionId}`;
  try {
    localStorage.removeItem(storageKey);
  } catch (e) {
    console.error(`[StorageAPI] Failed to clear storage for ${extensionId}:`, e);
  }
}

/**
 * 清除所有扩展的存储
 */
export function clearAllExtensionStorage(): void {
  const keys = getAllExtensionStorageKeys();
  for (const key of keys) {
    clearExtensionStorage(key);
  }
}

/**
 * 获取扩展存储大小（字节）
 */
export function getExtensionStorageSize(extensionId: string): number {
  const storageKey = `${STORAGE_PREFIX}${extensionId}`;
  const data = localStorage.getItem(storageKey);
  return data ? new Blob([data]).size : 0;
}

/**
 * 获取所有扩展存储的总大小（字节）
 */
export function getTotalExtensionStorageSize(): number {
  let total = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(STORAGE_PREFIX)) {
      const data = localStorage.getItem(key);
      if (data) {
        total += new Blob([data]).size;
      }
    }
  }
  return total;
}

// ============================================================================
// 存储迁移工具
// ============================================================================

/**
 * 导出扩展存储数据
 */
export function exportExtensionStorage(extensionId: string): string | null {
  const storageKey = `${STORAGE_PREFIX}${extensionId}`;
  return localStorage.getItem(storageKey);
}

/**
 * 导入扩展存储数据
 */
export function importExtensionStorage(extensionId: string, data: string): boolean {
  const storageKey = `${STORAGE_PREFIX}${extensionId}`;
  try {
    // 验证 JSON 格式
    JSON.parse(data);
    localStorage.setItem(storageKey, data);
    return true;
  } catch (e) {
    console.error(`[StorageAPI] Failed to import storage for ${extensionId}:`, e);
    return false;
  }
}
