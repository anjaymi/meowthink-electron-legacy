/**
 * 灰机wiki 数据清洗脚本
 * 
 * 清洗从灰机wiki抓取的角色数据：
 * 1. 清理 name 字段（移除编辑者信息）
 * 2. 将 quote 中的尤提姆描述移到 lore
 * 3. 清理 tags（移除数值数据）
 * 4. 提取英文名
 * 
 * 使用方法:
 *   node scripts/clean-huiji-data.cjs --input=./tq/re1999_characters_detail_2025-12-27\ \(1\).json
 */

const fs = require('fs');
const path = require('path');

// ============================================================================
// 清洗函数
// ============================================================================

/**
 * 清洗角色名称
 * "灰调蓝 Brume Yu-cheng 于1个月前修改了此页面。" -> { zh: "灰调蓝", en: "Brume" }
 */
function cleanName(rawName) {
  if (!rawName) return { zh: '', en: '' };
  
  // 移除编辑信息
  let name = rawName
    .replace(/\s*于\d+[天月年个小时分钟秒]+前修改了此页面。?/g, '')
    .replace(/\s*Yu-cheng\s*/gi, ' ')
    .replace(/\s*ImbaHerby\s*/gi, ' ')
    .replace(/\s*供牺姬菲娜\s*/gi, ' ')
    .replace(/\s*正派地方\s*/gi, ' ')
    .replace(/\s*7six\s*/gi, ' ')
    .trim();
  
  // 尝试分离中英文名
  // 模式1: "中文名 English Name"
  const match1 = name.match(/^([\u4e00-\u9fa5·]+)\s+([A-Za-z\s·]+)$/);
  if (match1) {
    return { zh: match1[1].trim(), en: match1[2].trim() };
  }
  
  // 模式2: "中文名 EnglishName"
  const match2 = name.match(/^([\u4e00-\u9fa5·]+)\s*([A-Za-z]+)$/);
  if (match2) {
    return { zh: match2[1].trim(), en: match2[2].trim() };
  }
  
  // 模式3: 纯中文
  const match3 = name.match(/^([\u4e00-\u9fa5·]+)$/);
  if (match3) {
    return { zh: match3[1].trim(), en: '' };
  }
  
  // 默认：取第一个空格前的部分作为中文名
  const parts = name.split(/\s+/);
  const zhName = parts[0];
  const enName = parts.slice(1).join(' ').replace(/[^\w\s·]/g, '').trim();
  
  return { zh: zhName, en: enName };
}

/**
 * 从 quote 字段提取尤提姆描述作为 lore
 */
function extractLoreFromQuote(quote) {
  if (!quote) return '';
  
  // 移除开头的 "尤提姆 Udimo" 标识
  let lore = quote
    .replace(/^[""]?尤提姆[""]?\s*Udimo\s*/i, '')
    .replace(/初始衣着.*$/g, '')
    .replace(/文件:.*$/g, '')
    .trim();
  
  // 如果内容太短，返回空
  if (lore.length < 20) return '';
  
  return lore;
}

/**
 * 清洗标签
 */
function cleanTags(tags) {
  if (!Array.isArray(tags)) return [];
  
  // 排除的模式
  const excludePatterns = [
    /^\d+$/,           // 纯数字
    /^\d+级$/,         // 等级
    /^\d+(\.\d+)?%$/,  // 百分比 (包括小数)
    /^\d+\.\d+$/,      // 纯小数
    /^└/,              // 以└开头
    /暴击率/,
    /暴击创伤/,
    /所需微尘/,
    /所需利齿子儿/,
    /^角色$/,
    /^有互动对话的角色$/,
  ];
  
  return tags.filter(tag => {
    if (!tag || typeof tag !== 'string') return false;
    if (tag.length < 2 || tag.length > 15) return false;
    return !excludePatterns.some(p => p.test(tag));
  });
}

/**
 * 从尤提姆描述中提取标签
 */
function extractTagsFromLore(lore) {
  if (!lore) return [];
  
  const tags = new Set();
  
  // 提取尤提姆类型
  const typeMatch = lore.match(/^([\u4e00-\u9fa5]+类)尤提姆/);
  if (typeMatch) {
    tags.add(typeMatch[1]);
  }
  
  // 提取稀有度描述
  const rarityWords = ['极为罕见', '极其罕见', '罕见', '稀有', '常见', '珍稀'];
  rarityWords.forEach(word => {
    if (lore.includes(word)) tags.add(word);
  });
  
  // 提取特征关键词
  const featureWords = [
    '变异', '古老', '神秘', '机械', '灵体', '造像', '混合生物',
    '社会性', '攻击性', '独居', '群居', '温和', '凶猛', '友善',
    '飞行', '游泳', '奔跑', '隐匿', '狩猎'
  ];
  featureWords.forEach(word => {
    if (lore.includes(word)) tags.add(word);
  });
  
  return Array.from(tags);
}

