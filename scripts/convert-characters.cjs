/**
 * 角色数据转换工具 - Character Data Converter
 * 
 * 将各种格式的角色数据转换为 CharacterTemplate 格式
 * 
 * 使用方法:
 *   node scripts/convert-characters.cjs --input=./raw-data.json --output=./characters.ts
 *   node scripts/convert-characters.cjs --input=./raw-data.json --format=ts --category=horror
 * 
 * 支持的输入格式:
 *   - JSON 数组
 *   - CSV 文件
 *   - 简单文本列表（每行一个角色名）
 * 
 * 支持的输出格式:
 *   - json: JSON 文件
 *   - ts: TypeScript 模块
 *   - datapack: 数据包格式
 */

const fs = require('fs');
const path = require('path');

// ============================================================================
// 配置
// ============================================================================

const CATEGORIES = ['fantasy', 'cyberpunk', 'urban', 'horror'];

const CATEGORY_INFO = {
  fantasy: { zh: '西幻类', en: 'Fantasy' },
  cyberpunk: { zh: '机能类', en: 'Cyberpunk' },
  urban: { zh: '潮酷类', en: 'Urban' },
  horror: { zh: '怪谈类', en: 'Horror' },
};

// 重返未来1999 元素映射
const RE1999_ELEMENTS = {
  '精神': 'mental',
  '现实': 'reality',
  '星': 'star',
  '木': 'plant',
  '岩': 'mineral',
  '兽': 'beast',
};

// 重返未来1999 伤害类型映射
const RE1999_DAMAGE_TYPES = {
  '精神伤害': 'mental',
  '现实伤害': 'reality',
};

// ============================================================================
// 输入解析
// ============================================================================

function parseInput(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const content = fs.readFileSync(filePath, 'utf8');
  
  if (ext === '.json') {
    return parseJSON(content);
  } else if (ext === '.csv') {
    return parseCSV(content);
  } else if (ext === '.txt') {
    return parseTextList(content);
  } else {
    // 尝试自动检测
    try {
      return parseJSON(content);
    } catch {
      return parseTextList(content);
    }
  }
}

function parseJSON(content) {
  const data = JSON.parse(content);
  
  // 如果是数组，直接返回
  if (Array.isArray(data)) {
    return data;
  }
  
  // 如果有 characters 字段
  if (data.characters && Array.isArray(data.characters)) {
    return data.characters;
  }
  
  // 如果有 data 字段
  if (data.data && Array.isArray(data.data)) {
    return data.data;
  }
  
  // 如果是对象，尝试转换为数组
  if (typeof data === 'object') {
    return Object.values(data);
  }
  
  throw new Error('无法解析 JSON 数据');
}

function parseCSV(content) {
  const lines = content.trim().split('\n');
  if (lines.length < 2) return [];
  
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  const characters = [];
  
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map(v => v.trim());
    const char = {};
    
    headers.forEach((header, index) => {
      char[header] = values[index] || '';
    });
    
    characters.push(char);
  }
  
  return characters;
}

function parseTextList(content) {
  const lines = content.trim().split('\n');
  return lines
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'))
    .map(name => ({ name }));
}

// ============================================================================
// 数据转换
// ============================================================================

