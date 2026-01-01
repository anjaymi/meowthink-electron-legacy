# 外置插件目录 (External Extensions)

此目录用于存放外置/第三方插件。

## 目录结构

```
extensions/
├── builtin/          # 内置插件（随应用发布）
│   ├── auto-layout/
│   ├── node-search/
│   ├── quick-export/
│   └── ...
│
└── external/         # 外置插件（用户安装）
    ├── README.md     # 本文件
    ├── _template/    # 插件开发模板
    └── your-plugin/  # 你的插件
```

## 插件结构

每个插件需要包含：

```
your-plugin/
├── manifest.json     # 插件清单（必需）
├── index.ts          # 插件入口（必需）
└── README.md         # 插件说明（推荐）
```

## manifest.json 示例

```json
{
  "id": "your-name.plugin-name",
  "name": { "en": "Plugin Name", "zh": "插件名称" },
  "version": "1.0.0",
  "description": { "en": "Description", "zh": "描述" },
  "author": "Your Name",
  "category": "productivity",
  "main": "index.ts",
  "engines": { "meowthink": ">=0.56.0" },
  "permissions": ["nodes", "cables"]
}
```

## 开发指南

详细开发文档请参考：`docs/extension-development.md`
