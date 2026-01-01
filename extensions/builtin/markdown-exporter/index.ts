/**
 * Markdown Document Exporter - Markdown 文档导出器
 * 将角色/场景数据导出为结构化的 Markdown 文档
 */

import { IExtensionContext, IExtensionAPI, IExtensionModule } from '../../../types/extension';
import { NodeData, CableData } from '../../../types';

// ============================================================================
// 类型定义
// ============================================================================

interface CharacterData {
  name: string;
  attributes: Record<string, string[]>;
  connections: Array<{ target: string; label?: string }>;
}

interface ExportOptions {
  includeConnections: boolean;
  includeTimestamp: boolean;
  template: 'character' | 'scene' | 'worldbook';
}

// ============================================================================
// 标签翻译映射
// ============================================================================

const TAG_TRANSLATIONS: Record<string, { en: string; zh: string }> = {
  // 角色相关
  'NAME': { en: 'Name', zh: '名称' },
  'AGE': { en: 'Age', zh: '年龄' },
  'GENDER': { en: 'Gender', zh: '性别' },
  'FACTION': { en: 'Faction', zh: '阵营' },
  'WEAPON': { en: 'Weapon', zh: '武器' },
  'OUTFIT': { en: 'Outfit', zh: '服装' },
  'PSYCH': { en: 'Psychology', zh: '心理' },
  'TRAIT': { en: 'Trait', zh: '特征' },
  'EYES': { en: 'Eyes', zh: '眼睛' },
  'HAIR': { en: 'Hair', zh: '发型' },
  'EAR': { en: 'Ears', zh: '耳朵' },
  'SKILL': { en: 'Skill', zh: '技能' },
  'BACKGROUND': { en: 'Background', zh: '背景' },
  'PERSONALITY': { en: 'Personality', zh: '性格' },
  'DATA': { en: 'Data', zh: '数据' },
  // 场景相关
  'ANGLE': { en: 'Camera Angle', zh: '镜头角度' },
  'PERSPECTIVE': { en: 'Perspective', zh: '视角' },
  'SHOT': { en: 'Shot Type', zh: '镜头类型' },
  'COMPOSITION': { en: 'Composition', zh: '构图' },
  'LENS': { en: 'Lens', zh: '镜头' },
  'ENVIRONMENT': { en: 'Environment', zh: '环境' },
  'LIGHTING': { en: 'Lighting', zh: '光照' },
  'MOOD': { en: 'Mood', zh: '氛围' },
  'WEATHER': { en: 'Weather', zh: '天气' },
  'TIME': { en: 'Time', zh: '时间' },
  'STYLE': { en: 'Style', zh: '风格' },
  'LOCATION': { en: 'Location', zh: '地点' },
  'ATMOSPHERE': { en: 'Atmosphere', zh: '气氛' },
};

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 获取标签的本地化名称
 */
function getTagLabel(tag: string, locale: string): string {
  const translation = TAG_TRANSLATIONS[tag.toUpperCase()];
  if (translation) {
    return locale === 'zh' ? translation.zh : translation.en;
  }
  return tag;
}

/**
 * 从节点数据中提取角色/场景信息
 */
function extractCharacterData(
  rootNode: NodeData,
  nodes: NodeData[],
  cables: CableData[]
): CharacterData {
  const attributes: Record<string, string[]> = {};
  const connections: Array<{ target: string; label?: string }> = [];

  // 找到与根节点直接连接的所有节点
  const connectedIds = cables
    .filter(c => c.from === rootNode.id || c.to === rootNode.id)
    .map(c => c.from === rootNode.id ? c.to : c.from);

  const connectedNodes = nodes.filter(n => connectedIds.includes(n.id));

  // 按标签分组
  connectedNodes.forEach(node => {
    if (node.type === 'normal' && node.text) {
      const tag = (node.subtype || 'DATA').toUpperCase();
      if (!attributes[tag]) {
        attributes[tag] = [];
      }
      attributes[tag].push(node.text);
    }
  });

  // 找到与其他根节点的连接（关系）
  const otherRoots = nodes.filter(n => n.type === 'root' && n.id !== rootNode.id);
  otherRoots.forEach(otherRoot => {
    const hasConnection = cables.some(
      c => (c.from === rootNode.id && c.to === otherRoot.id) ||
           (c.to === rootNode.id && c.from === otherRoot.id)
    );
    if (hasConnection) {
      const cable = cables.find(
        c => (c.from === rootNode.id && c.to === otherRoot.id) ||
             (c.to === rootNode.id && c.from === otherRoot.id)
      );
      connections.push({
        target: otherRoot.text || 'Unknown',
        label: cable?.label,
      });
    }
  });

  return {
    name: rootNode.text || 'Untitled',
    attributes,
    connections,
  };
}

