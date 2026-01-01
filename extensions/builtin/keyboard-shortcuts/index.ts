/**
 * Keyboard Shortcuts Extension - 快捷键扩展
 * 提供可自定义的快捷键系统
 */

import { IExtensionContext, IExtensionAPI, IExtensionModule } from '../../../types/extension';

// ============================================================================
// 类型定义
// ============================================================================

export interface ShortcutConfig {
  id: string;
  keys: string; // e.g., "Ctrl+C", "Shift+A"
  command: string;
  enabled: boolean;
}

export interface ClipboardData {
  nodes: Array<{
    type: 'root' | 'normal' | 'image' | 'folder';
    text?: string;
    subtype?: string;
    offsetX: number; // 相对于第一个节点的偏移
    offsetY: number;
  }>;
  timestamp: number;
}

// ============================================================================
// 默认快捷键配置
// ============================================================================

const DEFAULT_SHORTCUTS: ShortcutConfig[] = [
  { id: 'createNode', keys: 'Shift+A', command: 'shortcuts.createNode', enabled: true },
  { id: 'deleteSelected', keys: 'X', command: 'shortcuts.deleteSelected', enabled: true },
  { id: 'copy', keys: 'Ctrl+C', command: 'shortcuts.copy', enabled: true },
  { id: 'paste', keys: 'Ctrl+V', command: 'shortcuts.paste', enabled: true },
  { id: 'undo', keys: 'Ctrl+Z', command: 'shortcuts.undo', enabled: true },
  { id: 'redo', keys: 'Ctrl+Shift+Z', command: 'shortcuts.redo', enabled: true },
  { id: 'redoAlt', keys: 'Ctrl+Y', command: 'shortcuts.redo', enabled: true },
  { id: 'selectAll', keys: 'Ctrl+A', command: 'shortcuts.selectAll', enabled: true },
  { id: 'focusSelected', keys: 'F', command: 'shortcuts.focusSelected', enabled: true },
  { id: 'save', keys: 'Ctrl+S', command: 'shortcuts.save', enabled: true },
];

// ============================================================================
// 快捷键管理器
// ============================================================================

class ShortcutManager {
  private shortcuts: ShortcutConfig[] = [];
  private clipboard: ClipboardData | null = null;
  private api: IExtensionAPI | null = null;
  private keydownHandler: ((e: KeyboardEvent) => void) | null = null;

  async init(api: IExtensionAPI) {
    this.api = api;
    
    // 从 localStorage 加载自定义快捷键（与设置面板同步）
    const savedLocal = localStorage.getItem('meowthink.keyboard-shortcuts.shortcuts');
    if (savedLocal) {
      try {
        const parsed = JSON.parse(savedLocal);
        if (Array.isArray(parsed)) {
          this.shortcuts = parsed;
        }
      } catch (e) {
        console.error('[KeyboardShortcuts] Failed to load from localStorage:', e);
        this.shortcuts = [...DEFAULT_SHORTCUTS];
      }
    } else {
      // 尝试从扩展存储加载
      const saved = await api.storage.get<ShortcutConfig[]>('shortcuts');
      this.shortcuts = saved || [...DEFAULT_SHORTCUTS];
    }
    
    // 注册全局键盘监听
    this.keydownHandler = this.handleKeyDown.bind(this);
    document.addEventListener('keydown', this.keydownHandler);
    
    // 监听 localStorage 变化（设置面板更新时同步）
    window.addEventListener('storage', this.handleStorageChange.bind(this));
    
    console.log('[KeyboardShortcuts] Extension initialized with', this.shortcuts.length, 'shortcuts');
  }

