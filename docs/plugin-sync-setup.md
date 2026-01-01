# 插件自动同步设置指南

本指南说明如何设置 GitHub Actions 自动将 `extensions/external/` 目录的插件同步到你的插件仓库。

## 前提条件

1. 一个用于存放插件的 GitHub 仓库（如 `your-username/meowthink-plugins`）
2. GitHub Personal Access Token (PAT)

## 设置步骤

### 1. 创建插件仓库

在 GitHub 上创建一个新仓库，例如 `meowthink-plugins`。

初始化仓库结构：
```
meowthink-plugins/
├── README.md
├── index.json      # 自动生成
└── plugins/        # 插件目录（自动同步）
    └── ...
```

### 2. 创建 Personal Access Token

1. 访问 GitHub Settings → Developer settings → Personal access tokens → Tokens (classic)
2. 点击 "Generate new token (classic)"
3. 设置：
   - Note: `Plugin Sync Token`
   - Expiration: 选择合适的过期时间
   - Scopes: 勾选 `repo` (Full control of private repositories)
4. 点击 "Generate token"
5. **复制并保存 Token**（只显示一次）

### 3. 配置 Secrets 和 Variables

在**主项目仓库**（不是插件仓库）中：

#### 添加 Secret
1. 进入 Settings → Secrets and variables → Actions
2. 点击 "New repository secret"
3. Name: `PLUGIN_REPO_TOKEN`
4. Value: 粘贴你的 Personal Access Token
5. 点击 "Add secret"

#### 添加 Variable（可选）
1. 在同一页面，切换到 "Variables" 标签
2. 点击 "New repository variable"
3. Name: `PLUGIN_REPO`
4. Value: `your-username/meowthink-plugins`（你的插件仓库路径）
5. 点击 "Add variable"

> 如果不设置 `PLUGIN_REPO` 变量，默认使用 `meowthink/meowthink-plugins`

### 4. 更新代码中的仓库配置

修改 `utils/extensions/pluginStore.ts`：

```typescript
// 修改为你的仓库
const PLUGIN_INDEX_REPO = 'your-username/meowthink-plugins';
```

## 使用方法

### 自动同步

当你向 `main` 分支推送包含 `extensions/external/` 目录变更的提交时，GitHub Actions 会自动：

1. 将插件复制到插件仓库的 `plugins/` 目录
2. 根据所有插件的 `manifest.json` 生成 `index.json`
3. 提交并推送到插件仓库

### 手动触发

1. 进入主项目仓库的 Actions 页面
2. 选择 "Sync Plugins" 工作流
3. 点击 "Run workflow"

## 添加新插件

1. 在 `extensions/external/` 目录创建新插件文件夹
2. 确保包含 `manifest.json` 和 `index.ts`
3. 提交并推送到 `main` 分支
4. GitHub Actions 会自动同步

### 插件目录结构

```
extensions/external/
├── _template/           # 模板（不会同步）
│   ├── manifest.json
│   ├── index.ts
│   └── README.md
├── ai-image-gen/        # 你的插件
│   ├── manifest.json    # 必需
│   ├── index.ts         # 必需
│   └── README.md        # 可选
└── another-plugin/
    └── ...
```

## 故障排除

### Actions 失败

1. 检查 `PLUGIN_REPO_TOKEN` 是否正确设置
2. 确认 Token 有 `repo` 权限
3. 确认 `PLUGIN_REPO` 变量格式正确（`username/repo`）

### 插件未同步

1. 确认插件目录包含 `manifest.json`
2. 确认 `manifest.json` 格式正确（有效的 JSON）
3. 确认不是 `_template` 目录

### 查看日志

1. 进入 Actions 页面
2. 点击失败的工作流运行
3. 查看各步骤的日志输出

## 安全注意事项

- **不要**将 Personal Access Token 提交到代码中
- 定期轮换 Token
- 使用最小必要权限
- 考虑使用 Fine-grained personal access tokens（更安全）
