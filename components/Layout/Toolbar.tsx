
import React, { useEffect, useState, useMemo } from 'react';
import { useApp } from '../../context/AppProvider';
import { Search, Eraser, FileText, Layout, Shuffle, Network, Download, Puzzle } from 'lucide-react';
import { getUIRegistry } from '../../utils/extensions/uiRegistry';
import { IToolbarButton } from '../../types/extension';

// 图标映射：扩展可以使用这些预定义图标
const iconMap: Record<string, React.ReactNode> = {
  search: <Search size={18} />,
  'file-text': <FileText size={18} />,
  layout: <Layout size={18} />,
  shuffle: <Shuffle size={18} />,
  network: <Network size={18} />,
  download: <Download size={18} />,
  puzzle: <Puzzle size={18} />,
};

export const Toolbar: React.FC = () => {
  const { activeTool, setActiveTool, config, t, setIsCommandOpen } = useApp();
  
  // 获取扩展注册的工具栏按钮
  const [extensionButtons, setExtensionButtons] = useState<IToolbarButton[]>([]);
  
  useEffect(() => {
    const uiRegistry = getUIRegistry();
    
    // 初始加载
    setExtensionButtons(uiRegistry.getToolbarButtons());
    
    // 监听变化
    const disposable = uiRegistry.onChange(() => {
      setExtensionButtons(uiRegistry.getToolbarButtons());
    });
    
    return () => disposable.dispose();
  }, []);

  // 执行扩展命令
  const executeExtensionCommand = async (commandId: string) => {
    try {
      const uiRegistry = getUIRegistry();
      await uiRegistry.executeCommand(commandId);
    } catch (error) {
      console.error('[Toolbar] Failed to execute command:', commandId, error);
    }
  };

  // 获取按钮标题（支持多语言）
  const getButtonTitle = (button: IToolbarButton): string => {
    if (typeof button.title === 'string') return button.title;
    return button.title[config.lang] || button.title.en || button.id;
  };

  // 获取按钮图标
  const getButtonIcon = (iconName: string): React.ReactNode => {
    return iconMap[iconName] || <Puzzle size={18} />;
  };

  if (!config.enableTools) return null;

  const tools = [
      { id: 'cursor', label: t('tool_cursor'), icon: <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z M13 13l6 6"/> },
      { id: 'pencil', label: t('tool_pencil'), icon: <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/> },
      { id: 'eraser', label: t('tool_eraser'), icon: <Eraser size={20} /> },
      { id: 'box', label: t('tool_box'), icon: <> <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/> </> },
  ];

  return (
    <div className="map-toolbar" id="map-toolbar" style={{display: 'flex'}}>
        {tools.map(tool => (
            <div 
                key={tool.id}
                className={`map-tool ${activeTool === tool.id ? 'active' : ''}`}
                onClick={() => setActiveTool(tool.id as any)}
                title={tool.label}
            >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    {tool.icon}
                </svg>
            </div>
        ))}
        {/* Divider */}
        <div style={{width: 1, background: 'var(--ef-border-light)', margin: '0 4px'}}></div>
        
        {/* Command Palette Trigger */}
        <div 
            className="map-tool" 
            onClick={() => setIsCommandOpen(true)}
            title="Search / Commands (Ctrl+K)"
        >
            <Search size={20} strokeWidth={2} />
        </div>
        
        {/* 扩展工具栏按钮 */}
        {extensionButtons.length > 0 && (
          <>
            <div style={{width: 1, background: 'var(--ef-border-light)', margin: '0 4px'}}></div>
            {extensionButtons.map(button => (
              <div
                key={button.id}
                className="map-tool"
                onClick={() => executeExtensionCommand(button.command)}
                title={getButtonTitle(button)}
              >
                {getButtonIcon(button.icon)}
              </div>
            ))}
          </>
        )}
    </div>
  );
};