function normalizeCharacter(raw, source, category) {
  // 处理各种可能的字段名
  const name = raw.name || raw.名称 || raw.角色名 || raw.character || '';
  const nameZh = typeof name === 'object' ? name.zh : name;
  const nameEn = typeof name === 'object' ? name.en : (raw.nameEn || raw.英文名 || '');
  
  const id = raw.id || `${source}_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  
  // 稀有度
  let rarity = raw.rarity || raw.稀有度 || raw.星级 || 5;
  if (typeof rarity === 'string') {
    const match = rarity.match(/(\d)/);
    rarity = match ? parseInt(match[1]) : 5;
  }
  
  // 元素
  const element = raw.element || raw.元素 || raw.伤害类型 || raw.属性 || '';
  
  // 职业/定位
  const role = raw.role || raw.职业 || raw.定位 || raw.职能 || '';
  
  // 标签
  let tags = raw.tags || raw.标签 || [];
  if (typeof tags === 'string') {
    tags = tags.split(/[,，、]/).map(t => t.trim()).filter(Boolean);
  }
  
  return {
    id,
    name: {
      zh: nameZh,
      en: nameEn,
    },
    category: raw.category || category,
    lore: raw.lore || raw.背景 || raw.简介 || raw.description || '',
    medium: raw.medium || raw.介质 || element || '',
    aesthetic: raw.aesthetic || raw.美学 || raw.风格 || '',
    inspiration: raw.inspiration || raw.灵感 || '',
    quote: raw.quote || raw.语录 || raw.台词 || '',
    positioning: raw.positioning || raw.定位标签 || [],
    rarity,
    element,
    role,
    tags,
    source,
    sourceUrl: raw.sourceUrl || raw.url || '',
  };
}

// ============================================================================
// 输出生成
// ============================================================================

function generateJSON(characters, options) {
  const output = {
    source: options.source || 'custom',
    category: options.category,
    generatedAt: new Date().toISOString(),
    count: characters.length,
    characters,
  };
  
  return JSON.stringify(output, null, 2);
}

function generateTypeScript(characters, options) {
  const categoryName = options.category || 'custom';
  const sourceName = options.source || 'custom';
  // 使用 source 作为变量名前缀，避免与现有文件冲突
  const varName = `${sourceName}Characters`;
  
  let output = `/**
 * ${CATEGORY_INFO[categoryName]?.zh || categoryName} Characters - ${sourceName}
 * Auto-generated from ${sourceName} data
 * Generated at: ${new Date().toISOString()}
 */

import { CharacterTemplate } from '../types';

export const ${varName}: CharacterTemplate[] = [\n`;

  for (const char of characters) {
    output += `  {\n`;
    output += `    id: '${char.id}',\n`;
    output += `    name: { zh: '${char.name.zh}', en: '${char.name.en}' },\n`;
    output += `    category: '${char.category}',\n`;
    
    if (char.lore) {
      output += `    lore: '${char.lore.replace(/'/g, "\\'")}',\n`;
    }
    if (char.medium) {
      output += `    medium: '${char.medium}',\n`;
    }
    if (char.aesthetic) {
      output += `    aesthetic: '${char.aesthetic.replace(/'/g, "\\'")}',\n`;
    }
    if (char.inspiration) {
      output += `    inspiration: '${char.inspiration.replace(/'/g, "\\'")}',\n`;
    }
    if (char.quote) {
      output += `    quote: '${char.quote.replace(/'/g, "\\'")}',\n`;
    }
    if (char.positioning && char.positioning.length > 0) {
      output += `    positioning: [${char.positioning.map(p => `'${p}'`).join(', ')}],\n`;
    }
    
    output += `    rarity: ${char.rarity},\n`;
    
    if (char.element) {
      output += `    element: '${char.element}',\n`;
    }
    if (char.role) {
      output += `    role: '${char.role}',\n`;
    }
    if (char.tags && char.tags.length > 0) {
      output += `    tags: [${char.tags.map(t => `'${t}'`).join(', ')}],\n`;
    }
    
    output += `  },\n`;
  }

  output += `];\n\nexport default ${varName};\n`;
  
  return output;
}

function generateDataPack(characters, options) {
  const pack = {
    id: `pack_${options.source || 'custom'}_${Date.now()}`,
    name: {
      zh: options.packName || `${options.source || '自定义'}数据包`,
      en: options.packNameEn || `${options.source || 'Custom'} Data Pack`,
    },
    version: '1.0.0',
    author: options.author || 'Auto-generated',
    description: {
      zh: `从 ${options.source || '自定义来源'} 导入的角色数据`,
      en: `Character data imported from ${options.source || 'custom source'}`,
    },
    source: options.source || 'custom',
    characters,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isBuiltIn: false,
  };
  
  return JSON.stringify(pack, null, 2);
}

// ============================================================================
// 主函数
// ============================================================================

