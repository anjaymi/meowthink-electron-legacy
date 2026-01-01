/**
 * Tag Manager Extension - 标签管理器
 * 高级标签管理，支持分组、筛选和统计
 */

import { IExtensionContext, IExtensionAPI, IExtensionModule } from '../../../types/extension';

let api: IExtensionAPI | null = null;
let tagManagerPanel: HTMLElement | null = null;

// 标签中文名称映射
const TAG_NAMES_ZH: Record<string, string> = {
  // 角色标签
  HAIR: '发型',
  WEAPON: '武器',
  OUTFIT: '服装',
  EYES: '瞳孔',
  TRAIT: '特征',
  FACTION: '阵营',
  DATA: '数据',
  PSYCH: '性格',
  EAR: '耳朵',
  FOLDER: '数据柜',
  TAPE: '磁带',
  NAS: '服务器',
  // 场景标签
  ANGLE: '视角',
  PERSPECTIVE: '透视',
  SHOT: '景别',
  COMPOSITION: '构图',
  LENS: '镜头',
  ENVIRONMENT: '环境',
  ARCHITECTURE: '建筑',
  INTERIOR: '内景',
  TIME: '时段',
  SEASON: '季节',
  ERA: '时代',
  WEATHER: '天气',
  LIGHTING: '光源',
  MOOD: '氛围',
  PALETTE: '色调',
  STYLE: '风格',
  RENDER: '渲染',
  TEXTURE: '材质',
  EFFECT: '特效',
};

// 标签颜色映射
const TAG_COLORS: Record<string, string> = {
  // 角色标签颜色
  HAIR: '#FF6B6B',
  WEAPON: '#4ECDC4',
  OUTFIT: '#45B7D1',
  EYES: '#96CEB4',
  TRAIT: '#FFEAA7',
  FACTION: '#DDA0DD',
  DATA: '#98D8C8',
  PSYCH: '#F7DC6F',
  EAR: '#BB8FCE',
  FOLDER: '#85C1E9',
  TAPE: '#F8B500',
  // 场景标签颜色
  ANGLE: '#E74C3C',
  PERSPECTIVE: '#3498DB',
  SHOT: '#2ECC71',
  COMPOSITION: '#9B59B6',
  LENS: '#1ABC9C',
  ENVIRONMENT: '#27AE60',
  ARCHITECTURE: '#8E44AD',
  INTERIOR: '#D35400',
  TIME: '#F39C12',
  SEASON: '#16A085',
  ERA: '#C0392B',
  WEATHER: '#2980B9',
  LIGHTING: '#F1C40F',
  MOOD: '#E91E63',
  PALETTE: '#00BCD4',
  STYLE: '#FF5722',
  RENDER: '#607D8B',
  TEXTURE: '#795548',
  EFFECT: '#9C27B0',
};

// 获取标签显示名称
function getTagDisplayName(tagKey: string, isZh: boolean): string {
  if (isZh && TAG_NAMES_ZH[tagKey]) {
    return `${tagKey} · ${TAG_NAMES_ZH[tagKey]}`;
  }
  return tagKey;
}

// 获取标签颜色
function getTagColor(tagKey: string): string {
  return TAG_COLORS[tagKey] || '#888888';
}

export const activate: IExtensionModule['activate'] = (context, extensionApi) => {
  api = extensionApi;
  const locale = api.i18n.getLocale();
  const isZh = locale === 'zh';

  // 注册打开标签管理器命令
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'openTagManager',
      title: { en: 'Open Tag Manager', zh: '打开标签管理器' },
      handler: () => openTagManager(isZh),
    })
  );

  // 注册按标签筛选命令
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'filterByTag',
      title: { en: 'Filter by Tag', zh: '按标签筛选' },
      handler: () => showFilterMenu(isZh),
    })
  );

  // 注册清除筛选命令
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'clearFilter',
      title: { en: 'Clear Filter', zh: '清除筛选' },
      handler: () => clearFilter(isZh),
    })
  );

  // 注册工具栏按钮
  context.subscriptions.push(
    api.ui.registerToolbarButton({
      id: 'toolbar-tag-manager',
      title: { en: 'Tag Manager', zh: '标签管理' },
      icon: 'tag',
      order: 120,
      command: 'meowthink.tag-manager.openTagManager',
    })
  );

  console.log('[TagManager] Extension activated');
};

