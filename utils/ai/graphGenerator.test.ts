/**
 * 图谱生成器属性测试
 * 
 * Property 8: Node Generation Validation
 * Validates: Requirements 6.2, 6.3
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  generateGraph,
  validateGeneratedNode,
  validateExtractedData,
  validateAttribute,
  calculateChildPosition,
  createIdGenerator,
  DEFAULT_GRAPH_CONFIG,
} from './graphGenerator';
import type { IExtractedData, IExtractedAttribute, IGraphGeneratorConfig } from '../../types/ai';

// ============================================================================
// 测试数据生成器
// ============================================================================

/**
 * 生成有效属性的 Arbitrary
 */
const validAttributeArb: fc.Arbitrary<IExtractedAttribute> = fc.record({
  text: fc.string({ minLength: 1, maxLength: 100 }),
  subtype: fc.constantFrom('FACTION', 'WEAPON', 'OUTFIT', 'PSYCH', 'TRAIT', 'DATA', 'EYES', 'HAIR'),
  selected: fc.option(fc.boolean(), { nil: undefined }),
});

/**
 * 生成有效提取数据的 Arbitrary
 */
const validExtractedDataArb: fc.Arbitrary<IExtractedData> = fc.record({
  name: fc.string({ minLength: 1, maxLength: 50 }),
  attributes: fc.array(validAttributeArb, { minLength: 0, maxLength: 20 }),
});

/**
 * 生成有效配置的 Arbitrary
 * 注意: 使用 noNaN 确保不生成 NaN 值
 */
const validConfigArb: fc.Arbitrary<IGraphGeneratorConfig> = fc.record({
  centerX: fc.integer({ min: 0, max: 2000 }),
  centerY: fc.integer({ min: 0, max: 2000 }),
  childSpacing: fc.integer({ min: 10, max: 100 }),
  angleRange: fc.tuple(
    fc.double({ min: -Math.PI, max: 0, noNaN: true }),
    fc.double({ min: 0, max: Math.PI, noNaN: true })
  ) as fc.Arbitrary<[number, number]>,
});

// ============================================================================
// Property 8: Node Generation Validation
// Feature: ai-assistant-refactor, Property 8: Node Generation Validation
// Validates: Requirements 6.2, 6.3
// ============================================================================

