/**
 * 角色数据抓取工具 - Character Data Scraper
 * 
 * 支持从多个游戏WIKI抓取角色数据，转换为 CharacterTemplate 格式
 * 
 * 使用方法:
 *   node scripts/scrape-characters.cjs --source=re1999 --output=./data/re1999.json
 *   node scripts/scrape-characters.cjs --source=arknights --category=horror
 *   node scripts/scrape-characters.cjs --url="https://wiki.biligame.com/re1999/角色图鉴"
 * 
 * 支持的数据源:
 *   - re1999: 重返未来1999 BWIKI
 *   - arknights: 明日方舟 PRTS
 *   - genshin: 原神 BWIKI
 *   - custom: 自定义URL
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

// ============================================================================
// 配置
// ============================================================================

const SOURCES = {
  re1999: {
    name: '重返未来1999',
    baseUrl: 'https://wiki.biligame.com/re1999',
    listUrl: 'https://wiki.biligame.com/re1999/%E8%A7%92%E8%89%B2%E5%9B%BE%E9%89%B4',
    characterUrl: (name) => `https://wiki.biligame.com/re1999/${encodeURIComponent(name)}`,
    defaultCategory: 'horror',
    parser: 'bwiki_re1999',
  },
  re1999_huiji: {
    name: '重返未来1999 (灰机wiki)',
    baseUrl: 'https://re1999.huijiwiki.com',
    listUrl: 'https://re1999.huijiwiki.com/wiki/%E9%A6%96%E9%A1%B5',
    characterUrl: (name) => `https://re1999.huijiwiki.com/wiki/${encodeURIComponent(name)}`,
    defaultCategory: 'horror',
    parser: 'huiji_re1999',
  },
  arknights: {
    name: '明日方舟',
    baseUrl: 'https://prts.wiki',
    listUrl: 'https://prts.wiki/w/%E5%B9%B2%E5%91%98%E4%B8%80%E8%A7%88',
    characterUrl: (name) => `https://prts.wiki/w/${encodeURIComponent(name)}`,
    defaultCategory: 'cyberpunk',
    parser: 'prts',
  },
  genshin: {
    name: '原神',
    baseUrl: 'https://wiki.biligame.com/ys',
    listUrl: 'https://wiki.biligame.com/ys/%E8%A7%92%E8%89%B2',
    characterUrl: (name) => `https://wiki.biligame.com/ys/${encodeURIComponent(name)}`,
    defaultCategory: 'fantasy',
    parser: 'bwiki_genshin',
  },
};

// 风格分类映射
const CATEGORY_MAPPING = {
  re1999: {
    default: 'horror',
    keywords: {
      horror: ['恐怖', '诡异', '神秘', '灵异', '怪谈', '暗', '死'],
      fantasy: ['魔法', '奇幻', '精灵', '龙', '骑士'],
      cyberpunk: ['机械', '科技', '电子', '数据'],
      urban: ['现代', '都市', '街头'],
    },
  },
  arknights: {
    default: 'cyberpunk',
    keywords: {
      cyberpunk: ['机械', '科技', '感染者', '源石', '机器'],
      fantasy: ['魔法', '术士', '法术'],
      horror: ['深海', '恐惧', '阴影'],
      urban: ['城市', '都市'],
    },
  },
  genshin: {
    default: 'fantasy',
    keywords: {
      fantasy: ['元素', '神', '仙', '魔法', '骑士'],
      horror: ['深渊', '黑暗', '诅咒'],
      cyberpunk: ['机关', '自动'],
      urban: ['璃月', '稻妻'],
    },
  },
};

// ============================================================================
// HTTP 请求工具
// ============================================================================

function fetchUrl(url, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 5) {
      reject(new Error('Too many redirects'));
      return;
    }

    const protocol = url.startsWith('https') ? https : http;
    const urlObj = new URL(url);
    
    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port || (url.startsWith('https') ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: 'GET',
      headers: {
        'Host': urlObj.hostname,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Accept-Encoding': 'identity',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Cache-Control': 'max-age=0',
      },
    };

    const req = protocol.request(options, (res) => {
      // 处理重定向
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        let redirectUrl = res.headers.location;
        if (redirectUrl.startsWith('/')) {
          const urlObj = new URL(url);
          redirectUrl = `${urlObj.protocol}//${urlObj.host}${redirectUrl}`;
        }
        return fetchUrl(redirectUrl, redirectCount + 1).then(resolve).catch(reject);
      }
      
      if (res.statusCode !== 200) {
        reject(new Error(`HTTP ${res.statusCode}: ${url}`));
        return;
      }

      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
      res.on('error', reject);
    }).on('error', reject);
    
    req.end();
  });
}

// ============================================================================
// HTML 解析工具
// ============================================================================

function extractText(html) {
  const cleaned = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
                      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
                      .replace(/<[^>]+>/g, ' ')
                      .replace(/&nbsp;/g, ' ')
                      .replace(/&lt;/g, '<')
                      .replace(/&gt;/g, '>')
                      .replace(/&amp;/g, '&')
                      .replace(/\s+/g, ' ')
                      .trim();
  return cleaned;
}

function extractLinks(html, baseUrl) {
  const links = [];
  // 匹配带 title 属性的链接（BWIKI 常用）
  const linkRegex = /<a[^>]+href=["']([^"']+)["'][^>]*(?:title=["']([^"']+)["'])?[^>]*>([^<]*)<\/a>/gi;
  let match;
  
  while ((match = linkRegex.exec(html)) !== null) {
    let href = match[1];
    const title = match[2] || '';
    const text = match[3].trim();
    const name = title || text;
    
    // 转换相对路径
    if (href.startsWith('/')) {
      const urlObj = new URL(baseUrl);
      href = `${urlObj.protocol}//${urlObj.host}${href}`;
    }
    
    if (name && href) {
      links.push({ href, text: name });
    }
  }
  
  return links;
}

// ============================================================================
// 解析器 - 重返未来1999 BWIKI
// ============================================================================

function parseRe1999List(html, baseUrl) {
  const characters = [];
  const seen = new Set();
  
  // BWIKI 角色图鉴页面通常有角色链接
  // 查找角色相关的链接
  const links = extractLinks(html, baseUrl);
  
  for (const link of links) {
    // 过滤角色链接
    if (link.href.includes('/re1999/') && 
        !link.href.includes(':') && 
        !link.href.includes('?') &&
        !link.href.includes('#') &&
        link.text.length >= 2 && 
        link.text.length <= 15 &&
        !seen.has(link.text)) {
      
      // 排除常见的非角色链接
      const excludeKeywords = ['图鉴', '攻略', '首页', '分类', '模板', '帮助', '编辑', '讨论', '历史', '特殊'];
      const isExcluded = excludeKeywords.some(kw => link.text.includes(kw) || link.href.includes(kw));
      
      if (!isExcluded) {
        seen.add(link.text);
        characters.push({
          name: link.text,
          sourceUrl: link.href,
        });
      }
    }
  }
  
  // 尝试从表格提取更多信息
  const tableRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch;
  
  while ((rowMatch = tableRegex.exec(html)) !== null) {
    const rowHtml = rowMatch[1];
    const rowLinks = extractLinks(rowHtml, baseUrl);
    
    // 提取稀有度（星级）
    const starMatch = rowHtml.match(/(\d)\s*[星⭐★]/);
    const rarity = starMatch ? parseInt(starMatch[1]) : undefined;
    
    // 提取元素/伤害类型
    const elementMatch = rowHtml.match(/(精神|现实|星|木|岩|兽)/);
    const element = elementMatch ? elementMatch[1] : undefined;
    
    for (const link of rowLinks) {
      const existing = characters.find(c => c.name === link.text);
      if (existing) {
        if (rarity) existing.rarity = rarity;
        if (element) existing.element = element;
      }
    }
  }
  
  return characters;
}

// ============================================================================
// 分类推断
// ============================================================================

function inferCategory(character, source) {
  const mapping = CATEGORY_MAPPING[source] || CATEGORY_MAPPING.re1999;
  const text = [
    character.name || '',
    character.lore || '',
    character.aesthetic || '',
    character.element || '',
  ].join(' ').toLowerCase();
  
  for (const [category, keywords] of Object.entries(mapping.keywords)) {
    for (const keyword of keywords) {
      if (text.includes(keyword.toLowerCase())) {
        return category;
      }
    }
  }
  
  return mapping.default;
}

// ============================================================================
// 转换为 CharacterTemplate 格式
// ============================================================================

function toCharacterTemplate(rawData, source, category) {
  const id = rawData.id || `${source}_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  
  return {
    id,
    name: {
      zh: rawData.name || '',
      en: rawData.nameEn || '',
    },
    category: category || inferCategory(rawData, source),
    lore: rawData.lore || rawData.description || '',
    medium: rawData.medium || rawData.element || '',
    aesthetic: rawData.aesthetic || '',
    inspiration: rawData.inspiration || '',
    quote: rawData.quote || '',
    positioning: rawData.positioning || rawData.tags || [],
    rarity: rawData.rarity || 5,
    element: rawData.element || '',
    role: rawData.role || '',
    tags: rawData.tags || [],
    source: source,
    sourceUrl: rawData.sourceUrl || '',
  };
}

// ============================================================================
// 主函数
// ============================================================================

async function scrapeCharacters(options) {
  const { source, url, output, category, limit = 50 } = options;
  
  console.log(`\n🎮 角色数据抓取工具`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  
  const sourceConfig = SOURCES[source];
  if (!sourceConfig && !url) {
    console.error('❌ 请指定数据源 (--source) 或自定义URL (--url)');
    console.log('\n支持的数据源:');
    for (const [key, config] of Object.entries(SOURCES)) {
      console.log(`  - ${key}: ${config.name}`);
    }
    process.exit(1);
  }
  
  const targetUrl = url || sourceConfig.listUrl;
  const targetCategory = category || sourceConfig?.defaultCategory || 'horror';
  
  console.log(`📍 数据源: ${sourceConfig?.name || '自定义'}`);
  console.log(`🔗 URL: ${targetUrl}`);
  console.log(`📁 分类: ${targetCategory}`);
  console.log(`📊 限制: ${limit} 个角色`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
  
  try {
    console.log('⏳ 正在获取角色列表...');
    const html = await fetchUrl(targetUrl);
    console.log(`✅ 获取成功 (${(html.length / 1024).toFixed(1)} KB)`);
    
    // 解析角色列表
    let characters = [];
    if (source === 're1999') {
      characters = parseRe1999List(html, sourceConfig.baseUrl);
    } else {
      // 通用解析
      const links = extractLinks(html, targetUrl);
      characters = links
        .filter(l => l.text.length >= 2 && l.text.length <= 15)
        .map(l => ({ name: l.text, sourceUrl: l.href }));
    }
    
    // 去重
    const uniqueNames = new Set();
    characters = characters.filter(c => {
      if (uniqueNames.has(c.name)) return false;
      uniqueNames.add(c.name);
      return true;
    });
    
    console.log(`📋 找到 ${characters.length} 个角色`);
    
    // 转换格式
    const templates = characters.slice(0, limit).map(c => 
      toCharacterTemplate(c, source || 'custom', targetCategory)
    );
    
    // 输出结果
    const outputPath = output || `./data/${source || 'custom'}_characters.json`;
    const outputDir = path.dirname(outputPath);
    
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    const result = {
      source: source || 'custom',
      sourceUrl: targetUrl,
      category: targetCategory,
      scrapedAt: new Date().toISOString(),
      count: templates.length,
      characters: templates,
    };
    
    fs.writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf8');
    
    console.log(`\n✅ 抓取完成!`);
    console.log(`📄 输出文件: ${outputPath}`);
    console.log(`📊 角色数量: ${templates.length}`);
    
    // 显示前几个角色
    console.log(`\n📝 示例角色:`);
    templates.slice(0, 5).forEach((c, i) => {
      console.log(`  ${i + 1}. ${c.name.zh} (${c.rarity}星, ${c.category})`);
    });
    
    return result;
    
  } catch (error) {
    console.error(`\n❌ 抓取失败: ${error.message}`);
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
角色数据抓取工具 - Character Data Scraper

使用方法:
  node scripts/scrape-characters.cjs [选项]

选项:
  --source=<name>     数据源名称 (re1999, arknights, genshin)
  --url=<url>         自定义URL
  --output=<path>     输出文件路径
  --category=<cat>    风格分类 (fantasy, cyberpunk, urban, horror)
  --limit=<n>         最大抓取数量 (默认50)
  --help              显示帮助

示例:
  node scripts/scrape-characters.cjs --source=re1999
  node scripts/scrape-characters.cjs --source=arknights --category=cyberpunk
  node scripts/scrape-characters.cjs --url="https://example.com/characters" --output=./my-chars.json

支持的数据源:
  - re1999:    重返未来1999 BWIKI
  - arknights: 明日方舟 PRTS
  - genshin:   原神 BWIKI
`);
}

// 主入口
const options = parseArgs();

if (options.help) {
  showHelp();
} else {
  scrapeCharacters(options);
}

module.exports = { scrapeCharacters, toCharacterTemplate, SOURCES };
