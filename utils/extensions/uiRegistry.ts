/**
 * UI Registry - 扩展 UI 贡献注册表
 * 管理命令、菜单项、工具栏按钮、侧边栏面板、节点装饰器
 */

import {
  ICommand,
  IMenuItem,
  IToolbarButton,
  ISidebarPanel,
  INodeDecorator,
  MenuLocation,
  Disposable,
} from '../../types/extension';
import { NodeData } from '../../types';

// ============================================================================
// UI 注册表接口
// ============================================================================

export interface IUIRegistry {
  // 命令
  registerCommand(extensionId: string, command: ICommand): Disposable;
  unregisterCommand(commandId: string): void;
  executeCommand(commandId: string, ...args: unknown[]): Promise<void>;
  getCommands(): ICommand[];
  getCommand(commandId: string): ICommand | undefined;

  // 菜单项
  registerMenuItem(extensionId: string, item: IMenuItem): Disposable;
  unregisterMenuItem(itemId: string): void;
  getMenuItems(location: MenuLocation): IMenuItem[];
  getAllMenuItems(): IMenuItem[];

  // 工具栏按钮
  registerToolbarButton(extensionId: string, button: IToolbarButton): Disposable;
  unregisterToolbarButton(buttonId: string): void;
  getToolbarButtons(): IToolbarButton[];

  // 侧边栏面板
  registerSidebarPanel(extensionId: string, panel: ISidebarPanel): Disposable;
  unregisterSidebarPanel(panelId: string): void;
  getSidebarPanels(): ISidebarPanel[];

  // 节点装饰器
  registerNodeDecorator(extensionId: string, decorator: INodeDecorator): Disposable;
  unregisterNodeDecorator(decoratorId: string): void;
  getNodeDecorators(node: NodeData): INodeDecorator[];
  getAllNodeDecorators(): INodeDecorator[];

  // 清理
  unregisterAll(extensionId: string): void;
  clear(): void;

  // 事件
  onChange(handler: () => void): Disposable;
}

// ============================================================================
// 内部注册类型
// ============================================================================

interface RegisteredItem<T> {
  extensionId: string;
  item: T;
}

// ============================================================================
// UI 注册表实现
// ============================================================================

class UIRegistry implements IUIRegistry {
  private commands: Map<string, RegisteredItem<ICommand>> = new Map();
  private menuItems: Map<string, RegisteredItem<IMenuItem>> = new Map();
  private toolbarButtons: Map<string, RegisteredItem<IToolbarButton>> = new Map();
  private sidebarPanels: Map<string, RegisteredItem<ISidebarPanel>> = new Map();
  private nodeDecorators: Map<string, RegisteredItem<INodeDecorator>> = new Map();
  private changeHandlers: Set<() => void> = new Set();

  // ========== 命令 ==========

  registerCommand(extensionId: string, command: ICommand): Disposable {
    const fullId = this.getFullId(extensionId, command.id);
    
    if (this.commands.has(fullId)) {
      console.warn(`[UIRegistry] Command ${fullId} already registered, overwriting`);
    }

    this.commands.set(fullId, { extensionId, item: { ...command, id: fullId } });
    this.notifyChange();

    return {
      dispose: () => this.unregisterCommand(fullId),
    };
  }

  unregisterCommand(commandId: string): void {
    if (this.commands.delete(commandId)) {
      this.notifyChange();
    }
  }

  async executeCommand(commandId: string, ...args: unknown[]): Promise<void> {
    const registered = this.commands.get(commandId);
    if (!registered) {
      throw new Error(`Command not found: ${commandId}`);
    }
    await registered.item.handler(...args);
  }

  getCommands(): ICommand[] {
    return Array.from(this.commands.values()).map(r => r.item);
  }

  getCommand(commandId: string): ICommand | undefined {
    return this.commands.get(commandId)?.item;
  }

  // ========== 菜单项 ==========

  registerMenuItem(extensionId: string, item: IMenuItem): Disposable {
    const fullId = this.getFullId(extensionId, item.id);

    if (this.menuItems.has(fullId)) {
      console.warn(`[UIRegistry] MenuItem ${fullId} already registered, overwriting`);
    }

    this.menuItems.set(fullId, { extensionId, item: { ...item, id: fullId } });
    this.notifyChange();

    return {
      dispose: () => this.unregisterMenuItem(fullId),
    };
  }

  unregisterMenuItem(itemId: string): void {
    if (this.menuItems.delete(itemId)) {
      this.notifyChange();
    }
  }

  getMenuItems(location: MenuLocation): IMenuItem[] {
    return Array.from(this.menuItems.values())
      .filter(r => r.item.location === location)
      .map(r => r.item)
      .sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
  }

  getAllMenuItems(): IMenuItem[] {
    return Array.from(this.menuItems.values()).map(r => r.item);
  }

  // ========== 工具栏按钮 ==========

  registerToolbarButton(extensionId: string, button: IToolbarButton): Disposable {
    const fullId = this.getFullId(extensionId, button.id);

    if (this.toolbarButtons.has(fullId)) {
      console.warn(`[UIRegistry] ToolbarButton ${fullId} already registered, overwriting`);
    }

    this.toolbarButtons.set(fullId, { extensionId, item: { ...button, id: fullId } });
    this.notifyChange();

    return {
      dispose: () => this.unregisterToolbarButton(fullId),
    };
  }

