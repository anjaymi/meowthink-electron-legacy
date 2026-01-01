/**
 * 角色详情批量提取脚本 v2.0
 * 专门针对灰机wiki / BWIKI 优化
 * 
 * 这个脚本会：
 * 1. 先从列表页提取所有角色的链接
 * 2. 然后逐个访问每个角色的详情页面
 * 3. 提取详细信息（背景故事、语录、属性等）
 * 
 * 使用方法：
 * 1. 在角色列表页面打开控制台 (F12 → Console)
 * 2. 复制下面的代码并粘贴执行
 * 3. 脚本会自动抓取每个角色的详情（需要一些时间）
 * 4. 完成后自动下载 JSON 文件
 * 
 * 配置选项（在脚本开头修改）：
 * - delay: 请求间隔（毫秒），建议 1000-2000
 * - maxCharacters: 最大角色数，0 表示不限制
 * - testMode: 测试模式，只抓取前 3 个角色
 */

(async function() {
  console.log('🎮 角色详情批量提取工具 v2.0');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  // ========================================
  // 配置 - 可根据需要修改
  // ========================================
  
  const CONFIG = {
    // 每个请求之间的延迟（毫秒），避免被封
    delay: 1500,
    // 最大角色数量（设为 0 表示不限制）
    maxCharacters: 0,
    // 测试模式：只抓取前 3 个角色
    testMode: false,
    // 是否显示详细日志
    verbose: true,
    // 失败重试次数
    retryCount: 2,
    // 重试延迟
    retryDelay: 3000,
    // 调试模式：显示页面结构分析
    debugMode: true,
  };
  
  // 如果是测试模式，限制数量
  if (CONFIG.testMode) {
    CONFIG.maxCharacters = 3;
    console.log('⚠️ 测试模式：只抓取前 3 个角色');
  }
  
  // 调试模式：分析页面结构
  if (CONFIG.debugMode) {
    console.log('\n🔍 调试模式：分析页面结构...');
    console.log('📊 页面链接统计:');
    const allLinks = document.querySelectorAll('a');
    console.log(`   总链接数: ${allLinks.length}`);
    
    const wikiLinks = Array.from(allLinks).filter(a => a.href.includes('/wiki/'));
    console.log(`   /wiki/ 链接数: ${wikiLinks.length}`);
    
    console.log('\n📊 前20个 /wiki/ 链接:');
    wikiLinks.slice(0, 20).forEach((a, i) => {
      console.log(`   ${i+1}. ${a.title || a.textContent.trim().slice(0,20)} → ${a.href.split('/wiki/')[1]?.slice(0,30)}`);
    });
    
    console.log('\n📊 页面表格:');
    const tables = document.querySelectorAll('table');
    console.log(`   表格数: ${tables.length}`);
    tables.forEach((t, i) => {
      const rows = t.querySelectorAll('tr').length;
      const links = t.querySelectorAll('a').length;
      console.log(`   表格${i+1}: ${rows}行, ${links}个链接, class="${t.className.slice(0,50)}"`);
    });
    
    console.log('\n📊 可能的角色容器:');
    const containers = document.querySelectorAll('[class*="char"], [class*="role"], [class*="avatar"], [class*="card"]');
    console.log(`   找到 ${containers.length} 个可能的容器`);
    if (containers.length > 0) {
      console.log('   前5个容器:');
      Array.from(containers).slice(0, 5).forEach((c, i) => {
        console.log(`   ${i+1}. <${c.tagName.toLowerCase()} class="${c.className.slice(0,50)}">`);
      });
    }
    
    console.log('\n📊 图片分析:');
    const images = document.querySelectorAll('img');
    const charImages = Array.from(images).filter(img => {
      const src = img.src || '';
      return src.includes('头像') || src.includes('avatar') || src.includes('icon') || src.includes('Icon');
    });
    console.log(`   总图片: ${images.length}, 可能的角色头像: ${charImages.length}`);
    
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('💡 如果找不到角色，请将 debugMode 设为 true 查看页面结构');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  }
  
  // ========================================
  // 工具函数
  // ========================================
  
  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  async function fetchPage(url, retries = CONFIG.retryCount) {
    for (let i = 0; i <= retries; i++) {
      try {
        const response = await fetch(url, {
          headers: {
            'Accept': 'text/html,application/xhtml+xml',
            'Accept-Language': 'zh-CN,zh;q=0.9',
          }
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.text();
      } catch (e) {
        if (i < retries) {
          console.warn(`⚠️ 重试 ${i + 1}/${retries}: ${url}`);
          await sleep(CONFIG.retryDelay);
        } else {
          console.warn(`❌ 获取失败: ${url}`, e.message);
          return null;
        }
      }
    }
    return null;
  }
  
  function parseHTML(html) {
    const parser = new DOMParser();
    return parser.parseFromString(html, 'text/html');
  }
  
  // 清理文本
  function cleanText(text) {
    return (text || '')
      .replace(/\s+/g, ' ')
      .replace(/\[编辑\]/g, '')
      .replace(/\[查看\]/g, '')
      .trim();
  }
  
  // ========================================
  // 灰机wiki 专用解析器
  // ========================================
  
  function parseHuijiWiki(doc, url) {
    const character = {
      name: '',
      nameEn: '',
      rarity: 5,
      element: '',
      role: '',
      lore: '',
      aesthetic: '',
      inspiration: '',
      quote: '',
      positioning: [],
      tags: [],
      sourceUrl: url,
      rawData: {}
    };
    
    // 1. 提取标题（角色名）
    const titleEl = doc.querySelector('.mw-page-title-main, #firstHeading, h1');
    if (titleEl) {
      character.name = cleanText(titleEl.textContent);
    }
    
    // 2. 提取信息框（infobox）
    const infobox = doc.querySelector('.infobox, .portable-infobox, .wikitable.infobox, table.infobox');
    if (infobox) {
      // 遍历所有行
      infobox.querySelectorAll('tr').forEach(row => {
        const th = row.querySelector('th');
        const td = row.querySelector('td');
        if (th && td) {
          const key = cleanText(th.textContent);
          const value = cleanText(td.textContent);
          character.rawData[key] = value;
          
          // 映射字段
          if (key.includes('英文') || key.includes('English')) {
            character.nameEn = value;
          } else if (key.includes('稀有') || key.includes('星级')) {
            const match = value.match(/(\d)/);
            if (match) character.rarity = parseInt(match[1]);
          } else if (key.includes('伤害') || key.includes('元素') || key.includes('属性')) {
            character.element = value.replace(/伤害|属性/g, '').trim();
          } else if (key.includes('职业') || key.includes('定位')) {
            character.role = value;
          }
        }
      });
      
      // 尝试从图片 alt 获取稀有度
      const rarityImg = infobox.querySelector('img[alt*="星"], img[src*="star"], img[src*="rarity"]');
      if (rarityImg) {
        const alt = rarityImg.alt || rarityImg.src || '';
        const match = alt.match(/(\d)/);
        if (match) character.rarity = parseInt(match[1]);
      }
    }
    
    // 3. 提取背景故事
    const contentArea = doc.querySelector('.mw-parser-output, #mw-content-text');
    if (contentArea) {
      // 查找故事相关标题
      const storyHeaders = ['角色故事', '背景故事', '角色介绍', '简介', '人物介绍', '角色背景'];
      
      for (const headerText of storyHeaders) {
        // 查找标题元素
        const headers = contentArea.querySelectorAll('h2, h3, .mw-headline');
        for (const header of headers) {
          if (header.textContent.includes(headerText)) {
            // 获取标题后面的内容
            let content = '';
            let el = header.closest('h2, h3') || header;
            let sibling = el.nextElementSibling;
            
            while (sibling && !['H1', 'H2', 'H3'].includes(sibling.tagName)) {
              if (sibling.tagName === 'P' || sibling.tagName === 'DIV') {
                const text = cleanText(sibling.textContent);
                if (text.length > 10) {
                  content += text + '\n';
                }
              }
              sibling = sibling.nextElementSibling;
            }
            
            if (content.trim()) {
              character.lore = content.trim().slice(0, 800);
              break;
            }
          }
        }
        if (character.lore) break;
      }
      
      // 如果没找到，尝试获取第一段有意义的文字
      if (!character.lore) {
        const paragraphs = contentArea.querySelectorAll('p');
        for (const p of paragraphs) {
          const text = cleanText(p.textContent);
          if (text.length > 50 && 
              !text.includes('本页面') && 
              !text.includes('编辑') &&
              !text.includes('分类') &&
              !text.includes('导航')) {
            character.lore = text.slice(0, 500);
            break;
          }
        }
      }
    }
    
    // 4. 提取语录
    const quoteSelectors = [
      'blockquote',
      '.quote',
      '.character-quote',
      '[class*="quote"]',
    ];
    
    for (const selector of quoteSelectors) {
      const el = doc.querySelector(selector);
      if (el) {
        const text = cleanText(el.textContent);
        if (text.length > 5 && text.length < 300) {
          character.quote = text;
          break;
        }
      }
    }
    
    // 如果没找到语录，尝试从台词区域提取
    if (!character.quote && contentArea) {
      const voiceHeaders = ['语音', '台词', '语录'];
      for (const headerText of voiceHeaders) {
        const headers = contentArea.querySelectorAll('h2, h3, .mw-headline');
        for (const header of headers) {
          if (header.textContent.includes(headerText)) {
            let el = header.closest('h2, h3') || header;
            let sibling = el.nextElementSibling;
            
            while (sibling && !['H1', 'H2', 'H3'].includes(sibling.tagName)) {
              const text = cleanText(sibling.textContent);
              if (text.length > 10 && text.length < 200) {
                character.quote = text;
                break;
              }
              sibling = sibling.nextElementSibling;
            }
            if (character.quote) break;
          }
        }
        if (character.quote) break;
      }
    }
    
    // 5. 提取标签/分类 - 多来源提取
    const tags = new Set();
    
    // 5.1 从分类链接提取
    const categoryLinks = doc.querySelectorAll('.mw-normal-catlinks a, .catlinks a');
    categoryLinks.forEach(link => {
      const tag = cleanText(link.textContent);
      if (tag && tag.length < 15 && !tag.includes('分类') && !tag.includes('页面')) {
        tags.add(tag);
      }
    });
    
    // 5.2 从信息框提取更多属性作为标签
    if (infobox) {
      infobox.querySelectorAll('tr').forEach(row => {
        const th = row.querySelector('th');
        const td = row.querySelector('td');
        if (th && td) {
          const key = cleanText(th.textContent);
          const value = cleanText(td.textContent);
          
          // 提取有意义的属性作为标签
          const tagKeys = ['阵营', '势力', '组织', '种族', '身份', '职业', '定位', '属性', '元素', '伤害类型', '武器', '出身', '所属'];
          if (tagKeys.some(k => key.includes(k)) && value && value.length < 20) {
            // 分割可能的多值（用/、，等分隔）
            value.split(/[\/、，,]/).forEach(v => {
              const trimmed = v.trim();
              if (trimmed && trimmed.length < 15) {
                tags.add(trimmed);
              }
            });
          }
        }
      });
    }
    
    // 5.3 从页面内容提取关键词标签
    if (contentArea) {
      // 查找标签相关区域
      const tagHeaders = ['标签', '特征', '关键词', '属性'];
      for (const headerText of tagHeaders) {
        const headers = contentArea.querySelectorAll('h2, h3, h4, .mw-headline');
        for (const header of headers) {
          if (header.textContent.includes(headerText)) {
            let el = header.closest('h2, h3, h4') || header;
            let sibling = el.nextElementSibling;
            
            while (sibling && !['H1', 'H2', 'H3'].includes(sibling.tagName)) {
              // 查找列表项
              sibling.querySelectorAll('li, span, a').forEach(item => {
                const text = cleanText(item.textContent);
                if (text && text.length > 1 && text.length < 15) {
                  tags.add(text);
                }
              });
              sibling = sibling.nextElementSibling;
            }
          }
        }
      }
      
      // 5.4 从技能/能力名称提取（可能暗示角色特征）
      const skillHeaders = ['技能', '能力', '神秘术'];
      for (const headerText of skillHeaders) {
        const headers = contentArea.querySelectorAll('h2, h3, .mw-headline');
        for (const header of headers) {
          if (header.textContent.includes(headerText)) {
            let el = header.closest('h2, h3') || header;
            let sibling = el.nextElementSibling;
            let skillCount = 0;
            
            while (sibling && !['H1', 'H2'].includes(sibling.tagName) && skillCount < 5) {
              // 查找技能名称（通常是粗体或特定class）
              sibling.querySelectorAll('b, strong, .skill-name, h4').forEach(item => {
                const text = cleanText(item.textContent);
                if (text && text.length > 1 && text.length < 12 && !text.includes('等级')) {
                  tags.add(text);
                  skillCount++;
                }
              });
              sibling = sibling.nextElementSibling;
            }
            break;
          }
        }
      }
    }
    
    // 5.5 从角色名/英文名推断标签
    if (character.nameEn) {
      // 英文名中的关键词
      const enWords = character.nameEn.split(/\s+/);
      enWords.forEach(word => {
        if (word.length > 2 && word.length < 15) {
          tags.add(word);
        }
      });
    }
    
    // 5.6 从元素/职业生成标签
    if (character.element) {
      tags.add(character.element);
      // 添加元素相关的描述性标签
      const elementTags = {
        '精神': ['心智', '精神系'],
        '现实': ['物理', '现实系'],
        '星': ['星象', '星系'],
        '木': ['植物', '木系'],
        '岩': ['矿物', '岩系'],
        '兽': ['野兽', '兽系'],
      };
      if (elementTags[character.element]) {
        elementTags[character.element].forEach(t => tags.add(t));
      }
    }
    
    if (character.role) {
      tags.add(character.role);
    }
    
    // 5.7 从背景故事提取关键词（简单的关键词提取）
    if (character.lore) {
      // 提取引号内的内容（可能是重要概念）
      const quotedMatches = character.lore.match(/[「『""]([^」』""]+)[」』""]/g);
      if (quotedMatches) {
        quotedMatches.forEach(match => {
          const text = match.slice(1, -1);
          if (text.length > 1 && text.length < 10) {
            tags.add(text);
          }
        });
      }
      
      // 提取常见的角色特征词
      const featureWords = ['神秘', '古老', '黑暗', '光明', '时间', '空间', '梦境', '记忆', '死亡', '生命', 
                           '火焰', '冰霜', '雷电', '风暴', '治愈', '诅咒', '预言', '命运', '灵魂', '幽灵',
                           '机械', '科技', '魔法', '炼金', '占卜', '召唤', '变形', '隐身', '飞行'];
      featureWords.forEach(word => {
        if (character.lore.includes(word)) {
          tags.add(word);
        }
      });
    }
    
    // 转换为数组并限制数量
    character.tags = Array.from(tags).slice(0, 20);
    
    return character;
  }
  
  // ========================================
  // BWIKI 专用解析器（针对 wiki.biligame.com 优化）
  // ========================================
  
  function parseBWiki(doc, url) {
    const character = {
      name: '',
      nameEn: '',
      rarity: 5,
      element: '',
      role: '',
      lore: '',
      aesthetic: '',
      inspiration: '',
      quote: '',
      positioning: [],
      tags: [],
      sourceUrl: url,
      rawData: {}
    };
    
    const tags = new Set();
    
    // 1. 提取标题（角色名）
    const titleEl = doc.querySelector('.mw-page-title-main, #firstHeading, .page-header__title, h1#firstHeading');
    if (titleEl) {
      character.name = cleanText(titleEl.textContent);
    }
    
    // 2. BWIKI 特有的信息框结构
    // BWIKI 通常使用 .wikitable 或特定的 class
    const infoboxSelectors = [
      '.bilibili-infobox',
      '.infobox-container',
      '.wiki-infobox',
      '.portable-infobox',
      'table.wikitable',
      '.infobox',
      'table[class*="infobox"]',
      '.card-container',
      '.character-info',
    ];
    
    let infobox = null;
    for (const selector of infoboxSelectors) {
      infobox = doc.querySelector(selector);
      if (infobox) break;
    }
    
    if (infobox) {
      // 遍历所有可能的键值对结构
      // BWIKI 可能使用 tr>th+td 或 div 结构
      
      // 方式1: 表格行
      infobox.querySelectorAll('tr').forEach(row => {
        const cells = row.querySelectorAll('th, td');
        if (cells.length >= 2) {
          const key = cleanText(cells[0].textContent);
          const value = cleanText(cells[1].textContent);
          character.rawData[key] = value;
          
          // 映射字段
          if (key.includes('英文') || key.includes('English') || key.includes('罗马音')) {
            character.nameEn = value;
          } else if (key.includes('稀有') || key.includes('星级') || key.includes('品质')) {
            const match = value.match(/(\d)/);
            if (match) character.rarity = parseInt(match[1]);
          } else if (key.includes('伤害') || key.includes('元素') || key.includes('属性') || key.includes('攻击类型')) {
            character.element = value.replace(/伤害|属性|类型/g, '').trim();
            tags.add(character.element);
          } else if (key.includes('职业') || key.includes('定位') || key.includes('角色定位')) {
            character.role = value;
            tags.add(value);
          } else if (key.includes('阵营') || key.includes('势力') || key.includes('所属')) {
            tags.add(value);
          } else if (key.includes('CV') || key.includes('声优') || key.includes('配音')) {
            character.rawData['cv'] = value;
          }
        }
      });
      
      // 方式2: div 结构 (某些 BWIKI 模板)
      infobox.querySelectorAll('.pi-item, .info-item, [class*="data-"]').forEach(item => {
        const label = item.querySelector('.pi-data-label, .info-label, [class*="label"]');
        const value = item.querySelector('.pi-data-value, .info-value, [class*="value"]');
        if (label && value) {
          const key = cleanText(label.textContent);
          const val = cleanText(value.textContent);
          character.rawData[key] = val;
          
          if (key.includes('稀有') || key.includes('星级')) {
            const match = val.match(/(\d)/);
            if (match) character.rarity = parseInt(match[1]);
          }
        }
      });
      
      // 尝试从星星图片数量判断稀有度
      const starImages = infobox.querySelectorAll('img[src*="star"], img[src*="Star"], img[alt*="星"]');
      if (starImages.length > 0 && starImages.length <= 6) {
        character.rarity = starImages.length;
      }
      
      // 从 class 名判断稀有度
      const rarityClasses = infobox.className || '';
      const rarityMatch = rarityClasses.match(/rarity[_-]?(\d)|star[_-]?(\d)|r(\d)/i);
      if (rarityMatch) {
        character.rarity = parseInt(rarityMatch[1] || rarityMatch[2] || rarityMatch[3]);
      }
    }
    
    // 3. 提取背景故事 - BWIKI 特有结构
    const contentArea = doc.querySelector('.mw-parser-output, #mw-content-text, .wiki-content');
    if (contentArea) {
      // BWIKI 常见的故事区域
      const storySelectors = [
        '.character-story',
        '.story-content',
        '[class*="story"]',
        '[class*="lore"]',
        '[class*="background"]',
      ];
      
      for (const selector of storySelectors) {
        const storyEl = contentArea.querySelector(selector);
        if (storyEl) {
          character.lore = cleanText(storyEl.textContent).slice(0, 800);
          break;
        }
      }
      
      // 如果没找到，查找标题
      if (!character.lore) {
        const storyHeaders = ['角色故事', '背景故事', '角色介绍', '简介', '人物介绍', '角色背景', '档案', '角色档案'];
        
        for (const headerText of storyHeaders) {
          const headers = contentArea.querySelectorAll('h2, h3, h4, .mw-headline, [class*="title"]');
          for (const header of headers) {
            if (header.textContent.includes(headerText)) {
              let content = '';
              let el = header.closest('h2, h3, h4') || header.parentElement || header;
              let sibling = el.nextElementSibling;
              
              while (sibling && !['H1', 'H2', 'H3'].includes(sibling.tagName)) {
                if (sibling.tagName === 'P' || sibling.tagName === 'DIV' || sibling.classList?.contains('text')) {
                  const text = cleanText(sibling.textContent);
                  if (text.length > 10 && !text.includes('编辑') && !text.includes('目录')) {
                    content += text + '\n';
                  }
                }
                // 也检查表格内的文字（BWIKI 常用表格展示故事）
                if (sibling.tagName === 'TABLE') {
                  sibling.querySelectorAll('td').forEach(td => {
                    const text = cleanText(td.textContent);
                    if (text.length > 30) {
                      content += text + '\n';
                    }
                  });
                }
                sibling = sibling.nextElementSibling;
              }
              
              if (content.trim()) {
                character.lore = content.trim().slice(0, 800);
                break;
              }
            }
          }
          if (character.lore) break;
        }
      }
      
      // 最后尝试：获取第一段有意义的文字
      if (!character.lore) {
        const paragraphs = contentArea.querySelectorAll('p, .text-content');
        for (const p of paragraphs) {
          const text = cleanText(p.textContent);
          if (text.length > 50 && 
              !text.includes('本页面') && 
              !text.includes('编辑') &&
              !text.includes('分类') &&
              !text.includes('目录') &&
              !text.includes('导航')) {
            character.lore = text.slice(0, 500);
            break;
          }
        }
      }
    }
    
    // 4. 提取语录 - BWIKI 特有结构
    const quoteSelectors = [
      '.character-quote',
      '.quote-content',
      'blockquote',
      '.voice-line',
      '[class*="quote"]',
      '[class*="voice"]',
    ];
    
    for (const selector of quoteSelectors) {
      const el = doc.querySelector(selector);
      if (el) {
        const text = cleanText(el.textContent);
        if (text.length > 5 && text.length < 300) {
          character.quote = text;
          break;
        }
      }
    }
    
    // 从语音/台词表格提取
    if (!character.quote && contentArea) {
      const voiceHeaders = ['语音', '台词', '语录', '战斗语音', '交互语音'];
      for (const headerText of voiceHeaders) {
        const headers = contentArea.querySelectorAll('h2, h3, h4, .mw-headline');
        for (const header of headers) {
          if (header.textContent.includes(headerText)) {
            let el = header.closest('h2, h3, h4') || header.parentElement || header;
            let sibling = el.nextElementSibling;
            
            while (sibling && !['H1', 'H2'].includes(sibling.tagName)) {
              // 查找表格中的台词
              if (sibling.tagName === 'TABLE') {
                const cells = sibling.querySelectorAll('td');
                for (const cell of cells) {
                  const text = cleanText(cell.textContent);
                  if (text.length > 10 && text.length < 200 && !text.includes('播放')) {
                    character.quote = text;
                    break;
                  }
                }
              }
              // 查找普通文本
              const text = cleanText(sibling.textContent);
              if (text.length > 10 && text.length < 200) {
                character.quote = text;
                break;
              }
              if (character.quote) break;
              sibling = sibling.nextElementSibling;
            }
            if (character.quote) break;
          }
        }
        if (character.quote) break;
      }
    }
    
    // 5. 提取标签 - BWIKI 特有结构
    
    // 5.1 从分类链接
    const categoryLinks = doc.querySelectorAll('.mw-normal-catlinks a, .catlinks a, [class*="category"] a');
    categoryLinks.forEach(link => {
      const tag = cleanText(link.textContent);
      if (tag && tag.length < 15 && !tag.includes('分类') && !tag.includes('页面')) {
        tags.add(tag);
      }
    });
    
    // 5.2 从信息框的所有属性
    if (infobox) {
      const tagKeys = ['阵营', '势力', '组织', '种族', '身份', '职业', '定位', '属性', '元素', 
                       '伤害类型', '武器', '出身', '所属', '标签', '特性', '天赋'];
      
      Object.entries(character.rawData).forEach(([key, value]) => {
        if (tagKeys.some(k => key.includes(k)) && value && value.length < 30) {
          value.split(/[\/、，,\s]+/).forEach(v => {
            const trimmed = v.trim();
            if (trimmed && trimmed.length > 1 && trimmed.length < 15) {
              tags.add(trimmed);
            }
          });
        }
      });
    }
    
    // 5.3 从技能名称
    if (contentArea) {
      const skillHeaders = ['技能', '能力', '神秘术', '战斗技能', '被动技能'];
      for (const headerText of skillHeaders) {
        const headers = contentArea.querySelectorAll('h2, h3, h4, .mw-headline');
        for (const header of headers) {
          if (header.textContent.includes(headerText)) {
            let el = header.closest('h2, h3, h4') || header.parentElement || header;
            let sibling = el.nextElementSibling;
            let skillCount = 0;
            
            while (sibling && !['H1', 'H2'].includes(sibling.tagName) && skillCount < 6) {
              // 查找技能名称
              sibling.querySelectorAll('b, strong, .skill-name, h4, h5, [class*="skill"]').forEach(item => {
                const text = cleanText(item.textContent);
                if (text && text.length > 1 && text.length < 15 && !text.includes('等级') && !text.includes('Lv')) {
                  tags.add(text);
                  skillCount++;
                }
              });
              sibling = sibling.nextElementSibling;
            }
            break;
          }
        }
      }
    }
    
    // 5.4 从元素/职业
    if (character.element) {
      tags.add(character.element);
    }
    if (character.role) {
      tags.add(character.role);
    }
    
    // 5.5 从背景故事提取关键词
    if (character.lore) {
      const quotedMatches = character.lore.match(/[「『""]([^」』""]+)[」』""]/g);
      if (quotedMatches) {
        quotedMatches.forEach(match => {
          const text = match.slice(1, -1);
          if (text.length > 1 && text.length < 10) {
            tags.add(text);
          }
        });
      }
      
      const featureWords = ['神秘', '古老', '黑暗', '光明', '时间', '空间', '梦境', '记忆', '死亡', '生命', 
                           '火焰', '冰霜', '雷电', '风暴', '治愈', '诅咒', '预言', '命运', '灵魂', '幽灵',
                           '机械', '科技', '魔法', '炼金', '占卜', '召唤', '变形', '隐身', '飞行'];
      featureWords.forEach(word => {
        if (character.lore.includes(word)) {
          tags.add(word);
        }
      });
    }
    
    // 转换为数组
    character.tags = Array.from(tags).slice(0, 20);
    
    return character;
  }
  
  // ========================================
  // 第一步：从当前页面提取角色链接
  // ========================================
  
  console.log('📋 第一步：提取角色链接...');
  
  const characterLinks = [];
  const seen = new Set();
  const baseUrl = window.location.origin;
  
  // 检测 wiki 类型
  const isHuijiWiki = baseUrl.includes('huijiwiki') || baseUrl.includes('灰机');
  const isBWiki = baseUrl.includes('bwiki') || baseUrl.includes('biligame');
  
  console.log(`🔍 检测到: ${isHuijiWiki ? '灰机wiki' : isBWiki ? 'BWIKI' : '通用wiki'}`);
  
  // 排除关键词
  const excludeKeywords = [
    '首页', '图鉴', '攻略', '分类', '模板', '帮助', '编辑', '讨论', '历史',
    '登录', '注册', '搜索', '导航', '工具', '链接', '页面', '版本', '特殊',
    '文件', '用户', '所有', '随机', '最近', '上传', '打印', '永久', '引用',
    'Special', 'File', 'Category', 'Template', 'User', 'Help', 'Talk',
    '角色列表', '角色图鉴', '全角色', '目录', '筛选', '排序', '重置',
    '星', '岩', '木', '兽', '精神', '现实', '输出', '防御', '辅助', '治疗'
  ];
  
  // ========================================
  // BWIKI 专用链接提取
  // ========================================
  
  if (isBWiki) {
    console.log('🔧 使用 BWIKI 专用提取器...');
    
    // BWIKI 角色图鉴页面常见结构：
    // 1. 角色卡片容器
    // 2. 表格中的角色
    // 3. 图片链接
    
    // 方法1: 查找角色卡片/头像容器
    const cardSelectors = [
      '.role-card',
      '.char-card',
      '.character-card',
      '[class*="role-"]',
      '[class*="char-"]',
      '[class*="avatar"]',
      '.card-container a',
      '.gallery-item',
      '.thumb',
      // BWIKI 常用的筛选器结果容器
      '.filter-result a',
      '.role-list a',
      '.character-list a',
      '[data-role]',
      '[data-char]',
    ];
    
    for (const selector of cardSelectors) {
      try {
        document.querySelectorAll(selector).forEach(el => {
          // 如果元素本身是链接
          let link = el.tagName === 'A' ? el : el.querySelector('a');
          if (!link) {
            // 查找父元素中的链接
            link = el.closest('a');
          }
          
          if (link) {
            const href = link.href || '';
            const name = (link.title || link.textContent || link.getAttribute('data-name') || '').trim();
            
            if (name && name.length >= 2 && name.length <= 20 && 
                !seen.has(name) && 
                href.includes(baseUrl) &&
                !excludeKeywords.some(kw => name.includes(kw))) {
              seen.add(name);
              characterLinks.push({ name, url: href });
            }
          }
        });
      } catch (e) {}
      
      if (characterLinks.length > 5) break;
    }
    
    // 方法2: 从表格提取
    if (characterLinks.length < 5) {
      document.querySelectorAll('table').forEach(table => {
        table.querySelectorAll('tr').forEach(row => {
          const links = row.querySelectorAll('a');
          links.forEach(link => {
            const href = link.href || '';
            const name = (link.title || link.textContent || '').trim();
            
            // 检查是否像角色名（2-15字符，不含排除词）
            if (name && name.length >= 2 && name.length <= 15 && 
                !seen.has(name) && 
                href.includes(baseUrl) &&
                !href.includes('File:') &&
                !href.includes('文件:') &&
                !excludeKeywords.some(kw => name.includes(kw))) {
              seen.add(name);
              characterLinks.push({ name, url: href });
            }
          });
        });
      });
    }
    
    // 方法3: 从图片的 alt/title 和父链接提取
    if (characterLinks.length < 5) {
      document.querySelectorAll('img').forEach(img => {
        const alt = img.alt || '';
        const title = img.title || '';
        const src = img.src || '';
        
        // 检查是否是角色头像
        if (src.includes('头像') || src.includes('avatar') || src.includes('icon') ||
            src.includes('Icon') || src.includes('Avatar') || src.includes('char')) {
          
          // 查找包含此图片的链接
          const parentLink = img.closest('a');
          if (parentLink) {
            const href = parentLink.href || '';
            const name = (parentLink.title || alt || title || '').trim();
            
            if (name && name.length >= 2 && name.length <= 15 && 
                !seen.has(name) && 
                href.includes(baseUrl) &&
                !excludeKeywords.some(kw => name.includes(kw))) {
              seen.add(name);
              characterLinks.push({ name, url: href });
            }
          }
        }
      });
    }
    
    // 方法4: 从所有链接中筛选（最后手段）
    if (characterLinks.length < 5) {
      document.querySelectorAll('a').forEach(link => {
        const href = link.href || '';
        const name = (link.title || '').trim() || link.textContent.trim();
        
        // BWIKI 角色页面 URL 特征
        const isCharPage = href.includes('/wiki/') && 
                          !href.includes(':') && 
                          !href.includes('?') &&
                          !href.includes('#') &&
                          !href.includes('index') &&
                          !href.includes('Main') &&
                          !href.includes('首页');
        
        if (isCharPage && name && name.length >= 2 && name.length <= 15 && 
            !seen.has(name) &&
            !excludeKeywords.some(kw => name.includes(kw) || href.includes(kw))) {
          seen.add(name);
          characterLinks.push({ name, url: href });
        }
      });
    }
  }
  
  // ========================================
  // 灰机wiki / 通用 wiki 链接提取
  // ========================================
  
  if (!isBWiki || characterLinks.length < 5) {
    // 查找所有角色链接
    document.querySelectorAll('a').forEach(link => {
      const href = link.href || '';
      const name = (link.title || link.textContent || '').trim();
      
      // 基本过滤
      if (!name || 
          name.length < 2 || 
          name.length > 20 ||
          seen.has(name) ||
          !href.startsWith(baseUrl) ||
          href.includes('?') ||
          href.includes('#') ||
          href === window.location.href) {
        return;
      }
      
      // 排除特殊页面
      if (excludeKeywords.some(kw => name.includes(kw) || href.includes(kw))) {
        return;
      }
      
      // 检查是否是角色页面链接（通常在 /wiki/ 路径下）
      if (!href.includes('/wiki/') && !href.includes('/w/')) {
        return;
      }
      
      seen.add(name);
      characterLinks.push({ name, url: href });
    });
  }
  
  console.log(`✅ 找到 ${characterLinks.length} 个角色链接`);
  
  if (characterLinks.length === 0) {
    console.log('❌ 未找到角色链接');
    console.log('💡 提示：');
    console.log('   1. 确认在角色列表页面');
    console.log('   2. 等待页面完全加载');
    console.log('   3. 如果页面使用懒加载，先滚动到底部');
    return;
  }
  
  // 显示找到的链接
  console.log('\n📝 找到的角色链接（前10个）:');
  characterLinks.slice(0, 10).forEach((c, i) => {
    console.log(`   ${i + 1}. ${c.name}`);
  });
  if (characterLinks.length > 10) {
    console.log(`   ... 还有 ${characterLinks.length - 10} 个`);
  }
  
  // 限制数量
  const linksToProcess = CONFIG.maxCharacters > 0 
    ? characterLinks.slice(0, CONFIG.maxCharacters) 
    : characterLinks;
  
  console.log(`\n📊 将处理 ${linksToProcess.length} 个角色`);
  console.log(`⏱️ 预计时间: ${Math.ceil(linksToProcess.length * CONFIG.delay / 60000)} 分钟`);
  
  // ========================================
  // 第二步：逐个获取角色详情
  // ========================================
  
  console.log('\n📖 第二步：获取角色详情...');
  console.log('⏳ 请耐心等待，不要关闭页面...\n');
  
  const characters = [];
  const startTime = Date.now();
  
  for (let i = 0; i < linksToProcess.length; i++) {
    const { name, url } = linksToProcess[i];
    const progress = Math.round((i / linksToProcess.length) * 100);
    
    if (CONFIG.verbose) {
      console.log(`[${progress}%] [${i + 1}/${linksToProcess.length}] 正在获取: ${name}`);
    }
    
    const html = await fetchPage(url);
    
    if (!html) {
      characters.push({
        name: name,
        nameEn: '',
        rarity: 5,
        element: '',
        role: '',
        lore: '',
        quote: '',
        tags: [],
        sourceUrl: url,
        error: '获取失败'
      });
      continue;
    }
    
    const doc = parseHTML(html);
    
    // 根据 wiki 类型选择解析器
    let character;
    if (isBWiki) {
      character = parseBWiki(doc, url);
    } else {
      character = parseHuijiWiki(doc, url);
    }
    
    // 如果解析没有获取到名字，使用链接中的名字
    if (!character.name) {
      character.name = name;
    }
    
    characters.push(character);
    
    // 显示提取结果
    if (CONFIG.verbose && character.lore) {
      console.log(`   ✓ 背景: ${character.lore.slice(0, 30)}...`);
    }
    
    // 延迟，避免请求过快
    if (i < linksToProcess.length - 1) {
      await sleep(CONFIG.delay);
    }
  }
  
  const elapsed = Math.round((Date.now() - startTime) / 1000);
  
  // ========================================
  // 第三步：输出结果
  // ========================================
  
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('✅ 提取完成!');
  console.log(`⏱️ 耗时: ${elapsed} 秒`);
  console.log(`📊 成功: ${characters.filter(c => !c.error).length}`);
  console.log(`❌ 失败: ${characters.filter(c => c.error).length}`);
  console.log(`📝 有背景故事: ${characters.filter(c => c.lore).length}`);
  console.log(`💬 有语录: ${characters.filter(c => c.quote).length}`);
  
  // 生成数据包
  const datapack = {
    source: 're1999',
    sourceUrl: window.location.href,
    category: 'horror',
    scrapedAt: new Date().toISOString(),
    scrapeDuration: elapsed,
    count: characters.length,
    successCount: characters.filter(c => !c.error).length,
    characters: characters
  };
  
  // 下载 JSON 文件
  const blob = new Blob([JSON.stringify(datapack, null, 2)], { type: 'application/json' });
  const downloadUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = 're1999_characters_detail_' + new Date().toISOString().slice(0,10) + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(downloadUrl);
  
  console.log('\n📄 数据已下载');
  
  // 显示示例
  console.log('\n📝 示例角色:');
  characters.filter(c => !c.error).slice(0, 5).forEach((c, i) => {
    console.log(`\n${i + 1}. ${c.name} / ${c.nameEn || '-'}`);
    console.log(`   稀有度: ${c.rarity}星, 元素: ${c.element || '未知'}, 职业: ${c.role || '未知'}`);
    if (c.lore) console.log(`   背景: ${c.lore.slice(0, 60)}...`);
    if (c.quote) console.log(`   语录: ${c.quote.slice(0, 40)}...`);
    if (c.tags.length) console.log(`   标签: ${c.tags.slice(0, 5).join(', ')}`);
  });
  
  // 保存到全局变量
  window.__scrapedCharacters = datapack;
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('💡 数据已保存到 window.__scrapedCharacters');
  console.log('💡 可以在控制台输入 copy(window.__scrapedCharacters) 复制数据');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
})();
