
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppProvider';
import { ChevronRight, Tag } from 'lucide-react';
import { getUIRegistry } from '../utils/extensions/uiRegistry';
import { IMenuItem, MenuLocation } from '../types/extension';

interface ContextMenuProps {
    x: number;
    y: number;
    targetId: number | null;
    targetSubtype?: string; // 当前节点的 subtype
    cableIndex?: number;
    onClose: () => void;
    onAction: (action: string, payload?: any) => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({ x, y, targetId, targetSubtype, cableIndex, onClose, onAction }) => {
    const { t, tags, config } = useApp();
    const menuRef = useRef<HTMLDivElement>(null);
    const [showTagSubmenu, setShowTagSubmenu] = useState(false);
    const [submenuPosition, setSubmenuPosition] = useState<'right' | 'left'>('right');
    const [extensionMenuItems, setExtensionMenuItems] = useState<Record<MenuLocation, IMenuItem[]>>({
        'context.node': [],
        'context.cable': [],
        'context.canvas': [],
        'context.selection': [],
        'sidebar.header': [],
    });
    
    // 获取扩展注册的菜单项
    useEffect(() => {
        const uiRegistry = getUIRegistry();
        
        const updateMenuItems = () => {
            setExtensionMenuItems({
                'context.node': uiRegistry.getMenuItems('context.node'),
                'context.cable': uiRegistry.getMenuItems('context.cable'),
                'context.canvas': uiRegistry.getMenuItems('context.canvas'),
                'context.selection': uiRegistry.getMenuItems('context.selection'),
                'sidebar.header': uiRegistry.getMenuItems('sidebar.header'),
            });
        };
        
        updateMenuItems();
        const disposable = uiRegistry.onChange(updateMenuItems);
        return () => disposable.dispose();
    }, []);
    
    // Initial state hidden to measure dimensions first
    const [style, setStyle] = useState<React.CSSProperties>({ 
        top: y, 
        left: x, 
        opacity: 0,
        pointerEvents: 'none',
        position: 'fixed',
        zIndex: 9999
    });

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [onClose]);

    // Intelligent Positioning Logic (Flip Detection)
    useLayoutEffect(() => {
        if (!menuRef.current) return;
        
        const rect = menuRef.current.getBoundingClientRect();
        const { innerWidth: vw, innerHeight: vh } = window;
        const PADDING = 15; // Gap from screen edge
        
        // Default: Open downwards and rightwards
        let newTop = y;
        let newLeft = x;
        let originY = 'top';
        let originX = 'left';

        // Check Bottom Overflow
        if (y + rect.height + PADDING > vh) {
            newTop = y - rect.height; // Flip Up
            originY = 'bottom';
        }

        // Check Right Overflow
        if (x + rect.width + PADDING > vw) {
            newLeft = x - rect.width; // Flip Left
            originX = 'right';
        }
        
        // 决定子菜单方向
        const submenuWidth = 160; // 子菜单预估宽度
        if (x + rect.width + submenuWidth + PADDING > vw) {
            setSubmenuPosition('left');
        } else {
            setSubmenuPosition('right');
        }

        // Final Safety Clamping (Prevent off-screen if item is huge)
        if (newTop < PADDING) newTop = PADDING;
        if (newLeft < PADDING) newLeft = PADDING;
        if (newTop + rect.height > vh) newTop = vh - rect.height - PADDING;

        // Apply final calculated position
        setStyle({
            top: newTop,
            left: newLeft,
            transformOrigin: `${originY} ${originX}`,
            opacity: 1,
            pointerEvents: 'auto',
            position: 'fixed',
            zIndex: 9999
        });
    }, [x, y, targetId, cableIndex]); // Rerun if content changes

    const handleItemClick = (action: string, payload: any = {}) => {
        onAction(action, { targetId, x, y, ...payload });
        onClose();
    };

    // 执行扩展命令
    const executeExtensionCommand = async (commandId: string) => {
        try {
            const uiRegistry = getUIRegistry();
            await uiRegistry.executeCommand(commandId);
            onClose();
        } catch (error) {
            console.error('[ContextMenu] Failed to execute command:', commandId, error);
        }
    };

    // 获取菜单项标题
    const getMenuItemTitle = (item: IMenuItem): string => {
        if (typeof item.title === 'string') return item.title;
        return item.title[config.lang] || item.title.en || item.id;
    };

    // The presets requested by user
    const PRESETS = tags ? Object.keys(tags) : [];
    
    // 过滤掉系统标签（FOLDER, TAPE）用于更改标签
    const CHANGEABLE_TAGS = PRESETS.filter(tag => !['FOLDER', 'TAPE'].includes(tag));

