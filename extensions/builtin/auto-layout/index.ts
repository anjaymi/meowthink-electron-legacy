/**
 * Auto Layout Extension - 自动布局扩展
 * 自动将节点排列为树形、放射状或网格布局
 */

import { IExtensionContext, IExtensionAPI, IExtensionModule } from '../../../types/extension';
import { NodeData } from '../../../types';

// ============================================================================
// 布局算法
// ============================================================================

interface LayoutNode {
  id: number;
  children: LayoutNode[];
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * 构建节点树结构
 */
function buildTree(nodes: NodeData[], cables: { from: number; to: number }[]): Map<number, number[]> {
  const childrenMap = new Map<number, number[]>();
  
  // 初始化
  nodes.forEach(n => childrenMap.set(n.id, []));
  
  // 通过 parentId 建立关系
  nodes.forEach(n => {
    if (n.parentId != null && childrenMap.has(n.parentId)) {
      childrenMap.get(n.parentId)!.push(n.id);
    }
  });
  
  // 通过 cables 建立关系（从 root 出发）
  const rootNodes = nodes.filter(n => n.type === 'root');
  rootNodes.forEach(root => {
    cables.forEach(c => {
      if (c.from === root.id) {
        const targetNode = nodes.find(n => n.id === c.to);
        if (targetNode && targetNode.type === 'normal' && !childrenMap.get(root.id)!.includes(c.to)) {
          childrenMap.get(root.id)!.push(c.to);
        }
      }
    });
  });
  
  return childrenMap;
}

/**
 * 树形布局
 */
function calculateTreeLayout(
  nodes: NodeData[],
  cables: { from: number; to: number }[],
  startX: number,
  startY: number
): Map<number, { x: number; y: number }> {
  const positions = new Map<number, { x: number; y: number }>();
  const childrenMap = buildTree(nodes, cables);
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  
  const HORIZONTAL_GAP = 280;
  const VERTICAL_GAP = 120;
  
  // 找到根节点
  const rootNodes = nodes.filter(n => n.type === 'root');
  
  let currentY = startY;
  
  rootNodes.forEach((root, rootIndex) => {
    // 递归计算子树高度
    const getSubtreeHeight = (nodeId: number): number => {
      const children = childrenMap.get(nodeId) || [];
      if (children.length === 0) return 1;
      return children.reduce((sum, childId) => sum + getSubtreeHeight(childId), 0);
    };
    
    // 递归布局
    const layoutNode = (nodeId: number, x: number, y: number, availableHeight: number) => {
      positions.set(nodeId, { x, y });
      
      const children = childrenMap.get(nodeId) || [];
      if (children.length === 0) return;
      
      const childX = x + HORIZONTAL_GAP;
      let childY = y - (availableHeight * VERTICAL_GAP) / 2;
      
      children.forEach(childId => {
        const childHeight = getSubtreeHeight(childId);
        const childCenterY = childY + (childHeight * VERTICAL_GAP) / 2;
        layoutNode(childId, childX, childCenterY, childHeight);
        childY += childHeight * VERTICAL_GAP;
      });
    };
    
    const rootHeight = getSubtreeHeight(root.id);
    layoutNode(root.id, startX, currentY + (rootHeight * VERTICAL_GAP) / 2, rootHeight);
    currentY += rootHeight * VERTICAL_GAP + 100;
  });
  
  return positions;
}

/**
 * 放射布局
 */
function calculateRadialLayout(
  nodes: NodeData[],
  cables: { from: number; to: number }[],
  centerX: number,
  centerY: number
): Map<number, { x: number; y: number }> {
  const positions = new Map<number, { x: number; y: number }>();
  const childrenMap = buildTree(nodes, cables);
  
  const rootNodes = nodes.filter(n => n.type === 'root');
  const normalNodes = nodes.filter(n => n.type === 'normal');
  
  // 根节点放中心
  if (rootNodes.length === 1) {
    positions.set(rootNodes[0].id, { x: centerX, y: centerY });
    
    // 子节点围绕根节点
    const children = childrenMap.get(rootNodes[0].id) || [];
    const radius = 250;
    children.forEach((childId, i) => {
      const angle = (2 * Math.PI * i) / children.length - Math.PI / 2;
      positions.set(childId, {
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      });
    });
    
    // 剩余节点放外圈
    const placedIds = new Set([rootNodes[0].id, ...children]);
    const remaining = normalNodes.filter(n => !placedIds.has(n.id));
    const outerRadius = 450;
    remaining.forEach((node, i) => {
      const angle = (2 * Math.PI * i) / remaining.length - Math.PI / 2;
      positions.set(node.id, {
        x: centerX + outerRadius * Math.cos(angle),
        y: centerY + outerRadius * Math.sin(angle),
      });
    });
  } else {
    // 多个根节点：均匀分布
    const radius = 200;
    rootNodes.forEach((root, i) => {
      const angle = (2 * Math.PI * i) / rootNodes.length - Math.PI / 2;
      positions.set(root.id, {
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      });
    });
    
    // 普通节点放外圈
    const outerRadius = 400;
    normalNodes.forEach((node, i) => {
      const angle = (2 * Math.PI * i) / normalNodes.length - Math.PI / 2;
      positions.set(node.id, {
        x: centerX + outerRadius * Math.cos(angle),
        y: centerY + outerRadius * Math.sin(angle),
      });
    });
  }
  
  return positions;
}

/**
 * 网格布局
 */
function calculateGridLayout(
  nodes: NodeData[],
  startX: number,
  startY: number,
  columns: number = 4
): Map<number, { x: number; y: number }> {
  const positions = new Map<number, { x: number; y: number }>();
  
  const CELL_WIDTH = 280;
  const CELL_HEIGHT = 180;
  
  // 根节点优先
  const rootNodes = nodes.filter(n => n.type === 'root');
  const otherNodes = nodes.filter(n => n.type !== 'root');
  const sortedNodes = [...rootNodes, ...otherNodes];
  
  sortedNodes.forEach((node, i) => {
    const col = i % columns;
    const row = Math.floor(i / columns);
    positions.set(node.id, {
      x: startX + col * CELL_WIDTH,
      y: startY + row * CELL_HEIGHT,
    });
  });
  
  return positions;
}

/**
 * 紧凑布局 - 尽量减少空间占用
 */
function calculateCompactLayout(
  nodes: NodeData[],
  cables: { from: number; to: number }[],
  startX: number,
  startY: number
): Map<number, { x: number; y: number }> {
  const positions = new Map<number, { x: number; y: number }>();
  const childrenMap = buildTree(nodes, cables);
  
  const HORIZONTAL_GAP = 200;
  const VERTICAL_GAP = 80;
  
  const rootNodes = nodes.filter(n => n.type === 'root');
  
  let globalY = startY;
  
  rootNodes.forEach(root => {
    let currentX = startX;
    let maxY = globalY;
    
    // BFS 遍历
    const queue: Array<{ id: number; level: number }> = [{ id: root.id, level: 0 }];
    const visited = new Set<number>();
    const levelNodes: Map<number, number[]> = new Map();
    
    while (queue.length > 0) {
      const { id, level } = queue.shift()!;
      if (visited.has(id)) continue;
      visited.add(id);
      
      if (!levelNodes.has(level)) levelNodes.set(level, []);
      levelNodes.get(level)!.push(id);
      
      const children = childrenMap.get(id) || [];
      children.forEach(childId => {
        if (!visited.has(childId)) {
          queue.push({ id: childId, level: level + 1 });
        }
      });
    }
    
    // 按层级排列
    levelNodes.forEach((nodeIds, level) => {
      nodeIds.forEach((nodeId, i) => {
        positions.set(nodeId, {
          x: startX + level * HORIZONTAL_GAP,
          y: globalY + i * VERTICAL_GAP,
        });
        maxY = Math.max(maxY, globalY + i * VERTICAL_GAP);
      });
    });
    
    globalY = maxY + VERTICAL_GAP * 2;
  });
  
  // 处理未连接的节点
  const placedIds = new Set(positions.keys());
  const unplaced = nodes.filter(n => !placedIds.has(n.id));
  unplaced.forEach((node, i) => {
    positions.set(node.id, {
      x: startX + 600,
      y: globalY + i * VERTICAL_GAP,
    });
  });
  
  return positions;
}

// ============================================================================
// 扩展实现
// ============================================================================

let api: IExtensionAPI | null = null;

export const activate: IExtensionModule['activate'] = (context, extensionApi) => {
  api = extensionApi;
  const locale = api.i18n.getLocale();
  const isZh = locale === 'zh';

  // 应用布局
  const applyLayout = (positions: Map<number, { x: number; y: number }>) => {
    if (!api) return;
    
    positions.forEach((pos, nodeId) => {
      api!.nodes.update(nodeId, { x: pos.x, y: pos.y });
    });
  };

  // 树形布局
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'treeLayout',
      title: { en: 'Tree Layout', zh: '树形布局' },
      handler: () => {
        if (!api) return;
        const nodes = api.nodes.getAll();
        const cables = api.cables.getAll();
        const positions = calculateTreeLayout(nodes, cables, 100, 100);
        applyLayout(positions);
        api.ui.showNotification(isZh ? '已应用树形布局' : 'Tree layout applied', 'success');
      },
    })
  );

  // 放射布局
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'radialLayout',
      title: { en: 'Radial Layout', zh: '放射布局' },
      handler: () => {
        if (!api) return;
        const nodes = api.nodes.getAll();
        const cables = api.cables.getAll();
        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2;
        const positions = calculateRadialLayout(nodes, cables, centerX, centerY);
        applyLayout(positions);
        api.ui.showNotification(isZh ? '已应用放射布局' : 'Radial layout applied', 'success');
      },
    })
  );

  // 网格布局
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'gridLayout',
      title: { en: 'Grid Layout', zh: '网格布局' },
      handler: () => {
        if (!api) return;
        const nodes = api.nodes.getAll();
        const positions = calculateGridLayout(nodes, 100, 100, 4);
        applyLayout(positions);
        api.ui.showNotification(isZh ? '已应用网格布局' : 'Grid layout applied', 'success');
      },
    })
  );

  // 紧凑布局
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'compactLayout',
      title: { en: 'Compact Layout', zh: '紧凑布局' },
      handler: () => {
        if (!api) return;
        const nodes = api.nodes.getAll();
        const cables = api.cables.getAll();
        const positions = calculateCompactLayout(nodes, cables, 100, 100);
        applyLayout(positions);
        api.ui.showNotification(isZh ? '已应用紧凑布局' : 'Compact layout applied', 'success');
      },
    })
  );

  // 注册到选择工具栏菜单（多选节点时显示）
  context.subscriptions.push(
    api.ui.registerMenuItem({
      id: 'selection-tree-layout',
      title: { en: 'Tree Layout', zh: '树形布局' },
      location: 'context.selection',
      command: 'meowthink.auto-layout.treeLayout',
      icon: 'git-branch',
      order: 10,
    })
  );

  context.subscriptions.push(
    api.ui.registerMenuItem({
      id: 'selection-radial-layout',
      title: { en: 'Radial Layout', zh: '放射布局' },
      location: 'context.selection',
      command: 'meowthink.auto-layout.radialLayout',
      icon: 'circle-dot',
      order: 11,
    })
  );

  context.subscriptions.push(
    api.ui.registerMenuItem({
      id: 'selection-grid-layout',
      title: { en: 'Grid Layout', zh: '网格布局' },
      location: 'context.selection',
      command: 'meowthink.auto-layout.gridLayout',
      icon: 'grid',
      order: 12,
    })
  );

  context.subscriptions.push(
    api.ui.registerMenuItem({
      id: 'selection-compact-layout',
      title: { en: 'Compact Layout', zh: '紧凑布局' },
      location: 'context.selection',
      command: 'meowthink.auto-layout.compactLayout',
      icon: 'minimize-2',
      order: 13,
    })
  );

  console.log('[AutoLayout] Extension activated');
};

export const deactivate: IExtensionModule['deactivate'] = () => {
  api = null;
  console.log('[AutoLayout] Extension deactivated');
};

export default { activate, deactivate } as IExtensionModule;
