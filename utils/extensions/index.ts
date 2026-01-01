/**
 * Extension System - 扩展系统导出
 * 统一导出所有扩展相关模块
 */

// 核心管理器
export {
  getExtensionManager,
  resetExtensionManager,
  type IExtensionManager,
} from './extensionManager';

// 扩展加载器
export {
  loadExtension,
  unloadExtension,
  validateManifest,
  loadExtensionState,
  saveExtensionState,
} from './extensionLoader';

// 依赖解析器
export {
  resolveDependencies,
  checkDependencyVersion,
  detectCircularDependencies,
} from './dependencyResolver';

// Extension API
export {
  createExtensionAPI,
  createNullExtensionAPI,
  type ExtensionAPIFactoryOptions,
} from './extensionApi';

// 存储 API
export {
  createExtensionStorage,
  getAllExtensionStorageKeys,
  clearExtensionStorage,
  clearAllExtensionStorage,
  getExtensionStorageSize,
  getTotalExtensionStorageSize,
  exportExtensionStorage,
  importExtensionStorage,
  type IExtensionStorageAPI,
} from './storageApi';

// UI API
export {
  createNotificationAPI,
  createDialogAPI,
  createThemeAPI,
  createCommandAPI,
  getNotificationAPI,
  getDialogAPI,
  getCommandAPI,
  resetGlobalUIAPIs,
  getThemeColorsFromCSS,
  resolveI18nString,
  type INotificationAPI,
  type INotification,
  type NotificationType,
  type IDialogAPI,
  type DialogHandler,
  type IThemeAPI,
  type ThemeAPIOptions,
  type ICommandAPI,
} from './uiApi';

// Hook System
export {
  getHookSystem,
  resetHookSystem,
  type IHookSystem,
} from './hookSystem';

// UI Registry
export {
  getUIRegistry,
  resetUIRegistry,
  type IUIRegistry,
} from './uiRegistry';

// 错误处理
export {
  getExtensionErrorHandler,
  resetExtensionErrorHandler,
  safeExecute,
  safeExecuteAsync,
  type IExtensionErrorHandler,
  type IErrorLogEntry,
} from './errorHandler';

// 权限管理
export {
  getPermissionManager,
  resetPermissionManager,
  withPermissionCheck,
  type IPermissionManager,
  type IPermissionCheckResult,
} from './permissionManager';
