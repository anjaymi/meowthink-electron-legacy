/**
 * Dependency Resolver - 依赖解析器
 * 负责扩展依赖的拓扑排序和循环依赖检测
 */

import { IExtensionManifest, ExtensionErrorCode, IExtensionError } from '../../types/extension';

// ============================================================================
// 类型定义
// ============================================================================

export interface DependencyGraph {
  nodes: Set<string>;
  edges: Map<string, Set<string>>; // extensionId -> dependencies
}

export interface ResolutionResult {
  success: boolean;
  order: string[];
  errors: DependencyError[];
}

export interface DependencyError {
  type: 'missing' | 'circular' | 'version';
  extensionId: string;
  dependencyId?: string;
  message: string;
}

// ============================================================================
// 依赖图构建
// ============================================================================

/**
 * 从扩展清单列表构建依赖图
 */
export function buildDependencyGraph(manifests: IExtensionManifest[]): DependencyGraph {
  const nodes = new Set<string>();
  const edges = new Map<string, Set<string>>();

  for (const manifest of manifests) {
    nodes.add(manifest.id);
    
    const deps = new Set<string>();
    if (manifest.dependencies) {
      for (const depId of Object.keys(manifest.dependencies)) {
        deps.add(depId);
      }
    }
    edges.set(manifest.id, deps);
  }

  return { nodes, edges };
}

// ============================================================================
// 拓扑排序
// ============================================================================

/**
 * 使用 Kahn 算法进行拓扑排序
 * 返回按依赖顺序排列的扩展 ID 列表（依赖在前，依赖者在后）
 */
export function topologicalSort(graph: DependencyGraph): ResolutionResult {
  const errors: DependencyError[] = [];
  const result: string[] = [];
  
  // 计算入度（被依赖的次数）
  const inDegree = new Map<string, number>();
  for (const node of graph.nodes) {
    inDegree.set(node, 0);
  }
  
  // 统计每个节点的入度
  for (const [node, deps] of graph.edges) {
    for (const dep of deps) {
      if (!graph.nodes.has(dep)) {
        // 依赖不存在
        errors.push({
          type: 'missing',
          extensionId: node,
          dependencyId: dep,
          message: `Missing dependency: ${dep}`,
        });
        continue;
      }
      inDegree.set(node, (inDegree.get(node) || 0) + 1);
    }
  }

  // 如果有缺失依赖，提前返回
  if (errors.length > 0) {
    return { success: false, order: [], errors };
  }

  // 找出所有入度为 0 的节点（没有依赖的扩展）
  const queue: string[] = [];
  for (const [node, degree] of inDegree) {
    if (degree === 0) {
      queue.push(node);
    }
  }

  // BFS 处理
  while (queue.length > 0) {
    const node = queue.shift()!;
    result.push(node);

    // 找出依赖此节点的所有扩展
    for (const [ext, deps] of graph.edges) {
      if (deps.has(node)) {
        const newDegree = (inDegree.get(ext) || 0) - 1;
        inDegree.set(ext, newDegree);
        if (newDegree === 0) {
          queue.push(ext);
        }
      }
    }
  }

  // 检查是否所有节点都被处理（检测循环依赖）
  if (result.length !== graph.nodes.size) {
    // 找出循环依赖的节点
    const processed = new Set(result);
    const cycleNodes = Array.from(graph.nodes).filter(n => !processed.has(n));
    
    // 尝试找出具体的循环
    const cycle = findCycle(graph, cycleNodes[0]);
    
    errors.push({
      type: 'circular',
      extensionId: cycleNodes[0],
      message: cycle 
        ? `Circular dependency detected: ${cycle.join(' -> ')}`
        : `Circular dependency involving: ${cycleNodes.join(', ')}`,
    });

    return { success: false, order: result, errors };
  }

  return { success: true, order: result, errors: [] };
}

/**
 * 使用 DFS 查找循环
 */
function findCycle(graph: DependencyGraph, startNode: string): string[] | null {
  const visited = new Set<string>();
  const path: string[] = [];
  const pathSet = new Set<string>();

  function dfs(node: string): string[] | null {
    if (pathSet.has(node)) {
      // 找到循环
      const cycleStart = path.indexOf(node);
      return [...path.slice(cycleStart), node];
    }

    if (visited.has(node)) {
      return null;
    }

    visited.add(node);
    path.push(node);
    pathSet.add(node);

    const deps = graph.edges.get(node) || new Set();
    for (const dep of deps) {
      if (graph.nodes.has(dep)) {
        const cycle = dfs(dep);
        if (cycle) return cycle;
      }
    }

    path.pop();
    pathSet.delete(node);
    return null;
  }

  return dfs(startNode);
}

