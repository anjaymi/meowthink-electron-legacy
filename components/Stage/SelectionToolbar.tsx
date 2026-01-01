
import React, { useEffect, useState } from 'react';
import { NodeData } from '../../types';
import { AlignLeft, AlignCenter, AlignRight, LayoutGrid, GitBranch, CircleDot, Grid, Minimize2, ChevronDown } from 'lucide-react';
import { getUIRegistry } from '../../utils/extensions/uiRegistry';
import { IMenuItem } from '../../types/extension';

interface SelectionToolbarProps {
    nodes: NodeData[];
    updateNodes: (updates: {id: number, data: Partial<NodeData>}[]) => void;
    view: { x: number, y: number, zoom: number };
    getNodeDims: (n: NodeData) => { w: number, h: number };
    lang?: 'zh' | 'en';
}

export const SelectionToolbar: React.FC<SelectionToolbarProps> = ({ nodes, updateNodes, view, getNodeDims, lang = 'zh' }) => {
    const selected = nodes.filter(n => n.selected);
    const [showLayoutMenu, setShowLayoutMenu] = useState(false);
    const [extensionMenuItems, setExtensionMenuItems] = useState<IMenuItem[]>([]);
    
    // 获取扩展注册的选择菜单项
    useEffect(() => {
        const uiRegistry = getUIRegistry();
        
        const updateMenuItems = () => {
            const items = uiRegistry.getMenuItems('context.selection');
            setExtensionMenuItems(items);
        };
        
        updateMenuItems();
        const disposable = uiRegistry.onChange(updateMenuItems);
        return () => disposable.dispose();
    }, []);
    
    if (selected.length < 2) return null;

    // Calculate Bounding Box
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    selected.forEach(n => {
        const { w, h } = getNodeDims(n);
        if (n.x < minX) minX = n.x;
        if (n.y < minY) minY = n.y;
        if (n.x + w > maxX) maxX = n.x + w;
        if (n.y + h > maxY) maxY = n.y + h;
    });

    // Screen Coords
    const screenL = minX * view.zoom + view.x;
    const screenT = maxY * view.zoom + view.y + 10; 
    const screenW = (maxX - minX) * view.zoom;

    const handleAlignLeft = () => {
        // Stack Vertically
        const sorted = [...selected].sort((a, b) => a.y - b.y);
        let currentY = sorted[0].y;
        
        const updates = sorted.map(n => {
            const dims = getNodeDims(n);
            const update = { id: n.id, data: { x: minX, y: currentY } };
            currentY += dims.h + 24; // Stack with gap
            return update;
        });
        updateNodes(updates);
    };

    const handleAlignRight = () => {
        // Stack Vertically
        const sorted = [...selected].sort((a, b) => a.y - b.y);
        let currentY = sorted[0].y;
        
        const updates = sorted.map(n => {
            const dims = getNodeDims(n);
            const update = { id: n.id, data: { x: maxX - dims.w, y: currentY } };
            currentY += dims.h + 24; // Stack with gap
            return update;
        });
        updateNodes(updates);
    };

    const handleAlignCenter = () => {
        const centerX = minX + (maxX - minX) / 2;
        // Stack Vertically
        const sorted = [...selected].sort((a, b) => a.y - b.y);
        let currentY = sorted[0].y;

        const updates = sorted.map(n => {
            const dims = getNodeDims(n);
            const update = { id: n.id, data: { x: centerX - dims.w / 2, y: currentY } };
            currentY += dims.h + 24; // Stack with gap
            return update;
        });
        updateNodes(updates);
    };

    const handleSmartAlign = () => {
        // Smart Grid Layout
        // Improved Sorting: Sort by center Y first to group by "visual rows" better
        const sorted = [...selected].sort((a, b) => {
            const centerAy = a.y + getNodeDims(a).h / 2;
            const centerBy = b.y + getNodeDims(b).h / 2;
            
            // Tolerance for "same row" = 50px
            if (Math.abs(centerAy - centerBy) > 50) {
                return centerAy - centerBy;
            }
            return a.x - b.x;
        });

        // Determine Columns: If 3 or fewer items, use 1 row. Else, sqrt.
        const count = sorted.length;
        const cols = count <= 3 ? count : Math.ceil(Math.sqrt(count));
        
        let currentX = minX;
        let currentY = minY;
        let maxHeightInRow = 0;
        const gap = 40; // Increased gap for safety

        const updates: {id: number, data: Partial<NodeData>}[] = [];
        
        sorted.forEach((n, i) => {
            const dims = getNodeDims(n);
            const colIndex = i % cols;
            
            if (colIndex === 0 && i !== 0) {
                // New Row
                currentX = minX;
                currentY += maxHeightInRow + gap;
                maxHeightInRow = 0;
            }
            
            updates.push({ id: n.id, data: { x: currentX, y: currentY } });
            
            // Update X for next item
            currentX += dims.w + gap;
            
            // Track max height for the current row
            if (dims.h > maxHeightInRow) {
                maxHeightInRow = dims.h;
            }
        });
        
        updateNodes(updates);
    };

    // 执行扩展命令
    const executeExtensionCommand = async (commandId: string) => {
        try {
            const uiRegistry = getUIRegistry();
            await uiRegistry.executeCommand(commandId);
            setShowLayoutMenu(false);
        } catch (error) {
            console.error('[SelectionToolbar] Failed to execute command:', commandId, error);
        }
    };

    // 获取菜单项标题
    const getMenuItemTitle = (item: IMenuItem): string => {
        if (typeof item.title === 'string') return item.title;
        return item.title[lang] || item.title.en || item.id;
    };

    // 图标映射
    const iconMap: Record<string, React.ReactNode> = {
        'git-branch': <GitBranch size={14} />,
        'circle-dot': <CircleDot size={14} />,
        'grid': <Grid size={14} />,
        'minimize-2': <Minimize2 size={14} />,
    };

    return (
        <div style={{
            position: 'fixed',
            left: screenL + screenW / 2,
            top: screenT,
            transform: 'translateX(-50%)',
            background: 'var(--ef-bg-primary)',
            border: '1px solid var(--ef-border-color)',
            borderRadius: '12px',
            padding: '6px 12px',
            display: 'flex',
            gap: '8px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
            zIndex: 10000,
            alignItems: 'center',
            backdropFilter: 'blur(10px)'
        }}
        onMouseDown={e => e.stopPropagation()} // Prevent deselection
        >
            <span style={{ fontSize: '12px', color: 'var(--ef-text-secondary)', marginRight: '4px', fontWeight: 500 }}>
                {selected.length} Selected
            </span>
            <div style={{ width: '1px', height: '16px', background: 'var(--ef-border-color)' }}></div>
            
            <button style={btnStyle} onClick={handleAlignLeft} title="Align Left">
                <AlignLeft size={16} />
            </button>
            <button style={btnStyle} onClick={handleAlignCenter} title="Align Center">
                <AlignCenter size={16} />
            </button>
            <button style={btnStyle} onClick={handleAlignRight} title="Align Right">
                <AlignRight size={16} />
            </button>
            
            <div style={{ width: '1px', height: '16px', background: 'var(--ef-border-color)' }}></div>
            
            <button style={btnStyle} onClick={handleSmartAlign} title="Smart Grid Align">
                <LayoutGrid size={16} />
                <span style={{fontSize: '11px', marginLeft: '4px'}}>Auto</span>
            </button>
            
            {/* 扩展布局菜单 */}
            {extensionMenuItems.length > 0 && (
                <div style={{ position: 'relative' }}>
                    <button 
                        style={{...btnStyle, gap: '2px'}} 
                        onClick={() => setShowLayoutMenu(!showLayoutMenu)}
                        title={lang === 'zh' ? '更多布局' : 'More Layouts'}
                    >
                        <LayoutGrid size={16} />
                        <ChevronDown size={12} />
                    </button>
                    
                    {showLayoutMenu && (
                        <div style={{
                            position: 'absolute',
                            top: '100%',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            marginTop: '8px',
                            background: 'var(--ef-bg-primary)',
                            border: '1px solid var(--ef-border-color)',
                            borderRadius: '8px',
                            padding: '4px',
                            minWidth: '140px',
                            boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
                            zIndex: 10001,
                        }}>
                            {extensionMenuItems.map(item => (
                                <button
                                    key={item.id}
                                    style={{
                                        ...menuItemStyle,
                                    }}
                                    onClick={() => executeExtensionCommand(item.command)}
                                >
                                    {item.icon && iconMap[item.icon]}
                                    <span>{getMenuItemTitle(item)}</span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

const btnStyle: React.CSSProperties = {
    background: 'transparent',
    border: 'none',
    color: 'var(--ef-text-primary)',
    padding: '6px',
    borderRadius: '6px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background 0.2s'
};

const menuItemStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    width: '100%',
    padding: '8px 12px',
    background: 'transparent',
    border: 'none',
    borderRadius: '4px',
    color: 'var(--ef-text-primary)',
    fontSize: '13px',
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'background 0.15s',
};
