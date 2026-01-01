/**
 * 浏览器角色数据提取脚本
 * 
 * 使用方法：
 * 1. 在浏览器中打开角色列表页面
 * 2. 按 F12 打开开发者工具
 * 3. 切换到 Console 标签
 * 4. 复制下面的代码并粘贴执行
 * 5. 数据会自动下载为 JSON 文件
 * 
 * 支持的页面：
 * - 灰机wiki 重返未来1999 角色列表
 * - BWIKI 重返未来1999 角色图鉴
 */

// ============================================================================
// 通用角色卡片提取脚本（适用于大多数 WIKI 页面）
// ============================================================================

(function() {
  console.log('🎮 开始提取角色数据...');
  
  const characters = [];
  const seen = new Set();
  
  // 稀有度图标映射（根据图片 URL 或 class 判断）
  function detectRarity(element) {
    const html = element.innerHTML || '';
    const text = element.textContent || '';
    
    // 检查星级数字
    const starMatch = text.match(/(\d)\s*[星⭐★]/);
    if (starMatch) return parseInt(starMatch[1]);
    
    // 检查稀有度图标 class 或 src
    if (html.includes('6星') || html.includes('rarity-6') || html.includes('ssr')) return 6;
    if (html.includes('5星') || html.includes('rarity-5') || html.includes('sr')) return 5;
    if (html.includes('4星') || html.includes('rarity-4') || html.includes('r')) return 4;
    if (html.includes('3星') || html.includes('rarity-3')) return 3;
    
    return 5; // 默认5星
  }
  
  // 检测元素/属性
  function detectElement(element) {
    const html = element.innerHTML || '';
    const text = element.textContent || '';
    
    const elements = ['精神', '现实', '星', '木', '岩', '兽'];
    for (const el of elements) {
      if (text.includes(el) || html.includes(el)) return el;
    }
    
    // 检查图标
    if (html.includes('mental') || html.includes('精神')) return '精神';
    if (html.includes('reality') || html.includes('现实')) return '现实';
    if (html.includes('star') || html.includes('星')) return '星';
    if (html.includes('plant') || html.includes('木')) return '木';
    if (html.includes('mineral') || html.includes('岩')) return '岩';
    if (html.includes('beast') || html.includes('兽')) return '兽';
    
    return '';
  }
  
  // ========================================
  // 方法1: 从角色卡片提取（最常见的布局）
  // ========================================
  
  // 查找所有可能的角色卡片容器
  const cardSelectors = [
    '.character-card',
    '.char-card', 
    '[class*="char-"]',
    '[class*="character"]',
    '.card-item',
    '.wiki-card',
    '.role-card',
    '.avatar-card',
    // 灰机wiki 常用
    '.mw-parser-output .gallery .gallerybox',
    '.mw-parser-output table td',
    // 通用表格单元格
    'table.wikitable td',
    'table td[style*="text-align"]',
  ];
  
  for (const selector of cardSelectors) {
    document.querySelectorAll(selector).forEach(card => {
      // 查找卡片内的链接（通常包含角色名）
      const links = card.querySelectorAll('a');
      
      links.forEach(link => {
        const href = link.href || '';
        let name = '';
        let nameEn = '';
        
        // 获取角色名
        // 优先从 title 属性获取
        if (link.title) {
          name = link.title.trim();
        } else {
          name = link.textContent.trim();
        }
        
        // 跳过无效名称
        if (!name || 
            name.length < 2 || 
            name.length > 20 ||
            seen.has(name) ||
            href.includes(':') ||
            href.includes('Special') ||
            href.includes('特殊') ||
            href.includes('File:') ||
            href.includes('文件:') ||
            ['编辑', '讨论', '历史', '查看', '更多', '登录', '注册'].some(kw => name.includes(kw))) {
          return;
        }
        
        // 尝试获取英文名（通常在卡片下方或作为子元素）
        const cardText = card.textContent || '';
        const enMatch = cardText.match(/([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/);
        if (enMatch && enMatch[1] !== name) {
          nameEn = enMatch[1];
        }
        
        seen.add(name);
        
        characters.push({
          name: name,
          nameEn: nameEn,
          rarity: detectRarity(card),
          element: detectElement(card),
          role: '',
          lore: '',
          tags: [],
          sourceUrl: href
        });
      });
    });
    
    // 如果找到了角色，就不再尝试其他选择器
    if (characters.length > 10) break;
  }
  
  // ========================================
  // 方法2: 从图片+文字组合提取
  // ========================================
  
  if (characters.length < 10) {
    // 查找所有带有角色头像的区域
    document.querySelectorAll('img').forEach(img => {
      const src = img.src || '';
      const alt = img.alt || '';
      
      // 检查是否是角色头像
      if (src.includes('头像') || 
          src.includes('avatar') || 
          src.includes('char') ||
          src.includes('icon') ||
          alt.length >= 2 && alt.length <= 15) {
        
        // 查找相邻的文字元素
        const parent = img.closest('td, div, li, a');
        if (parent) {
          const links = parent.querySelectorAll('a');
          links.forEach(link => {
            const name = (link.title || link.textContent || '').trim();
            if (name && name.length >= 2 && name.length <= 15 && !seen.has(name)) {
              seen.add(name);
              characters.push({
                name: name,
                nameEn: '',
                rarity: detectRarity(parent),
                element: detectElement(parent),
                role: '',
                lore: '',
                tags: [],
                sourceUrl: link.href || ''
              });
            }
          });
        }
      }
    });
  }
  
  // ========================================
  // 方法3: 从所有链接中智能筛选
  // ========================================
  
  if (characters.length < 10) {
    // 获取页面的基础 URL 来判断是哪个 wiki
    const baseUrl = window.location.origin;
    const isRe1999 = window.location.href.includes('re1999') || 
                     window.location.href.includes('1999') ||
                     document.title.includes('1999');
    
    document.querySelectorAll('a').forEach(link => {
      const href = link.href || '';
      const name = (link.title || link.textContent || '').trim();
      
      // 智能过滤
      if (!name || 
          name.length < 2 || 
          name.length > 15 ||
          seen.has(name) ||
          !href.includes(baseUrl) ||
          href.includes(':') ||
          href.includes('?') ||
          href.includes('#') ||
          href.includes('Special') ||
          href.includes('特殊') ||
          href.includes('File') ||
          href.includes('文件') ||
          href.includes('Category') ||
          href.includes('分类') ||
          href.includes('Template') ||
          href.includes('模板') ||
          href.includes('User') ||
          href.includes('用户') ||
          ['首页', '图鉴', '攻略', '分类', '模板', '帮助', '编辑', '讨论', '历史', 
           '登录', '注册', '搜索', '导航', '工具', '链接', '页面', '版本'].some(kw => name.includes(kw))) {
        return;
      }
      
      // 对于重返未来1999，检查链接是否指向角色页面
      if (isRe1999 && !href.includes('/wiki/')) return;
      
      seen.add(name);
      characters.push({
        name: name,
        nameEn: '',
        rarity: 5,
        element: '',
        role: '',
        lore: '',
        tags: [],
        sourceUrl: href
      });
    });
  }
  
  // ========================================
  // 输出结果
  // ========================================
  
  console.log(`✅ 找到 ${characters.length} 个角色`);
  
  if (characters.length === 0) {
    console.log('❌ 未找到角色数据，请确认：');
    console.log('   1. 页面是否完全加载');
    console.log('   2. 是否在正确的角色列表页面');
    console.log('   3. 尝试滚动页面加载更多内容后重试');
    return;
  }
  
  // 去重并排序
  const uniqueChars = [];
  const finalSeen = new Set();
  for (const char of characters) {
    if (!finalSeen.has(char.name)) {
      finalSeen.add(char.name);
      uniqueChars.push(char);
    }
  }
  
  // 生成数据包
  const datapack = {
    source: 're1999',
    sourceUrl: window.location.href,
    category: 'horror',
    scrapedAt: new Date().toISOString(),
    count: uniqueChars.length,
    characters: uniqueChars
  };
  
  // 下载 JSON 文件
  const blob = new Blob([JSON.stringify(datapack, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 're1999_characters_' + new Date().toISOString().slice(0,10) + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  console.log('📄 数据已下载');
  console.log('📝 示例角色:');
  uniqueChars.slice(0, 10).forEach((c, i) => {
    console.log(`  ${i + 1}. ${c.name} / ${c.nameEn || '-'} (${c.rarity}星, ${c.element || '未知'})`);
  });
  
  // 在控制台输出完整数据，方便复制
  console.log('\n📋 完整数据 (可复制):');
  console.log(JSON.stringify(datapack, null, 2));
  
  // 返回数据供进一步处理
  window.__scrapedCharacters = datapack;
  console.log('\n💡 提示: 数据已保存到 window.__scrapedCharacters，可以在控制台中访问');
})();