/**
 * 生成角色设定书 Markdown
 */
function generateCharacterSheet(
  data: CharacterData,
  locale: string,
  options: ExportOptions
): string {
  const lines: string[] = [];
  const isZh = locale === 'zh';

  // 标题
  lines.push(`# ${data.name}`);
  lines.push('');

  if (options.includeTimestamp) {
    lines.push(`> ${isZh ? '导出时间' : 'Exported'}: ${new Date().toLocaleString()}`);
    lines.push('');
  }

  // 属性分组
  const tagOrder = ['NAME', 'AGE', 'GENDER', 'FACTION', 'PERSONALITY', 'TRAIT', 'PSYCH', 
                    'WEAPON', 'OUTFIT', 'EYES', 'HAIR', 'EAR', 'SKILL', 'BACKGROUND', 'DATA'];
  
  const sortedTags = Object.keys(data.attributes).sort((a, b) => {
    const indexA = tagOrder.indexOf(a);
    const indexB = tagOrder.indexOf(b);
    if (indexA === -1 && indexB === -1) return a.localeCompare(b);
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    return indexA - indexB;
  });

  if (sortedTags.length > 0) {
    lines.push(`## ${isZh ? '基本信息' : 'Basic Information'}`);
    lines.push('');

    sortedTags.forEach(tag => {
      const values = data.attributes[tag];
      const label = getTagLabel(tag, locale);
      
      if (values.length === 1) {
        lines.push(`**${label}**: ${values[0]}`);
      } else {
        lines.push(`**${label}**:`);
        values.forEach(v => lines.push(`- ${v}`));
      }
      lines.push('');
    });
  }

  // 关系
  if (options.includeConnections && data.connections.length > 0) {
    lines.push(`## ${isZh ? '人物关系' : 'Relationships'}`);
    lines.push('');
    
    data.connections.forEach(conn => {
      const relation = conn.label ? ` (${conn.label})` : '';
      lines.push(`- ${conn.target}${relation}`);
    });
    lines.push('');
  }

  // 页脚
  lines.push('---');
  lines.push(`*${isZh ? '由 MeowThink 脑图生成' : 'Generated by MeowThink Mind Map'}*`);

  return lines.join('\n');
}

/**
 * 生成场景文档 Markdown
 */
function generateSceneDocument(
  data: CharacterData,
  locale: string,
  options: ExportOptions
): string {
  const lines: string[] = [];
  const isZh = locale === 'zh';

  // 标题
  lines.push(`# 🎬 ${data.name}`);
  lines.push('');

  if (options.includeTimestamp) {
    lines.push(`> ${isZh ? '导出时间' : 'Exported'}: ${new Date().toLocaleString()}`);
    lines.push('');
  }

  // 场景标签顺序
  const sceneTagOrder = ['LOCATION', 'TIME', 'WEATHER', 'ATMOSPHERE', 'MOOD', 
                         'ANGLE', 'SHOT', 'COMPOSITION', 'LENS', 'LIGHTING', 
                         'ENVIRONMENT', 'STYLE', 'DATA'];

  const sortedTags = Object.keys(data.attributes).sort((a, b) => {
    const indexA = sceneTagOrder.indexOf(a);
    const indexB = sceneTagOrder.indexOf(b);
    if (indexA === -1 && indexB === -1) return a.localeCompare(b);
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    return indexA - indexB;
  });

  // 场景设定
  if (sortedTags.length > 0) {
    lines.push(`## ${isZh ? '场景设定' : 'Scene Settings'}`);
    lines.push('');
    lines.push('| ' + (isZh ? '属性' : 'Property') + ' | ' + (isZh ? '描述' : 'Description') + ' |');
    lines.push('|------|------|');

    sortedTags.forEach(tag => {
      const values = data.attributes[tag];
      const label = getTagLabel(tag, locale);
      lines.push(`| ${label} | ${values.join(', ')} |`);
    });
    lines.push('');
  }

  // 页脚
  lines.push('---');
  lines.push(`*${isZh ? '由 MeowThink 脑图生成' : 'Generated by MeowThink Mind Map'}*`);

  return lines.join('\n');
}