// 打开标签管理器面板
function openTagManager(isZh: boolean) {
  if (!api) return;

  // 如果面板已存在，移除它
  if (tagManagerPanel) {
    tagManagerPanel.remove();
    tagManagerPanel = null;
    return;
  }

  const nodes = api.nodes.getAll();
  const tagStats = calculateTagStats(nodes);

  // 创建面板
  tagManagerPanel = document.createElement('div');
  tagManagerPanel.id = 'tag-manager-panel';
  tagManagerPanel.innerHTML = `
    <div class="tag-manager-header">
      <h3>${isZh ? '标签管理器' : 'Tag Manager'}</h3>
      <button class="tag-manager-close" title="${isZh ? '关闭' : 'Close'}">×</button>
    </div>
    <div class="tag-manager-content">
      <div class="tag-stats-section">
        <h4>${isZh ? '标签统计' : 'Tag Statistics'}</h4>
        <div class="tag-stats-list">
          ${renderTagStats(tagStats, isZh)}
        </div>
      </div>
      <div class="tag-filter-section">
        <h4>${isZh ? '快速筛选' : 'Quick Filter'}</h4>
        <div class="tag-filter-buttons">
          ${renderFilterButtons(tagStats, isZh)}
        </div>
        <button class="clear-filter-btn">${isZh ? '清除筛选' : 'Clear Filter'}</button>
      </div>
    </div>
  `;

  // 添加样式
  const style = document.createElement('style');
  style.textContent = getTagManagerStyles();
  tagManagerPanel.appendChild(style);

  // 添加事件监听
  tagManagerPanel.querySelector('.tag-manager-close')?.addEventListener('click', () => {
    tagManagerPanel?.remove();
    tagManagerPanel = null;
  });

  tagManagerPanel.querySelector('.clear-filter-btn')?.addEventListener('click', () => {
    clearFilter(isZh);
  });

  // 为每个标签按钮添加点击事件
  tagManagerPanel.querySelectorAll('.tag-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tagKey = btn.getAttribute('data-tag');
      if (tagKey) {
        filterByTag(tagKey, isZh);
      }
    });
  });

  document.body.appendChild(tagManagerPanel);
}

// 计算标签统计
function calculateTagStats(nodes: any[]): Map<string, number> {
  const stats = new Map<string, number>();
  
  nodes.forEach(node => {
    if (node.subtype) {
      const count = stats.get(node.subtype) || 0;
      stats.set(node.subtype, count + 1);
    }
  });

  // 按数量排序
  return new Map([...stats.entries()].sort((a, b) => b[1] - a[1]));
}

// 渲染标签统计
function renderTagStats(stats: Map<string, number>, isZh: boolean): string {
  if (stats.size === 0) {
    return `<div class="no-tags">${isZh ? '暂无标签数据' : 'No tag data'}</div>`;
  }

  let html = '';
  stats.forEach((count, tag) => {
    const color = getTagColor(tag);
    const displayName = getTagDisplayName(tag, isZh);
    html += `
      <div class="tag-stat-item">
        <span class="tag-badge" style="background: ${color}">${displayName}</span>
        <span class="tag-count">${count}</span>
      </div>
    `;
  });
  return html;
}

// 渲染筛选按钮
function renderFilterButtons(stats: Map<string, number>, isZh: boolean): string {
  if (stats.size === 0) {
    return `<div class="no-tags">${isZh ? '暂无可筛选标签' : 'No tags to filter'}</div>`;
  }

  let html = '';
  stats.forEach((count, tag) => {
    const color = getTagColor(tag);
    const displayName = getTagDisplayName(tag, isZh);
    html += `
      <button class="tag-filter-btn" data-tag="${tag}" style="--tag-color: ${color}">
        ${displayName} (${count})
      </button>
    `;
  });
  return html;
}

