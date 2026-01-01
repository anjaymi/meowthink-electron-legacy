/**
 * Extension Provider - 扩展系统 React Context
 * 提供扩展管理功能给 React 组件
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  IExtensionInfo,
  IExtensionManifest,
  ExtensionState,
  Disposable,
} from '../types/extension';
import { getExtensionManager, IExtensionManager } from '../utils/extensions/extensionManager';
import { getUIRegistry, IUIRegistry } from '../utils/extensions/uiRegistry';
import { getHookSystem, IHookSystem } from '../utils/extensions/hookSystem';
import { getExtensionErrorHandler, IExtensionErrorHandler } from '../utils/extensions/errorHandler';
import { getPermissionManager, IPermissionManager } from '../utils/extensions/permissionManager';
import { getNotificationAPI, INotificationAPI } from '../utils/extensions/uiApi';
import { loadExtensionModule, unloadExtensionModule, isExtensionLoaded } from '../utils/extensions/extensionLoader';
import { getExtensionAPI } from '../utils/extensions/extensionApi';

// ============================================================================
// Context 类型定义
// ============================================================================

export interface ExtensionContextType {
  // 状态
  extensions: IExtensionInfo[];
  isLoading: boolean;
  
  // 扩展管理
  enableExtension: (extensionId: string) => Promise<void>;
  disableExtension: (extensionId: string) => Promise<void>;
  getExtensionState: (extensionId: string) => ExtensionState | undefined;
  
  // 底层访问（高级用法）
  manager: IExtensionManager;
  uiRegistry: IUIRegistry;
  hookSystem: IHookSystem;
  errorHandler: IExtensionErrorHandler;
  permissionManager: IPermissionManager;
  notificationAPI: INotificationAPI;
  
  // 刷新
  refresh: () => void;
}

// ============================================================================
// Context 创建
// ============================================================================

const ExtensionContext = createContext<ExtensionContextType | undefined>(undefined);

/**
 * 使用扩展系统 Hook
 */
export const useExtensions = (): ExtensionContextType => {
  const context = useContext(ExtensionContext);
  if (!context) {
    throw new Error('useExtensions must be used within ExtensionProvider');
  }
  return context;
};

/**
 * 可选的扩展系统 Hook（不抛出错误）
 */
export const useExtensionsOptional = (): ExtensionContextType | undefined => {
  return useContext(ExtensionContext);
};

// ============================================================================
// Provider 组件
// ============================================================================

interface ExtensionProviderProps {
  children: React.ReactNode;
}

