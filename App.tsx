
import React, { useEffect, useState } from 'react';
import { AppProvider } from './context/AppProvider';
import { ExtensionProvider } from './context/ExtensionProvider';
import Sidebar from './components/Sidebar';
import { Stage } from './components/Stage/Stage';
import { Toolbar } from './components/Layout/Toolbar';
import { useApp } from './context/AppProvider';
import { SettingsModal } from './components/SettingsModal';
import { DataManagerModal } from './components/DataManagerModal';
import { AIGenerateModal } from './components/AIGenerateModal';
import { CommandPalette } from './components/CommandPalette';
import { WindowControls } from './components/WindowControls';
import { ModeSelector } from './components/ModeSelector';
import { motion, AnimatePresence } from 'framer-motion';
import { Power, AlertTriangle, Trash2, X, Maximize } from 'lucide-react';

const ToastContainer: React.FC = () => {
    const { toasts } = useApp();
    return (
        <>
            {toasts.map(t => (
                <div key={t.id} className="toast">{t.msg}</div>
            ))}
        </>
    );
};

const HintBar: React.FC = () => {
    const { t } = useApp();
    return <div className="hint-bar">{t('hint_operations')}</div>;
}

// --- NEW COMPONENT: DELETE CONFIRMATION MODAL ---
const DeleteConfirmationModal: React.FC = () => {
    const { deletePrompt, setDeletePrompt, deleteProject, deleteSidebarFolder, t, config } = useApp();
    
    const handleConfirm = () => {
        if (!deletePrompt) return;
        if (deletePrompt.type === 'project') {
            deleteProject(deletePrompt.id);
        } else if (deletePrompt.type === 'folder') {
            deleteSidebarFolder(deletePrompt.id);
        }
        setDeletePrompt(null);
    };

    return (
        <AnimatePresence>
            {deletePrompt && (
                <motion.div 
                    className="modal-overlay" 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    style={{zIndex: 9999}}
                >
                    <motion.div 
                        className="modal-box"
                        style={{ 
                            border: `2px solid ${config.theme === 'lab' ? '#FF4400' : 'var(--ef-accent-primary)'}`,
                            width: '480px',
                            maxWidth: '90vw'
                        }}
                        initial={{ scale: 0.95, opacity: 0, y: 20 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.95, opacity: 0, y: 20 }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-header" style={{background: 'var(--ef-bg-deep)'}}>
                            <span style={{color: 'var(--ef-accent-primary)', display:'flex', alignItems:'center', gap:'8px'}}>
                                <Trash2 size={18} />
                                {t('ctx_destroy')}
                            </span>
                            <div className="modal-close" onClick={() => setDeletePrompt(null)}>×</div>
                        </div>
                        <div className="modal-content">
                            <div style={{
                                fontFamily: 'var(--font-code)', fontSize: '13px', lineHeight: '1.6', 
                                marginBottom: '20px', whiteSpace: 'pre-line', textAlign: 'center'
                            }}>
                                <div style={{fontSize: '16px', fontWeight: 'bold', marginBottom: '10px'}}>
                                    {deletePrompt.name}
                                </div>
                                {deletePrompt.type === 'project' ? t('confirm_delete_tape') : t('confirm_delete_folder')}
                            </div>
                            
                            <div style={{display:'flex', gap:'10px', width:'100%'}}>
                                <div className="btn" style={{flex:1}} onClick={() => setDeletePrompt(null)}>
                                    {t('btn_cancel')}
                                </div>
                                <div 
                                    className="btn primary" 
                                    style={{
                                        flex:1, 
                                        background: '#D32F2F', 
                                        borderColor: '#B71C1C',
                                        color: '#fff'
                                    }} 
                                    onClick={handleConfirm}
                                >
                                    {t('btn_confirm_delete')}
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

// --- NEW COMPONENT: THEMED CLOSE MODAL ---
const CloseConfirmationModal: React.FC = () => {
    const { isCloseModalOpen, setIsCloseModalOpen, haltSystem, t, config } = useApp();
    
    // 1999 Theme Contrast Fix
    const is1999 = config.theme === '1999';
    const modalStyle = is1999 ? {
        background: '#111',
        border: '2px solid #D1603D',
        color: '#E0E0E0',
        width: '480px',
        maxWidth: '90vw'
    } : {
        border: `2px solid ${config.theme === 'lab' ? '#FF4400' : 'var(--ef-border-heavy)'}`,
        width: '480px',
        maxWidth: '90vw'
    };

    return (
        <AnimatePresence>
            {isCloseModalOpen && (
                <motion.div 
                    className="modal-overlay" 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                >
                    <motion.div 
                        className="modal-box"
                        style={modalStyle}
                        initial={{ scale: 0.95, opacity: 0, y: 20 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.95, opacity: 0, y: 20 }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-header">
                            <span style={{color: is1999 ? '#D1603D' : 'var(--ef-accent-primary)', display:'flex', alignItems:'center', gap:'8px'}}>
                                <AlertTriangle size={18} />
                                {t('sys_alert')}
                            </span>
                        </div>
                        <div className="modal-content">
                            <div style={{
                                fontFamily: 'var(--font-code)', fontSize: '13px', lineHeight: '1.6', 
                                marginBottom: '25px', whiteSpace: 'pre-line',
                                color: is1999 ? '#CCC' : 'inherit'
                            }}>
                                {t('confirm_close')}
                            </div>
                            
                            <div style={{display:'flex', gap:'10px', width:'100%'}}>
                                <div className="btn" style={{flex:1, color: is1999 ? '#AAA' : undefined, borderColor: is1999 ? '#444' : undefined}} onClick={() => setIsCloseModalOpen(false)}>
                                    {t('btn_cancel')}
                                </div>
                                <div 
                                    className="btn primary" 
                                    style={{
                                        flex:1, 
                                        background: is1999 ? '#D1603D' : 'var(--ef-accent-primary)', 
                                        border: `1px solid ${is1999 ? '#D1603D' : 'var(--ef-accent-primary)'}`,
                                        color: is1999 ? '#000' : undefined
                                    }} 
                                    onClick={haltSystem}
                                >
                                    <Power size={14} style={{marginRight:5}} />
                                    {t('btn_confirm_shutdown')}
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

// --- NEW COMPONENT: SHUTDOWN SCREEN ---
const ShutdownScreen: React.FC = () => {
    const { isSystemHalted, t } = useApp();
    const [dots, setDots] = useState('');

    useEffect(() => {
        if (isSystemHalted) {
            const interval = setInterval(() => {
                setDots(prev => prev.length < 3 ? prev + '.' : '');
            }, 500);
            return () => clearInterval(interval);
        }
    }, [isSystemHalted]);

    if (!isSystemHalted) return null;

    return (
        <div style={{
            position: 'fixed', inset: 0, background: '#000', zIndex: 99999, 
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#33FF57', fontFamily: 'monospace', fontSize: '24px'
        }}>
            <div style={{textAlign:'center'}}>
                <div style={{fontSize:'14px', opacity:0.5, marginBottom:10}}>{t('system_halted')}</div>
                <div>{t('terminating_session')}{dots}</div>
                <div style={{marginTop: 40, width: 200, height: 2, background: '#333', marginInline:'auto'}}></div>
            </div>
        </div>
    );
};

// 首次启动模式选择器
const FirstTimeModeSelector: React.FC = () => {
    const { config, updateConfig } = useApp();
    const [isOpen, setIsOpen] = useState(false);
    
    useEffect(() => {
        // 首次启动时显示模式选择器
        if (!config.hasSeenModeSelector) {
            setIsOpen(true);
        }
    }, [config.hasSeenModeSelector]);
    
    const handleSelect = (mode: 'character' | 'scene') => {
        updateConfig({ 
            mode, 
            hasSeenModeSelector: true,
            // 切换模式时清空禁用的默认标签，因为标签集不同了
            disabledDefaultTags: []
        });
        setIsOpen(false);
    };
    
    return (
        <ModeSelector 
            isOpen={isOpen} 
            onClose={() => {
                updateConfig({ hasSeenModeSelector: true });
                setIsOpen(false);
            }}
            onSelect={handleSelect}
        />
    );
};

const Layout: React.FC = () => {
    return (
        <>
           <div className="titlebar-drag-region" data-tauri-drag-region></div>
           <div className="bg-layer"></div>
           <div className="bg-topo"></div>
           <div className="bg-deco"></div>
           
           <WindowControls />
           
           <Sidebar />
           <Toolbar />
           <Stage />
           <HintBar />
           <ToastContainer />
           
           {/* Modals */}
           <SettingsModal />
           <DataManagerModal />
           <AIGenerateModal />
           <CommandPalette />
           
           {/* System States */}
           <DeleteConfirmationModal />
           <CloseConfirmationModal />
           <ShutdownScreen />
           
           {/* 首次启动模式选择 */}
           <FirstTimeModeSelector />
           
        </>
    );
};

const App: React.FC = () => {
  return (
    <AppProvider>
      <ExtensionProvider>
        <Layout />
      </ExtensionProvider>
    </AppProvider>
  );
};

export default App;