function convertCharacters(options) {
  const { input, output, format = 'json', category = 'horror', source = 'custom' } = options;
  
  console.log(`\n🔄 角色数据转换工具`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  
  if (!input) {
    console.error('❌ 请指定输入文件 (--input)');
    process.exit(1);
  }
  
  if (!fs.existsSync(input)) {
    console.error(`❌ 输入文件不存在: ${input}`);
    process.exit(1);
  }
  
  console.log(`📄 输入文件: ${input}`);
  console.log(`📁 分类: ${category}`);
  console.log(`📦 来源: ${source}`);
  console.log(`📝 输出格式: ${format}`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
  
  try {
    // 解析输入
    console.log('⏳ 正在解析输入文件...');
    const rawData = parseInput(input);
    console.log(`✅ 解析成功，找到 ${rawData.length} 条数据`);
    
    // 转换数据
    console.log('⏳ 正在转换数据格式...');
    const characters = rawData.map(raw => normalizeCharacter(raw, source, category));
    console.log(`✅ 转换完成，生成 ${characters.length} 个角色`);
    
    // 生成输出
    let outputContent;
    let outputExt;
    
    switch (format) {
      case 'ts':
        outputContent = generateTypeScript(characters, { source, category });
        outputExt = '.ts';
        break;
      case 'datapack':
        outputContent = generateDataPack(characters, { source, category, ...options });
        outputExt = '.json';
        break;
      case 'json':
      default:
        outputContent = generateJSON(characters, { source, category });
        outputExt = '.json';
        break;
    }
    
    // 写入文件
    const outputPath = output || `./data/${source}_${category}${outputExt}`;
    const outputDir = path.dirname(outputPath);
    
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    fs.writeFileSync(outputPath, outputContent, 'utf8');
    
    console.log(`\n✅ 转换完成!`);
    console.log(`📄 输出文件: ${outputPath}`);
    console.log(`📊 角色数量: ${characters.length}`);
    
    // 显示示例
    console.log(`\n📝 示例角色:`);
    characters.slice(0, 3).forEach((c, i) => {
      console.log(`  ${i + 1}. ${c.name.zh} (${c.rarity}星, ${c.element || '无元素'})`);
    });
    
    return { characters, outputPath };
    
  } catch (error) {
    console.error(`\n❌ 转换失败: ${error.message}`);
    process.exit(1);
  }
}

// ============================================================================
// CLI 入口
// ============================================================================

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {};
  
  for (const arg of args) {
    if (arg.startsWith('--')) {
      const [key, value] = arg.slice(2).split('=');
      options[key] = value || true;
    }
  }
  
  return options;
}

function showHelp() {
  console.log(`
角色数据转换工具 - Character Data Converter

使用方法:
  node scripts/convert-characters.cjs [选项]

选项:
  --input=<path>      输入文件路径 (必需)
  --output=<path>     输出文件路径
  --format=<fmt>      输出格式 (json, ts, datapack)
  --category=<cat>    风格分类 (fantasy, cyberpunk, urban, horror)
  --source=<name>     数据来源名称
  --packName=<name>   数据包名称 (仅 datapack 格式)
  --author=<name>     作者名称 (仅 datapack 格式)
  --help              显示帮助

示例:
  node scripts/convert-characters.cjs --input=./raw.json --format=ts --category=horror
  node scripts/convert-characters.cjs --input=./chars.csv --format=datapack --source=re1999

输入格式支持:
  - JSON 数组或对象
  - CSV 文件 (首行为表头)
  - 文本列表 (每行一个角色名)

输入字段映射:
  name/名称/角色名 → name.zh
  nameEn/英文名 → name.en
  rarity/稀有度/星级 → rarity
  element/元素/属性 → element
  role/职业/定位 → role
  lore/背景/简介 → lore
  tags/标签 → tags
`);
}

// 主入口
const options = parseArgs();

if (options.help) {
  showHelp();
} else if (options.input) {
  convertCharacters(options);
} else {
  showHelp();
}

module.exports = { convertCharacters, normalizeCharacter };
