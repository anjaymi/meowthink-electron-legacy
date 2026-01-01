/**
 * 快捷键设置面板
 * 显示和自定义快捷键配置
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, Variants, useReducedMotion } from 'framer-motion';
import { RotateCcw, X, Keyboard } from 'lucide-react';
import { ANIMATION_CONFIG, buttonVariants } from '../../constants/animations';

// ============================================================================
// 类型定义
// ============================================================================

interface ShortcutConfig {
  id: string;
  keys: string;
  command: string;
  enabled: boolean;
}

interface KeyboardShortcutsTabProps {
  lang: 'en' | 'zh';
}

// ============================================================================
// 默认快捷键（与扩展保持同步）
// ============================================================================

const DEFAULT_SHORTCUTS: ShortcutConfig[] = [
  { id: 'createNode', keys: 'Shift+A', command: 'shortcuts.createNode', enabled: true },
  { id: 'deleteSelected', keys: 'X', command: 'shortcuts.deleteSelected', enabled: true },
  { id: 'copy', keys: 'Ctrl+C', command: 'shortcuts.copy', enabled: true },
  { id: 'paste', keys: 'Ctrl+V', command: 'shortcuts.paste', enabled: true },
  { id: 'undo', keys: 'Ctrl+Z', command: 'shortcuts.undo', enabled: true },
  { id: 'redo', keys: 'Ctrl+Shift+Z', command: 'shortcuts.redo', enabled: true },
  { id: 'redoAlt', keys: 'Ctrl+Y', command: 'shortcuts.redo', enabled: true },
  { id: 'selectAll', keys: 'Ctrl+A', command: 'shortcuts.selectAll', enabled: true },
  { id: 'focusSelected', keys: 'F', command: 'shortcuts.focusSelected', enabled: true },
  { id: 'save', keys: 'Ctrl+S', command: 'shortcuts.save', enabled: true },
];

// ============================================================================
// 国际化
// ============================================================================

const I18N = {
  zh: {
    title: '快捷键',
    description: '自定义键盘快捷键',
    action: '操作',
    shortcut: '快捷键',
    reset: '重置',
    recording: '按下新快捷键...',
    conflict: '快捷键冲突',
    createNode: '创建节点',
    deleteSelected: '删除选中',
    copy: '复制',
    paste: '粘贴',
    undo: '撤销',
    redo: '重做',
    redoAlt: '重做 (备用)',
    selectAll: '全选',
    focusSelected: '聚焦选中',
    save: '保存',
  },
  en: {
    title: 'Shortcuts',
    description: 'Customize keyboard shortcuts',
    action: 'Action',
    shortcut: 'Shortcut',
    reset: 'Reset',
    recording: 'Press new shortcut...',
    conflict: 'Conflict',
    createNode: 'Create Node',
    deleteSelected: 'Delete Selected',
    copy: 'Copy',
    paste: 'Paste',
    undo: 'Undo',
    redo: 'Redo',
    redoAlt: 'Redo (Alt)',
    selectAll: 'Select All',
    focusSelected: 'Focus Selected',
    save: 'Save',
  },
};

// ============================================================================
// 动画 Variants
// ============================================================================

const rowVariants: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { 
    opacity: 1, 
    y: 0,
    transition: { duration: ANIMATION_CONFIG.micro.duration }
  },
};

// ============================================================================
// 组件
// ============================================================================

export const KeyboardShortcutsTab: React.FC<KeyboardShortcutsTabProps> = ({ lang }) => {
  const t = I18N[lang];
  const shouldReduceMotion = useReducedMotion();
  
  const [shortcuts, setShortcuts] = useState<ShortcutConfig[]>(DEFAULT_SHORTCUTS);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);

  // 从 localStorage 加载保存的快捷键
  useEffect(() => {
    const saved = localStorage.getItem('meowthink.keyboard-shortcuts.shortcuts');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setShortcuts(parsed);
        }
      } catch (e) {
        console.error('Failed to load shortcuts:', e);
      }
    }
  }, []);

  // 保存快捷键到 localStorage
  const saveShortcuts = useCallback((newShortcuts: ShortcutConfig[]) => {
    setShortcuts(newShortcuts);
    localStorage.setItem('meowthink.keyboard-shortcuts.shortcuts', JSON.stringify(newShortcuts));
  }, []);

  // 解析按键组合
  const parseKeyCombo = useCallback((e: KeyboardEvent): string => {
    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
    if (e.shiftKey) parts.push('Shift');
    if (e.altKey) parts.push('Alt');
    
    let key = e.key.toUpperCase();
    if (key === ' ') key = 'Space';
    if (key.length === 1) key = key.toUpperCase();
    
    if (!['CONTROL', 'SHIFT', 'ALT', 'META'].includes(key)) {
      parts.push(key);
    }
    
    return parts.join('+');
  }, []);

  // 处理快捷键录制
  useEffect(() => {
    if (!editingId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      
      // 忽略单独的修饰键
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
      
      const combo = parseKeyCombo(e);
      
      // 检查冲突
      const conflictShortcut = shortcuts.find(s => s.id !== editingId && s.keys === combo);
      if (conflictShortcut) {
        setConflict(combo);
        setTimeout(() => setConflict(null), 2000);
        return;
      }
      
      // 更新快捷键
      const newShortcuts = shortcuts.map(s => 
        s.id === editingId ? { ...s, keys: combo } : s
      );
      saveShortcuts(newShortcuts);
      setEditingId(null);
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keydown', handleEscape);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [editingId, shortcuts, parseKeyCombo, saveShortcuts]);

  // 重置为默认
  const handleReset = useCallback(() => {
    saveShortcuts([...DEFAULT_SHORTCUTS]);
  }, [saveShortcuts]);

  // 获取操作名称
  const getActionName = (id: string): string => {
    return (t as Record<string, string>)[id] || id;
  };

  const activeVariants = shouldReduceMotion ? {} : rowVariants;
  const activeButtonVariants = shouldReduceMotion ? {} : buttonVariants;

  return (
    <div className="keyboard-shortcuts-tab">
      {/* 标题 */}
      <div className="shortcuts-header">
        <Keyboard size={20} />
        <div>
          <h3>{t.title}</h3>
          <p className="shortcuts-description">{t.description}</p>
        </div>
      </div>

      {/* 快捷键列表 */}
      <div className="shortcuts-list">
        <div className="shortcuts-list-header">
          <span>{t.action}</span>
          <span>{t.shortcut}</span>
        </div>
        
        {shortcuts.map((shortcut: ShortcutConfig, index: number) => (
          <motion.div
            key={shortcut.id}
            className="shortcut-row"
            variants={activeVariants}
            initial="initial"
            animate="animate"
            style={{ animationDelay: `${index * 0.05}s` }}
          >
            <span className="shortcut-action">{getActionName(shortcut.id)}</span>
            <motion.button
              className={`shortcut-key-btn ${editingId === shortcut.id ? 'editing' : ''}`}
              onClick={() => setEditingId(shortcut.id)}
              variants={activeButtonVariants}
              initial="initial"
              whileHover="whileHover"
              whileTap="whileTap"
            >
              {editingId === shortcut.id ? (
                <span className="recording">{t.recording}</span>
              ) : (
                <kbd>{shortcut.keys}</kbd>
              )}
            </motion.button>
          </motion.div>
        ))}
      </div>

      {/* 冲突提示 */}
      {conflict && (
        <div className="shortcut-conflict">
          <X size={14} />
          <span>{t.conflict}: {conflict}</span>
        </div>
      )}

      {/* 重置按钮 */}
      <motion.button
        className="shortcuts-reset-btn"
        onClick={handleReset}
        variants={activeButtonVariants}
        initial="initial"
        whileHover="whileHover"
        whileTap="whileTap"
      >
        <RotateCcw size={14} />
        <span>{t.reset}</span>
      </motion.button>

      <style>{`
        .keyboard-shortcuts-tab {
          padding: 16px 0;
          font-family: var(--font-ui, 'Inter', -apple-system, BlinkMacSystemFont, sans-serif);
        }
        
        .shortcuts-header {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          margin-bottom: 20px;
          color: var(--ef-text-primary, #fff);
        }
        
        .shortcuts-header h3 {
          margin: 0 0 4px 0;
          font-size: 14px;
          font-weight: 600;
          letter-spacing: -0.3px;
          color: var(--ef-text-primary, #fff);
        }
        
        .shortcuts-description {
          margin: 0;
          font-size: 12px;
          color: var(--ef-text-muted, #52525B);
          line-height: 1.4;
        }
        
        .shortcuts-list {
          background: var(--ef-bg-deep, #0A0A0A);
          border: 1px solid var(--ef-border-light, #2A2A2A);
          border-radius: var(--geo-radius-md, 6px);
          overflow: hidden;
        }
        
        .shortcuts-list-header {
          display: flex;
          justify-content: space-between;
          padding: 12px 16px;
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          color: var(--ef-text-muted, #52525B);
          border-bottom: 1px solid var(--ef-border-light, #2A2A2A);
          background: rgba(255, 255, 255, 0.02);
        }
        
        .shortcut-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 14px 16px;
          border-bottom: 1px solid var(--ef-border-light, #2A2A2A);
          transition: background 0.15s ease;
        }
        
        .shortcut-row:hover {
          background: rgba(255, 255, 255, 0.02);
        }
        
        .shortcut-row:last-child {
          border-bottom: none;
        }
        
        .shortcut-action {
          font-size: 13px;
          font-weight: 500;
          color: var(--ef-text-primary, #fff);
          flex: 1;
        }
        
        .shortcut-key-btn {
          background: var(--ef-bg-panel, #141414);
          border: 1px solid var(--ef-border-heavy, #3D3D3D);
          border-radius: var(--geo-radius-sm, 4px);
          padding: 8px 14px;
          cursor: pointer;
          min-width: 110px;
          text-align: center;
          font-size: 12px;
          font-weight: 500;
          color: var(--ef-text-secondary, #A1A1AA);
          transition: all 0.15s ease;
        }
        
        .shortcut-key-btn:hover {
          border-color: var(--ef-border-heavy, #3D3D3D);
          background: rgba(255, 255, 255, 0.05);
        }
        
        .shortcut-key-btn.editing {
          border-color: var(--ef-accent-primary, #3B82F6);
          background: rgba(59, 130, 246, 0.1);
          color: var(--ef-accent-primary, #3B82F6);
        }
        
        .shortcut-key-btn kbd {
          font-family: var(--font-code, 'JetBrains Mono', monospace);
          font-size: 12px;
          font-weight: 500;
          color: inherit;
          letter-spacing: 0.3px;
        }
        
        .shortcut-key-btn .recording {
          font-size: 11px;
          font-weight: 500;
          color: var(--ef-accent-primary, #3B82F6);
          animation: pulse 1s infinite;
        }
        
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.6; }
        }
        
        .shortcut-conflict {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-top: 12px;
          padding: 10px 12px;
          background: rgba(239, 68, 68, 0.08);
          border: 1px solid rgba(239, 68, 68, 0.3);
          border-radius: var(--geo-radius-sm, 4px);
          color: #EF4444;
          font-size: 12px;
          font-weight: 500;
        }
        
        .shortcuts-reset-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-top: 16px;
          padding: 10px 16px;
          background: transparent;
          border: 1px solid var(--ef-border-light, #2A2A2A);
          border-radius: var(--geo-radius-sm, 4px);
          color: var(--ef-text-secondary, #A1A1AA);
          font-size: 12px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        
        .shortcuts-reset-btn:hover {
          color: var(--ef-text-primary, #fff);
          border-color: var(--ef-border-heavy, #3D3D3D);
          background: rgba(255, 255, 255, 0.03);
        }
      `}</style>
    </div>
  );
};

export default KeyboardShortcutsTab;