/**
 * 生成世界观设定书 Markdown
 */
function generateWorldbook(
  nodes: NodeData[],
  cables: CableData[],
  locale: string,
  options: ExportOptions
): string {
  const lines: string[] = [];
  const isZh = locale === 'zh';

  // 标题
  lines.push(`# 📖 ${isZh ? '世界观设定书' : 'Worldbook'}`);
  lines.push('');

  if (options.includeTimestamp) {
    lines.push(`> ${isZh ? '导出时间' : 'Exported'}: ${new Date().toLocaleString()}`);
    lines.push('');
  }

  // 目录
  const rootNodes = nodes.filter(n => n.type === 'root');
  
  if (rootNodes.length > 0) {
    lines.push(`## ${isZh ? '目录' : 'Table of Contents'}`);
    lines.push('');
    rootNodes.forEach((node, index) => {
      lines.push(`${index + 1}. [${node.text || 'Untitled'}](#${encodeURIComponent(node.text || 'untitled')})`);
    });
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  // 每个角色/场景的详细信息
  rootNodes.forEach(rootNode => {
    const data = extractCharacterData(rootNode, nodes, cables);
    
    lines.push(`## ${data.name}`);
    lines.push('');

    // 属性
    Object.entries(data.attributes).forEach(([tag, values]) => {
      const label = getTagLabel(tag, locale);
      if (values.length === 1) {
        lines.push(`- **${label}**: ${values[0]}`);
      } else {
        lines.push(`- **${label}**:`);
        values.forEach(v => lines.push(`  - ${v}`));
      }
    });
    lines.push('');

    // 关系
    if (options.includeConnections && data.connections.length > 0) {
      lines.push(`### ${isZh ? '关系' : 'Relations'}`);
      data.connections.forEach(conn => {
        const relation = conn.label ? ` — ${conn.label}` : '';
        lines.push(`- → ${conn.target}${relation}`);
      });
      lines.push('');
    }

    lines.push('---');
    lines.push('');
  });

  // 统计
  lines.push(`## ${isZh ? '统计' : 'Statistics'}`);
  lines.push('');
  lines.push(`- ${isZh ? '角色/场景数' : 'Characters/Scenes'}: ${rootNodes.length}`);
  lines.push(`- ${isZh ? '属性节点数' : 'Attribute Nodes'}: ${nodes.filter(n => n.type === 'normal').length}`);
  lines.push(`- ${isZh ? '连接数' : 'Connections'}: ${cables.length}`);
  lines.push('');

  // 页脚
  lines.push('---');
  lines.push(`*${isZh ? '由 MeowThink 脑图生成' : 'Generated by MeowThink Mind Map'}*`);

  return lines.join('\n');
}

/**
 * 下载文件
 */
function downloadFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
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
  const isZh = locale === 'zh';

  const defaultOptions: ExportOptions = {
    includeConnections: true,
    includeTimestamp: true,
    template: 'character',
  };

  // 注册命令：导出角色设定书
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'exportCharacterSheet',
      title: { en: 'Export Character Sheet', zh: '导出角色设定书' },
      handler: () => {
        if (!api) return;

        const nodes = api.nodes.getAll();
        const cables = api.cables.getAll();
        const rootNodes = nodes.filter(n => n.type === 'root');

        if (rootNodes.length === 0) {
          api.ui.showNotification(
            isZh ? '没有找到角色节点' : 'No character nodes found',
            'warning'
          );
          return;
        }

        // 导出第一个根节点（或选中的节点）
        const selectedNodes = api.nodes.getSelected();
        const targetRoot = selectedNodes.find(n => n.type === 'root') || rootNodes[0];
        
        const data = extractCharacterData(targetRoot, nodes, cables);
        const markdown = generateCharacterSheet(data, locale, defaultOptions);
        
        const filename = `${data.name}-character-sheet.md`;
        downloadFile(markdown, filename);

        api.ui.showNotification(
          isZh ? `已导出: ${filename}` : `Exported: ${filename}`,
          'success'
        );
      },
    })
  );

  // 注册命令：导出场景文档
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'exportSceneDocument',
      title: { en: 'Export Scene Document', zh: '导出场景文档' },
      handler: () => {
        if (!api) return;

        const nodes = api.nodes.getAll();
        const cables = api.cables.getAll();
        const rootNodes = nodes.filter(n => n.type === 'root');

        if (rootNodes.length === 0) {
          api.ui.showNotification(
            isZh ? '没有找到场景节点' : 'No scene nodes found',
            'warning'
          );
          return;
        }

        const selectedNodes = api.nodes.getSelected();
        const targetRoot = selectedNodes.find(n => n.type === 'root') || rootNodes[0];
        
        const data = extractCharacterData(targetRoot, nodes, cables);
        const markdown = generateSceneDocument(data, locale, defaultOptions);
        
        const filename = `${data.name}-scene.md`;
        downloadFile(markdown, filename);

        api.ui.showNotification(
          isZh ? `已导出: ${filename}` : `Exported: ${filename}`,
          'success'
        );
      },
    })
  );

  // 注册命令：导出世界观设定
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'exportWorldbook',
      title: { en: 'Export Worldbook', zh: '导出世界观设定' },
      handler: () => {
        if (!api) return;

        const nodes = api.nodes.getAll();
        const cables = api.cables.getAll();

        if (nodes.length === 0) {
          api.ui.showNotification(
            isZh ? '没有数据可导出' : 'No data to export',
            'warning'
          );
          return;
        }

        const markdown = generateWorldbook(nodes, cables, locale, defaultOptions);
        
        const filename = `worldbook-${Date.now()}.md`;
        downloadFile(markdown, filename);

        api.ui.showNotification(
          isZh ? `已导出: ${filename}` : `Exported: ${filename}`,
          'success'
        );
      },
    })
  );

  // 注册命令：复制为 Markdown
  context.subscriptions.push(
    api.ui.registerCommand({
      id: 'copyAsMarkdown',
      title: { en: 'Copy as Markdown', zh: '复制为 Markdown' },
      handler: async () => {
        if (!api) return;

        const nodes = api.nodes.getAll();
        const cables = api.cables.getAll();
        const selectedNodes = api.nodes.getSelected();

        let markdown: string;

        if (selectedNodes.length > 0) {
          // 导出选中的节点
          const targetRoot = selectedNodes.find(n => n.type === 'root');
          if (targetRoot) {
            const data = extractCharacterData(targetRoot, nodes, cables);
            markdown = generateCharacterSheet(data, locale, defaultOptions);
          } else {
            // 只导出选中的普通节点
            const lines = selectedNodes.map(n => `- ${n.text || 'Untitled'}`);
            markdown = lines.join('\n');
          }
        } else {
          // 导出全部
          markdown = generateWorldbook(nodes, cables, locale, defaultOptions);
        }

        await api.clipboard.writeText(markdown);

        api.ui.showNotification(
          isZh ? '已复制到剪贴板' : 'Copied to clipboard',
          'success'
        );
      },
    })
  );

  // 注册工具栏按钮
  context.subscriptions.push(
    api.ui.registerToolbarButton({
      id: 'toolbar-markdown-export',
      title: { en: 'Export Markdown', zh: '导出 Markdown' },
      icon: 'file-text',
      order: 101,
      command: 'meowthink.markdown-exporter.exportWorldbook',
    })
  );

  console.log('[MarkdownExporter] Extension activated');
};

export const deactivate: IExtensionModule['deactivate'] = () => {
  api = null;
  console.log('[MarkdownExporter] Extension deactivated');
};

export default { activate, deactivate } as IExtensionModule;
