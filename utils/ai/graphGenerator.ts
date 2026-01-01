/**
 * 图谱生成器
 * 将 AI 提取的数据转换为脑图节点
 * 
 * Requirements: 6.1, 6.2, 6.3, 6.4
 */

import type { IExtractedData, IExtractedAttribute, IGraphGeneratorConfig, IGeneratedGraph } from '../../types/ai';
import type { NodeData, CableData } from '../../types/index';
import {
  NODE_LAYOUT_START_ANGLE,
  NODE_LAYOUT_END_ANGLE,
  NODE_LAYOUT_HORIZONTAL_OFFSET,
  NODE_LAYOUT_VERTICAL_SPACING,
  NODE_LAYOUT_ANGLE_MULTIPLIER,
} from '../../constants/aiConfig';

// ============================================================================
// 类型定义
// ============================================================================

/**
 * 生成的完整图谱数据
 */
export interface IGeneratedGraphData {
  /** 根节点 */
  rootNode: NodeData;
  /** 子节点列表 */
  childNodes: NodeData[];
  /** 连线列表 */
  cables: CableData[];
}

/**
 * 节点 ID 生成器
 */
export type IdGenerator = () => number;

// ============================================================================
// 默认配置
// ============================================================================

/**
 * 默认图谱生成配置
 */
export const DEFAULT_GRAPH_CONFIG: IGraphGeneratorConfig = {
  centerX: 400,
  centerY: 300,
  childSpacing: NODE_LAYOUT_VERTICAL_SPACING,
  angleRange: [NODE_LAYOUT_START_ANGLE, NODE_LAYOUT_END_ANGLE],
};

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 创建简单的 ID 生成器
 * @param startId 起始 ID
 * @returns ID 生成函数
 */
export const createIdGenerator = (startId: number = 1): IdGenerator => {
  let currentId = startId;
  return () => currentId++;
};

/**
 * 验证提取的属性数据
 * @param attr 属性数据
 * @returns 是否有效
 */
export const validateAttribute = (attr: unknown): attr is IExtractedAttribute => {
  if (typeof attr !== 'object' || attr === null) {
    return false;
  }
  const a = attr as Record<string, unknown>;
  return typeof a.text === 'string' && typeof a.subtype === 'string';
};

/**
 * 验证提取的数据
 * @param data 提取的数据
 * @returns 是否有效
 */
export const validateExtractedData = (data: unknown): data is IExtractedData => {
  if (typeof data !== 'object' || data === null) {
    return false;
  }
  const d = data as Record<string, unknown>;
  if (typeof d.name !== 'string') {
    return false;
  }
  if (!Array.isArray(d.attributes)) {
    return false;
  }
  return d.attributes.every(validateAttribute);
};

/**
 * 验证生成的节点是否符合 NodeData 类型且不包含样式信息
 * @param node 节点数据
 * @returns 是否有效
 */
export const validateGeneratedNode = (node: unknown): node is NodeData => {
  if (typeof node !== 'object' || node === null) {
    return false;
  }
  
  const n = node as Record<string, unknown>;
  
  // 必需字段验证
  if (typeof n.id !== 'number' || !Number.isFinite(n.id)) {
    return false;
  }
  if (n.type !== 'root' && n.type !== 'normal' && n.type !== 'image' && n.type !== 'folder') {
    return false;
  }
  if (typeof n.x !== 'number' || !Number.isFinite(n.x)) {
    return false;
  }
  if (typeof n.y !== 'number' || !Number.isFinite(n.y)) {
    return false;
  }
  
  // 确保不包含样式相关属性 (颜色、字体等)
  // 根据架构规范，样式由 Theme 决定，节点数据不应包含样式
  const forbiddenStyleProps = [
    'color', 'backgroundColor', 'borderColor', 'fontColor',
    'fontSize', 'fontFamily', 'fontWeight', 'fontStyle',
    'borderWidth', 'borderStyle', 'borderRadius',
    'shadow', 'opacity', 'gradient',
  ];
  
  for (const prop of forbiddenStyleProps) {
    if (prop in n) {
      return false;
    }
  }
  
  return true;
};

// ============================================================================
// 布局计算
// ============================================================================

/**
 * 计算子节点位置
 * 使用扇形布局，子节点围绕根节点分布
 * 
 * 数学原理:
 * - 子节点在根节点右侧呈扇形分布
 * - 角度范围由 angleRange 配置决定
 * - 每个子节点的角度 = startAngle + (index / (count - 1)) * (endAngle - startAngle)
 * - x = centerX + horizontalOffset + cos(angle) * angleMultiplier
 * - y = centerY + sin(angle) * angleMultiplier + index * verticalSpacing
 * 
 * @param index 子节点索引
 * @param totalCount 子节点总数
 * @param config 布局配置
 * @returns 子节点位置 { x, y }
 */
