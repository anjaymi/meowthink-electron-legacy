
import React, { useEffect, useState, useMemo } from 'react';
import { useApp } from '../context/AppProvider';
import { Command } from 'cmdk';
import { 
  CommandList, CommandEmpty, CommandGroup, CommandItem, CommandSeparator, CommandShortcut 
} from './ui/command';
import { 
  Plus, Search, Palette, Save, X, Settings, Puzzle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { MODAL_ANIMATION } from '../constants/animations';
import { getUIRegistry } from '../utils/extensions/uiRegistry';
import { ICommand } from '../types/extension';

export const CommandPalette: React.FC = () => {
  const { 
    isCommandOpen, setIsCommandOpen, 
    nodes, setView, 
    config, updateConfig, saveProject, newProject,
    setIsSettingsOpen, t
  } = useApp();

  // 获取扩展注册的命令
  const [extensionCommands, setExtensionCommands] = useState<ICommand[]>([]);
  
  useEffect(() => {
    const uiRegistry = getUIRegistry();
    
    // 初始加载
    setExtensionCommands(uiRegistry.getCommands());
    
    // 监听变化
    const disposable = uiRegistry.onChange(() => {
      setExtensionCommands(uiRegistry.getCommands());
    });
    
    return () => disposable.dispose();
  }, []);

  // 按扩展分组命令
  const groupedExtensionCommands = useMemo(() => {
    const groups: Record<string, ICommand[]> = {};
    
    for (const cmd of extensionCommands) {
      // 从命令 ID 提取扩展名 (例如 'meowthink.node-search.search' -> 'node-search')
      const parts = cmd.id.split('.');
      const extensionName = parts.length >= 2 ? parts[1] : 'other';
      
      if (!groups[extensionName]) {
        groups[extensionName] = [];
      }
      groups[extensionName].push(cmd);
    }
    
    return groups;
  }, [extensionCommands]);

  // Close on Escape
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isCommandOpen) {
        setIsCommandOpen(false);
      }
    }
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [isCommandOpen, setIsCommandOpen]);

  const runCommand = React.useCallback((command: () => void) => {
    setIsCommandOpen(false);
    command();
  }, [setIsCommandOpen]);

  // 执行扩展命令
  const runExtensionCommand = React.useCallback(async (cmd: ICommand) => {
    setIsCommandOpen(false);
    try {
      await cmd.handler();
    } catch (error) {
      console.error('[CommandPalette] Extension command error:', error);
    }
  }, [setIsCommandOpen]);

  // 获取命令标题（支持多语言）
  const getCommandTitle = React.useCallback((cmd: ICommand): string => {
    if (typeof cmd.title === 'string') return cmd.title;
    return cmd.title[config.lang] || cmd.title.en || cmd.id;
  }, [config.lang]);

  const jumpToNode = (node: any) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Center view on node
    setView({
        x: w/2 - node.x, 
        y: h/2 - node.y, 
        zoom: 1 
    });
  };

  // --- THEME STYLING STRATEGY ---
  const isBlueprint = false;
  const isNintendo = false;
  
  // Background Colors
  const bgOverlay = 'rgba(0,0,0,0.6)';
  const bgPanel = 'var(--ef-bg-panel)';
  const borderColor = 'var(--ef-border-heavy)';
  const textColor = 'var(--ef-text-primary)';
  const accentColor = 'var(--ef-accent-primary)';
  const placeholderColor = 'var(--ef-text-muted)';

  return (
    <AnimatePresence>
      {isCommandOpen && (
        <div style={{
            position: 'fixed', inset: 0, zIndex: config.theme === '1999' ? 20002 : 9999, display: 'flex', 
            alignItems: 'flex-start', justifyContent: 'center', paddingTop: '15vh'
        }}>
          {/* Backdrop */}
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ position: 'fixed', inset: 0, background: bgOverlay, backdropFilter: 'blur(4px)' }}
            onClick={() => setIsCommandOpen(false)}
          />
          
          {/* Main Box */}
          <motion.div 
            initial={{ scale: 0.95, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 10 }}
            transition={{ type: MODAL_ANIMATION.type, duration: MODAL_ANIMATION.duration * 0.75 }}
            style={{
                position: 'relative', width: '100%', maxWidth: '600px',
                background: bgPanel, 
                border: `2px solid ${borderColor}`,
                borderRadius: isBlueprint ? 0 : 12,
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
                overflow: 'hidden',
                color: textColor,
                display: 'flex', flexDirection: 'column'
            }}
          >
            {/* 
               Directly using Command Primitive here to control the Input styling completely 
               and avoid the double-icon issue from the UI wrapper.
            */}
            <Command className="flex-1 overflow-hidden bg-transparent" label="Command Menu">
              
              {/* Custom Header Row */}
              <div style={{
                  display: 'flex', alignItems: 'center', padding: '16px', 
                  borderBottom: `1px solid ${isBlueprint ? '#333' : 'var(--ef-border-light)'}`
              }}>
                 <Search size={18} style={{ opacity: 0.5, marginRight: 12, flexShrink: 0 }} />
                 
                 <Command.Input 
                    placeholder={t('cmd_placeholder')}
                    autoFocus
                    style={{ 
                        flex: 1,
                        fontSize: '16px', 
                        fontFamily: 'var(--font-ui)', 
                        fontWeight: 500,
                        color: textColor, 
                        border: 'none', 
                        outline: 'none',
                        background: 'transparent',
                        padding: 0,
                        margin: 0,
                        height: '24px',
                        boxShadow: 'none' // Force remove any shadows
                    }}
                    className="cmdk-input-reset" // Hook for CSS reset if inline fails
                 />
                 
                 <div 
                    onClick={() => setIsCommandOpen(false)} 
                    style={{cursor: 'pointer', opacity: 0.5, marginLeft: 12, flexShrink: 0}}
                    title="Close"
                 >
                     <X size={18} />
                 </div>
              </div>
              
              <CommandList style={{ maxHeight: '400px', overflowY: 'auto', padding: '8px' }}>
                <CommandEmpty style={{ padding: '30px', textAlign: 'center', opacity: 0.5, fontSize: '12px' }}>
                    {t('cmd_no_results')}
                </CommandEmpty>
                
                {/* --- NAVIGATION: NODES --- */}
                <CommandGroup heading={t('cmd_group_nodes')} className="mb-2">
                    {nodes.map(node => (
                        <CommandItem 
                            key={`node-${node.id}`} 
                            value={`node:${node.text || 'Untitled'} ${node.subtype || ''}`} 
                            onSelect={() => runCommand(() => jumpToNode(node))}
                            className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-2 text-sm outline-none data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground"
                            style={{ borderRadius: isBlueprint ? 0 : 4 }}
                        >
                            <div style={{width: 6, height: 6, borderRadius: '50%', background: accentColor, marginRight: 10, opacity: 0.7}}></div>
                            <span style={{flex: 1, fontWeight: 600}}>{node.text || "Untitled Node"}</span>
                            <span style={{opacity: 0.5, fontSize: '10px', fontFamily: 'var(--font-code)'}}>{node.subtype || 'DATA'}</span>
                        </CommandItem>
                    ))}
                </CommandGroup>

                <CommandSeparator style={{ height: 1, background: isBlueprint ? '#333' : '#eee', margin: '4px 0' }} />

                {/* --- SYSTEM ACTIONS --- */}
                <CommandGroup heading={t('cmd_group_system')}>
                  <CommandItem value="new tape" onSelect={() => runCommand(() => newProject())} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Plus size={14} /> <span>{t('cmd_new_tape')}</span> <CommandShortcut>⌘N</CommandShortcut>
                  </CommandItem>
                  <CommandItem value="save" onSelect={() => runCommand(() => saveProject())} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Save size={14} /> <span>{t('cmd_manual_save')}</span> <CommandShortcut>⌘S</CommandShortcut>
                  </CommandItem>
                  <CommandItem value="settings" onSelect={() => runCommand(() => setIsSettingsOpen(true))} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Settings size={14} /> <span>{t('cmd_settings')}</span>
                  </CommandItem>
                </CommandGroup>

                <CommandSeparator style={{ height: 1, background: isBlueprint ? '#333' : '#eee', margin: '4px 0' }} />

                {/* --- THEMES --- */}
                <CommandGroup heading={t('cmd_group_themes')}>
                  <CommandItem value="theme archive" onSelect={() => runCommand(() => updateConfig({ theme: 'archive' }))} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Palette size={14} /> <span>{t('cmd_theme_archive')}</span>
                  </CommandItem>
                  <CommandItem value="theme fcom" onSelect={() => runCommand(() => updateConfig({ theme: 'fcom' }))} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Palette size={14} /> <span>{t('cmd_theme_fcom')}</span>
                  </CommandItem>
                  <CommandItem value="theme lab" onSelect={() => runCommand(() => updateConfig({ theme: 'lab' }))} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Palette size={14} /> <span>{t('cmd_theme_lab')}</span>
                  </CommandItem>
                  <CommandItem value="theme zzz" onSelect={() => runCommand(() => updateConfig({ theme: 'zzz' }))} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Palette size={14} /> <span>{t('cmd_theme_zzz')}</span>
                  </CommandItem>
                  <CommandItem value="theme octopath" onSelect={() => runCommand(() => updateConfig({ theme: 'octopath' }))} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Palette size={14} /> <span>{t('cmd_theme_octopath')}</span>
                  </CommandItem>
                  <CommandItem value="theme splatoon" onSelect={() => runCommand(() => updateConfig({ theme: 'splatoon' }))} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Palette size={14} /> <span>{t('cmd_theme_splatoon')}</span>
                  </CommandItem>
                  <CommandItem value="theme arknights" onSelect={() => runCommand(() => updateConfig({ theme: 'arknights' }))} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Palette size={14} /> <span>{t('cmd_theme_arknights')}</span>
                  </CommandItem>
                  <CommandItem value="theme 1999" onSelect={() => runCommand(() => updateConfig({ theme: '1999' }))} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Palette size={14} /> <span>{t('cmd_theme_1999')}</span>
                  </CommandItem>
                  <CommandItem value="theme ds" onSelect={() => runCommand(() => updateConfig({ theme: 'ds' }))} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Palette size={14} /> <span>{t('cmd_theme_ds')}</span>
                  </CommandItem>
                  <CommandItem value="theme ios" onSelect={() => runCommand(() => updateConfig({ theme: 'ios' }))} className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent">
                    <Palette size={14} /> <span>{t('cmd_theme_ios')}</span>
                  </CommandItem>
                </CommandGroup>

                {/* --- EXTENSION COMMANDS --- */}
                {Object.keys(groupedExtensionCommands).length > 0 && (
                  <>
                    <CommandSeparator style={{ height: 1, background: isBlueprint ? '#333' : '#eee', margin: '4px 0' }} />
                    
                    {Object.entries(groupedExtensionCommands).map(([extensionName, commands]: [string, ICommand[]]) => (
                      <CommandGroup 
                        key={extensionName} 
                        heading={`${t('cmd_group_extensions') || '扩展'}: ${extensionName}`}
                      >
                        {commands.map((cmd: ICommand) => (
                          <CommandItem 
                            key={cmd.id}
                            value={`ext:${cmd.id} ${getCommandTitle(cmd)}`}
                            onSelect={() => runExtensionCommand(cmd)}
                            className="flex items-center gap-2 px-2 py-2 rounded-sm cursor-pointer data-[selected=true]:bg-accent"
                          >
                            <Puzzle size={14} style={{ opacity: 0.7 }} />
                            <span>{getCommandTitle(cmd)}</span>
                            {cmd.keybinding && <CommandShortcut>{cmd.keybinding}</CommandShortcut>}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    ))}
                  </>
                )}

              </CommandList>
            </Command>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
