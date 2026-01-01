# 角色数据导入工具集

完整的角色数据采集和处理工具链，支持从游戏 WIKI 抓取基础数据，然后用 AI 批量生成文案。

## 完整工作流程

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  1. 浏览器抓取   │ ──▶ │  2. 数据转换     │ ──▶ │  3. AI 生成文案  │ ──▶ │  4. 导入插件     │
│  (基础信息)      │     │  (格式标准化)    │     │  (lore/quote等) │     │  (数据包)       │
└─────────────────┘     └─────────────────┘     └─────────────────┘     └─────────────────┘
```

## 工具列表

| 工具 | 用途 | 运行环境 |
|------|------|----------|
| `browser-scraper.js` | 快速提取角色列表（仅名称和链接） | 浏览器控制台 |
| `browser-scraper-detail.js` | 详细提取（访问每个角色页面获取完整信息） | 浏览器控制台 |
| `convert-characters.cjs` | 数据格式转换 | Node.js |
| `ai-lore-generator.cjs` | AI 批量生成文案 | Node.js |

---

## 第一步：浏览器抓取基础数据

### 方式 A：快速抓取（仅获取角色列表）

适用于只需要角色名称列表，后续用 AI 生成文案的场景。

1. 打开角色列表页面（如灰机wiki的角色列表）
2. 按 `F12` 打开开发者工具 → Console
3. 复制 `scripts/browser-scraper.js` 的内容并执行
4. 自动下载 JSON 文件

### 方式 B：详细抓取（推荐，获取完整信息）

适用于需要从 WIKI 获取角色背景故事、语录等详细信息的场景。

**支持的 WIKI 站点：**
- 灰机wiki (huijiwiki.com)
- BWIKI (wiki.biligame.com)
- 其他 MediaWiki 架构的站点

**使用步骤：**

1. 打开角色列表页面，例如：
   - 灰机wiki: `https://re1999.huijiwiki.com/wiki/角色列表`
   - BWIKI: `https://wiki.biligame.com/re1999/角色图鉴`

2. 等待页面完全加载（如果有懒加载，先滚动到底部）

3. 按 `F12` 打开开发者工具 → Console

4. 复制 `scripts/browser-scraper-detail.js` 的全部内容

5. 粘贴到控制台并按回车执行

6. 脚本会：
   - 自动识别页面上的所有角色链接
   - 逐个访问每个角色的详情页面
   - 提取背景故事、语录、属性等信息
   - 完成后自动下载 JSON 文件

**配置选项（可在脚本开头修改）：**

```javascript
const CONFIG = {
  delay: 1500,        // 请求间隔（毫秒），建议 1000-2000
  maxCharacters: 0,   // 最大角色数，0 表示不限制
  testMode: false,    // 测试模式，只抓取前 3 个角色
  verbose: true,      // 显示详细日志
  retryCount: 2,      // 失败重试次数
};
```

**测试模式：**

首次使用建议先开启测试模式，确认脚本能正常工作：

```javascript
const CONFIG = {
  testMode: true,  // 只抓取前 3 个角色
  // ...
};
```

**注意事项：**
- 抓取过程中不要关闭页面或切换标签页
- 如果遇到 403 错误，可能需要增加 `delay` 值
- 预计时间：每个角色约 1.5-2 秒，100 个角色约 3 分钟

---

## 第二步：数据格式转换

将抓取的数据转换为标准格式：

```bash
# 转换为 JSON 格式
node scripts/convert-characters.cjs --input=./re1999_characters.json --format=json --source=re1999

# 转换为数据包格式（可直接导入插件）
node scripts/convert-characters.cjs --input=./re1999_characters.json --format=datapack --source=re1999

# 转换为 TypeScript 模块（作为内置数据）
node scripts/convert-characters.cjs --input=./re1999_characters.json --format=ts --category=horror --source=re1999
```

