# MeowThink 扩展开发指南

本文档介绍如何为 MeowThink 脑图应用开发扩展。

## 目录

- [快速开始](#快速开始)
- [扩展结构](#扩展结构)
- [Manifest 清单](#manifest-清单)
- [Extension API](#extension-api)
- [UI 贡献点](#ui-贡献点)
- [Hook 系统](#hook-系统)
- [权限系统](#权限系统)
- [最佳实践](#最佳实践)
- [示例扩展](#示例扩展)

---

## 快速开始

### 1. 创建扩展目录

```
extensions/
└── my-extension/
    ├── manifest.json    # 扩展清单（必需)         # 入口文件（必需）
```

### 2. 编写 manifest.json

```json
{
  "id": "my-namespace.my-extension",
  "name": {
    "en": "My Extension",
    "zh": "我的扩展"
  },
  "version": "1.0.0",
  "description": {
    "en": "A sample extension",
    "zh": "一个示例扩展"
  },
  "author": "Your Name",
  "category": "productivity",
  "main": "index.ts",
  "activationEvents": ["*"],
  "permissions": ["nodes", "storage"],
  "engines": {
    "meowthink": ">=0.56.0"
  }
}
```

### 3. 编写入口文件

```typescript
import { IExtensionContext, IExtensionAPI, IExtensionModule } from '@meowthink/extension-api';

export const activate = (context: IExtensionContext, api: IExtensionAPI) => {
  // 注册命令
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'sayHello',
      title: { en: 'Say Hello', zh: '打招呼' },
      handler: () => {
        api.ui.showNotification('Hello from my extension!', 'success');
      },
    })
  );
};

export const deactivate = () => {
  console.log('Extension deactivated');
};

export default { activate, deactivate } as IExtensionModule;
```

---

## 扩展结构

### 生命周期

```
注册 → 加载 → 激活 → 运行 → 停用 → 卸载
```

| 阶段 | 说明 |
|------|------|
| 注册 | 扩展清单被读取并验证 |
| 加载 | 扩展代码被加载到内存 |
| 激活 | `activate()` 函数被调用 |
| 运行 | 扩展正常运行，响应事件 |
| 停用 | `deactivate()` 函数被调用 |
| 卸载 | 扩展从内存中移除 |

### 扩展状态

| 状态 | 说明 |
|------|------|
| `registered` | 已注册，未加载 |
| `loading` | 加载中 |
| `active` | 已激活，正常运行 |
| `disabled` | 已禁用 |
| `error` | 发生错误 |

---

## Manifest 清单

### 必需字段

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | `string` | 唯一标识符，格式：`namespace.name` |
| `name` | `string \| I18nString` | 显示名称 |
| `version` | `string` | 语义化版本号 (semver) |
| `description` | `string \| I18nString` | 描述 |
| `author` | `string` | 作者 |
| `category` | `ExtensionCategory` | 分类 |
| `main` | `string` | 入口文件路径 |
| `engines.meowthink` | `string` | 最低应用版本 |

### 可选字段

| 字段 | 类型 | 说明 |
|------|------|------|
| `homepage` | `string` | 主页 URL |
| `icon` | `string` | 图标 (Base64 或 URL) |
| `activationEvents` | `string[]` | 激活事件 |
| `contributes` | `object` | 贡献点声明 |
| `permissions` | `ExtensionPermission[]` | 所需权限 |
| `dependencies` | `Record<string, string>` | 依赖的其他扩展 |

### 分类 (ExtensionCategory)

| 值 | 说明 |
|------|------|
| `builtin` | 内置扩展 |
| `productivity` | 生产力工具 |
| `visualization` | 可视化 |
| `export` | 导出工具 |
| `collaboration` | 协作 |
| `theme` | 主题 |
| `other` | 其他 |

### 国际化字符串 (I18nString)

```typescript
interface I18nString {
  en: string;  // 英文（必需）
  zh: string;  // 中文
  [locale: string]: string;  // 其他语言
}
```

---

## Extension API

扩展通过 `IExtensionAPI` 接口与应用交互。

### 节点操作 (api.nodes)

```typescript
// 获取所有节点
const nodes = api.nodes.getAll();

// 获取指定节点
const node = api.nodes.getById(123);

// 创建节点
const newNode = api.nodes.create({
  type: 'normal',
  x: 100,
  y: 200,
  text: '新节点',
});

// 更新节点
api.nodes.update(123, { text: '更新后的文本' });

// 删除节点
api.nodes.delete(123);

// 获取选中的节点
const selected = api.nodes.getSelected();
```

### 连线操作 (api.cables)

```typescript
// 获取所有连线
const cables = api.cables.getAll();

// 创建连线
const cable = api.cables.create(fromId, toId, '关系标签');

// 删除连线
api.cables.delete(fromId, toId);

// 获取与节点相连的连线
const connected = api.cables.getConnected(nodeId);
```

### 事件订阅 (api.events)

```typescript
// 订阅事件
const disposable = api.events.on('nodeCreated', (node) => {
  console.log('Node created:', node);
});

// 一次性订阅
api.events.once('projectLoaded', () => {
  console.log('Project loaded');
});

// 取消订阅
disposable.dispose();
```

### 存储 (api.storage)

每个扩展有独立的存储空间，数据隔离。

```typescript
// 存储数据
api.storage.set('myKey', { foo: 'bar' });

// 读取数据
const data = api.storage.get<{ foo: string }>('myKey');

// 删除数据
api.storage.delete('myKey');

// 获取所有数据
const all = api.storage.getAll();
```

### UI 操作 (api.ui)

```typescript
// 显示通知
api.ui.showNotification('操作成功', 'success');
api.ui.showNotification('警告信息', 'warning');
api.ui.showNotification('错误信息', 'error');

// 显示对话框
const result = await api.ui.showDialog({
  title: '确认',
  message: '确定要执行此操作吗？',
  type: 'confirm',
  buttons: ['确定', '取消'],
});

if (result.button === 0 && !result.cancelled) {
  // 用户点击了确定
}
```

### 主题 (api.theme)

```typescript
// 获取当前主题
const theme = api.theme.getCurrent(); // 'lab' | 'ios' | 'zzz' | ...

// 获取主题颜色
const colors = api.theme.getColors();
// { background, foreground, primary, secondary, accent, border, error, warning, success }

// 监听主题变化
api.theme.onChange((newTheme) => {
  console.log('Theme changed to:', newTheme);
});
```

### 剪贴板 (api.clipboard)

```typescript
// 写入文本
await api.clipboard.writeText('Hello');

// 读取文本
const text = await api.clipboard.readText();

// 写入节点数据
await api.clipboard.writeNodes(selectedNodes);

// 读取节点数据
const nodes = await api.clipboard.readNodes();
```

### 国际化 (api.i18n)

```typescript
// 翻译文本
const text = api.i18n.t('my_key');

// 带参数的翻译
const text = api.i18n.t('hello_user', { name: 'Alice' });

// 获取当前语言
const locale = api.i18n.getLocale(); // 'zh' | 'en'
```

---

## UI 贡献点

### 注册命令

```typescript
context.subscriptions.push(
  api.ui.registerCommand({
    id: 'myCommand',
    title: { en: 'My Command', zh: '我的命令' },
    icon: 'star',
    keybinding: 'Ctrl+Shift+M',
    handler: async (...args) => {
      // 命令逻辑
    },
  })
);
```

### 注册菜单项

```typescript
context.subscriptions.push(
  api.ui.registerMenuItem({
    id: 'myMenuItem',
    title: { en: 'My Menu Item', zh: '我的菜单项' },
    icon: 'plus',
    location: 'context.node',  // 节点右键菜单
    group: 'myGroup',
    order: 10,
    command: 'my-extension.myCommand',
  })
);
```

菜单位置 (MenuLocation):
- `context.node` - 节点右键菜单
- `context.cable` - 连线右键菜单
- `context.canvas` - 画布右键菜单
- `sidebar.header` - 侧边栏头部

### 注册工具栏按钮

```typescript
context.subscriptions.push(
  api.ui.registerToolbarButton({
    id: 'myToolbarButton',
    title: { en: 'My Button', zh: '我的按钮' },
    icon: 'download',
    order: 100,
    command: 'my-extension.myCommand',
  })
);
```

### 注册侧边栏面板

```typescript
import MyPanel from './MyPanel';

context.subscriptions.push(
  api.ui.registerSidebarPanel({
    id: 'myPanel',
    title: { en: 'My Panel', zh: '我的面板' },
    icon: 'layout',
    component: MyPanel,
  })
);
```

### 注册节点装饰器

```typescript
context.subscriptions.push(
  api.ui.registerNodeDecorator({
    id: 'myDecorator',
    match: (node) => node.type === 'normal' && node.text?.includes('重要'),
    render: (node) => <span style={{ color: 'red' }}>⭐</span>,
    position: 'top-right',
  })
);
```

装饰器位置:
- `top-left` / `top-right` / `bottom-left` / `bottom-right`
- `badge` - 角标

---

## Hook 系统

Hook 允许扩展在特定操作前后执行代码。

### 可用的 Hook

| Hook 名称 | 触发时机 |
|-----------|----------|
| `beforeNodeCreate` | 创建节点前 |
| `afterNodeCreate` | 创建节点后 |
| `beforeNodeUpdate` | 更新节点前 |
| `afterNodeUpdate` | 更新节点后 |
| `beforeNodeDelete` | 删除节点前 |
| `afterNodeDelete` | 删除节点后 |
| `beforeCableCreate` | 创建连线前 |
| `afterCableCreate` | 创建连线后 |
| `beforeCableDelete` | 删除连线前 |
| `afterCableDelete` | 删除连线后 |
| `beforeProjectSave` | 保存项目前 |
| `afterProjectSave` | 保存项目后 |
| `beforeProjectLoad` | 加载项目前 |
| `afterProjectLoad` | 加载项目后 |
| `onSelectionChange` | 选择变化时 |
| `onViewChange` | 视图变化时 |
| `onThemeChange` | 主题变化时 |

### 注册 Hook

```typescript
import { getHookSystem } from '@meowthink/extension-api';

const hookSystem = getHookSystem();

// 注册 hook（优先级越小越先执行，默认 100）
const disposable = hookSystem.register(
  'beforeNodeCreate',
  async (context) => {
    console.log('Node about to be created:', context);
    
    // 取消操作
    if (someCondition) {
      return { cancel: true };
    }
    
    // 修改数据
    return {
      modified: {
        ...context.data,
        text: context.data.text + ' (modified)',
      },
    };
  },
  50  // 优先级
);

// 取消注册
disposable.dispose();
```

---

## 权限系统

扩展需要在 manifest 中声明所需权限。

### 可用权限

| 权限 | 说明 |
|------|------|
| `nodes` | 读取和修改节点数据 |
| `cables` | 读取和修改连线数据 |
| `storage` | 使用本地存储 |
| `network` | 访问网络资源 |
| `clipboard` | 读写剪贴板 |
| `filesystem` | 访问文件系统 |

### 声明权限

```json
{
  "permissions": ["nodes", "cables", "storage"]
}
```

### 运行时权限检查

```typescript
import { getPermissionManager } from '@meowthink/extension-api';

const pm = getPermissionManager();

// 检查权限
if (pm.checkPermission('my-extension', 'network')) {
  // 有权限
}

// 请求权限
const granted = await pm.requestPermission(
  'my-extension',
  'network',
  '需要网络权限来同步数据'
);
```

---

## 最佳实践

### 1. 资源清理

始终在 `context.subscriptions` 中注册可释放资源：

```typescript
export const activate = (context, api) => {
  // ✅ 正确：注册到 subscriptions
  context.subscriptions.push(
    api.ui.registerCommand({ ... }),
    api.events.on('nodeCreated', handler),
  );
  
  // ❌ 错误：未注册，可能导致内存泄漏
  api.events.on('nodeCreated', handler);
};
```

### 2. 错误处理

```typescript
export const activate = (context, api) => {
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'riskyOperation',
      handler: async () => {
        try {
          await doSomethingRisky();
        } catch (error) {
          api.ui.showNotification(
            `操作失败: ${error.message}`,
            'error'
          );
        }
      },
    })
  );
};
```

### 3. 国际化

始终使用 I18nString 支持多语言：

```typescript
// ✅ 正确
api.ui.registerCommand({
  id: 'myCommand',
  title: { en: 'My Command', zh: '我的命令' },
});

// ❌ 避免
api.ui.registerCommand({
  id: 'myCommand',
  title: 'My Command',  // 只有英文
});
```

### 4. 数据不可变性

API 返回的数据是副本，直接修改不会影响应用状态：

```typescript
// ❌ 错误：直接修改不会生效
const nodes = api.nodes.getAll();
nodes[0].text = 'Modified';

// ✅ 正确：使用 API 方法
api.nodes.update(nodes[0].id, { text: 'Modified' });
```

### 5. 性能考虑

- 避免在 Hook 中执行耗时操作
- 使用 `events.once()` 代替 `events.on()` 处理一次性事件
- 大量数据操作时使用批量 API

---

## 示例扩展

### Node Templates 扩展

快速插入预定义节点模板：

```typescript
// extensions/builtin/node-templates/index.ts
import { IExtensionContext, IExtensionAPI, IExtensionModule } from '@meowthink/extension-api';

const CHARACTER_TEMPLATE = {
  type: 'normal' as const,
  text: '新角色',
};

let api: IExtensionAPI | null = null;

export const activate = (context: IExtensionContext, extensionApi: IExtensionAPI) => {
  api = extensionApi;

  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'insertCharacter',
      title: { en: 'Insert Character', zh: '插入角色' },
      handler: () => {
        if (!api) return;
        api.nodes.create({
          ...CHARACTER_TEMPLATE,
          x: window.innerWidth / 2,
          y: window.innerHeight / 2,
        });
        api.ui.showNotification('已插入角色模板', 'success');
      },
    })
  );

  context.subscriptions.push(
    api.ui.registerMenuItem({
      id: 'menu-insertCharacter',
      title: { en: 'Character Template', zh: '角色模板' },
      location: 'context.canvas',
      command: 'meowthink.node-templates.insertCharacter',
    })
  );
};

export const deactivate = () => {
  api = null;
};

export default { activate, deactivate } as IExtensionModule;
```

### Quick Export 扩展

一键导出脑图数据：

```typescript
// extensions/builtin/quick-export/index.ts
import { IExtensionContext, IExtensionAPI, IExtensionModule } from '@meowthink/extension-api';

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

let api: IExtensionAPI | null = null;

export const activate = (context: IExtensionContext, extensionApi: IExtensionAPI) => {
  api = extensionApi;

  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'exportJSON',
      title: { en: 'Export JSON', zh: '导出 JSON' },
      handler: () => {
        if (!api) return;
        const nodes = api.nodes.getAll();
        const cables = api.cables.getAll();
        const json = JSON.stringify({ nodes, cables }, null, 2);
        downloadFile(json, `export-${Date.now()}.json`, 'application/json');
        api.ui.showNotification('导出成功', 'success');
      },
    })
  );

  context.subscriptions.push(
    api.ui.registerToolbarButton({
      id: 'toolbar-export',
      title: { en: 'Export', zh: '导出' },
      icon: 'download',
      command: 'meowthink.quick-export.exportJSON',
    })
  );
};

export const deactivate = () => {
  api = null;
};

export default { activate, deactivate } as IExtensionModule;
```

---

## 类型定义

完整的 TypeScript 类型定义请参考 `types/extension.ts`。

主要类型：

```typescript
// 扩展清单
interface IExtensionManifest { ... }

// 扩展 API
interface IExtensionAPI { ... }

// 扩展上下文
interface IExtensionContext { ... }

// 扩展模块
interface IExtensionModule {
  activate(context: IExtensionContext, api: IExtensionAPI): void | Promise<void>;
  deactivate?(): void | Promise<void>;
}

// 可释放资源
interface Disposable {
  dispose(): void;
}
```

---

## 调试

### 开发模式

在开发模式下，扩展会自动重新加载。

### 控制台日志

扩展的日志会带有 `[ExtensionName]` 前缀：

```typescript
console.log('[MyExtension] Activated');
```

### 错误追踪

扩展错误会被捕获并记录，可在设置面板查看错误日志。

---

## 发布

1. 确保 `manifest.json` 信息完整
2. 测试所有功能
3. 打包扩展文件
4. 提交到扩展商店（即将推出)### v1.0.0 (2024-12-26)
- 初始版本
- 支持节点、连线、存储、UI、主题、剪贴板、国际化 API
- 支持命令、菜单、工具栏、侧边栏、节点装饰器贡献点
- 支持 Hook 系统
- 支持权限管理
