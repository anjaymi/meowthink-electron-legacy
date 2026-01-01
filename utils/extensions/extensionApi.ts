/**
 * Extension API - 扩展 API 实现
 * 提供给扩展开发者的接口集合
 */

import {
  IExtensionAPI,
  Disposable,
  ICommand,
  IMenuItem,
  IToolbarButton,
  ISidebarPanel,
  INodeDecorator,
  IDialogOptions,
  DialogResult,
  ThemeColors,
} from '../../types/extension';
import { NodeData, CableData, Theme } from '../../types';

// ============================================================================
// Global API Instance (for dynamic extension loading)
// ============================================================================

let globalExtensionAPI: IExtensionAPI | null = null;

/**
 * Set the global extension API instance
 * Called during app initialization
 */
export function setExtensionAPI(api: IExtensionAPI): void {
  globalExtensionAPI = api;
}

/**
 * Get the global extension API instance
 * Used when dynamically loading extensions after app init
 */
export function getExtensionAPI(): IExtensionAPI | null {
  return globalExtensionAPI;
}

// ============================================================================
// API 工厂函数类型
// ============================================================================

export interface ExtensionAPIFactoryOptions {
  extensionId: string;
  // 节点操作回调
  getNodes: () => NodeData[];
  getNodeById: (id: number) => NodeData | undefined;
  createNode: (data: Partial<NodeData>) => NodeData;
  updateNode: (id: number, data: Partial<NodeData>) => void;
  deleteNode: (id: number) => void;
  getSelectedNodes: () => NodeData[];
  // 连线操作回调
  getCables: () => CableData[];
  createCable: (from: number, to: number, label?: string) => CableData;
  deleteCable: (from: number, to: number) => void;
  // 事件回调
  subscribeEvent: (event: string, handler: (...args: unknown[]) => void) => Disposable;
  // UI 回调
  showToast: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  // 主题回调
  getCurrentTheme: () => Theme;
  // 国际化回调
  translate: (key: string) => string;
  getLocale: () => string;
  // UI 注册回调
  registerCommand: (command: ICommand) => Disposable;
  registerMenuItem: (item: IMenuItem) => Disposable;
  registerToolbarButton: (button: IToolbarButton) => Disposable;
  registerSidebarPanel: (panel: ISidebarPanel) => Disposable;
  registerNodeDecorator: (decorator: INodeDecorator) => Disposable;
}

// ============================================================================
// 存储 API 实现
// ============================================================================

function createStorageApi(extensionId: string) {
  const storageKey = `meowthink_ext_${extensionId}`;
  
  const loadStorage = (): Record<string, unknown> => {
    try {
      const data = localStorage.getItem(storageKey);
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  };

  const saveStorage = (data: Record<string, unknown>): void => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch (e) {
      console.error(`[ExtensionAPI] Storage save failed for ${extensionId}:`, e);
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
  };
}

// ============================================================================
// 剪贴板 API 实现
// ============================================================================

function createClipboardApi() {
  const NODES_MIME_TYPE = 'application/x-meowthink-nodes';
  let nodesClipboard: NodeData[] | null = null;

  return {
    async writeText(text: string): Promise<void> {
      try {
        await navigator.clipboard.writeText(text);
      } catch (e) {
        console.error('[ExtensionAPI] Clipboard write failed:', e);
        throw e;
      }
    },
    async readText(): Promise<string> {
      try {
        return await navigator.clipboard.readText();
      } catch (e) {
        console.error('[ExtensionAPI] Clipboard read failed:', e);
        throw e;
      }
    },
    async writeNodes(nodes: NodeData[]): Promise<void> {
      // 使用内存存储节点数据（跨标签页不可用）
      nodesClipboard = JSON.parse(JSON.stringify(nodes));
      // 同时写入文本版本
      try {
        await navigator.clipboard.writeText(JSON.stringify(nodes));
      } catch {
        // 忽略文本写入失败
      }
    },
    async readNodes(): Promise<NodeData[] | null> {
      if (nodesClipboard) {
        return JSON.parse(JSON.stringify(nodesClipboard));
      }
      // 尝试从文本剪贴板读取
      try {
        const text = await navigator.clipboard.readText();
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed) && parsed.every(n => typeof n.id === 'number')) {
          return parsed as NodeData[];
        }
      } catch {
        // 忽略解析失败
      }
      return null;
    },
  };
}

// ============================================================================
// 主题颜色获取
// ============================================================================

function getThemeColors(): ThemeColors {
  // 从 CSS 变量获取主题颜色
  const getVar = (name: string, fallback: string): string => {
    if (typeof document === 'undefined') return fallback;
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  };

  return {
    background: getVar('--bg-primary', '#1a1a2e'),
    foreground: getVar('--text-primary', '#ffffff'),
    primary: getVar('--accent-primary', '#00d4ff'),
    secondary: getVar('--accent-secondary', '#ff6b6b'),
    accent: getVar('--accent-primary', '#00d4ff'),
    border: getVar('--border-color', '#333'),
    error: getVar('--color-error', '#ff4444'),
    warning: getVar('--color-warning', '#ffaa00'),
    success: getVar('--color-success', '#44ff44'),
  };
}

// ============================================================================
// API 工厂
// ============================================================================

/**
 * 创建扩展 API 实例
 * 每个扩展获得独立的 API 实例，确保隔离
 */
