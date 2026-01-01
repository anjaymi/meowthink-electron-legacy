/**
 * UI API - 扩展 UI 贡献 API
 * 提供通知、对话框、命令注册等 UI 相关功能
 */

import {
  ICommand,
  IMenuItem,
  IToolbarButton,
  ISidebarPanel,
  INodeDecorator,
  IDialogOptions,
  DialogResult,
  Disposable,
  ThemeColors,
  I18nString,
} from '../../types/extension';
import { Theme } from '../../types';

// ============================================================================
// 通知系统
// ============================================================================

export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export interface INotification {
  id: string;
  message: string;
  type: NotificationType;
  duration?: number;
  timestamp: number;
}

export interface INotificationAPI {
  show(message: string, type?: NotificationType, duration?: number): string;
  dismiss(id: string): void;
  dismissAll(): void;
  getAll(): INotification[];
  onNotification(handler: (notification: INotification) => void): Disposable;
  onDismiss(handler: (id: string) => void): Disposable;
}

/**
 * 创建通知 API
 */
export function createNotificationAPI(): INotificationAPI {
  const notifications: Map<string, INotification> = new Map();
  const notificationHandlers: Set<(notification: INotification) => void> = new Set();
  const dismissHandlers: Set<(id: string) => void> = new Set();
  let notificationCounter = 0;

  return {
    show(message: string, type: NotificationType = 'info', duration = 3000): string {
      const id = `notification_${++notificationCounter}_${Date.now()}`;
      const notification: INotification = {
        id,
        message,
        type,
        duration,
        timestamp: Date.now(),
      };
      
      notifications.set(id, notification);
      
      // 通知所有监听器
      notificationHandlers.forEach(handler => {
        try {
          handler(notification);
        } catch (e) {
          console.error('[UIApi] Notification handler error:', e);
        }
      });

      // 自动消失
      if (duration > 0) {
        setTimeout(() => {
          this.dismiss(id);
        }, duration);
      }

      return id;
    },

    dismiss(id: string): void {
      if (notifications.has(id)) {
        notifications.delete(id);
        dismissHandlers.forEach(handler => {
          try {
            handler(id);
          } catch (e) {
            console.error('[UIApi] Dismiss handler error:', e);
          }
        });
      }
    },

    dismissAll(): void {
      const ids = Array.from(notifications.keys());
      ids.forEach(id => this.dismiss(id));
    },

    getAll(): INotification[] {
      return Array.from(notifications.values());
    },

    onNotification(handler: (notification: INotification) => void): Disposable {
      notificationHandlers.add(handler);
      return {
        dispose: () => notificationHandlers.delete(handler),
      };
    },

    onDismiss(handler: (id: string) => void): Disposable {
      dismissHandlers.add(handler);
      return {
        dispose: () => dismissHandlers.delete(handler),
      };
    },
  };
}

// ============================================================================
// 对话框系统
// ============================================================================

export interface IDialogAPI {
  show(options: IDialogOptions): Promise<DialogResult>;
  confirm(title: string, message: string): Promise<boolean>;
  alert(title: string, message: string): Promise<void>;
  prompt(title: string, message: string, defaultValue?: string): Promise<string | null>;
}

export type DialogHandler = (options: IDialogOptions) => Promise<DialogResult>;

/**
 * 创建对话框 API
 * 默认使用浏览器原生对话框，可通过 setHandler 替换为自定义实现
 */
export function createDialogAPI(): IDialogAPI & { setHandler: (handler: DialogHandler) => void } {
  let customHandler: DialogHandler | null = null;

  const defaultHandler: DialogHandler = async (options: IDialogOptions): Promise<DialogResult> => {
    const { title, message, type = 'info', buttons } = options;
    const fullMessage = `${title}\n\n${message}`;

    if (type === 'confirm' || buttons?.length === 2) {
      const result = window.confirm(fullMessage);
      return { button: result ? 0 : 1, cancelled: !result };
    } else {
      window.alert(fullMessage);
      return { button: 0, cancelled: false };
    }
  };

  return {
    setHandler(handler: DialogHandler): void {
      customHandler = handler;
    },

    async show(options: IDialogOptions): Promise<DialogResult> {
      const handler = customHandler || defaultHandler;
      return handler(options);
    },

    async confirm(title: string, message: string): Promise<boolean> {
      const result = await this.show({
        title,
        message,
        type: 'confirm',
        buttons: ['确定', '取消'],
      });
      return result.button === 0 && !result.cancelled;
    },

    async alert(title: string, message: string): Promise<void> {
      await this.show({
        title,
        message,
        type: 'info',
      });
    },

    async prompt(title: string, message: string, defaultValue = ''): Promise<string | null> {
      // 浏览器原生 prompt
      const result = window.prompt(`${title}\n\n${message}`, defaultValue);
      return result;
    },
  };
}

