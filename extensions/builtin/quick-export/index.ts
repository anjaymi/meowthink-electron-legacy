/**
 * Quick Export Extension - 快速导出扩展
 * 提供一键导出脑图数据的功能
 */

import { IExtensionContext, IExtensionAPI, IExtensionModule } from '../../../types/extension';
import { NodeData, CableData } from '../../../types';

// ============================================================================
// 导出工具函数
// ============================================================================

/**
 * 导出为 JSON
 */
function exportAsJSON(nodes: NodeData[], cables: CableData[]): string {
  const data = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    nodes,
    cables,
  };
  return JSON.stringify(data, null, 2);
}

/**
 * 导出为 Markdown
 */
function exportAsMarkdown(nodes: NodeData[], cables: CableData[]): string {
  const lines: string[] = [];
  
  // 标题
  lines.push('# MeowThink Export');
  lines.push('');
  lines.push(`> Exported at: ${new Date().toLocaleString()}`);
  lines.push('');

  // 找到根节点
  const rootNodes = nodes.filter(n => n.type === 'root');
  const normalNodes = nodes.filter(n => n.type !== 'root');

  // 根节点
  if (rootNodes.length > 0) {
    lines.push('## Root Nodes');
    lines.push('');
    rootNodes.forEach(node => {
      lines.push(`### ${node.text || 'Untitled'}`);
      lines.push('');
    });
  }

  // 普通节点
  if (normalNodes.length > 0) {
    lines.push('## Nodes');
    lines.push('');
    normalNodes.forEach(node => {
      const nodeText = node.text || 'Untitled';
      lines.push(`- **${nodeText}**`);
    });
    lines.push('');
  }

  // 连线
  if (cables.length > 0) {
    lines.push('## Connections');
    lines.push('');
    const nodeMap = new Map(nodes.map(n => [n.id, n]));
    cables.forEach(cable => {
      const fromNode = nodeMap.get(cable.from);
      const toNode = nodeMap.get(cable.to);
      const fromName = fromNode?.text || `Node ${cable.from}`;
      const toName = toNode?.text || `Node ${cable.to}`;
      const label = cable.label ? ` (${cable.label})` : '';
      lines.push(`- ${fromName} → ${toName}${label}`);
    });
    lines.push('');
  }

  // 统计
  lines.push('---');
  lines.push('');
  lines.push(`**Statistics:** ${nodes.length} nodes, ${cables.length} connections`);

  return lines.join('\n');
}

/**
 * 下载文件
 */
function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================================
// 扩展实现
// ============================================================================

let api: IExtensionAPI | null = null;

export const activate: IExtensionModule['activate'] = (context, extensionApi) => {
  api = extensionApi;
  const locale = api.i18n.getLocale();

  // 注册命令：导出 JSON
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'exportJSON',
      title: { en: 'Export as JSON', zh: '导出为 JSON' },
      handler: () => {
        if (!api) return;
        
        const nodes = api.nodes.getAll();
        const cables = api.cables.getAll();
        const json = exportAsJSON(nodes, cables);
        
        const filename = `meowthink-export-${Date.now()}.json`;
        downloadFile(json, filename, 'application/json');
        
        api.ui.showNotification(
          locale === 'zh' ? `已导出: ${filename}` : `Exported: ${filename}`,
          'success'
        );
      },
    })
  );

  // 注册命令：导出 Markdown
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'exportMarkdown',
      title: { en: 'Export as Markdown', zh: '导出为 Markdown' },
      handler: () => {
        if (!api) return;
        
        const nodes = api.nodes.getAll();
        const cables = api.cables.getAll();
        const markdown = exportAsMarkdown(nodes, cables);
        
        const filename = `meowthink-export-${Date.now()}.md`;
        downloadFile(markdown, filename, 'text/markdown');
        
        api.ui.showNotification(
          locale === 'zh' ? `已导出: ${filename}` : `Exported: ${filename}`,
          'success'
        );
      },
    })
  );

  // 注册命令：复制为 JSON
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'copyAsJSON',
      title: { en: 'Copy as JSON', zh: '复制为 JSON' },
      handler: async () => {
        if (!api) return;
        
        const nodes = api.nodes.getAll();
        const cables = api.cables.getAll();
        const json = exportAsJSON(nodes, cables);
        
        await api.clipboard.writeText(json);
        
        api.ui.showNotification(
          locale === 'zh' ? '已复制到剪贴板' : 'Copied to clipboard',
          'success'
        );
      },
    })
  );

  // 注册工具栏按钮
  context.subscriptions.push(
    api.ui.registerToolbarButton({
      id: 'toolbar-export',
      title: { en: 'Quick Export', zh: '快速导出' },
      icon: 'download',
      order: 100,
      command: 'meowthink.quick-export.exportJSON',
    })
  );

  // 右键菜单项已移除，因为顶部工具栏已有导出功能
  // 命令仍可通过命令面板 (Ctrl+K) 访问

  console.log('[QuickExport] Extension activated');
};

export const deactivate: IExtensionModule['deactivate'] = () => {
  api = null;
  console.log('[QuickExport] Extension deactivated');
};

export default { activate, deactivate } as IExtensionModule;
