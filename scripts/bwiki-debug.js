/**
 * BWIKI (wiki.biligame.com) 页面结构分析脚本
 * 专门用于分析重返未来1999角色详情页面结构
 * 
 * 使用方法：
 * 1. 打开任意角色详情页面，如 https://wiki.biligame.com/reverse1999/卡戎
 * 2. 打开控制台 (F12 → Console)
 * 3. 粘贴此脚本并执行
 * 4. 将输出结果复制给开发者
 */

(function() {
  console.log('🔍 BWIKI (wiki.biligame.com) 页面结构分析');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📍 当前页面:', window.location.href);
  console.log('📍 页面域名:', window.location.hostname);
  
  // 1. 分析标题
  console.log('\n📌 1. 页面标题分析:');
  const titleSelectors = [
    '.mw-page-title-main',
    '#firstHeading',
    '.page-header__title',
    'h1#firstHeading',
    'h1.page-header__title',
    '.wiki-title',
    'h1'
  ];
  
  titleSelectors.forEach(sel => {
    const el = document.querySelector(sel);
    if (el) {
      console.log(`   ✓ ${sel}: "${el.textContent.trim().slice(0, 50)}"`);
    }
  });
  
  // 2. 分析信息框
  console.log('\n📌 2. 信息框分析:');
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
    '.role-info',
    '.char-info',
    // BWIKI 特有
    '.mw-parser-output > table',
    '.mw-parser-output table.wikitable',
    '[class*="角色"]',
    '[class*="info"]'
  ];
  
  infoboxSelectors.forEach(sel => {
    const el = document.querySelector(sel);
    if (el) {
      const rows = el.querySelectorAll('tr').length;
      const text = el.textContent.slice(0, 100).replace(/\s+/g, ' ');
      console.log(`   ✓ ${sel}: ${rows}行, 内容: "${text}..."`);
    }
  });
  
  // 3. 分析表格结构
  console.log('\n📌 3. 表格详细分析:');
  const tables = document.querySelectorAll('.mw-parser-output table');
  tables.forEach((table, i) => {
    if (i > 5) return; // 只分析前5个表格
    console.log(`\n   表格 ${i + 1}: class="${table.className}"`);
    const rows = table.querySelectorAll('tr');
    rows.forEach((row, j) => {
      if (j > 10) return; // 只显示前10行
      const cells = row.querySelectorAll('th, td');
      if (cells.length >= 2) {
        const key = cells[0].textContent.trim().slice(0, 20);
        const value = cells[1].textContent.trim().slice(0, 30);
        console.log(`      ${j}: [${key}] = [${value}]`);
      } else if (cells.length === 1) {
        const text = cells[0].textContent.trim().slice(0, 50);
        console.log(`      ${j}: [单元格] ${text}`);
      }
    });
  });
  
  // 4. 查找角色属性关键词
  console.log('\n📌 4. 关键词搜索:');
  const keywords = ['稀有度', '星级', '伤害类型', '元素', '职业', '定位', '阵营', '英文名', 'CV', '声优'];
  const pageText = document.body.innerText;
  
  keywords.forEach(kw => {
    const idx = pageText.indexOf(kw);
    if (idx !== -1) {
      const context = pageText.slice(Math.max(0, idx - 10), idx + 50).replace(/\s+/g, ' ');
      console.log(`   ✓ "${kw}" 找到: ...${context}...`);
    }
  });
  
  // 5. 分析内容区域
  console.log('\n📌 5. 内容区域分析:');
  const contentArea = document.querySelector('.mw-parser-output');
  if (contentArea) {
    // 查找所有标题
    const headers = contentArea.querySelectorAll('h2, h3');
    console.log('   标题列表:');
    headers.forEach((h, i) => {
      if (i > 15) return;
      console.log(`      ${h.tagName}: ${h.textContent.trim().slice(0, 30)}`);
    });
    
    // 查找段落
    const paragraphs = contentArea.querySelectorAll('p');
    console.log(`\n   段落数: ${paragraphs.length}`);
    paragraphs.forEach((p, i) => {
      if (i > 5) return;
      const text = p.textContent.trim();
      if (text.length > 20) {
        console.log(`      P${i}: ${text.slice(0, 80)}...`);
      }
    });
  }
  
  // 6. 查找可能的故事/背景区域
  console.log('\n📌 6. 故事/背景区域:');
  const storyKeywords = ['角色故事', '背景故事', '角色介绍', '简介', '档案', '角色档案', '人物介绍'];
  
  storyKeywords.forEach(kw => {
    // 查找包含关键词的元素
    const xpath = `//*[contains(text(), '${kw}')]`;
    const result = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
    if (result.singleNodeValue) {
      const el = result.singleNodeValue;
      console.log(`   ✓ "${kw}" 在 <${el.tagName.toLowerCase()}> 中找到`);
      
      // 查看后续内容
      let sibling = el.nextElementSibling;
      let count = 0;
      while (sibling && count < 3) {
        const text = sibling.textContent.trim().slice(0, 60);
        if (text.length > 10) {
          console.log(`      后续: <${sibling.tagName.toLowerCase()}> ${text}...`);
        }
        sibling = sibling.nextElementSibling;
        count++;
      }
    }
  });
  
  // 7. 分析分类链接
  console.log('\n📌 7. 分类/标签:');
  const catLinks = document.querySelectorAll('.mw-normal-catlinks a, .catlinks a, [class*="category"] a');
  console.log(`   分类链接数: ${catLinks.length}`);
  catLinks.forEach((link, i) => {
    if (i > 10) return;
    console.log(`      ${link.textContent.trim()}`);
  });
  
  // 8. 特殊元素分析 - 查找 "ROLE GARMENT" 来源
  console.log('\n📌 8. 查找 "ROLE GARMENT" 来源:');
  const allElements = document.querySelectorAll('*');
  let foundRoleGarment = false;
  allElements.forEach(el => {
    if (el.className && typeof el.className === 'string' && el.className.toUpperCase().includes('ROLE')) {
      console.log(`   ✓ class 包含 ROLE: <${el.tagName.toLowerCase()} class="${el.className.slice(0, 80)}">`);
      foundRoleGarment = true;
    }
    if (el.textContent && el.textContent.includes('ROLE GARMENT') && el.children.length === 0) {
      console.log(`   ✓ 文本包含 ROLE GARMENT: <${el.tagName.toLowerCase()}> "${el.textContent.slice(0, 50)}"`);
      foundRoleGarment = true;
    }
    // 也查找 GARMENT
    if (el.className && typeof el.className === 'string' && el.className.toUpperCase().includes('GARMENT')) {
      console.log(`   ✓ class 包含 GARMENT: <${el.tagName.toLowerCase()} class="${el.className.slice(0, 80)}">`);
      foundRoleGarment = true;
    }
  });
  if (!foundRoleGarment) {
    console.log('   未找到 ROLE GARMENT 相关元素');
  }
  
  // 8.5 分析第一个表格的完整结构
  console.log('\n📌 8.5 第一个表格完整分析:');
  const firstTable = document.querySelector('.mw-parser-output table');
  if (firstTable) {
    console.log(`   表格 class: "${firstTable.className}"`);
    console.log(`   表格 HTML 前500字符:`);
    console.log(firstTable.outerHTML.slice(0, 500));
  }
  
  // 9. 导出页面结构摘要
  console.log('\n📌 9. 页面结构摘要:');
  const summary = {
    url: window.location.href,
    title: document.querySelector('h1')?.textContent?.trim() || '',
    tables: document.querySelectorAll('.mw-parser-output table').length,
    headers: Array.from(document.querySelectorAll('.mw-parser-output h2, .mw-parser-output h3')).map(h => h.textContent.trim()),
    categories: Array.from(catLinks).map(a => a.textContent.trim()),
    hasInfobox: !!document.querySelector('.infobox, .wikitable, table'),
  };
  
  console.log(JSON.stringify(summary, null, 2));
  
  // 10. 保存到全局变量
  window.__bwikiDebug = summary;
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('💡 分析结果已保存到 window.__bwikiDebug');
  console.log('💡 请将控制台输出复制给开发者以修复解析器');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
})();