// ============================================================================
// 主题 API
// ============================================================================

export interface IThemeAPI {
  getCurrent(): Theme;
  getColors(): ThemeColors;
  onChange(handler: (theme: Theme) => void): Disposable;
}

export interface ThemeAPIOptions {
  getCurrentTheme: () => Theme;
  subscribeThemeChange: (handler: (theme: Theme) => void) => Disposable;
}

/**
 * 从 CSS 变量获取主题颜色
 */
export function getThemeColorsFromCSS(): ThemeColors {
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

/**
 * 创建主题 API
 */
export function createThemeAPI(options: ThemeAPIOptions): IThemeAPI {
  return {
    getCurrent: options.getCurrentTheme,
    getColors: getThemeColorsFromCSS,
    onChange: options.subscribeThemeChange,
  };
}

// ============================================================================
// 命令 API
// ============================================================================

export interface ICommandAPI {
  register(command: ICommand): Disposable;
  execute(commandId: string, ...args: unknown[]): Promise<void>;
  getAll(): ICommand[];
  get(commandId: string): ICommand | undefined;
}

/**
 * 创建命令 API
 */
export function createCommandAPI(): ICommandAPI {
  const commands: Map<string, ICommand> = new Map();

  return {
    register(command: ICommand): Disposable {
      if (commands.has(command.id)) {
        console.warn(`[UIApi] Command ${command.id} already registered, overwriting`);
      }
      commands.set(command.id, command);
      return {
        dispose: () => commands.delete(command.id),
      };
    },

    async execute(commandId: string, ...args: unknown[]): Promise<void> {
      const command = commands.get(commandId);
      if (!command) {
        throw new Error(`Command not found: ${commandId}`);
      }
      await command.handler(...args);
    },

    getAll(): ICommand[] {
      return Array.from(commands.values());
    },

    get(commandId: string): ICommand | undefined {
      return commands.get(commandId);
    },
  };
}

// ============================================================================
// 国际化辅助
// ============================================================================

/**
 * 解析国际化字符串
 */
export function resolveI18nString(value: string | I18nString, locale: string): string {
  if (typeof value === 'string') {
    return value;
  }
  return value[locale] || value.en || Object.values(value)[0] || '';
}

// ============================================================================
// 全局 UI API 单例
// ============================================================================

let globalNotificationAPI: INotificationAPI | null = null;
let globalDialogAPI: (IDialogAPI & { setHandler: (handler: DialogHandler) => void }) | null = null;
let globalCommandAPI: ICommandAPI | null = null;

/**
 * 获取全局通知 API
 */
export function getNotificationAPI(): INotificationAPI {
  if (!globalNotificationAPI) {
    globalNotificationAPI = createNotificationAPI();
  }
  return globalNotificationAPI;
}

/**
 * 获取全局对话框 API
 */
export function getDialogAPI(): IDialogAPI & { setHandler: (handler: DialogHandler) => void } {
  if (!globalDialogAPI) {
    globalDialogAPI = createDialogAPI();
  }
  return globalDialogAPI;
}

/**
 * 获取全局命令 API
 */
export function getCommandAPI(): ICommandAPI {
  if (!globalCommandAPI) {
    globalCommandAPI = createCommandAPI();
  }
  return globalCommandAPI;
}

/**
 * 重置所有全局 API（用于测试）
 */
export function resetGlobalUIAPIs(): void {
  globalNotificationAPI = null;
  globalDialogAPI = null;
  globalCommandAPI = null;
}