  unregisterToolbarButton(buttonId: string): void {
    if (this.toolbarButtons.delete(buttonId)) {
      this.notifyChange();
    }
  }

  getToolbarButtons(): IToolbarButton[] {
    return Array.from(this.toolbarButtons.values())
      .map(r => r.item)
      .sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
  }

  // ========== 侧边栏面板 ==========

  registerSidebarPanel(extensionId: string, panel: ISidebarPanel): Disposable {
    const fullId = this.getFullId(extensionId, panel.id);

    if (this.sidebarPanels.has(fullId)) {
      console.warn(`[UIRegistry] SidebarPanel ${fullId} already registered, overwriting`);
    }

    this.sidebarPanels.set(fullId, { extensionId, item: { ...panel, id: fullId } });
    this.notifyChange();

    return {
      dispose: () => this.unregisterSidebarPanel(fullId),
    };
  }

  unregisterSidebarPanel(panelId: string): void {
    if (this.sidebarPanels.delete(panelId)) {
      this.notifyChange();
    }
  }

  getSidebarPanels(): ISidebarPanel[] {
    return Array.from(this.sidebarPanels.values()).map(r => r.item);
  }

  // ========== 节点装饰器 ==========

  registerNodeDecorator(extensionId: string, decorator: INodeDecorator): Disposable {
    const fullId = this.getFullId(extensionId, decorator.id);

    if (this.nodeDecorators.has(fullId)) {
      console.warn(`[UIRegistry] NodeDecorator ${fullId} already registered, overwriting`);
    }

    this.nodeDecorators.set(fullId, { extensionId, item: { ...decorator, id: fullId } });
    this.notifyChange();

    return {
      dispose: () => this.unregisterNodeDecorator(fullId),
    };
  }

  unregisterNodeDecorator(decoratorId: string): void {
    if (this.nodeDecorators.delete(decoratorId)) {
      this.notifyChange();
    }
  }

  getNodeDecorators(node: NodeData): INodeDecorator[] {
    return Array.from(this.nodeDecorators.values())
      .filter(r => {
        try {
          return r.item.match(node);
        } catch (e) {
          console.error(`[UIRegistry] NodeDecorator match error:`, e);
          return false;
        }
      })
      .map(r => r.item);
  }

  getAllNodeDecorators(): INodeDecorator[] {
    return Array.from(this.nodeDecorators.values()).map(r => r.item);
  }

  // ========== 清理 ==========

  unregisterAll(extensionId: string): void {
    let changed = false;

    // 清理命令
    for (const [id, reg] of this.commands) {
      if (reg.extensionId === extensionId) {
        this.commands.delete(id);
        changed = true;
      }
    }

    // 清理菜单项
    for (const [id, reg] of this.menuItems) {
      if (reg.extensionId === extensionId) {
        this.menuItems.delete(id);
        changed = true;
      }
    }

    // 清理工具栏按钮
    for (const [id, reg] of this.toolbarButtons) {
      if (reg.extensionId === extensionId) {
        this.toolbarButtons.delete(id);
        changed = true;
      }
    }

    // 清理侧边栏面板
    for (const [id, reg] of this.sidebarPanels) {
      if (reg.extensionId === extensionId) {
        this.sidebarPanels.delete(id);
        changed = true;
      }
    }

    // 清理节点装饰器
    for (const [id, reg] of this.nodeDecorators) {
      if (reg.extensionId === extensionId) {
        this.nodeDecorators.delete(id);
        changed = true;
      }
    }

    if (changed) {
      this.notifyChange();
    }
  }

  clear(): void {
    this.commands.clear();
    this.menuItems.clear();
    this.toolbarButtons.clear();
    this.sidebarPanels.clear();
    this.nodeDecorators.clear();
    this.notifyChange();
  }

  // ========== 事件 ==========

  onChange(handler: () => void): Disposable {
    this.changeHandlers.add(handler);
    return {
      dispose: () => this.changeHandlers.delete(handler),
    };
  }

  // ========== 私有方法 ==========

  private getFullId(extensionId: string, itemId: string): string {
    // 如果已经包含扩展 ID 前缀，直接返回
    if (itemId.startsWith(`${extensionId}.`)) {
      return itemId;
    }
    return `${extensionId}.${itemId}`;
  }

  private notifyChange(): void {
    this.changeHandlers.forEach(handler => {
      try {
        handler();
      } catch (e) {
        console.error('[UIRegistry] Change handler error:', e);
      }
    });
  }
}

// ============================================================================
// 单例管理
// ============================================================================

let uiRegistryInstance: IUIRegistry | null = null;

/**
 * 获取 UI 注册表单例
 */
export function getUIRegistry(): IUIRegistry {
  if (!uiRegistryInstance) {
    uiRegistryInstance = new UIRegistry();
  }
  return uiRegistryInstance;
}

/**
 * 重置 UI 注册表（用于测试）
 */
export function resetUIRegistry(): void {
  if (uiRegistryInstance) {
    uiRegistryInstance.clear();
  }
  uiRegistryInstance = null;
}