export const calculateChildPosition = (
  index: number,
  totalCount: number,
  config: IGraphGeneratorConfig
): { x: number; y: number } => {
  const { centerX, centerY, childSpacing, angleRange } = config;
  const [startAngle, endAngle] = angleRange;
  
  // 如果只有一个子节点，放在中间
  if (totalCount <= 1) {
    return {
      x: centerX + NODE_LAYOUT_HORIZONTAL_OFFSET,
      y: centerY,
    };
  }
  
  // 计算当前节点的角度
  const angleStep = (endAngle - startAngle) / (totalCount - 1);
  const angle = startAngle + index * angleStep;
  
  // 计算位置
  // x: 水平偏移 + 角度影响
  // y: 垂直分布 + 角度影响
  const x = centerX + NODE_LAYOUT_HORIZONTAL_OFFSET + Math.cos(angle) * NODE_LAYOUT_ANGLE_MULTIPLIER;
  const y = centerY + Math.sin(angle) * NODE_LAYOUT_ANGLE_MULTIPLIER + (index - (totalCount - 1) / 2) * childSpacing;
  
  return { x: Math.round(x), y: Math.round(y) };
};

// ============================================================================
// 节点生成
// ============================================================================

/**
 * 创建根节点
 * 注意: 不包含任何样式信息，样式由 Theme 决定
 * 
 * @param id 节点 ID
 * @param name 节点名称
 * @param config 布局配置
 * @param image 可选的图片数据
 * @returns 根节点数据
 */
export const createRootNode = (
  id: number,
  name: string,
  config: IGraphGeneratorConfig,
  image?: string
): NodeData => {
  const node: NodeData = {
    id,
    type: 'root',
    x: config.centerX,
    y: config.centerY,
    text: name,
  };
  
  // 如果有图片，添加图片数据
  if (image) {
    node.img = image;
  }
  
  return node;
};

/**
 * 创建子节点
 * 注意: 不包含任何样式信息，样式由 Theme 决定
 * 
 * @param id 节点 ID
 * @param attr 属性数据
 * @param position 节点位置
 * @param parentId 父节点 ID
 * @returns 子节点数据
 */
export const createChildNode = (
  id: number,
  attr: IExtractedAttribute,
  position: { x: number; y: number },
  parentId: number
): NodeData => {
  return {
    id,
    type: 'normal',
    subtype: attr.subtype,
    x: position.x,
    y: position.y,
    text: attr.text,
    parentId,
  };
};

/**
 * 创建连线
 * @param fromId 起始节点 ID
 * @param toId 目标节点 ID
 * @returns 连线数据
 */
export const createCable = (fromId: number, toId: number): CableData => {
  return {
    from: fromId,
    to: toId,
  };
};

// ============================================================================
// 主生成函数
// ============================================================================

/**
 * 生成图谱
 * 将 AI 提取的数据转换为脑图节点和连线
 * 
 * @param data AI 提取的数据
 * @param config 布局配置
 * @param idGenerator ID 生成器
 * @param rootImage 可选的根节点图片
 * @returns 生成的图谱数据
 */
export const generateGraph = (
  data: IExtractedData,
  config: IGraphGeneratorConfig = DEFAULT_GRAPH_CONFIG,
  idGenerator: IdGenerator = createIdGenerator(),
  rootImage?: string
): IGeneratedGraphData => {
  // 验证输入数据
  if (!validateExtractedData(data)) {
    throw new Error('Invalid extracted data');
  }
  
  // 过滤选中的属性 (如果有 selected 字段)
  const selectedAttributes = data.attributes.filter(attr => 
    attr.selected === undefined || attr.selected === true
  );
  
  // 生成根节点
  const rootId = idGenerator();
  const rootNode = createRootNode(rootId, data.name, config, rootImage);
  
  // 生成子节点
  const childNodes: NodeData[] = [];
  const cables: CableData[] = [];
  
  selectedAttributes.forEach((attr, index) => {
    const childId = idGenerator();
    const position = calculateChildPosition(index, selectedAttributes.length, config);
    const childNode = createChildNode(childId, attr, position, rootId);
    
    childNodes.push(childNode);
    cables.push(createCable(rootId, childId));
  });
  
  return {
    rootNode,
    childNodes,
    cables,
  };
};

/**
 * 生成图谱并返回简化的结果
 * 用于与现有代码兼容
 * 
 * @param data AI 提取的数据
 * @param config 布局配置
 * @param startId 起始 ID
 * @param rootImage 可选的根节点图片
 * @returns 简化的图谱结果
 */
export const generateGraphSimple = (
  data: IExtractedData,
  config: IGraphGeneratorConfig = DEFAULT_GRAPH_CONFIG,
  startId: number = 1,
  rootImage?: string
): IGeneratedGraph => {
  const idGenerator = createIdGenerator(startId);
  const result = generateGraph(data, config, idGenerator, rootImage);
  
  return {
    rootId: result.rootNode.id,
    childIds: result.childNodes.map(n => n.id),
  };
};

export default generateGraph;
