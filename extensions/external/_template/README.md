# Extension Template / 扩展模板

这是一个扩展开发模板，复制此文件夹开始开发你的扩展。

## 快速开始

1. 复制 `_template` 文件夹并重命名为你的扩展名
2. 修改 `manifest.json` 中的信息
3. 在 `index.ts` 中实现你的功能
4. 在 `extensionLoader.ts` 中注册你的扩展

## 可用 API

### 节点操作
```typescript
api.nodes.getAll()           // 获取所有节点
api.nodes.getById(id)        // 获取指定节点
api.nodes.create(data)       // 创建节点
api.nodes.update(id, data)   // 更新节点
api.nodes.delete(id)         // 删除节点
api.nodes.getSelected()      // 获取选中的节点
```

### 连线操作
```typescript
api.cables.getAll()          // 获取所有连线
api.cables.create(from, to)  // 创建连线
api.cables.delete(from, to)  // 删除连线
api.cables.getConnected(id)  // 获取连接到指定节点的连线
```

### UI 注册
```typescript
api.ui.registerCommand(cmd)       // 注册命令
api.ui.registerMenuItem(item)     // 注册菜单项
api.ui.registerToolbarButton(btn) // 注册工具栏按钮
api.ui.showNotification(msg)      // 显示通知
api.ui.showDialog(options)        // 显示对话框
```

### 存储
```typescript
api.storage.get(key)         // 获取存储值
api.storage.set(key, value)  // 设置存储值
api.storage.delete(key)      // 删除存储值
```

### 剪贴板
```typescript
api.clipboard.writeText(text)    // 写入文本
api.clipboard.readText()         // 读取文本
api.clipboard.writeNodes(nodes)  // 写入节点
api.clipboard.readNodes()        // 读取节点
```

## 菜单位置

- `context.node` - 节点右键菜单
- `context.cable` - 连线右键菜单
- `context.canvas` - 画布右键菜单
- `context.selection` - 多选工具栏菜单

## 图标

可用图标名称：
- `search`, `file-text`, `layout`, `shuffle`
- `network`, `download`, `puzzle`
- `git-branch`, `circle-dot`, `grid`, `minimize-2`
