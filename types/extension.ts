/**
 * Extension System Type Definitions
 * 扩展系统类型定义
 */

import React from 'react';
import { NodeData, CableData, Theme } from './index';

// ============================================================================
// 基础类型
// ============================================================================

/** 国际化字符串 */
export interface I18nString {
  en: string;
  zh: string;
  [locale: string]: string;
}

/** 可释放资源接口 */
export interface Disposable {
  dispose(): void;
}

// ============================================================================
// 扩展清单 (Manifest)
// ============================================================================

/** 扩展分类 */
export type ExtensionCategory = 
  | 'builtin'        // 内置扩展
  | 'productivity'   // 生产力工具
  | 'visualization'  // 可视化
  | 'export'         // 导出工具
  | 'collaboration'  // 协作
  | 'theme'          // 主题
  | 'other';         // 其他

/** 扩展权限 */
export type ExtensionPermission = 
  | 'nodes'          // 节点读写
  | 'cables'         // 连线读写
  | 'storage'        // 本地存储
  | 'network'        // 网络访问
  | 'clipboard'      // 剪贴板
  | 'filesystem';    // 文件系统

/** 扩展清单 - 描述扩展的元数据 */
export interface IExtensionManifest {
  // 基本信息
  id: string;                          // 唯一标识符，如 "meowthink.node-templates"
  name: string | I18nString;           // 显示名称
  version: string;                     // 语义化版本号 (semver)
  description: string | I18nString;    // 描述
  usage?: string | I18nString;         // 使用说明
  author: string;                      // 作者
  homepage?: string;                   // 主页 URL
  icon?: string;                       // 图标 (Base64 或 URL)
  category: ExtensionCategory;         // 分类
  
  // 入口点
  main: string;                        // 主入口文件路径
  
  // 激活条件
  activationEvents?: string[];         // 激活事件，如 "onCommand:xxx", "*"
  
  // 贡献点
  contributes?: IExtensionContributes;
  
  // 权限与依赖
  permissions?: ExtensionPermission[];
  dependencies?: Record<string, string>;  // extensionId -> version range
  
  // 兼容性
  engines: {
    meowthink: string;                 // 最低应用版本，如 ">=0.56.0"
  };
}

/** 扩展贡献点 */
export interface IExtensionContributes {
  commands?: ICommandContribution[];
  menus?: IMenuContribution[];
  toolbar?: IToolbarContribution[];
  sidebar?: ISidebarContribution[];
  nodeTypes?: INodeTypeContribution[];
  themes?: IThemeContribution[];
  settings?: ISettingContribution[];
}

// ============================================================================
// 扩展状态
// ============================================================================

/** 扩展运行状态 */
export type ExtensionState = 
  | 'registered'   // 已注册，未加载
  | 'loading'      // 加载中
  | 'active'       // 已激活
  | 'disabled'     // 已禁用
  | 'error';       // 错误状态

/** 扩展事件类型 */
export type ExtensionEvent = 
  | 'registered'   // 扩展注册
  | 'loaded'       // 扩展加载完成
  | 'activated'    // 扩展激活
  | 'deactivated'  // 扩展停用
  | 'error';       // 扩展错误

/** 扩展来源 */
export type ExtensionSource = 'builtin' | 'local' | 'store';

/** 扩展信息 (UI 展示用) */
export interface IExtensionInfo {
  id: string;
  name: string;
  description: string;
  usage?: string;
  version: string;
  author: string;
  icon?: string;
  category: ExtensionCategory;
  state: ExtensionState;
  enabled: boolean;
  hasSettings: boolean;
  permissions: ExtensionPermission[];
  source: ExtensionSource;
  error?: string;
}

/** 已安装扩展记录 */
export interface IInstalledExtension {
  manifest: IExtensionManifest;
  installedAt: number;
  updatedAt: number;
  source: ExtensionSource;
}

/** 扩展存储结构 (localStorage) */
export interface IExtensionStorage {
  installed: Record<string, IInstalledExtension>;
  enabled: string[];
  settings: Record<string, Record<string, unknown>>;
}

// ============================================================================
// UI 贡献点类型
// ============================================================================

/** 命令贡献 */
export interface ICommandContribution {
  command: string;                     // 命令 ID
  title: string | I18nString;          // 显示标题
  icon?: string;                       // 图标
  category?: string;                   // 分类
}