    return (
        <div 
            className="context-menu" 
            style={style} 
            ref={menuRef}
            onMouseDown={(e) => e.stopPropagation()}
        >
            {targetId ? (
                // Node Menu
                <>
                    <div className="context-item" onClick={() => handleItemClick('CONNECT')}>
                        {t('tool_pencil')}
                    </div>
                    <div className="context-divider"></div>
                    
                    {/* 更改标签 - 带子菜单 */}
                    <div 
                        className="context-item context-item-submenu"
                        onMouseEnter={() => setShowTagSubmenu(true)}
                        onMouseLeave={() => setShowTagSubmenu(false)}
                    >
                        <span className="context-item-label">
                            <Tag size={14} />
                            {t('ctx_change_tag') || '更改标签'}
                        </span>
                        <ChevronRight size={14} className="context-item-arrow" />
                        
                        {/* 标签子菜单 */}
                        {showTagSubmenu && (
                            <div className={`context-submenu ${submenuPosition === 'left' ? 'submenu-left' : 'submenu-right'}`}>
                                {CHANGEABLE_TAGS.map(tagKey => (
                                    <div 
                                        key={tagKey}
                                        className={`context-item ${targetSubtype === tagKey ? 'context-item-active' : ''}`}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleItemClick('CHANGE_TAG', { newSubtype: tagKey });
                                        }}
                                    >
                                        <span className="context-tag-key">{tagKey}</span>
                                        <span className="context-tag-label">{tags[tagKey]}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                    
                    {/* 扩展菜单项 - 节点 */}
                    {extensionMenuItems['context.node'].length > 0 && (
                        <>
                            <div className="context-divider"></div>
                            {extensionMenuItems['context.node'].map(item => (
                                <div 
                                    key={item.id} 
                                    className="context-item"
                                    onClick={() => executeExtensionCommand(item.command)}
                                >
                                    {getMenuItemTitle(item)}
                                </div>
                            ))}
                        </>
                    )}
                    
                    <div className="context-divider"></div>
                    <div className="context-item" onClick={() => handleItemClick('DELETE_NODE')}>
                        {t('ctx_destroy')}
                    </div>
                    <div className="context-item" onClick={() => handleItemClick('TOGGLE_MINI')}>
                        {t('ctx_minimize')}
                    </div>
                </>
            ) : cableIndex !== undefined ? (
                // Cable Menu
                <>
                     <div className="context-item" onClick={() => handleItemClick('RENAME_CABLE')}>
                        {t('ctx_edit_proto')}
                    </div>
                    
                    {/* 扩展菜单项 - 连线 */}
                    {extensionMenuItems['context.cable'].length > 0 && (
                        <>
                            <div className="context-divider"></div>
                            {extensionMenuItems['context.cable'].map(item => (
                                <div 
                                    key={item.id} 
                                    className="context-item"
                                    onClick={() => executeExtensionCommand(item.command)}
                                >
                                    {getMenuItemTitle(item)}
                                </div>
                            ))}
                        </>
                    )}
                    
                    <div className="context-divider"></div>
                    <div className="context-item" onClick={() => handleItemClick('DELETE_CABLE')}>
                        {t('tool_eraser')}
                    </div>
                </>
            ) : (
                // Background Menu
                <>
                    {/* Render Presets */}
                    {PRESETS.map(type => (
                        <div key={type} className="context-item" onClick={() => handleItemClick('ADD_NODE_PRESET', { subtype: type })}>
                            <span style={{fontWeight: 800}}>+ {type}</span>
                            <span style={{opacity: 0.5, fontFamily: 'var(--font-ui)', fontWeight: 500}}>
                                {tags[type]}
                            </span>
                        </div>
                    ))}
                    
                    <div className="context-divider"></div>
                    
                    {/* System Types */}
                    <div className="context-item" onClick={() => handleItemClick('ADD_NODE_IMAGE')}>
                        {t('ctx_add_img')}
                    </div>
                    <div className="context-item" onClick={() => handleItemClick('ADD_FOLDER')}>
                        {t('ctx_add_folder')}
                    </div>
                    
                    {/* 扩展菜单项 - 画布 */}
                    {extensionMenuItems['context.canvas'].length > 0 && (
                        <>
                            <div className="context-divider"></div>
                            {extensionMenuItems['context.canvas'].map(item => (
                                <div 
                                    key={item.id} 
                                    className="context-item"
                                    onClick={() => executeExtensionCommand(item.command)}
                                >
                                    {getMenuItemTitle(item)}
                                </div>
                            ))}
                        </>
                    )}
                    
                    <div className="context-divider"></div>
                    <div className="context-item" onClick={() => handleItemClick('RESET_VIEW')}>
                        {t('menu_reset_view')}
                    </div>
                </>
            )}
        </div>
    );
};