describe('Property 8: Node Generation Validation', () => {
  /**
   * Property 8.1: 生成的节点符合 NodeData 类型
   * *For any* extracted data passed to Graph_Generator, the generated nodes 
   * should conform to the NodeData type
   */
  it('should generate nodes conforming to NodeData type', () => {
    fc.assert(
      fc.property(
        validExtractedDataArb,
        validConfigArb,
        (data, config) => {
          const result = generateGraph(data, config);
          
          // 验证根节点
          expect(validateGeneratedNode(result.rootNode)).toBe(true);
          
          // 验证所有子节点
          for (const childNode of result.childNodes) {
            expect(validateGeneratedNode(childNode)).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 8.2: 生成的节点不包含样式信息
   * *For any* extracted data, generated nodes should contain no style-related 
   * properties (colors, fonts, etc.)
   */
  it('should generate nodes without style-related properties', () => {
    const forbiddenStyleProps = [
      'color', 'backgroundColor', 'borderColor', 'fontColor',
      'fontSize', 'fontFamily', 'fontWeight', 'fontStyle',
      'borderWidth', 'borderStyle', 'borderRadius',
      'shadow', 'opacity', 'gradient',
    ];

    fc.assert(
      fc.property(
        validExtractedDataArb,
        (data) => {
          const result = generateGraph(data);
          
          // 检查根节点
          for (const prop of forbiddenStyleProps) {
            expect(result.rootNode).not.toHaveProperty(prop);
          }
          
          // 检查所有子节点
          for (const childNode of result.childNodes) {
            for (const prop of forbiddenStyleProps) {
              expect(childNode).not.toHaveProperty(prop);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 8.3: 节点数量正确
   * *For any* extracted data with N selected attributes, 
   * should generate 1 root + N child nodes
   */
  it('should generate correct number of nodes', () => {
    fc.assert(
      fc.property(
        validExtractedDataArb,
        (data) => {
          const result = generateGraph(data);
          
          // 计算选中的属性数量
          const selectedCount = data.attributes.filter(
            attr => attr.selected === undefined || attr.selected === true
          ).length;
          
          // 验证节点数量
          expect(result.childNodes.length).toBe(selectedCount);
          
          // 验证连线数量 (每个子节点一条连线)
          expect(result.cables.length).toBe(selectedCount);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 8.4: 节点 ID 唯一性
   * *For any* generated graph, all node IDs should be unique
   */
  it('should generate unique node IDs', () => {
    fc.assert(
      fc.property(
        validExtractedDataArb,
        (data) => {
          const result = generateGraph(data);
          
          // 收集所有 ID
          const allIds = [result.rootNode.id, ...result.childNodes.map(n => n.id)];
          
          // 验证唯一性
          const uniqueIds = new Set(allIds);
          expect(uniqueIds.size).toBe(allIds.length);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 8.5: 子节点正确引用父节点
   * *For any* generated graph, all child nodes should reference the root node as parent
   */
  it('should correctly set parent references', () => {
    fc.assert(
      fc.property(
        validExtractedDataArb,
        (data) => {
          const result = generateGraph(data);
          
          // 所有子节点的 parentId 应该等于根节点 ID
          for (const childNode of result.childNodes) {
            expect(childNode.parentId).toBe(result.rootNode.id);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 8.6: 连线正确连接节点
   * *For any* generated graph, cables should correctly connect root to children
   */
  it('should generate correct cables', () => {
    fc.assert(
      fc.property(
        validExtractedDataArb,
        (data) => {
          const result = generateGraph(data);
          
          // 每条连线的 from 应该是根节点 ID
          for (const cable of result.cables) {
            expect(cable.from).toBe(result.rootNode.id);
          }
          
          // 每条连线的 to 应该是某个子节点的 ID
          const childIds = new Set(result.childNodes.map(n => n.id));
          for (const cable of result.cables) {
            expect(childIds.has(cable.to)).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 8.7: 节点位置有限
   * *For any* generated graph, all node positions should be finite numbers
   */
  it('should generate finite node positions', () => {
    fc.assert(
      fc.property(
        validExtractedDataArb,
        validConfigArb,
        (data, config) => {
          const result = generateGraph(data, config);
          
          // 验证根节点位置
          expect(Number.isFinite(result.rootNode.x)).toBe(true);
          expect(Number.isFinite(result.rootNode.y)).toBe(true);
          
          // 验证子节点位置
          for (const childNode of result.childNodes) {
            expect(Number.isFinite(childNode.x)).toBe(true);
            expect(Number.isFinite(childNode.y)).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 8.8: 根节点类型正确
   * *For any* generated graph, root node should have type 'root'
   */
  it('should set correct node types', () => {
    fc.assert(
      fc.property(
        validExtractedDataArb,
        (data) => {
          const result = generateGraph(data);
          
          // 根节点类型
          expect(result.rootNode.type).toBe('root');
          
          // 子节点类型
          for (const childNode of result.childNodes) {
            expect(childNode.type).toBe('normal');
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ============================================================================
// 数据验证测试
// ============================================================================

describe('Data Validation', () => {
  /**
   * 有效属性应该通过验证
   */
  it('should validate valid attributes', () => {
    fc.assert(
      fc.property(validAttributeArb, (attr) => {
        expect(validateAttribute(attr)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  /**
   * 有效提取数据应该通过验证
   */
  it('should validate valid extracted data', () => {
    fc.assert(
      fc.property(validExtractedDataArb, (data) => {
        expect(validateExtractedData(data)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  /**
   * 无效数据应该被拒绝
   */
  it('should reject invalid data', () => {
    const invalidCases = [
      null,
      undefined,
      'string',
      123,
      { name: 123, attributes: [] }, // 无效 name 类型
      { name: 'test', attributes: 'invalid' }, // 无效 attributes 类型
      { name: 'test', attributes: [{ text: 123, subtype: 'FACTION' }] }, // 无效属性
    ];

    for (const invalid of invalidCases) {
      expect(validateExtractedData(invalid)).toBe(false);
    }
  });
});

// ============================================================================
// 布局计算测试
// ============================================================================

describe('Layout Calculation', () => {
  /**
   * 单个子节点应该在中心右侧
   */
  it('should position single child to the right of center', () => {
    const config = DEFAULT_GRAPH_CONFIG;
    const position = calculateChildPosition(0, 1, config);
    
    expect(position.x).toBeGreaterThan(config.centerX);
    expect(position.y).toBe(config.centerY);
  });

  /**
   * 多个子节点应该垂直分布
   */
  it('should distribute multiple children vertically', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 20 }),
        (count) => {
          const config = DEFAULT_GRAPH_CONFIG;
          const positions = Array.from({ length: count }, (_, i) => 
            calculateChildPosition(i, count, config)
          );
          
          // 所有位置应该在根节点右侧
          for (const pos of positions) {
            expect(pos.x).toBeGreaterThan(config.centerX);
          }
          
          // 位置应该是有限数
          for (const pos of positions) {
            expect(Number.isFinite(pos.x)).toBe(true);
            expect(Number.isFinite(pos.y)).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ============================================================================
// ID 生成器测试
// ============================================================================

describe('ID Generator', () => {
  /**
   * ID 生成器应该生成递增的唯一 ID
   */
  it('should generate incrementing unique IDs', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }),
        fc.integer({ min: 1, max: 100 }),
        (startId, count) => {
          const generator = createIdGenerator(startId);
          const ids: number[] = [];
          
          for (let i = 0; i < count; i++) {
            ids.push(generator());
          }
          
          // 验证递增
          for (let i = 1; i < ids.length; i++) {
            expect(ids[i]).toBe(ids[i - 1] + 1);
          }
          
          // 验证起始值
          expect(ids[0]).toBe(startId);
          
          // 验证唯一性
          const uniqueIds = new Set(ids);
          expect(uniqueIds.size).toBe(ids.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});