/** 菜单位置 */
export type MenuLocation = 
  | 'context.node'      // 节点右键菜单
  | 'context.cable'     // 连线右键菜单
  | 'context.canvas'    // 画布右键菜单
  | 'context.selection' // 多选节点工具栏菜单
  | 'sidebar.header';   // 侧边栏头部

/** 菜单贡献 */
export interface IMenuContribution {
  command: string;                     // 关联的命令 ID
  location: MenuLocation;              // 菜单位置
  group?: string;                      // 分组
  order?: number;                      // 排序
  when?: string;                       // 条件表达式
}

/** 工具栏贡献 */
export interface IToolbarContribution {
  command: string;                     // 关联的命令 ID
  icon: string;                        // 图标
  order?: number;                      // 排序
}

/** 侧边栏贡献 */
export interface ISidebarContribution {
  id: string;                          // 面板 ID
  title: string | I18nString;          // 标题
  icon: string;                        // 图标
}

/** 节点类型贡献 */
export interface INodeTypeContribution {
  type: string;                        // 节点类型标识
  name: string | I18nString;           // 显示名称
  icon?: string;                       // 图标
}

/** 主题贡献 */
export interface IThemeContribution {
  id: string;                          // 主题 ID
  name: string | I18nString;           // 主题名称
  type: 'dark' | 'light';              // 主题类型
}

/** 设置贡献 */
export interface ISettingContribution {
  id: string;                          // 设置项 ID
  title: string | I18nString;          // 标题
  type: 'string' | 'number' | 'boolean' | 'select';
  default?: unknown;                   // 默认值
  options?: Array<{ value: unknown; label: string | I18nString }>;
}


// ============================================================================
// 运行时 UI 注册类型
// ============================================================================

/** 命令定义 */
export interface ICommand {
  id: string;
  title: string | I18nString;
  icon?: string;
  keybinding?: string;
  handler: (...args: unknown[]) => void | Promise<void>;
}

/** 菜单项定义 */
export interface IMenuItem {
  id: string;
  title: string | I18nString;
  icon?: string;
  location: MenuLocation;
  group?: string;
  order?: number;
  when?: string;
  command: string;
}

/** 工具栏按钮定义 */
export interface IToolbarButton {
  id: string;
  title: string | I18nString;
  icon: string;
  order?: number;
  command: string;
}

/** 侧边栏面板定义 */
export interface ISidebarPanel {
  id: string;
  title: string | I18nString;
  icon: string;
  component: React.ComponentType<{ api: IExtensionAPI }>;
}

/** 节点装饰器定义 */
export interface INodeDecorator {
  id: string;
  match: (node: NodeData) => boolean;
  render: (node: NodeData) => React.ReactNode;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'badge';
}

// ============================================================================
// Hook System 类型
// ============================================================================

/** 钩子名称 */
export type HookName = 
  // 节点钩子
  | 'beforeNodeCreate' | 'afterNodeCreate'
  | 'beforeNodeUpdate' | 'afterNodeUpdate'
  | 'beforeNodeDelete' | 'afterNodeDelete'
  // 连线钩子
  | 'beforeCableCreate' | 'afterCableCreate'
  | 'beforeCableDelete' | 'afterCableDelete'
  // 项目钩子
  | 'beforeProjectSave' | 'afterProjectSave'
  | 'beforeProjectLoad' | 'afterProjectLoad'
  // 状态钩子
  | 'onSelectionChange' | 'onViewChange' | 'onThemeChange';

/** 钩子上下文 */
export interface HookContext {
  [key: string]: unknown;
}

/** 钩子结果 */
export interface HookResult {
  cancel?: boolean;      // 取消操作（仅 before 钩子有效）
  modified?: unknown;    // 修改后的数据
}

/** 钩子处理函数 */
export type HookHandler = (context: HookContext) => HookResult | Promise<HookResult>;

/** 钩子注册信息 */
export interface IHookRegistration {
  extensionId: string;
  hook: HookName;
  handler: HookHandler;
  priority: number;
}

// ============================================================================
// Extension API 类型
// ============================================================================

/** 对话框选项 */
export interface IDialogOptions {
  title: string;
  message: string;
  type?: 'info' | 'warning' | 'error' | 'confirm';
  buttons?: string[];
}

/** 对话框结果 */
export interface DialogResult {
  button: number;        // 点击的按钮索引
  cancelled: boolean;    // 是否取消
}

