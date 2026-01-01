/**
 * BWIKI 角色详情批量提取脚本 v3.0
 * 专门针对 wiki.biligame.com/reverse1999 优化
 * 
 * 修复问题：
 * - 修复 "ROLE GARMENT" 错误提取
 * - 优化信息框解析
 * - 增强标签提取
 * 
 * 使用方法：
 * 1. 在角色列表页面打开控制台 (F12 → Console)
 *    https://wiki.biligame.com/reverse1999/角色图鉴
 * 2. 复制下面的代码并粘贴执行
 * 3. 脚本会自动抓取每个角色的详情
 * 4. 完成后自动下载 JSON 文件
 */

(async function() {
  console.log('🎮 BWIKI 角色详情批量提取工具 v3.0');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  // ========================================
  // 配置
  // ========================================
  
  const CONFIG = {
    delay: 1500,
    maxCharacters: 0,  // 0 = 不限制
    testMode: false,   // true = 只抓取前3个
    verbose: true,
    retryCount: 2,
    retryDelay: 3000,
    debugMode: false,  // 调试模式
  };
  
  if (CONFIG.testMode) {
    CONFIG.maxCharacters = 3;
    console.log('⚠️ 测试模式：只抓取前 3 个角色');
  }
  
  // ========================================
  // 工具函数
  // ========================================
  
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  
  async function fetchPage(url, retries = CONFIG.retryCount) {
    for (let i = 0; i <= retries; i++) {
      try {
        const response = await fetch(url, {
          headers: { 'Accept': 'text/html', 'Accept-Language': 'zh-CN,zh;q=0.9' }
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
    return new DOMParser().parseFromString(html, 'text/html');
  }
  
  function cleanText(text) {
    return (text || '')
      .replace(/\s+/g, ' ')
      .replace(/\[编辑\]/g, '')
      .replace(/\[查看\]/g, '')
      .replace(/\[展开\]/g, '')
      .replace(/\[收起\]/g, '')
      .trim();
  }
  
  // 排除的文本模式（这些不是有效的 lore）
  const EXCLUDE_PATTERNS = [
    /^ROLE/i,
    /^GARMENT/i,
    /ROLE\s*GARMENT/i,
    /^神秘学家$/,
    /^角色$/,
    /^目录$/,
    /^编辑$/,
    /^分类$/,
    /^导航$/,
    /^本页面/,
    /^跳转到/,
    /^搜索$/,
  ];
  
  function isValidLore(text) {
    if (!text || text.length < 20) return false;
    return !EXCLUDE_PATTERNS.some(p => p.test(text));
  }
  
  // ========================================
  // 重返未来1999 BWIKI 专用解析器
  // ========================================
  
  function parseRe1999Character(doc, url) {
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
    const titleSelectors = [
      '#firstHeading',
      '.mw-page-title-main',
      'h1.page-header__title',
      'h1'
    ];
    
    for (const sel of titleSelectors) {
      const el = doc.querySelector(sel);
      if (el) {
        const name = cleanText(el.textContent);
        if (name && name.length >= 2 && name.length <= 20) {
          character.name = name;
          break;
        }
      }
    }
    
    // 2. 解析信息框 - 重返未来1999 特有结构
    // BWIKI 通常使用 wikitable 或自定义模板
    const contentArea = doc.querySelector('.mw-parser-output');
    
    if (contentArea) {
      // 2.1 查找所有表格，分析结构
      const tables = contentArea.querySelectorAll('table');
      
      for (const table of tables) {
        const rows = table.querySelectorAll('tr');
        
        for (const row of rows) {
          // 尝试 th + td 结构
          const th = row.querySelector('th');
          const td = row.querySelector('td');
          
          if (th && td) {
            const key = cleanText(th.textContent);
            const value = cleanText(td.textContent);
            
            if (key && value && value.length < 100) {
              character.rawData[key] = value;
              
              // 映射关键字段
              if (/英文|English|罗马音/i.test(key)) {
                character.nameEn = value;
              } else if (/稀有度|星级|品质/i.test(key)) {
                const m = value.match(/(\d)/);
                if (m) character.rarity = parseInt(m[1]);
              } else if (/伤害类型|元素|属性/i.test(key) && !key.includes('攻击')) {
                character.element = value.replace(/伤害|属性|类型/g, '').trim();
                if (character.element) tags.add(character.element);
              } else if (/职业|定位|角色定位/i.test(key)) {
                character.role = value;
                if (value) tags.add(value);
              } else if (/阵营|势力|所属|组织/i.test(key)) {
                if (value) tags.add(value);
              }
            }
          }
          
          // 尝试多个 td 结构（某些模板用 td:first-child 作为 label）
          const tds = row.querySelectorAll('td');
          if (tds.length >= 2) {
            const key = cleanText(tds[0].textContent);
            const value = cleanText(tds[1].textContent);
            
            if (key && value && key.length < 20 && value.length < 100) {
              if (!character.rawData[key]) {
                character.rawData[key] = value;
              }
              
              // 同样的映射逻辑
              if (/英文|English/i.test(key) && !character.nameEn) {
                character.nameEn = value;
              } else if (/稀有度|星级/i.test(key) && character.rarity === 5) {
                const m = value.match(/(\d)/);
                if (m) character.rarity = parseInt(m[1]);
              } else if (/伤害类型|元素/i.test(key) && !character.element) {
                character.element = value.replace(/伤害|属性|类型/g, '').trim();
                if (character.element) tags.add(character.element);
              } else if (/职业|定位/i.test(key) && !character.role) {
                character.role = value;
                if (value) tags.add(value);
              }
            }
          }
        }
        
        // 从星星图片数量判断稀有度
        const starImgs = table.querySelectorAll('img[src*="star"], img[src*="Star"], img[alt*="星"]');
        if (starImgs.length > 0 && starImgs.length <= 6) {
          character.rarity = starImgs.length;
        }
      }
      
      // 3. 提取背景故事/角色介绍
      // 重返未来1999 wiki 的故事通常在特定标题下
      const storyHeaders = [
        '角色故事', '背景故事', '角色介绍', '简介', 
        '人物介绍', '角色背景', '档案', '角色档案',
        '故事', '介绍'
      ];
      
      // 查找所有标题
      const allHeaders = contentArea.querySelectorAll('h2, h3, h4');
      
      for (const headerText of storyHeaders) {
        for (const header of allHeaders) {
          const headerContent = cleanText(header.textContent);
          if (headerContent.includes(headerText)) {
            let content = '';
            let sibling = header.nextElementSibling;
            let count = 0;
            
            while (sibling && count < 20) {
              // 遇到下一个标题就停止
              if (['H1', 'H2', 'H3', 'H4'].includes(sibling.tagName)) break;
              
              // 提取段落文本
              if (sibling.tagName === 'P') {
                const text = cleanText(sibling.textContent);
                if (isValidLore(text)) {
                  content += text + '\n';
                }
              }
              
              // 提取 div 中的文本
              if (sibling.tagName === 'DIV') {
                const text = cleanText(sibling.textContent);
                if (isValidLore(text) && text.length > 30) {
                  content += text + '\n';
                }
              }
              
              // 提取表格中的故事文本
              if (sibling.tagName === 'TABLE') {
                sibling.querySelectorAll('td').forEach(td => {
                  const text = cleanText(td.textContent);
                  if (isValidLore(text) && text.length > 50) {
                    content += text + '\n';
                  }
                });
              }
              
              sibling = sibling.nextElementSibling;
              count++;
            }
            
            if (content.trim() && isValidLore(content.trim())) {
              character.lore = content.trim().slice(0, 800);
              break;
            }
          }
        }
        if (character.lore) break;
      }
      
      // 3.2 如果没找到，尝试从页面开头的描述段落提取
      if (!character.lore) {
        const paragraphs = contentArea.querySelectorAll('p');
        for (const p of paragraphs) {
          const text = cleanText(p.textContent);
          if (isValidLore(text) && text.length > 50) {
            character.lore = text.slice(0, 500);
            break;
          }
        }
      }
      
      // 4. 提取语录
      const quoteHeaders = ['语音', '台词', '语录', '战斗语音', '交互语音', '对话'];
      
      for (const headerText of quoteHeaders) {
        for (const header of allHeaders) {
          if (header.textContent.includes(headerText)) {
            let sibling = header.nextElementSibling;
            let count = 0;
            
            while (sibling && count < 10) {
              if (['H1', 'H2', 'H3'].includes(sibling.tagName)) break;
              
              // 从表格提取台词
              if (sibling.tagName === 'TABLE') {
                const cells = sibling.querySelectorAll('td');
                for (const cell of cells) {
                  const text = cleanText(cell.textContent);
                  if (text.length > 5 && text.length < 200 && 
                      !text.includes('播放') && !text.includes('音频')) {
                    character.quote = text;
                    break;
                  }
                }
              }
              
              if (character.quote) break;
              sibling = sibling.nextElementSibling;
              count++;
            }
            if (character.quote) break;
          }
        }
        if (character.quote) break;
      }
      
      // 5. 提取标签
      // 5.1 从分类链接
      const catLinks = doc.querySelectorAll('.mw-normal-catlinks a, .catlinks a');
      catLinks.forEach(link => {
        const tag = cleanText(link.textContent);
        if (tag && tag.length > 1 && tag.length < 15 && 
            !tag.includes('分类') && !tag.includes('页面')) {
          tags.add(tag);
        }
      });
      
      // 5.2 从技能名称
      const skillHeaders = ['技能', '能力', '神秘术', '战斗技能'];
      for (const headerText of skillHeaders) {
        for (const header of allHeaders) {
          if (header.textContent.includes(headerText)) {
            let sibling = header.nextElementSibling;
            let skillCount = 0;
            
            while (sibling && skillCount < 6) {
              if (['H1', 'H2'].includes(sibling.tagName)) break;
              
              // 查找技能名称
              sibling.querySelectorAll('b, strong, h4, h5, [class*="skill"]').forEach(item => {
                const text = cleanText(item.textContent);
                if (text && text.length > 1 && text.length < 12 && 
                    !text.includes('等级') && !text.includes('Lv')) {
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
      
      // 5.3 从元素/职业
      if (character.element) tags.add(character.element);
      if (character.role) tags.add(character.role);
      
      // 5.4 从 lore 提取关键词
      if (character.lore) {
        const featureWords = [
          '神秘', '古老', '黑暗', '光明', '时间', '空间', '梦境', '记忆',
          '死亡', '生命', '火焰', '冰霜', '雷电', '风暴', '治愈', '诅咒',
          '预言', '命运', '灵魂', '幽灵', '机械', '科技', '魔法', '炼金'
        ];
        featureWords.forEach(word => {
          if (character.lore.includes(word)) tags.add(word);
        });
      }
    }
    
    // 添加默认标签
    tags.add('神秘学家');
    
    character.tags = Array.from(tags).filter(t => t && t.length > 0).slice(0, 20);
    
    return character;
  }


  // ========================================
  // 第一步：从当前页面提取角色链接
  // ========================================
  
  console.log('📋 第一步：提取角色链接...');
  
  const characterLinks = [];
  const seen = new Set();
  const baseUrl = window.location.origin;
  
  // 排除关键词
  const excludeKeywords = [
    '首页', '图鉴', '攻略', '分类', '模板', '帮助', '编辑', '讨论', '历史',
    '登录', '注册', '搜索', '导航', '工具', '链接', '页面', '版本', '特殊',
    '文件', '用户', '所有', '随机', '最近', '上传', '打印', '永久', '引用',
    'Special', 'File', 'Category', 'Template', 'User', 'Help', 'Talk',
    '角色列表', '角色图鉴', '全角色', '目录', '筛选', '排序', '重置',
    '星', '岩', '木', '兽', '精神', '现实', '输出', '防御', '辅助', '治疗'
  ];
  
  // 方法1: 从表格提取（BWIKI 角色图鉴通常是表格）
  document.querySelectorAll('table').forEach(table => {
    table.querySelectorAll('a').forEach(link => {
      const href = link.href || '';
      const name = (link.title || link.textContent || '').trim();
      
      if (name && name.length >= 2 && name.length <= 15 && 
          !seen.has(name) && 
          href.includes(baseUrl) &&
          href.includes('/wiki/') &&
          !href.includes('File:') &&
          !href.includes(':') &&
          !excludeKeywords.some(kw => name.includes(kw))) {
        seen.add(name);
        characterLinks.push({ name, url: href });
      }
    });
  });
  
  // 方法2: 从图片链接提取
  if (characterLinks.length < 10) {
    document.querySelectorAll('a').forEach(link => {
      const href = link.href || '';
      const name = (link.title || '').trim();
      const img = link.querySelector('img');
      
      if (img && name && name.length >= 2 && name.length <= 15 && 
          !seen.has(name) && 
          href.includes(baseUrl) &&
          href.includes('/wiki/') &&
          !excludeKeywords.some(kw => name.includes(kw))) {
        seen.add(name);
        characterLinks.push({ name, url: href });
      }
    });
  }
  
  // 方法3: 从所有 wiki 链接提取
  if (characterLinks.length < 10) {
    document.querySelectorAll('a[href*="/wiki/"]').forEach(link => {
      const href = link.href || '';
      const name = (link.title || link.textContent || '').trim();
      
      if (name && name.length >= 2 && name.length <= 15 && 
          !seen.has(name) && 
          href.includes(baseUrl) &&
          !href.includes(':') &&
          !href.includes('?') &&
          !excludeKeywords.some(kw => name.includes(kw) || href.includes(encodeURIComponent(kw)))) {
        seen.add(name);
        characterLinks.push({ name, url: href });
      }
    });
  }
  
  console.log(`✅ 找到 ${characterLinks.length} 个角色链接`);
  
  if (characterLinks.length === 0) {
    console.log('❌ 未找到角色链接');
    console.log('💡 提示：确认在角色列表页面，等待页面完全加载');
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
        name, nameEn: '', rarity: 5, element: '', role: '',
        lore: '', quote: '', tags: [], sourceUrl: url, error: '获取失败'
      });
      continue;
    }
    
    const doc = parseHTML(html);
    const character = parseRe1999Character(doc, url);
    
    // 如果解析没有获取到名字，使用链接中的名字
    if (!character.name) character.name = name;
    
    characters.push(character);
    
    // 显示提取结果
    if (CONFIG.verbose) {
      if (character.lore && character.lore !== 'ROLE GARMENT') {
        console.log(`   ✓ 背景: ${character.lore.slice(0, 40)}...`);
      } else {
        console.log(`   ⚠️ 未提取到背景故事`);
      }
      if (character.element) console.log(`   ✓ 元素: ${character.element}`);
      if (character.role) console.log(`   ✓ 职业: ${character.role}`);
    }
    
    // 延迟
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
  console.log(`📝 有背景故事: ${characters.filter(c => c.lore && c.lore !== 'ROLE GARMENT').length}`);
  console.log(`💬 有语录: ${characters.filter(c => c.quote).length}`);
  console.log(`🏷️ 有元素: ${characters.filter(c => c.element).length}`);
  console.log(`👤 有职业: ${characters.filter(c => c.role).length}`);
  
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
  a.download = 're1999_characters_v3_' + new Date().toISOString().slice(0,10) + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(downloadUrl);
  
  console.log('\n📄 数据已下载');
  
  // 显示示例
  console.log('\n📝 示例角色:');
  characters.filter(c => !c.error).slice(0, 3).forEach((c, i) => {
    console.log(`\n${i + 1}. ${c.name} / ${c.nameEn || '-'}`);
    console.log(`   稀有度: ${c.rarity}星, 元素: ${c.element || '未知'}, 职业: ${c.role || '未知'}`);
    if (c.lore) console.log(`   背景: ${c.lore.slice(0, 60)}...`);
    if (c.quote) console.log(`   语录: ${c.quote.slice(0, 40)}...`);
    if (c.tags.length) console.log(`   标签: ${c.tags.slice(0, 5).join(', ')}`);
    console.log(`   rawData: ${JSON.stringify(c.rawData).slice(0, 100)}...`);
  });
  
  // 保存到全局变量
  window.__scrapedCharacters = datapack;
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('💡 数据已保存到 window.__scrapedCharacters');
  console.log('💡 可以在控制台输入 copy(window.__scrapedCharacters) 复制数据');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
})();