export function createExtensionAPI(options: ExtensionAPIFactoryOptions): IExtensionAPI {
  const {
    extensionId,
    getNodes,
    getNodeById,
    createNode,
    updateNode,
    deleteNode,
    getSelectedNodes,
    getCables,
    createCable,
    deleteCable,
    subscribeEvent,
    showToast,
    getCurrentTheme,
    translate,
    getLocale,
    registerCommand,
    registerMenuItem,
    registerToolbarButton,
    registerSidebarPanel,
    registerNodeDecorator,
  } = options;

  // 事件订阅追踪（用于自动清理）
  const subscriptions: Disposable[] = [];

  const api: IExtensionAPI = {
    // 节点操作
    nodes: {
      getAll: () => {
        // 返回副本，防止直接修改
        return JSON.parse(JSON.stringify(getNodes()));
      },
      getById: (id: number) => {
        const node = getNodeById(id);
        return node ? JSON.parse(JSON.stringify(node)) : undefined;
      },
      create: (data: Partial<NodeData>) => {
        return createNode(data);
      },
      update: (id: number, data: Partial<NodeData>) => {
        updateNode(id, data);
      },
      delete: (id: number) => {
        deleteNode(id);
      },
      getSelected: () => {
        return JSON.parse(JSON.stringify(getSelectedNodes()));
      },
    },

    // 连线操作
    cables: {
      getAll: () => {
        return JSON.parse(JSON.stringify(getCables()));
      },
      create: (from: number, to: number, label?: string) => {
        return createCable(from, to, label);
      },
      delete: (from: number, to: number) => {
        deleteCable(from, to);
      },
      getConnected: (nodeId: number) => {
        const cables = getCables();
        return cables.filter(c => c.from === nodeId || c.to === nodeId);
      },
    },

    // 事件订阅
    events: {
      on: (event: string, handler: (...args: unknown[]) => void) => {
        const disposable = subscribeEvent(event, handler);
        subscriptions.push(disposable);
        return disposable;
      },
      once: (event: string, handler: (...args: unknown[]) => void) => {
        const wrappedHandler = (...args: unknown[]) => {
          disposable.dispose();
          handler(...args);
        };
        const disposable = subscribeEvent(event, wrappedHandler);
        subscriptions.push(disposable);
        return disposable;
      },
    },

    // 存储
    storage: createStorageApi(extensionId),

    // UI 贡献
    ui: {
      registerCommand: (command: ICommand) => {
        const disposable = registerCommand(command);
        subscriptions.push(disposable);
        return disposable;
      },
      registerMenuItem: (item: IMenuItem) => {
        const disposable = registerMenuItem(item);
        subscriptions.push(disposable);
        return disposable;
      },
      registerToolbarButton: (button: IToolbarButton) => {
        const disposable = registerToolbarButton(button);
        subscriptions.push(disposable);
        return disposable;
      },
      registerSidebarPanel: (panel: ISidebarPanel) => {
        const disposable = registerSidebarPanel(panel);
        subscriptions.push(disposable);
        return disposable;
      },
      registerNodeDecorator: (decorator: INodeDecorator) => {
        const disposable = registerNodeDecorator(decorator);
        subscriptions.push(disposable);
        return disposable;
      },
      showNotification: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => {
        showToast(message, type);
      },
      showDialog: async (options: IDialogOptions): Promise<DialogResult> => {
        // 简单实现：使用 confirm/alert
        // 实际实现应该使用自定义 Modal
        if (options.type === 'confirm') {
          const result = window.confirm(`${options.title}\n\n${options.message}`);
          return { button: result ? 0 : 1, cancelled: !result };
        } else {
          window.alert(`${options.title}\n\n${options.message}`);
          return { button: 0, cancelled: false };
        }
      },
    },

    // 主题
    theme: {
      getCurrent: () => getCurrentTheme(),
      getColors: () => getThemeColors(),
      onChange: (handler: (theme: Theme) => void) => {
        const disposable = subscribeEvent('themeChange', (theme) => handler(theme as Theme));
        subscriptions.push(disposable);
        return disposable;
      },
    },

    // 剪贴板
    clipboard: createClipboardApi(),

    // 国际化
    i18n: {
      t: (key: string, params?: Record<string, string>) => {
        let text = translate(key);
        if (params) {
          for (const [k, v] of Object.entries(params)) {
            text = text.replace(`{${k}}`, v);
          }
        }
        return text;
      },
      getLocale: () => getLocale(),
    },
  };

  return api;
}

// ============================================================================
// 空 API（用于测试或占位）
// ============================================================================

export function createNullExtensionAPI(extensionId: string): IExtensionAPI {
  const noop = () => {};
  const noopAsync = async () => {};
  const noopDisposable = (): Disposable => ({ dispose: noop });

  return {
    nodes: {
      getAll: () => [],
      getById: () => undefined,
      create: () => ({ id: 0, type: 'normal', x: 0, y: 0 } as NodeData),
      update: noop,
      delete: noop,
      getSelected: () => [],
    },
    cables: {
      getAll: () => [],
      create: () => ({ from: 0, to: 0 }),
      delete: noop,
      getConnected: () => [],
    },
    events: {
      on: noopDisposable,
      once: noopDisposable,
    },
    storage: createStorageApi(extensionId),
    ui: {
      registerCommand: noopDisposable,
      registerMenuItem: noopDisposable,
      registerToolbarButton: noopDisposable,
      registerSidebarPanel: noopDisposable,
      registerNodeDecorator: noopDisposable,
      showNotification: noop,
      showDialog: async () => ({ button: 0, cancelled: true }),
    },
    theme: {
      getCurrent: () => 'lab' as Theme,
      getColors: getThemeColors,
      onChange: noopDisposable,
    },
    clipboard: {
      writeText: noopAsync,
      readText: async () => '',
      writeNodes: noopAsync,
      readNodes: async () => null,
    },
    i18n: {
      t: (key) => key,
      getLocale: () => 'zh',
    },
  };
}
