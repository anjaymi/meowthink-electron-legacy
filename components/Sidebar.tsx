
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppProvider';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { 
    Server, ChevronRight, ChevronDown, Wifi, ChevronsLeft, ChevronsRight, 
    Folder, FolderOpen, Disc, HardDrive, List, Zap, Radio, Activity,
    Plus, FolderPlus, Sparkles, Database, Settings, Tv, Power, Play, Layers,
    Hexagon, Star, Printer, FileText, Bookmark, Check, Edit2, Command, MoreVertical,
    User, MapPin
} from 'lucide-react';
import { SIDEBAR_ANIMATION, LIST_ANIMATION, MICRO_ANIMATION } from '../constants/animations';
import { ModeSelector } from './ModeSelector';

// --- INTERNAL: TYPEWRITER TEXT COMPONENT (Fixed Logic) ---
const TypewriterText: React.FC<{ text: string, speed?: number }> = ({ text, speed = 30 }) => {
    const [len, setLen] = useState(0);
    
    useEffect(() => {
        setLen(0); // Reset on text change
        if (!text) return;

        const timer = setInterval(() => {
            setLen(prev => {
                if (prev < text.length) {
                    return prev + 1;
                } else {
                    clearInterval(timer);
                    return prev;
                }
            });
        }, speed);

        return () => clearInterval(timer);
    }, [text, speed]);

    return (
        <span>
            {text.slice(0, len)}
            <span className="r1999-cursor"></span>
        </span>
    );
};

// --- INTERNAL: ARKNIGHTS SCRAMBLE TEXT (Decoding Effect) ---
const ArknightsText: React.FC<{ text: string, active: boolean }> = ({ text, active }) => {
    const [display, setDisplay] = useState(text);
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_//";
    
    const scramble = useCallback(() => {
        let iter = 0;
        const interval = setInterval(() => {
            setDisplay(
                text.split("").map((letter, index) => {
                    if (index < iter) return text[index];
                    return chars[Math.floor(Math.random() * chars.length)];
                }).join("")
            );
            
            if (iter >= text.length) clearInterval(interval);
            iter += 1/2; // Speed of decoding
        }, 30);
    }, [text]);

    // Scramble on mount or when active changes to true
    useEffect(() => {
        scramble();
    }, [active, text]);

    return <span onMouseEnter={scramble}>{display}</span>;
};