**注意：** 如果使用详细抓取（browser-scraper-detail.js），抓取的数据已经包含背景故事和语录，可以跳过第三步的 AI 生成。

---

## 第三步：AI 批量生成文案（可选）

如果抓取的数据缺少背景故事、语录等文案，可以使用 AI 批量生成：

```bash
# 使用 Gemini（推荐，免费）
node scripts/ai-lore-generator.cjs --input=./data/re1999.json --api-key=YOUR_GEMINI_KEY

# 使用 SiliconFlow（国内可用）
node scripts/ai-lore-generator.cjs --input=./data/re1999.json --provider=siliconflow --api-key=YOUR_SF_KEY

# 使用 OpenAI 兼容接口
node scripts/ai-lore-generator.cjs --input=./data/re1999.json --provider=openai --api-key=YOUR_KEY
```

### 获取 API Key

- **Gemini**: https://makersuite.google.com/app/apikey （免费，需要科学上网）
- **SiliconFlow**: https://cloud.siliconflow.cn/ （国内可用，有免费额度）

### 生成的文案示例

```json
{
  "name": "灰谐蓝",
  "lore": "她是雾中的低语者，在黄昏与黎明的交界处徘徊。没有人知道她来自何方，只知道她的歌声能让时间凝固，让记忆流淌...",
  "aesthetic": "薄雾 黄昏光线 褪色蕾丝 古老钟表 枯萎玫瑰 沉默的琴键",
  "inspiration": "维多利亚幽灵 时间旅人 被遗忘的歌谣 阁楼里的秘密",
  "quote": "时间是最温柔的刽子手，它不会杀死你，只会让你慢慢忘记自己是谁。"
}
```

---

## 第四步：导入到插件

### 方法 A：作为数据包导入

1. 使用 `--format=datapack` 生成数据包文件
2. 在插件设置页面点击"导入数据包"
3. 选择生成的 JSON 文件

### 方法 B：作为内置数据

1. 使用 `--format=ts` 生成 TypeScript 文件
2. 将文件放入 `extensions/external/character-fusion/data/`
3. 在 `data/index.ts` 中导入并导出

---

## 字段映射

转换工具支持多种字段名称，会自动映射到标准格式：

| 标准字段 | 支持的别名 |
|---------|-----------|
| name.zh | name, 名称, 角色名 |
| name.en | nameEn, 英文名 |
| rarity | 稀有度, 星级 |
| element | 元素, 属性, 伤害类型 |
| role | 职业, 定位, 职能 |
| lore | 背景, 简介, description |
| tags | 标签 |

---

## 风格分类

角色会被分配到以下四个风格分类之一：

| 分类 | 说明 | 默认游戏 |
|------|------|----------|
| `fantasy` | 西幻类（魔法、中世纪、奇幻） | 原神 |
| `cyberpunk` | 机能类（科幻、机械、赛博朋克） | 明日方舟 |
| `urban` | 潮酷类（现代、街头、时尚） | - |
| `horror` | 怪谈类（恐怖、灵异、克苏鲁） | 重返未来1999 |

---

## 常见问题

**Q: 为什么不能直接抓取 WIKI？**

A: BWIKI、灰机wiki 等网站有反爬虫机制。使用浏览器脚本可以绕过这些限制，因为脚本在已登录的浏览器环境中运行。

**Q: AI 生成的文案质量如何？**

A: AI 生成的文案通常需要人工审核和调整。建议：
- 检查是否符合角色设定
- 调整过于通用的描述
- 确保语录有个性

**Q: 可以批量处理多个游戏的数据吗？**

A: 可以，为每个游戏创建单独的 JSON 文件，然后分别处理。使用 `--source` 参数区分来源。

---

## 示例文件

- `data/re1999_sample.json` - 输入数据示例
- `data/re1999_datapack.json` - 数据包格式示例
- `data/re1999_horror.ts` - TypeScript 模块示例