  private handleStorageChange(e: StorageEvent) {
    if (e.key === 'meowthink.keyboard-shortcuts.shortcuts' && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        if (Array.isArray(parsed)) {
          this.shortcuts = parsed;
        }
      } catch (err) {
        console.error('[KeyboardShortcuts] Failed to parse storage change:', err);
      }
    }
  }

  destroy() {
    if (this.keydownHandler) {
      document.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }
    this.api = null;
  }

  /**
   * 解析按键组合
   */
  private parseKeyCombo(e: KeyboardEvent): string {
    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
    if (e.shiftKey) parts.push('Shift');
    if (e.altKey) parts.push('Alt');
    
    // 获取按键名称
    let key = e.key.toUpperCase();
    if (key === ' ') key = 'Space';
    if (key.length === 1) key = key.toUpperCase();
    
    // 避免重复添加修饰键
    if (!['CONTROL', 'SHIFT', 'ALT', 'META'].includes(key)) {
      parts.push(key);
    }
    
    return parts.join('+');
  }

  /**
   * 处理键盘事件
   */
  private handleKeyDown(e: KeyboardEvent) {
    // 忽略输入框中的按键
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      return;
    }

    const combo = this.parseKeyCombo(e);
    const shortcut = this.shortcuts.find(s => s.enabled && s.keys === combo);
    
    if (shortcut) {
      e.preventDefault();
      e.stopPropagation();
      this.executeCommand(shortcut.command);
    }
  }

  /**
   * 执行命令
   */
  private executeCommand(command: string) {
    if (!this.api) return;

    switch (command) {
      case 'shortcuts.createNode':
        this.createNode();
        break;
      case 'shortcuts.deleteSelected':
        this.deleteSelected();
        break;
      case 'shortcuts.copy':
        this.copySelected();
        break;
      case 'shortcuts.paste':
        this.pasteNodes();
        break;
      case 'shortcuts.undo':
        this.undo();
        break;
      case 'shortcuts.redo':
        this.redo();
        break;
      case 'shortcuts.selectAll':
        this.selectAll();
        break;
      case 'shortcuts.focusSelected':
        this.focusSelected();
        break;
      case 'shortcuts.save':
        this.save();
        break;
    }
  }

  /**
   * 创建新节点 (Shift+A)
   */
  private createNode() {
    if (!this.api) return;
    
    const locale = this.api.i18n.getLocale();
    const text = locale === 'zh' ? '新节点' : 'New Node';
    
    // 在画布中心创建节点
    const x = window.innerWidth / 2 - 100;
    const y = window.innerHeight / 2 - 50;
    
    this.api.nodes.create({
      type: 'normal',
      x,
      y,
      text,
    });
    
    this.api.ui.showNotification(
      locale === 'zh' ? '已创建节点' : 'Node created',
      'success'
    );
  }

  /**
   * 删除选中节点 (X)
   */
  private deleteSelected() {
    if (!this.api) return;
    
    const nodes = this.api.nodes.getAll();
    const selected = nodes.filter(n => n.selected && n.type !== 'root');
    
    if (selected.length === 0) {
      const locale = this.api.i18n.getLocale();
      this.api.ui.showNotification(
        locale === 'zh' ? '没有选中的节点' : 'No nodes selected',
        'info'
      );
      return;
    }
    
    // 删除选中的节点
    selected.forEach(n => this.api!.nodes.delete(n.id));
    
    const locale = this.api.i18n.getLocale();
    this.api.ui.showNotification(
      locale === 'zh' ? `已删除 ${selected.length} 个节点` : `Deleted ${selected.length} node(s)`,
      'success'
    );
  }

  /**
   * 复制选中节点 (Ctrl+C)
   */
  private copySelected() {
    if (!this.api) return;
    
    const nodes = this.api.nodes.getAll();
    const selected = nodes.filter(n => n.selected);
    
    if (selected.length === 0) {
      const locale = this.api.i18n.getLocale();
      this.api.ui.showNotification(
        locale === 'zh' ? '没有选中的节点' : 'No nodes selected',
        'info'
      );
      return;
    }
    
    // 计算基准点（第一个节点的位置）
    const baseX = Math.min(...selected.map(n => n.x));
    const baseY = Math.min(...selected.map(n => n.y));
    
    // 保存到剪贴板
    this.clipboard = {
      nodes: selected.map(n => ({
        type: n.type,
        text: n.text,
        subtype: n.subtype,
        offsetX: n.x - baseX,
        offsetY: n.y - baseY,
      })),
      timestamp: Date.now(),
    };
    
    const locale = this.api.i18n.getLocale();
    this.api.ui.showNotification(
      locale === 'zh' ? `已复制 ${selected.length} 个节点` : `Copied ${selected.length} node(s)`,
      'success'
    );
  }

  /**
   * 粘贴节点 (Ctrl+V)
   * 支持：1. 粘贴内部复制的节点 2. 粘贴系统剪贴板中的图片
   */
  private async pasteNodes() {
    if (!this.api) return;
    
    const locale = this.api.i18n.getLocale();
    
    // 首先尝试从系统剪贴板读取图片
    try {
      const clipboardItems = await navigator.clipboard.read();
      
      for (const item of clipboardItems) {
        // 检查是否有图片类型
        const imageType = item.types.find(type => type.startsWith('image/'));
        if (imageType) {
          const blob = await item.getType(imageType);
          const base64 = await this.blobToBase64(blob);
          
          // 在画布中心创建图像节点
          const x = window.innerWidth / 2 - 100;
          const y = window.innerHeight / 2 - 50;
          
          this.api.nodes.create({
            type: 'image',
            x,
            y,
            text: locale === 'zh' ? '粘贴的图片' : 'Pasted Image',
            img: base64,
          });
          
          this.api.ui.showNotification(
            locale === 'zh' ? '已粘贴图片' : 'Image pasted',
            'success'
          );
          return;
        }
        
        // 检查是否有文本（可能是从其他地方复制的文字）
        if (item.types.includes('text/plain')) {
          const blob = await item.getType('text/plain');
          const text = await blob.text();
          
          // 如果文本不为空且不是我们内部的节点数据，创建文本节点
          if (text && text.trim() && !this.clipboard?.nodes.length) {
            const x = window.innerWidth / 2 - 100;
            const y = window.innerHeight / 2 - 50;
            
            this.api.nodes.create({
              type: 'normal',
              x,
              y,
              text: text.trim().substring(0, 500), // 限制长度
            });
            
            this.api.ui.showNotification(
              locale === 'zh' ? '已粘贴文本' : 'Text pasted',
              'success'
            );
            return;
          }
        }
      }
    } catch (e) {
      // 剪贴板 API 可能不可用或没有权限，继续使用内部剪贴板
      console.log('[KeyboardShortcuts] Clipboard API not available, using internal clipboard');
    }
    
    // 使用内部剪贴板粘贴节点
    if (!this.clipboard || this.clipboard.nodes.length === 0) {
      this.api.ui.showNotification(
        locale === 'zh' ? '剪贴板为空' : 'Clipboard is empty',
        'info'
      );
      return;
    }
    
    // 在画布中心偏移位置粘贴
    const baseX = window.innerWidth / 2 - 100;
    const baseY = window.innerHeight / 2 - 50;
    const offset = 30; // 粘贴偏移，避免完全重叠
    
    this.clipboard.nodes.forEach((nodeData) => {
      // 跳过 root 类型节点
      if (nodeData.type === 'root') return;
      
      this.api!.nodes.create({
        type: nodeData.type,
        x: baseX + nodeData.offsetX + offset,
        y: baseY + nodeData.offsetY + offset,
        text: nodeData.text,
        subtype: nodeData.subtype,
      });
    });
    
    const count = this.clipboard.nodes.filter(n => n.type !== 'root').length;
    this.api.ui.showNotification(
      locale === 'zh' ? `已粘贴 ${count} 个节点` : `Pasted ${count} node(s)`,
      'success'
    );
  }

  /**
   * 将 Blob 转换为 Base64
   */
  private blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  /**
   * 撤销 (Ctrl+Z)
   */
  private undo() {
    if (!this.api) return;
    
    // 触发全局撤销事件
    window.dispatchEvent(new CustomEvent('meowthink:undo'));
    
    const locale = this.api.i18n.getLocale();
    this.api.ui.showNotification(
      locale === 'zh' ? '撤销' : 'Undo',
      'info'
    );
  }

  /**
   * 重做 (Ctrl+Shift+Z)
   */
  private redo() {
    if (!this.api) return;
    
    // 触发全局重做事件
    window.dispatchEvent(new CustomEvent('meowthink:redo'));
    
    const locale = this.api.i18n.getLocale();
    this.api.ui.showNotification(
      locale === 'zh' ? '重做' : 'Redo',
      'info'
    );
  }

  /**
   * 全选节点 (Ctrl+A)
   */
  private selectAll() {
    if (!this.api) return;
    
    // 触发全局全选事件
    window.dispatchEvent(new CustomEvent('meowthink:selectAll'));
    
    const locale = this.api.i18n.getLocale();
    const nodes = this.api.nodes.getAll();
    this.api.ui.showNotification(
      locale === 'zh' ? `已选中 ${nodes.length} 个节点` : `Selected ${nodes.length} node(s)`,
      'info'
    );
  }

  /**
   * 聚焦选中节点 (F)
   */
  private focusSelected() {
    if (!this.api) return;
    
    const nodes = this.api.nodes.getAll();
    const selected = nodes.filter(n => n.selected);
    
    if (selected.length === 0) {
      const locale = this.api.i18n.getLocale();
      this.api.ui.showNotification(
        locale === 'zh' ? '没有选中的节点' : 'No nodes selected',
        'info'
      );
      return;
    }
    
    // 计算选中节点的中心点
    const centerX = selected.reduce((sum, n) => sum + n.x, 0) / selected.length;
    const centerY = selected.reduce((sum, n) => sum + n.y, 0) / selected.length;
    
    // 触发全局聚焦事件
    window.dispatchEvent(new CustomEvent('meowthink:focusView', {
      detail: { x: centerX, y: centerY }
    }));
    
    const locale = this.api.i18n.getLocale();
    this.api.ui.showNotification(
      locale === 'zh' ? '已聚焦到选中节点' : 'Focused on selected',
      'info'
    );
  }

  /**
   * 保存项目 (Ctrl+S)
   */
  private save() {
    if (!this.api) return;
    
    // 触发全局保存事件
    window.dispatchEvent(new CustomEvent('meowthink:save'));
    
    const locale = this.api.i18n.getLocale();
    this.api.ui.showNotification(
      locale === 'zh' ? '正在保存...' : 'Saving...',
      'info'
    );
  }

  /**
   * 获取当前快捷键配置
   */
  getShortcuts(): ShortcutConfig[] {
    return [...this.shortcuts];
  }

  /**
   * 更新快捷键配置
   */
  async updateShortcut(id: string, keys: string): Promise<boolean> {
    const shortcut = this.shortcuts.find(s => s.id === id);
    if (!shortcut) return false;
    
    // 检查是否与其他快捷键冲突
    const conflict = this.shortcuts.find(s => s.id !== id && s.keys === keys);
    if (conflict) return false;
    
    shortcut.keys = keys;
    
    // 保存到存储
    if (this.api) {
      await this.api.storage.set('shortcuts', this.shortcuts);
    }
    
    return true;
  }

  /**
   * 重置为默认快捷键
   */
  async resetToDefaults() {
    this.shortcuts = [...DEFAULT_SHORTCUTS];
    if (this.api) {
      await this.api.storage.set('shortcuts', this.shortcuts);
    }
  }
}