/**
 * 推断稀有度
 */
function inferRarity(lore) {
  if (!lore) return 5;
  
  if (lore.includes('极为罕见') || lore.includes('极其罕见')) return 6;
  if (lore.includes('罕见') || lore.includes('珍稀')) return 5;
  if (lore.includes('稀有')) return 5;
  if (lore.includes('常见')) return 4;
  
  return 5;
}

/**
 * 清洗单个角色数据
 */
function cleanCharacter(char, index) {
  const { zh: nameZh, en: nameEn } = cleanName(char.name);
  const lore = extractLoreFromQuote(char.quote);
  const loreTags = extractTagsFromLore(lore);
  const cleanedTags = cleanTags(char.tags);
  const allTags = [...new Set([...cleanedTags, ...loreTags])];
  const rarity = inferRarity(lore);
  
  return {
    id: `re1999_${String(index + 1).padStart(3, '0')}`,
    name: { zh: nameZh, en: nameEn },
    category: 'horror',
    rarity: rarity,
    element: char.element || '',
    role: char.role || '',
    lore: lore,
    aesthetic: '',
    inspiration: '',
    quote: '',  // 原来的 quote 是尤提姆描述，不是真正的语录
    positioning: [],
    tags: allTags.slice(0, 15),
    sourceUrl: char.sourceUrl,
    rawData: {
      originalName: char.name,
      originalQuote: char.quote,
    }
  };
}

// ============================================================================
// 主函数
// ============================================================================

function cleanData(inputPath, outputPath) {
  console.log('\n🧹 灰机wiki 数据清洗工具');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  if (!inputPath) {
    console.error('❌ 请指定输入文件 (--input)');
    process.exit(1);
  }
  
  if (!fs.existsSync(inputPath)) {
    console.error(`❌ 输入文件不存在: ${inputPath}`);
    process.exit(1);
  }
  
  console.log(`📄 输入文件: ${inputPath}`);
  
  // 读取数据
  const rawData = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  const characters = rawData.characters || [];
  
  console.log(`📊 原始角色数: ${characters.length}`);
  
  // 清洗数据
  const cleanedCharacters = characters.map((char, i) => cleanCharacter(char, i));
  
  // 统计
  const withLore = cleanedCharacters.filter(c => c.lore && c.lore.length > 20).length;
  const withTags = cleanedCharacters.filter(c => c.tags.length > 0).length;
  
  console.log(`\n📊 清洗结果:`);
  console.log(`   有背景描述: ${withLore}/${cleanedCharacters.length}`);
  console.log(`   有标签: ${withTags}/${cleanedCharacters.length}`);
  
  // 输出
  const output = {
    source: 're1999',
    sourceUrl: rawData.sourceUrl,
    category: 'horror',
    cleanedAt: new Date().toISOString(),
    originalScrapedAt: rawData.scrapedAt,
    count: cleanedCharacters.length,
    characters: cleanedCharacters
  };
  
  const finalOutputPath = outputPath || inputPath.replace('.json', '_cleaned.json');
  fs.writeFileSync(finalOutputPath, JSON.stringify(output, null, 2), 'utf8');
  
  console.log(`\n✅ 清洗完成!`);
  console.log(`📄 输出文件: ${finalOutputPath}`);
  
  // 显示示例
  console.log('\n📝 示例角色:');
  cleanedCharacters.slice(0, 3).forEach((c, i) => {
    console.log(`\n${i + 1}. ${c.name.zh} / ${c.name.en || '-'}`);
    console.log(`   稀有度: ${c.rarity}星`);
    if (c.lore) console.log(`   背景: ${c.lore.slice(0, 60)}...`);
    if (c.tags.length) console.log(`   标签: ${c.tags.join(', ')}`);
  });
  
  return output;
}

// ============================================================================
// CLI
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

const options = parseArgs();

if (options.help) {
  console.log(`
灰机wiki 数据清洗工具

使用方法:
  node scripts/clean-huiji-data.cjs --input=<path> [--output=<path>]

选项:
  --input=<path>   输入文件路径 (必需)
  --output=<path>  输出文件路径 (可选，默认在输入文件名后加 _cleaned)
  --help           显示帮助
`);
} else if (options.input) {
  cleanData(options.input, options.output);
} else {
  console.log('使用 --help 查看帮助');
  console.log('示例: node scripts/clean-huiji-data.cjs --input=./tq/re1999_characters_detail_2025-12-27\\ \\(1\\).json');
}

module.exports = { cleanData, cleanCharacter };