/** 主题颜色 */
export interface ThemeColors {
  background: string;
  foreground: string;
  primary: string;
  secondary: string;
  accent: string;
  border: string;
  error: string;
  warning: string;
  success: string;
}

/** 扩展 API 接口 */
export interface IExtensionAPI {
  // 节点操作
  nodes: {
    getAll(): NodeData[];
    getById(id: number): NodeData | undefined;
    create(data: Partial<NodeData>): NodeData;
    update(id: number, data: Partial<NodeData>): void;
    delete(id: number): void;
    getSelected(): NodeData[];
  };
  
  // 连线操作
  cables: {
    getAll(): CableData[];
    create(from: number, to: number, label?: string): CableData;
    delete(from: number, to: number): void;
    getConnected(nodeId: number): CableData[];
  };
  
  // 事件订阅
  events: {
    on(event: string, handler: (...args: unknown[]) => void): Disposable;
    once(event: string, handler: (...args: unknown[]) => void): Disposable;
  };
  
  // 存储
  storage: {
    get<T>(key: string): T | undefined;
    set<T>(key: string, value: T): void;
    delete(key: string): void;
    getAll(): Record<string, unknown>;
  };
  
  // UI 贡献
  ui: {
    registerCommand(command: ICommand): Disposable;
    registerMenuItem(item: IMenuItem): Disposable;
    registerToolbarButton(button: IToolbarButton): Disposable;
    registerSidebarPanel(panel: ISidebarPanel): Disposable;
    registerNodeDecorator(decorator: INodeDecorator): Disposable;
    showNotification(message: string, type?: 'info' | 'success' | 'warning' | 'error'): void;
    showDialog(options: IDialogOptions): Promise<DialogResult>;
  };
  
  // 主题
  theme: {
    getCurrent(): Theme;
    getColors(): ThemeColors;
    onChange(handler: (theme: Theme) => void): Disposable;
  };
  
  // 剪贴板
  clipboard: {
    writeText(text: string): Promise<void>;
    readText(): Promise<string>;
    writeNodes(nodes: NodeData[]): Promise<void>;
    readNodes(): Promise<NodeData[] | null>;
  };
  
  // 国际化
  i18n: {
    t(key: string, params?: Record<string, string>): string;
    getLocale(): string;
  };
}

// ============================================================================
// 扩展实例接口
// ============================================================================

/** 扩展激活上下文 */
export interface IExtensionContext {
  extensionId: string;
  extensionPath: string;
  subscriptions: Disposable[];
  globalState: {
    get<T>(key: string): T | undefined;
    set<T>(key: string, value: T): void;
  };
}

/** 扩展模块接口 */
export interface IExtensionModule {
  activate(context: IExtensionContext, api: IExtensionAPI): void | Promise<void>;
  deactivate?(): void | Promise<void>;
}

// ============================================================================
// 错误类型
// ============================================================================

/** 扩展错误码 */
export enum ExtensionErrorCode {
  // 加载错误
  MANIFEST_INVALID = 'MANIFEST_INVALID',
  MANIFEST_MISSING_FIELD = 'MANIFEST_MISSING_FIELD',
  DEPENDENCY_NOT_FOUND = 'DEPENDENCY_NOT_FOUND',
  DEPENDENCY_VERSION_MISMATCH = 'DEPENDENCY_VERSION_MISMATCH',
  CIRCULAR_DEPENDENCY = 'CIRCULAR_DEPENDENCY',
  
  // 运行时错误
  ACTIVATION_FAILED = 'ACTIVATION_FAILED',
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  API_ERROR = 'API_ERROR',
  HOOK_ERROR = 'HOOK_ERROR',
  
  // 存储错误
  STORAGE_QUOTA_EXCEEDED = 'STORAGE_QUOTA_EXCEEDED',
  STORAGE_CORRUPTED = 'STORAGE_CORRUPTED',
}

/** 扩展错误 */
export interface IExtensionError {
  code: ExtensionErrorCode;
  message: string;
  extensionId?: string;
  details?: unknown;
}

// ============================================================================
// 兼容性检查
// ============================================================================

/** 兼容性检查结果 */
export interface CompatibilityResult {
  compatible: boolean;
  issues: CompatibilityIssue[];
}

/** 兼容性问题 */
export interface CompatibilityIssue {
  type: 'version' | 'dependency' | 'permission';
  message: string;
  severity: 'error' | 'warning';
}