export const ExtensionProvider: React.FC<ExtensionProviderProps> = ({ children }) => {
  // 单例引用
  const managerRef = useRef<IExtensionManager>(getExtensionManager());
  const uiRegistryRef = useRef<IUIRegistry>(getUIRegistry());
  const hookSystemRef = useRef<IHookSystem>(getHookSystem());
  const errorHandlerRef = useRef<IExtensionErrorHandler>(getExtensionErrorHandler());
  const permissionManagerRef = useRef<IPermissionManager>(getPermissionManager());
  const notificationAPIRef = useRef<INotificationAPI>(getNotificationAPI());

  // 状态
  const [extensions, setExtensions] = useState<IExtensionInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  // 加载扩展列表
  const loadExtensions = useCallback(() => {
    const manager = managerRef.current;
    const allExtensions = manager.getAllExtensions();
    setExtensions(allExtensions);
  }, []);

  // 初始化
  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      try {
        // 加载扩展列表
        loadExtensions();
      } catch (e) {
        console.error('[ExtensionProvider] Init error:', e);
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, [loadExtensions]);

  // 监听扩展变化
  useEffect(() => {
    const manager = managerRef.current;
    const disposables: Disposable[] = [];

    // 监听扩展事件
    const handleChange = () => {
      loadExtensions();
    };

    disposables.push(
      manager.on('registered', handleChange),
      manager.on('activated', handleChange),
      manager.on('deactivated', handleChange),
      manager.on('error', handleChange)
    );

    // 监听 UI Registry 变化
    disposables.push(
      uiRegistryRef.current.onChange(handleChange)
    );

    return () => {
      disposables.forEach(d => d.dispose());
    };
  }, [loadExtensions, refreshKey]);

  // 启用扩展
  const enableExtension = useCallback(async (extensionId: string) => {
    const manager = managerRef.current;
    
    // First enable in manager (updates state)
    await manager.enable(extensionId);
    
    // Then load the extension module if not already loaded
    if (!isExtensionLoaded(extensionId)) {
      const manifest = manager.getInstalledManifest(extensionId);
      if (manifest) {
        try {
          // Get the extension API (created during app init)
          const api = getExtensionAPI();
          if (api) {
            await loadExtensionModule(manifest, api);
            console.log(`[ExtensionProvider] Loaded extension module: ${extensionId}`);
          } else {
            console.warn(`[ExtensionProvider] Extension API not available for: ${extensionId}`);
          }
        } catch (error) {
          console.error(`[ExtensionProvider] Failed to load extension ${extensionId}:`, error);
          manager.setError(extensionId, (error as Error).message);
        }
      }
    }
    
    loadExtensions();
  }, [loadExtensions]);

  // 禁用扩展
  const disableExtension = useCallback(async (extensionId: string) => {
    const manager = managerRef.current;
    await manager.disable(extensionId);
    
    // Unload the extension module
    if (isExtensionLoaded(extensionId)) {
      try {
        await unloadExtensionModule(extensionId);
        console.log(`[ExtensionProvider] Unloaded extension module: ${extensionId}`);
      } catch (error) {
        console.error(`[ExtensionProvider] Failed to unload extension ${extensionId}:`, error);
      }
    }
    
    // 清理 UI 贡献
    uiRegistryRef.current.unregisterAll(extensionId);
    
    // 清理钩子
    hookSystemRef.current.clearExtension(extensionId);
    
    loadExtensions();
  }, [loadExtensions]);

  // 获取扩展状态
  const getExtensionState = useCallback((extensionId: string): ExtensionState | undefined => {
    const manager = managerRef.current;
    return manager.getState(extensionId);
  }, []);

  // 刷新
  const refresh = useCallback(() => {
    setRefreshKey(k => k + 1);
    loadExtensions();
  }, [loadExtensions]);

  // Context 值
  const contextValue: ExtensionContextType = {
    extensions,
    isLoading,
    enableExtension,
    disableExtension,
    getExtensionState,
    manager: managerRef.current,
    uiRegistry: uiRegistryRef.current,
    hookSystem: hookSystemRef.current,
    errorHandler: errorHandlerRef.current,
    permissionManager: permissionManagerRef.current,
    notificationAPI: notificationAPIRef.current,
    refresh,
  };

  return (
    <ExtensionContext.Provider value={contextValue}>
      {children}
    </ExtensionContext.Provider>
  );
};

// ============================================================================
// 便捷 Hooks
// ============================================================================

/**
 * 使用 UI Registry
 */
export const useUIRegistry = (): IUIRegistry => {
  const { uiRegistry } = useExtensions();
  return uiRegistry;
};

/**
 * 使用 Hook System
 */
export const useHookSystem = (): IHookSystem => {
  const { hookSystem } = useExtensions();
  return hookSystem;
};

/**
 * 使用扩展命令
 */
export const useExtensionCommands = () => {
  const { uiRegistry } = useExtensions();
  const [commands, setCommands] = useState(uiRegistry.getCommands());

  useEffect(() => {
    const disposable = uiRegistry.onChange(() => {
      setCommands(uiRegistry.getCommands());
    });
    return () => disposable.dispose();
  }, [uiRegistry]);

  const executeCommand = useCallback(async (commandId: string, ...args: unknown[]) => {
    await uiRegistry.executeCommand(commandId, ...args);
  }, [uiRegistry]);

  return { commands, executeCommand };
};

/**
 * 使用扩展菜单项
 */
export const useExtensionMenuItems = (location: 'context.node' | 'context.cable' | 'context.canvas' | 'sidebar.header') => {
  const { uiRegistry } = useExtensions();
  const [menuItems, setMenuItems] = useState(uiRegistry.getMenuItems(location));

  useEffect(() => {
    const disposable = uiRegistry.onChange(() => {
      setMenuItems(uiRegistry.getMenuItems(location));
    });
    return () => disposable.dispose();
  }, [uiRegistry, location]);

  return menuItems;
};

/**
 * 使用扩展工具栏按钮
 */
export const useExtensionToolbarButtons = () => {
  const { uiRegistry } = useExtensions();
  const [buttons, setButtons] = useState(uiRegistry.getToolbarButtons());

  useEffect(() => {
    const disposable = uiRegistry.onChange(() => {
      setButtons(uiRegistry.getToolbarButtons());
    });
    return () => disposable.dispose();
  }, [uiRegistry]);

  return buttons;
};

/**
 * 使用扩展侧边栏面板
 */
export const useExtensionSidebarPanels = () => {
  const { uiRegistry } = useExtensions();
  const [panels, setPanels] = useState(uiRegistry.getSidebarPanels());

  useEffect(() => {
    const disposable = uiRegistry.onChange(() => {
      setPanels(uiRegistry.getSidebarPanels());
    });
    return () => disposable.dispose();
  }, [uiRegistry]);

  return panels;
};