// 按标签筛选
function filterByTag(tagKey: string, isZh: boolean) {
  if (!api) return;

  const nodes = api.nodes.getAll();
  let matchCount = 0;

  // 高亮匹配的节点，淡化其他节点
  nodes.forEach(node => {
    if (node.subtype === tagKey) {
      // 选中匹配的节点
      api!.nodes.update(node.id, { selected: true });
      matchCount++;
    } else {
      // 取消选中其他节点
      api!.nodes.update(node.id, { selected: false });
    }
  });

  const displayName = getTagDisplayName(tagKey, isZh);
  api.ui.showNotification(
    isZh ? `已筛选 ${matchCount} 个 [${displayName}] 节点` : `Filtered ${matchCount} [${displayName}] node(s)`,
    'success'
  );
}

// 显示筛选菜单
function showFilterMenu(isZh: boolean) {
  openTagManager(isZh);
}

// 清除筛选
function clearFilter(isZh: boolean) {
  if (!api) return;

  const nodes = api.nodes.getAll();
  nodes.forEach(node => {
    api!.nodes.update(node.id, { selected: false });
  });

  api.ui.showNotification(
    isZh ? '已清除筛选' : 'Filter cleared',
    'info'
  );
}

// 获取样式
function getTagManagerStyles(): string {
  return `
    #tag-manager-panel {
      position: fixed;
      top: 80px;
      right: 20px;
      width: 280px;
      max-height: 500px;
      background: rgba(20, 20, 20, 0.95);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
      z-index: 1000;
      font-family: var(--font-ui, 'Inter', sans-serif);
      overflow: hidden;
      backdrop-filter: blur(10px);
    }

    .tag-manager-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.03);
    }

    .tag-manager-header h3 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
      color: #fff;
    }

    .tag-manager-close {
      background: none;
      border: none;
      color: #888;
      font-size: 20px;
      cursor: pointer;
      padding: 0;
      line-height: 1;
      transition: color 0.2s;
    }

    .tag-manager-close:hover {
      color: #fff;
    }

    .tag-manager-content {
      padding: 16px;
      max-height: 400px;
      overflow-y: auto;
    }

    .tag-stats-section,
    .tag-filter-section {
      margin-bottom: 20px;
    }

    .tag-stats-section h4,
    .tag-filter-section h4 {
      margin: 0 0 12px 0;
      font-size: 11px;
      font-weight: 600;
      color: #888;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .tag-stats-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .tag-stat-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 12px;
      background: rgba(255, 255, 255, 0.03);
      border-radius: 6px;
    }

    .tag-badge {
      padding: 4px 10px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 600;
      color: #000;
    }

    .tag-count {
      font-size: 13px;
      font-weight: 600;
      color: #fff;
    }

    .tag-filter-buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
    }

    .tag-filter-btn {
      padding: 6px 12px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid var(--tag-color, #888);
      border-radius: 16px;
      color: var(--tag-color, #888);
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }

    .tag-filter-btn:hover {
      background: var(--tag-color, #888);
      color: #000;
    }

    .clear-filter-btn {
      width: 100%;
      padding: 10px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      color: #888;
      font-size: 12px;
      cursor: pointer;
      transition: all 0.2s;
    }

    .clear-filter-btn:hover {
      background: rgba(255, 255, 255, 0.1);
      color: #fff;
    }

    .no-tags {
      color: #666;
      font-size: 12px;
      text-align: center;
      padding: 20px;
    }
  `;
}

export const deactivate: IExtensionModule['deactivate'] = () => {
  if (tagManagerPanel) {
    tagManagerPanel.remove();
    tagManagerPanel = null;
  }
  api = null;
  console.log('[TagManager] Extension deactivated');
};

export default { activate, deactivate } as IExtensionModule;