const Sidebar: React.FC = () => {
  const { 
      projects, folders, curPid, viewingFolderId, switchProject, newProject, 
      saveProject, showToast, t, config, sidebarCollapsed, toggleSidebar, 
      setIsSettingsOpen, openSettingsTab, setIsDataMgrOpen, setIsAIGenOpen,
      createSidebarFolder, deleteSidebarFolder, renameSidebarFolder, toggleFolderCollapse, moveProjectToFolder,
      openFolderAll, setIsCommandOpen, setDeletePrompt, updateConfig
  } = useApp();

  // 模式切换器状态
  const [isModeModalOpen, setIsModeModalOpen] = useState(false);

  // Renaming State
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [tempName, setTempName] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  const [contextMenu, setContextMenu] = useState<{
      visible: boolean;
      x: number;
      y: number;
      type: 'folder' | 'project';
      targetId: string;
  } | null>(null);

  const sidebarVariants = {
      open: { x: 0 },
      collapsed: { x: SIDEBAR_ANIMATION.collapsedX } 
  };

  // Animation Variants for Lists - 使用配置化参数
  const listVariants = {
      hidden: { opacity: 0 },
      show: {
          opacity: 1,
          transition: {
              staggerChildren: LIST_ANIMATION.staggerChildren
          }
      }
  };

  const itemVariants = {
      hidden: { opacity: 0, x: -20 },
      show: { 
          opacity: 1, 
          x: 0,
          transition: {
              duration: LIST_ANIMATION.duration,
              ease: LIST_ANIMATION.ease
          }
      }
  };

  // Renaming Logic
  const startRenaming = (e: React.MouseEvent, id: string, currentName: string) => {
      e.stopPropagation();
      e.preventDefault(); // Prevent double click selection
      setEditingFolderId(id);
      setTempName(currentName);
  };

  const saveRename = () => {
      if (editingFolderId && tempName.trim()) {
          renameSidebarFolder(editingFolderId, tempName.trim());
      }
      setEditingFolderId(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') saveRename();
      if (e.key === 'Escape') setEditingFolderId(null);
  };

  // Focus input on mount
  useEffect(() => {
      if (editingFolderId && renameInputRef.current) {
          renameInputRef.current.focus();
          renameInputRef.current.select();
      }
  }, [editingFolderId]);


  const handleContextMenu = (e: React.MouseEvent, type: 'folder' | 'project', targetId: string) => {
      e.preventDefault(); e.stopPropagation();
      setContextMenu({ visible: true, x: e.clientX, y: e.clientY, type, targetId });
  };

  const closeMenu = () => setContextMenu(null);

  // Close menu on global click
  useEffect(() => {
      if (contextMenu?.visible) {
          const listener = () => setContextMenu(null);
          window.addEventListener('click', listener);
          // Also listen for wheel to close menu on scroll
          window.addEventListener('wheel', listener);
          return () => {
              window.removeEventListener('click', listener);
              window.removeEventListener('wheel', listener);
          }
      }
  }, [contextMenu]);

  const handleMenuAction = (action: string, payload?: any) => {
      if (!contextMenu) return;
      const { targetId, type } = contextMenu;
      
      closeMenu();

      // IMPORTANT: No more window.confirm()
      // Use the global modal prompt state
      if (action === 'DELETE') {
          let name = "";
          if (type === 'project') {
              const p = projects.find(x => x.id === targetId);
              name = p?.name || "ARCHIVE";
          } else {
              const f = folders.find(x => x.id === targetId);
              name = f?.name || "ARRAY";
          }
          setDeletePrompt({ id: targetId, type, name });
          return;
      }

      // Other actions
      if (type === 'folder') {
          if (action === 'RENAME') {
              const f = folders.find(fo => fo.id === targetId);
              if (f) {
                  setEditingFolderId(targetId);
                  setTempName(f.name);
              }
          }
      } else if (type === 'project') {
          if (action === 'MOVE') moveProjectToFolder(targetId, payload); 
      }
  };

  // --- Theme Helpers ---
  const isNintendo = false;
  const isIOS = config.theme === 'ios';
  const isZZZ = config.theme === 'zzz';
  const isArknights = config.theme === 'arknights';
  const is1999 = config.theme === '1999';
  const isOctopath = config.theme === 'octopath';
  const isDeathStranding = config.theme === 'deathstranding';
  const isSplatoon = config.theme === 'splatoon';

  const isLab = !isIOS && !isZZZ && !isArknights && !is1999 && !isOctopath && !isDeathStranding && !isSplatoon;

  const renderProjectItem = (p: any, idx: number, isNested: boolean = false, isFolderAllActive: boolean = false) => {
      const isActive = p.id === curPid;
      // In Lab theme, mass view causes all items to slide in
      const isMassInserted = isLab && isFolderAllActive;
      
      // LAB THEME: SPLIT STYLES
      if (isLab) {
          if (isNested) {
              // STYLE A: RACK MOUNT (Inside Folder)
              return (
                 <div className="lab-slot-wrapper" key={p.id}>
                     <div 
                        className={`lab-cartridge ${isActive || isMassInserted ? 'inserted' : ''}`}
                        onClick={(e) => { e.stopPropagation(); switchProject(p.id); }}
                        onContextMenu={(e) => handleContextMenu(e, 'project', p.id)}
                        title={p.name}
                     >
                         <div className="lab-deco-strip"></div>
                         <div className={`lab-tape-led ${isActive ? 'active' : ''}`}></div>
                         <span className="lab-tape-label">{p.name}</span>
                         <div className="lab-grip-lines">
                             <div className="lab-grip-line"></div>
                             <div className="lab-grip-line"></div>
                             <div className="lab-grip-line"></div>
                         </div>
                     </div>
                     {/* SOCKET LIGHT (RIGHT SIDE) */}
                     <div className="lab-slot-socket">
                        {/* If ALL is active, pulse the socket. If single is active, solid socket. */}
                        <div className={`lab-socket-light ${isActive ? 'active' : isMassInserted ? 'mass-active' : ''}`}></div>
                     </div>
                 </div>
              );
          } else {
              // STYLE B: PHYSICAL CASSETTE (Root)
              return (
                  <div 
                    key={p.id}
                    className={`lab-phys-tape ${isActive ? 'active' : ''}`}
                    onClick={(e) => { e.stopPropagation(); switchProject(p.id); }}
                    onContextMenu={(e) => handleContextMenu(e, 'project', p.id)}
                  >
                      <div className="tape-top-edge"></div>
                      <div className="tape-face">
                          <div className="tape-spine-color"></div>
                          <div className="tape-label-area">
                              <div className="tape-name-text">{t(p.name)}</div>
                              <div className="tape-sub-text">{t('sb_dat')}0{idx+1} // {t('sb_dat_min')}</div>
                          </div>
                          <div className="tape-mech-window">
                              <div className="spool left"></div>
                              <div className="spool right"></div>
                          </div>
                          {isActive && <div className="tape-activity-light"></div>}
                      </div>
                  </div>
              );
          }
      }

      // 1999 THEME: TYPEWRITER LINES (Inside Folder Only)
      if (is1999 && isNested) {
          return (
              <div 
                key={p.id}
                className={`r1999-paper-line ${isActive ? 'active' : ''}`}
                onClick={(e) => { e.stopPropagation(); switchProject(p.id); }}
                onContextMenu={(e) => handleContextMenu(e, 'project', p.id)}
              >
                  {/* Smaller number for items */}
                  <span className="r1999-line-idx">{String(idx + 1).padStart(2, '0')}.</span>
                  <span className="r1999-line-text">
                      <TypewriterText text={p.name || ''} speed={40} />
                  </span>
                  {isActive && <div className="r1999-red-stamp">{t('sb_check')}</div>}
              </div>
          );
      }

      // ZZZ THEME: CRT SCREEN ITEM (OSD Style)
      if (isZZZ) {
          if (isNested) {
              return (
                  <div 
                    key={p.id}
                    className={`zzz-screen-item ${isActive ? 'active' : ''}`}
                    onClick={(e) => { e.stopPropagation(); switchProject(p.id); }}
                    onContextMenu={(e) => handleContextMenu(e, 'project', p.id)}
                  >
                      {/* Only show number if not active, or just keep it simple */}
                      <span className="zzz-ch-idx">{String(idx + 1).padStart(2, '0')}</span>
                      <span className="zzz-ch-name">{p.name}</span>
                  </div>
              );
          } else {
              // ROOT ITEM: WHITE HIGH CONTRAST BLOCK
              return (
                  <div 
                    key={p.id}
                    className={`zzz-root-item ${isActive ? 'active' : ''}`}
                    onClick={(e) => { e.stopPropagation(); switchProject(p.id); }}
                    onContextMenu={(e) => handleContextMenu(e, 'project', p.id)}
                  >
                      {isActive && <div className="zzz-triangle-indicator">▶</div>}
                      <div className="zzz-root-content">
                          <div className="zzz-root-name">{p.name}</div>
                          {isActive && <span className="zzz-live-tag">{t('sb_on_air')}</span>}
                      </div>
                  </div>
              )
          }
      }

      // ARKNIGHTS THEME: FILE ROW (Animated)
      if (isArknights) {
          const ItemWrapper = isNested ? motion.div : 'div';
          const itemProps = isNested ? { variants: itemVariants } : {};
          
          return (
              <ItemWrapper
                {...itemProps}
                key={p.id}
                className={`ak-file-row ${isActive ? 'active' : ''}`}
                onClick={(e) => { e.stopPropagation(); switchProject(p.id); }}
                onContextMenu={(e) => handleContextMenu(e, 'project', p.id)}
              >
                  <div className="ak-left-deco"></div>
                  <div className="ak-rhombus-container">
                      <div className="ak-rhombus"></div>
                  </div>
                  <div className="ak-info-col">
                      <span className="ak-name">
                          <ArknightsText text={t(p.name) || t('sb_unknown')} active={isActive} />
                      </span>
                      <div className="ak-sub-meta">
                          <span className="ak-idx">#{String(idx + 1).padStart(3, '0')}</span>
                          {isActive && <span className="ak-status">{t('sb_connected')}</span>}
                      </div>
                  </div>
                  {isActive && <div className="ak-active-glow"></div>}
              </ItemWrapper>
          );
      }

      // DEATH STRANDING THEME: DATA CHIP
      if (isDeathStranding) {
          return (
              <div 
                key={p.id}
                className={`ds-data-chip ${isActive ? 'active' : ''}`}
                onClick={(e) => { e.stopPropagation(); switchProject(p.id); }}
                onContextMenu={(e) => handleContextMenu(e, 'project', p.id)}
              >
                  <div className="ds-chip-status"></div>
                  <div className="ds-chip-body">
                      <span className="ds-chip-id">ID-{String(idx + 1).padStart(3, '0')}</span>
                      <span className="ds-chip-name">{p.name}</span>
                  </div>
                  {isActive && <div className="ds-chip-active-bar"></div>}
              </div>
          );
      }

      // SPLATOON THEME: INK TAG
      if (isSplatoon) {
          return (
              <div 
                key={p.id}
                className={`splat-data-tag ${isActive ? 'active' : ''}`}
                onClick={(e) => { e.stopPropagation(); switchProject(p.id); }}
                onContextMenu={(e) => handleContextMenu(e, 'project', p.id)}
              >
                  {isActive && <div className="splat-tag-marker"></div>}
                  <div className="splat-tag-content">
                      <span className="splat-tag-name">{p.name}</span>
                      <span className="splat-tag-meta">{t('sb_stage')} {String(idx + 1).padStart(2, '0')}</span>
                  </div>
                  <div className="splat-tag-dots">
                      <div></div><div></div>
                  </div>
              </div>
          );
      }

      // OCTOPATH THEME: JOURNAL ENTRY
      if (isOctopath) {
          return (
              <div 
                key={p.id}
                className={`octo-journal-entry ${isActive ? 'active' : ''}`}
                onClick={(e) => { e.stopPropagation(); switchProject(p.id); }}
                onContextMenu={(e) => handleContextMenu(e, 'project', p.id)}
              >
                  <div className={`octo-icon-box ${isActive ? 'active' : ''}`}>
                      <div style={{width: 8, height: 8, background: isActive ? '#d4af37' : '#5c4033', borderRadius: '50%'}}></div>
                  </div>
                  <div style={{flex: 1, display: 'flex', flexDirection: 'column'}}>
                      <span style={{fontSize: '14px', color: isActive ? '#d4af37' : '#e0d0b0', fontWeight: 'bold'}}>{p.name}</span>
                      <span style={{fontSize: '10px', color: '#a08c70', letterSpacing: '1px'}}>{t('sb_chapter')} {idx + 1}</span>
                  </div>
              </div>
          );
      }

      // OTHER THEMES (And 1999 Root Items)
      return (
          <div 
            key={p.id} 
            className={`sidebar-tape ${isActive ? 'active' : ''}`}
            onClick={(e) => { e.stopPropagation(); switchProject(p.id); }}
            onContextMenu={(e) => handleContextMenu(e, 'project', p.id)}
          >
             {/* iOS */}
             {isIOS && (
                 <>
                    <div style={{width: 30, height: 30, background: isActive ? '#fff' : '#eee', borderRadius: 6, display:'flex', alignItems:'center', justifyContent:'center', marginRight: 10}}>
                        <Disc size={16} color={isActive ? 'var(--ef-accent-primary)' : '#999'} />
                    </div>
                    <div style={{display:'flex', flexDirection:'column'}}>
                        <span style={{fontWeight: 600, fontSize:'13px'}}>{p.name}</span>
                        <span style={{fontSize:'10px', opacity: 0.6}}>{t('sb_updated_now')}</span>
                    </div>
                    {isActive && <ChevronRight size={14} style={{marginLeft:'auto'}} />}
                 </>
             )}

             {/* 1999 (Root Items) */}
             {is1999 && (
                 <div className="r1999-item-layout">
                    <div className="r1999-marker"><div className="inner"></div></div>
                    <div className="r1999-info-col">
                        <span className="r1999-name">{p.name}</span>
                        <span className="r1999-meta">{t('sb_unfiled')}</span>
                    </div>
                    {isActive && <div className="r1999-active-star"><Star size={10} fill="currentColor" strokeWidth={0} /></div>}
                 </div>
             )}
          </div>
      );
  };

  return (
    <motion.div 
        className="sidebar"
        initial={false}
        animate={sidebarCollapsed ? "collapsed" : "open"}
        variants={sidebarVariants}
        // Removed onClick={closeMenu} here to prevent immediate close on right click bubble up
    >
        <div className="sidebar-toggle-tab" onClick={toggleSidebar}>
            {sidebarCollapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
        </div>

        <div className="logo-area">
            <div className="app-title" dangerouslySetInnerHTML={{__html: t('app_title')}}></div>
            {/* 将模式切换整合到副标题区域 */}
            <div 
                className="app-sub mode-trigger"
                onClick={() => setIsModeModalOpen(true)}
                style={{ cursor: 'pointer' }}
                title={t('mode_click_hint')}
            >
                <span>{t('app_version')}</span>
                <span className="mode-separator">//</span>
                <span className="mode-display">
                    {config.mode === 'scene' ? <MapPin size={10} style={{ marginRight: 3, verticalAlign: 'middle' }} /> : <User size={10} style={{ marginRight: 3, verticalAlign: 'middle' }} />}
                    {config.mode === 'scene' ? t('mode_scene') : t('mode_character')}
                </span>
            </div>
        </div>
        
        {/* 模式选择弹窗 */}
        <ModeSelector 
            isOpen={isModeModalOpen}
            onClose={() => setIsModeModalOpen(false)}
            onSelect={(mode) => {
                updateConfig({ mode, disabledDefaultTags: [] });
                setIsModeModalOpen(false);
            }}
        />
        
        {/* Operations Header based on Theme */}
        <div style={{
            display: 'flex', alignItems: 'center', gap: '10px', 
            paddingBottom: '10px', marginBottom: '10px', 
            borderBottom: isArknights ? '1px solid #444' : (isIOS || is1999 || isOctopath ? 'none' : '2px dashed var(--ef-text-muted)'),
            fontSize: '10px', fontFamily: 'var(--font-code)', color: 'var(--ef-text-muted)',
            paddingLeft: isArknights ? '20px' : 0, paddingRight: isArknights ? '20px' : 0
        }}>
            {isZZZ ? <Tv size={12} color="var(--ef-accent-primary)"/> : is1999 ? <Disc size={12}/> : isOctopath ? <span style={{fontSize:16}}>✦</span> : isSplatoon ? <Zap size={12} color="#D4FF00" fill="currentColor"/> : <Wifi size={10} />}
            <span>
                {isZZZ ? t('header_signal') : 
                 isArknights ? t('header_terminal') :
                 is1999 ? t('header_case') :
                 isOctopath ? t('header_journey') :
                 isSplatoon ? t('sb_turf_map') :
                 t('header_conn')}
            </span>
        </div>
        
        {/* ZZZ Separator for Root Items */}
        {isZZZ && <div className="zzz-separator-line"></div>}

        <div id="project-list">
            {/* Root Projects first for ZZZ, or based on preference. Keeping original order: Folders then Root */}
            
            {folders.map((folder, fIdx) => {
                const folderProjects = projects.filter(p => p.folderId === folder.id);
                const hasActive = folderProjects.some(p => p.id === curPid);
                const isEditing = editingFolderId === folder.id;
                // Check if this folder is in "Mass View / ALL" mode
                const isFolderAllActive = viewingFolderId === folder.id;
                
                // ZZZ: COMPACT MONITOR UNIT
                if (isZZZ) {
                    return (
                        <div key={folder.id} className="zzz-monitor-unit">
                            {/* TV CHASSIS */}
                            <div className="zzz-monitor-casing" onContextMenu={(e) => handleContextMenu(e, 'folder', folder.id)}>
                                {/* BEZEL TOP: BRAND + LED */}
                                <div className="zzz-bezel-top" onClick={() => toggleFolderCollapse(folder.id)}>
                                    <span className="zzz-label-video">{t('sb_video_in')}</span>
                                    <div className={`zzz-power-led ${!folder.collapsed ? 'on' : 'standby'}`}></div>
                                </div>
                                
                                {/* SCREEN AREA */}
                                <div 
                                    className="zzz-screen-inset"
                                    onClick={(e) => {
                                        if (folder.collapsed && !isEditing) {
                                            e.stopPropagation();
                                            toggleFolderCollapse(folder.id);
                                        }
                                    }}
                                >
                                    <motion.div 
                                        className={`zzz-crt-screen ${!folder.collapsed ? 'active' : 'standby'}`}
                                        initial={false}
                                        animate={{ height: !folder.collapsed ? 'auto' : '40px' }}
                                    >
                                        <div className="zzz-vignette-layer"></div>
                                        <div className="zzz-scanline-layer"></div>
                                        
                                        <div className="zzz-screen-content">
                                            {/* Header inside screen */}
                                            <div className="zzz-screen-header">
                                                <div className="zzz-source-name" onDoubleClick={(e) => startRenaming(e, folder.id, folder.name)}>
                                                    <span style={{opacity:0.5, marginRight:4}}>{t('sb_input')}</span>
                                                    {isEditing ? (
                                                        <input 
                                                            ref={renameInputRef}
                                                            className="zzz-rename-input"
                                                            value={tempName}
                                                            onChange={e => setTempName(e.target.value)}
                                                            onBlur={saveRename}
                                                            onKeyDown={handleKeyDown}
                                                            onClick={e => e.stopPropagation()}
                                                        />
                                                    ) : folder.name}
                                                </div>
                                                <div 
                                                    className="zzz-all-badge"
                                                    onClick={(e) => { e.stopPropagation(); openFolderAll(folder.id); }}
                                                >
                                                    <Layers size={8} style={{marginRight:2}}/> {t('sb_all')}
                                                </div>
                                            </div>
                                            
                                            {/* Dashed Line Separator */}
                                            {!folder.collapsed && <div className="zzz-screen-dash"></div>}

                                            {/* Items List */}
                                            {!folder.collapsed ? (
                                                <div className="zzz-signal-list">
                                                    {folderProjects.length === 0 && <div className="zzz-no-signal">{config.simplifyText ? '无数据' : 'NO_DATA'}</div>}
                                                    {folderProjects.map((p, pIdx) => renderProjectItem(p, pIdx, true))}
                                                </div>
                                            ) : (
                                                /* Collapsed State: Just dots or minimal */
                                                <div className="zzz-collapsed-dots">...</div>
                                            )}
                                        </div>
                                    </motion.div>
                                </div>

                                {/* BOTTOM DECO: Knobs/Vents (Minimal) */}
                                <div className="zzz-bezel-bottom" onClick={() => toggleFolderCollapse(folder.id)}>
                                    <div className="zzz-dial-sm"></div>
                                    <div className="zzz-dial-sm"></div>
                                    <div className="zzz-vent-slots">|||</div>
                                </div>
                            </div>
                        </div>
                    );
                }

                // DEFAULT / OTHER THEMES STRUCTURE
                return (
                    <div key={folder.id} className={isLab ? "lab-rack-unit" : is1999 ? "r1999-folder-unit" : isArknights ? "ak-folder-unit" : "sidebar-folder"}>
                        {isLab ? (
                            /* LAB THEME RACK HEADER */
                            <div 
                                className={`lab-rack-faceplate ${!folder.collapsed ? 'active' : ''}`}
                                onClick={() => !isEditing && toggleFolderCollapse(folder.id)}
                                onContextMenu={(e) => handleContextMenu(e, 'folder', folder.id)}
                            >
                                <div className={`lab-rack-status-light ${!folder.collapsed ? 'on' : ''}`}></div>
                                
                                <div className="lab-rack-info-col">
                                    {isEditing ? (
                                        <input 
                                            ref={renameInputRef}
                                            value={tempName}
                                            onChange={(e) => setTempName(e.target.value)}
                                            onBlur={saveRename}
                                            onKeyDown={handleKeyDown}
                                            className="lab-rename-input"
                                            onClick={(e) => e.stopPropagation()}
                                        />
                                    ) : (
                                        <span 
                                            className="lab-rack-title"
                                            onDoubleClick={(e) => startRenaming(e, folder.id, folder.name)}
                                        >
                                            {folder.name}
                                        </span>
                                    )}
                                </div>

                                {/* NEW: RIGHT SIDE DRIVE MECHANISM */}
                                <div className="lab-rack-right-group">
                                    {/* ALL BUTTON (With active state) */}
                                    <div 
                                        className={`lab-mini-btn ${isFolderAllActive ? 'active' : ''}`}
                                        onClick={(e) => { e.stopPropagation(); openFolderAll(folder.id); }}
                                        title={t('sb_mount_all')}
                                    >
                                        {t('sb_all')}
                                    </div>

                                    {/* SEPARATOR */}
                                    <div className="lab-v-sep"></div>

                                    {/* DRIVE UNIT */}
                                    <div className="lab-drive-unit">
                                        {/* HDD ACTIVITY LIGHT */}
                                        <div className={`lab-hdd-led ${!folder.collapsed ? 'active' : ''}`}></div>
                                        
                                        {/* SLOT */}
                                        <div className="lab-drive-mouth">
                                            {/* Logic: Normal read if open, Fast read if ALL active */}
                                            <div className={`lab-drive-glow ${isFolderAllActive ? 'reading' : !folder.collapsed ? 'idle' : ''}`}></div>
                                        </div>
                                    </div>

                                    <span className="lab-rack-id">{t('sb_blk')}{String(fIdx + 1).padStart(2,'0')}</span>
                                </div>
                            </div>
                        ) : isArknights ? (
                            /* ARKNIGHTS TACTICAL HEADER */
                            <div 
                                className={`ak-folder-header ${!folder.collapsed ? 'open' : ''}`}
                                onClick={() => !isEditing && toggleFolderCollapse(folder.id)}
                                onContextMenu={(e) => handleContextMenu(e, 'folder', folder.id)}
                            >
                                {/* Yellow active status bar */}
                                <div className="ak-header-status-bar"></div>
                                
                                <div className="ak-header-content">
                                    <div className="ak-header-top-row">
                                        <div className="ak-header-decor">
                                            {folder.collapsed ? <Folder size={12} /> : <FolderOpen size={12} />}
                                        </div>
                                        <div className="ak-header-sub">
                                            {t('sb_nas')}0{String(fIdx + 1).slice(-2)}
                                        </div>
                                    </div>
                                    
                                    {isEditing ? (
                                        <input 
                                            ref={renameInputRef}
                                            value={tempName}
                                            onChange={(e) => setTempName(e.target.value)}
                                            onBlur={saveRename}
                                            onKeyDown={handleKeyDown}
                                            className="ak-rename-input"
                                            onClick={(e) => e.stopPropagation()}
                                        />
                                    ) : (
                                        <div 
                                            className="ak-header-title"
                                            onDoubleClick={(e) => startRenaming(e, folder.id, folder.name)}
                                        >
                                            {folder.name}
                                        </div>
                                    )}
                                </div>
                                
                                <div className="ak-header-actions">
                                    <div className="ak-count-badge">{folderProjects.length}</div>
                                    <div 
                                        onClick={(e) => {e.stopPropagation(); openFolderAll(folder.id)}}
                                        title={t('sb_view_all')}
                                        className="ak-action-btn"
                                    >
                                        <Layers size={14} />
                                    </div>
                                </div>
                            </div>
                        ) : isDeathStranding ? (
                            /* DEATH STRANDING: STORAGE RACK */
                            <div 
                                className={`ds-rack-unit ${!folder.collapsed ? 'open' : ''}`}
                                onClick={() => !isEditing && toggleFolderCollapse(folder.id)}
                                onContextMenu={(e) => handleContextMenu(e, 'folder', folder.id)}
                            >
                                <div className="ds-rack-lights">
                                    <div className={`ds-led blue ${!folder.collapsed ? 'active' : ''}`}></div>
                                    <div className="ds-led yellow"></div>
                                </div>
                                
                                <div className="ds-rack-content">
                                    <span className="ds-rack-label">
                                        {config.simplifyText 
                                            ? `目录-${String(fIdx + 1).padStart(3, '0')}` 
                                            : `${t('sb_unit')}-${String(fIdx + 1).padStart(3, '0')} // ${t('sb_storage')}`}
                                    </span>
                                    {isEditing ? (
                                        <input 
                                            ref={renameInputRef}
                                            value={tempName}
                                            onChange={(e) => setTempName(e.target.value)}
                                            onBlur={saveRename}
                                            onKeyDown={handleKeyDown}
                                            className="ds-rename-input"
                                            onClick={(e) => e.stopPropagation()}
                                        />
                                    ) : (
                                        <span 
                                            className="ds-rack-title"
                                            onDoubleClick={(e) => startRenaming(e, folder.id, folder.name)}
                                        >
                                            {folder.name}
                                        </span>
                                    )}
                                </div>

                                <div 
                                    className="ds-rack-actions"
                                    onClick={(e) => {e.stopPropagation(); openFolderAll(folder.id)}}
                                >
                                    {folder.collapsed ? <ChevronRight size={14} color="#00A6D6" /> : <ChevronDown size={14} color="#00A6D6" />}
                                </div>
                            </div>
                        ) : isSplatoon ? (
                            /* SPLATOON: GEAR RACK */
                            <div 
                                className={`splat-rack-unit ${!folder.collapsed ? 'open' : ''}`}
                                onClick={() => !isEditing && toggleFolderCollapse(folder.id)}
                                onContextMenu={(e) => handleContextMenu(e, 'folder', folder.id)}
                            >
                                <div className="splat-rack-icon">
                                    {folder.collapsed ? <Folder size={14} /> : <FolderOpen size={14} />}
                                </div>
                                <div className="splat-rack-body">
                                    {isEditing ? (
                                        <input 
                                            ref={renameInputRef}
                                            value={tempName}
                                            onChange={(e) => setTempName(e.target.value)}
                                            onBlur={saveRename}
                                            onKeyDown={handleKeyDown}
                                            className="splat-rename-input"
                                            onClick={(e) => e.stopPropagation()}
                                        />
                                    ) : (
                                        <span 
                                            className="splat-rack-title"
                                            onDoubleClick={(e) => startRenaming(e, folder.id, folder.name)}
                                        >
                                            {folder.name}
                                        </span>
                                    )}
                                </div>
                                <div 
                                    className="splat-rack-action"
                                    onClick={(e) => {e.stopPropagation(); openFolderAll(folder.id)}}
                                >
                                    <Layers size={12} />
                                </div>
                            </div>
                        ) : isOctopath ? (
                            /* OCTOPATH BOOK SPINE */
                            <div 
                                className={`octo-book-spine ${!folder.collapsed ? 'open' : ''}`}
                                onClick={() => !isEditing && toggleFolderCollapse(folder.id)}
                                onContextMenu={(e) => handleContextMenu(e, 'folder', folder.id)}
                            >
                                <div style={{width: 20, display:'flex', justifyContent:'center'}}>
                                    {folder.collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                                </div>
                                <div style={{flex: 1, display: 'flex', flexDirection: 'column'}}>
                                    <span style={{fontSize: '9px', opacity: 0.7, letterSpacing: '1px'}}>{t('sb_tome')} {String(fIdx + 1).padStart(2, '0')}</span>
                                    {isEditing ? (
                                        <input 
                                            ref={renameInputRef}
                                            value={tempName}
                                            onChange={(e) => setTempName(e.target.value)}
                                            onBlur={saveRename}
                                            onKeyDown={handleKeyDown}
                                            style={{background: 'transparent', border: 'none', borderBottom: '1px solid #d4af37', color: '#e0d0b0', fontFamily: 'Cinzel, serif', outline: 'none'}}
                                            onClick={(e) => e.stopPropagation()}
                                        />
                                    ) : (
                                        <span 
                                            style={{fontWeight: 'bold', fontSize: '13px'}}
                                            onDoubleClick={(e) => startRenaming(e, folder.id, folder.name)}
                                        >
                                            {folder.name}
                                        </span>
                                    )}
                                </div>
                                <div 
                                    onClick={(e) => {e.stopPropagation(); openFolderAll(folder.id)}}
                                    style={{padding: 4, cursor: 'pointer', opacity: 0.6}}
                                    title={t('sb_open_all')}
                                >
                                    <Layers size={14} />
                                </div>
                            </div>
                        ) : (
                             /* OTHER THEMES FOLDER HEADER */
                            <div 
                                className={is1999 ? "r1999-folder-card" : "deck-faceplate"}
                                onClick={() => !isEditing && toggleFolderCollapse(folder.id)}
                                onContextMenu={(e) => handleContextMenu(e, 'folder', folder.id)}
                            >
                                {/* 1999: BOOK CHAPTER STYLE (NEW) */}
                                {is1999 && (
                                    <>
                                        {/* Large faded number */}
                                        <div className="r1999-big-num">
                                            {String(fIdx + 1).padStart(2, '0')}
                                        </div>
                                        
                                        <div className="r1999-folder-info">
                                            <span className="r1999-folder-subtitle">{t('header_upgrade')}</span>
                                            {isEditing ? (
                                                <input 
                                                    ref={renameInputRef}
                                                    value={tempName}
                                                    onChange={(e) => setTempName(e.target.value)}
                                                    onBlur={saveRename}
                                                    onKeyDown={handleKeyDown}
                                                    className="r1999-rename-input"
                                                    onClick={(e) => e.stopPropagation()}
                                                />
                                            ) : (
                                                <span 
                                                    className="r1999-folder-title" 
                                                    onDoubleClick={(e) => startRenaming(e, folder.id, folder.name)}
                                                    title={t('sb_double_click_rename')}
                                                >
                                                    {folder.name}
                                                </span>
                                            )}
                                        </div>

                                        {/* Red Scribble Mark */}
                                        <div className="r1999-check-mark">
                                            <svg width="24" height="20" viewBox="0 0 24 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                <path d="M2 10 L8 16 L22 2" stroke="#B71C1C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.8"/>
                                                <path d="M4 10 L20 10" stroke="#B71C1C" strokeWidth="1" strokeLinecap="round" opacity="0.4" style={{mixBlendMode: 'multiply'}} />
                                            </svg>
                                        </div>

                                        <div 
                                            className="r1999-bookmark-btn"
                                            onClick={(e) => {e.stopPropagation(); openFolderAll(folder.id)}}
                                            title={t('sb_view_all')}
                                        >
                                            <Bookmark size={14} strokeWidth={1.5} fill={folderProjects.length > 0 ? "#B71C1C" : "none"} />
                                        </div>
                                    </>
                                )}
                                
                                {/* Default fallback */}
                                {!isZZZ && !isArknights && !is1999 && (
                                    <>
                                        {folder.collapsed ? <Folder size={14} /> : <FolderOpen size={14} />}
                                        {isEditing ? (
                                            <input 
                                                ref={renameInputRef}
                                                value={tempName}
                                                onChange={(e) => setTempName(e.target.value)}
                                                onBlur={saveRename}
                                                onKeyDown={handleKeyDown}
                                                style={{flex:1, marginLeft:8, background:'transparent', border:'none', borderBottom:'1px solid #ccc', outline:'none'}}
                                                onClick={(e) => e.stopPropagation()}
                                            />
                                        ) : (
                                            <span 
                                        style={{marginLeft: 8, flex:1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}
                                        onDoubleClick={(e) => startRenaming(e, folder.id, folder.name)}
                                    >
                                        {t(folder.name)}
                                    </span>
                                        )}
                                        <div onClick={(e) => {e.stopPropagation(); openFolderAll(folder.id)}} style={{cursor:'pointer', marginLeft:'auto', opacity:0.5}}>
                                            <Layers size={12} />
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

                        <AnimatePresence initial={false}>
                            {!folder.collapsed && (
                                <motion.div
                                    initial={isArknights ? "hidden" : { height: 0, opacity: 0 }}
                                    animate={isArknights ? "show" : { height: 'auto', opacity: 1 }}
                                    exit={isArknights ? "hidden" : { height: 0, opacity: 0 }}
                                    variants={isArknights ? listVariants : undefined}
                                    transition={{ duration: SIDEBAR_ANIMATION.duration, ease: SIDEBAR_ANIMATION.ease }}
                                    style={{ overflow: 'hidden' }}
                                >
                                    <div className={
                                        isLab ? "deck-tray lab-tray" : 
                                        is1999 ? "r1999-paper-roll" : 
                                        isArknights ? "ak-folder-tray" :
                                        isOctopath ? "octo-journal-list" :
                                        isDeathStranding ? "ds-chip-tray" :
                                        "deck-tray"
                                    }>
                                        {folderProjects.length === 0 && (
                                            <div style={{
                                                padding:'8px 12px', fontSize:'10px', opacity:0.6, 
                                                fontFamily: is1999 ? 'Special Elite, monospace' : 'var(--font-code)', 
                                                letterSpacing:'1px',
                                                color: is1999 ? '#2F1B15' : 'inherit'
                                            }}>
                                                {t('folder_empty_hint')}
                                            </div>
                                        )}
                                        {folderProjects.map((p, pIdx) => renderProjectItem(p, pIdx, true, isFolderAllActive))}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                );
            })}

            {/* Root Projects Title if needed */}
            {projects.filter(p => !p.folderId).length > 0 && is1999 && (
                <div style={{
                    marginTop:'20px', marginBottom:'10px', borderBottom:'1px solid rgba(255,255,255,0.1)',
                    fontSize:'10px', fontFamily:'Cinzel, serif', color:'#C8A050', opacity:0.7, paddingBottom: '5px'
                }}>
                    {t('header_loose')}
                </div>
            )}

            {/* Root Projects */}
            {projects.filter(p => !p.folderId).map((p, idx) => renderProjectItem(p, idx, false))}
        </div>

        {/* Sidebar Footer Controls */}
        <div className="sidebar-controls">
            <div className="control-grid">
                <div className="btn" onClick={newProject}>{isZZZ ? t('btn_new_zzz') : is1999 ? t('btn_new_1999') : isOctopath ? t('btn_new_octopath') : t('btn_new')}</div>
                <div className="btn" onClick={createSidebarFolder}>{isZZZ ? t('btn_folder_zzz') : is1999 ? t('btn_folder_1999') : isOctopath ? t('btn_folder_octopath') : t('menu_new_folder')}</div>
            </div>
            <div className="control-grid">
                <div className="btn" onClick={() => setIsAIGenOpen(true)}>
                    <Sparkles size={12} style={{marginRight:5}} /> {t('btn_ai')}
                </div>
                <div className="btn" onClick={() => setIsDataMgrOpen(true)}>
                    <Database size={12} style={{marginRight:5}} /> {t('btn_data_mgr')}
                </div>
            </div>
            
            <div className="control-grid">
                <div className="btn" onClick={() => openSettingsTab('system')}>
                    <Settings size={12} style={{marginRight:5}} /> {t('btn_sys_settings')}
                </div>
                {/* NEW COMMAND PALETTE BUTTON */}
                <div className="btn" onClick={() => setIsCommandOpen(true)}>
                    <Command size={12} style={{marginRight:5}} /> {t('menu_ops')}
                </div>
            </div>
        </div>

        {/* USE REACT PORTAL FOR CONTEXT MENU TO ESCAPE Z-INDEX/TRANSFORM TRAPS */}
        {contextMenu && contextMenu.visible && createPortal(
            <div 
                className="context-menu" 
                style={{top: contextMenu.y, left: contextMenu.x, position:'fixed', zIndex:9999}}
                onClick={(e) => e.stopPropagation()}
            >
                {contextMenu.type === 'folder' ? (
                    <>
                        <div className="context-item" onClick={() => handleMenuAction('RENAME')}>{t('ctx_rename_group')}</div>
                        <div className="context-divider"></div>
                        <div className="context-item" onClick={() => handleMenuAction('DELETE')}>{t('ctx_dissolve_group')}</div>
                    </>
                ) : (
                    <>
                        <div className="context-item" onClick={() => handleMenuAction('DELETE')}>{t('ctx_destroy')}</div>
                        <div className="context-divider"></div>
                        <div style={{padding:'4px 8px', fontSize:'9px', opacity:0.5}}>{t('ctx_move_tape')}</div>
                        <div className="context-item" onClick={() => handleMenuAction('MOVE', undefined)}>{t('ctx_move_root')}</div>
                        {folders.map(f => (
                            <div key={f.id} className="context-item" onClick={() => handleMenuAction('MOVE', f.id)}>
                                → {f.name}
                            </div>
                        ))}
                    </>
                )}
            </div>,
            document.body
        )}
    </motion.div>
  );
};

export default Sidebar;