// ============================================================================
// 依赖解析
// ============================================================================

/**
 * 解析单个扩展的所有依赖（包括传递依赖）
 * 返回按加载顺序排列的依赖列表
 */
export function resolveDependencies(
  extensionId: string,
  manifests: Map<string, IExtensionManifest>
): ResolutionResult {
  const visited = new Set<string>();
  const result: string[] = [];
  const errors: DependencyError[] = [];
  const visiting = new Set<string>(); // 用于检测循环

  function visit(id: string, path: string[]): boolean {
    if (visited.has(id)) {
      return true;
    }

    if (visiting.has(id)) {
      // 循环依赖
      const cycleStart = path.indexOf(id);
      const cycle = [...path.slice(cycleStart), id];
      errors.push({
        type: 'circular',
        extensionId: id,
        message: `Circular dependency: ${cycle.join(' -> ')}`,
      });
      return false;
    }

    const manifest = manifests.get(id);
    if (!manifest) {
      errors.push({
        type: 'missing',
        extensionId: path[path.length - 1] || extensionId,
        dependencyId: id,
        message: `Missing dependency: ${id}`,
      });
      return false;
    }

    visiting.add(id);
    path.push(id);

    // 先处理依赖
    if (manifest.dependencies) {
      for (const depId of Object.keys(manifest.dependencies)) {
        if (!visit(depId, path)) {
          // 继续处理其他依赖，收集所有错误
        }
      }
    }

    path.pop();
    visiting.delete(id);
    visited.add(id);
    result.push(id);

    return true;
  }

  visit(extensionId, []);

  return {
    success: errors.length === 0,
    order: result,
    errors,
  };
}

// ============================================================================
// 版本检查
// ============================================================================

/**
 * 检查版本是否满足范围要求
 * 支持的格式：
 * - "1.0.0" - 精确匹配
 * - ">=1.0.0" - 大于等于
 * - ">1.0.0" - 大于
 * - "^1.0.0" - 兼容版本（主版本相同）
 * - "~1.0.0" - 近似版本（主次版本相同）
 */
export function satisfiesVersion(version: string, range: string): boolean {
  const parseVersion = (v: string): [number, number, number] => {
    const match = v.match(/^(\d+)\.(\d+)\.(\d+)/);
    if (!match) return [0, 0, 0];
    return [parseInt(match[1], 10), parseInt(match[2], 10), parseInt(match[3], 10)];
  };

  const compareVersions = (a: [number, number, number], b: [number, number, number]): number => {
    for (let i = 0; i < 3; i++) {
      if (a[i] > b[i]) return 1;
      if (a[i] < b[i]) return -1;
    }
    return 0;
  };

  const current = parseVersion(version);
  
  // 精确匹配
  if (/^\d+\.\d+\.\d+$/.test(range)) {
    const required = parseVersion(range);
    return compareVersions(current, required) === 0;
  }

  // >=x.y.z
  if (range.startsWith('>=')) {
    const required = parseVersion(range.slice(2));
    return compareVersions(current, required) >= 0;
  }

  // >x.y.z
  if (range.startsWith('>') && !range.startsWith('>=')) {
    const required = parseVersion(range.slice(1));
    return compareVersions(current, required) > 0;
  }

  // ^x.y.z (兼容版本：主版本相同)
  if (range.startsWith('^')) {
    const required = parseVersion(range.slice(1));
    return current[0] === required[0] && compareVersions(current, required) >= 0;
  }

  // ~x.y.z (近似版本：主次版本相同)
  if (range.startsWith('~')) {
    const required = parseVersion(range.slice(1));
    return current[0] === required[0] && current[1] === required[1] && compareVersions(current, required) >= 0;
  }

  // 无法解析，默认通过
  return true;
}

/**
 * 检查扩展的所有依赖版本
 */
export function checkDependencyVersions(
  manifest: IExtensionManifest,
  installedVersions: Map<string, string>
): DependencyError[] {
  const errors: DependencyError[] = [];

  if (!manifest.dependencies) {
    return errors;
  }

  for (const [depId, versionRange] of Object.entries(manifest.dependencies)) {
    const installedVersion = installedVersions.get(depId);
    
    if (!installedVersion) {
      errors.push({
        type: 'missing',
        extensionId: manifest.id,
        dependencyId: depId,
        message: `Missing dependency: ${depId}`,
      });
      continue;
    }

    if (!satisfiesVersion(installedVersion, versionRange)) {
      errors.push({
        type: 'version',
        extensionId: manifest.id,
        dependencyId: depId,
        message: `Version mismatch for ${depId}: requires ${versionRange}, installed ${installedVersion}`,
      });
    }
  }

  return errors;
}