// ============================================================================
// 扩展实例
// ============================================================================

const shortcutManager = new ShortcutManager();

// ============================================================================
// 扩展生命周期
// ============================================================================

export const activate: IExtensionModule['activate'] = async (context, api) => {
  await shortcutManager.init(api);
  
  // 注册命令
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'createNode',
      title: { en: 'Create Node', zh: '创建节点' },
      handler: () => shortcutManager['createNode'](),
    })
  );
  
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'deleteSelected',
      title: { en: 'Delete Selected', zh: '删除选中' },
      handler: () => shortcutManager['deleteSelected'](),
    })
  );
  
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'copy',
      title: { en: 'Copy', zh: '复制' },
      handler: () => shortcutManager['copySelected'](),
    })
  );
  
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'paste',
      title: { en: 'Paste', zh: '粘贴' },
      handler: () => shortcutManager['pasteNodes'](),
    })
  );
  
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'undo',
      title: { en: 'Undo', zh: '撤销' },
      handler: () => shortcutManager['undo'](),
    })
  );
  
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'redo',
      title: { en: 'Redo', zh: '重做' },
      handler: () => shortcutManager['redo'](),
    })
  );
  
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'selectAll',
      title: { en: 'Select All', zh: '全选' },
      handler: () => shortcutManager['selectAll'](),
    })
  );
  
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'focusSelected',
      title: { en: 'Focus Selected', zh: '聚焦选中' },
      handler: () => shortcutManager['focusSelected'](),
    })
  );
  
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'save',
      title: { en: 'Save', zh: '保存' },
      handler: () => shortcutManager['save'](),
    })
  );
  
  console.log('[KeyboardShortcuts] Extension activated');
};

export const deactivate: IExtensionModule['deactivate'] = () => {
  shortcutManager.destroy();
  console.log('[KeyboardShortcuts] Extension deactivated');
};

// 导出管理器供设置面板使用
export { shortcutManager };

export default { activate, deactivate } as IExtensionModule;
