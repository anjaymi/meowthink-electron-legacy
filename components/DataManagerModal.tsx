
import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppProvider';
import { Download, Upload, Copy, FileJson, CheckCircle, AlertCircle, HardDrive, Clipboard, Image as ImageIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ImageExportPanel } from './ImageExportPanel';
import { MODAL_ANIMATION } from '../constants/animations';

export const DataManagerModal: React.FC = () => {
    const { isDataMgrOpen, setIsDataMgrOpen, nodes, cables, groups, loadProjectData, showToast, t, config } = useApp();
    const [mode, setMode] = useState<'export' | 'import' | 'image'>('export');
    const [jsonStr, setJsonStr] = useState('');
    const [pendingData, setPendingData] = useState<any>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Prepare data on open
    useEffect(() => {
        if (isDataMgrOpen) {
            const data = { nodes, cables, groups };
            setJsonStr(JSON.stringify(data, null, 2));
            setPendingData(null); // Reset import state
            // Reset to export tab by default if closed
            if (!mode) setMode('export');
        }
    }, [isDataMgrOpen, nodes, cables, groups]);

    const handleCopy = () => {
        navigator.clipboard.writeText(jsonStr).then(() => {
            showToast(t('toast_copy_clip'));
        });
    };

    const handleDownload = () => {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `SCHRODINGER_BACKUP_${new Date().toISOString().slice(0,10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(t('toast_download'));
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) processFile(file);
    };

    const processFile = (file: File) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const res = ev.target?.result as string;
                const parsed = JSON.parse(res);
                validateAndSetPending(parsed);
            } catch (err) {
                alert("INVALID FILE: Not a valid JSON format.");
            }
        };
        reader.readAsText(file);
    };

    const handlePaste = async () => {
        try {
            const text = await navigator.clipboard.readText();
            if (!text) {
                 showToast(t('toast_clip_empty'));
                 return;
            }
            const parsed = JSON.parse(text);
            validateAndSetPending(parsed);
        } catch (err) {
            const manual = prompt("Please paste the JSON data here:");
            if (manual) {
                try {
                     const parsed = JSON.parse(manual);
                     validateAndSetPending(parsed);
                } catch(e) {
                    alert("INVALID DATA");
                }
            }
        }
    };

    const validateAndSetPending = (data: any) => {
        if (Array.isArray(data.nodes)) {
            setPendingData(data);
        } else {
            alert("ERROR: Unknown Data Format. Missing 'nodes' array.");
        }
    };

    const confirmImport = () => {
        if (pendingData) {
            loadProjectData(pendingData);
            setPendingData(null);
            setIsDataMgrOpen(false);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const file = e.dataTransfer.files?.[0];
        if (file) processFile(file);
    };

    // 1999 Theme Fix
    const is1999 = config.theme === '1999';
    const modalStyle = {};

    return (
        <AnimatePresence>
        {isDataMgrOpen && (
            <motion.div 
                className="modal-overlay" 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={is1999 ? { zIndex: 2000 } : undefined}
            >
                <motion.div 
                    className="modal-box wide" 
                    onClick={e => e.stopPropagation()}
                    initial={MODAL_ANIMATION.initial}
                    animate={MODAL_ANIMATION.animate}
                    exit={MODAL_ANIMATION.exit}
                    transition={{ type: MODAL_ANIMATION.type, duration: MODAL_ANIMATION.duration }}
                    style={is1999 ? { ...modalStyle, zIndex: 2001 } : modalStyle}
                >
                    <div className="modal-header">
                        <span>{t('dm_title')}</span>
                        <div className="modal-close" onClick={() => setIsDataMgrOpen(false)}>×</div>
                    </div>
                    
                    <div className="tab-header">
                        <div className={`tab-item ${mode === 'export' ? 'active' : ''}`} onClick={() => setMode('export')}>
                            <Download size={16} /> {t('dm_export')}
                        </div>
                        <div className={`tab-item ${mode === 'import' ? 'active' : ''}`} onClick={() => setMode('import')}>
                            <Upload size={16} /> {t('dm_import')}
                        </div>
                        <div className={`tab-item ${mode === 'image' ? 'active' : ''}`} onClick={() => setMode('image')}>
                            <ImageIcon size={16} /> {t('dm_image')}
                        </div>
                    </div>

                    <div className="modal-content no-pad">
                        {mode === 'export' && (
                            <div className="dm-container">
                                <div className="dm-stat">
                                    <div className="dm-stat-item">
                                        <div className="dm-stat-val">{nodes.length}</div>
                                        <div className="dm-stat-label">{t('dm_nodes')}</div>
                                    </div>
                                    <div className="dm-stat-item">
                                        <div className="dm-stat-val">{cables.length}</div>
                                        <div className="dm-stat-label">{t('dm_conns')}</div>
                                    </div>
                                    <div className="dm-stat-item">
                                        <div className="dm-stat-val">JSON</div>
                                        <div className="dm-stat-label">{t('dm_format')}</div>
                                    </div>
                                </div>

                                <div style={{display:'flex', gap:'20px', width:'100%'}}>
                                    <div className="dm-card" onClick={handleDownload}>
                                        <FileJson size={32} color="var(--ef-accent-yellow)" />
                                        <div style={{fontWeight:'bold'}}>{t('dm_download')}</div>
                                        <div style={{fontSize:'10px', color:'var(--ef-text-secondary)'}}>{t('dm_download_desc')}</div>
                                    </div>
                                    <div className="dm-card" onClick={handleCopy}>
                                        <Copy size={32} color="var(--ef-text-primary)" />
                                        <div style={{fontWeight:'bold'}}>{t('dm_copy')}</div>
                                        <div style={{fontSize:'10px', color:'var(--ef-text-secondary)'}}>{t('dm_copy_desc')}</div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {mode === 'import' && (
                            <div className="dm-container" onDragOver={e=>e.preventDefault()} onDrop={handleDrop}>
                                 {!pendingData ? (
                                    <>
                                        <input 
                                            type="file" 
                                            ref={fileInputRef} 
                                            style={{display:'none'}} 
                                            accept=".json"
                                            onChange={handleFileSelect}
                                        />
                                        <div className="drop-zone" onClick={() => fileInputRef.current?.click()}>
                                            <HardDrive size={48} style={{marginBottom:'10px', opacity:0.5}} />
                                            <div style={{fontWeight:'bold', marginBottom:'5px'}}>{t('dm_drop')}</div>
                                            <div style={{fontSize:'10px'}}>{t('dm_drop_desc')}</div>
                                        </div>
                                        
                                        <div style={{width:'100%', textAlign:'center', fontSize:'12px', opacity:0.5}}>{t('or_sep')}</div>

                                        <div className="btn" style={{width:'100%', padding:'15px'}} onClick={handlePaste}>
                                            <Clipboard size={14} style={{marginRight:'8px'}} /> {t('dm_paste')}
                                        </div>
                                    </>
                                 ) : (
                                    <div style={{display:'flex', flexDirection:'column', alignItems:'center', gap:'20px', height:'100%', justifyContent:'center'}}>
                                        <CheckCircle size={64} color="#14C864" />
                                        <div style={{textAlign:'center'}}>
                                            <div style={{fontSize:'18px', fontWeight:'bold'}}>{t('dm_validated')}</div>
                                            <div style={{fontSize:'12px', color:'var(--ef-text-secondary)', marginTop:'5px'}}>
                                                {t('dm_found')} {pendingData.nodes?.length || 0} {t('dm_nodes')}, {pendingData.cables?.length || 0} {t('dm_conns')}
                                            </div>
                                        </div>
                                        
                                        <div className="success-box">
                                            <AlertCircle size={20} />
                                            <span>{t('dm_overwrite')}</span>
                                        </div>

                                        <div style={{display:'flex', gap:'10px', width:'100%', marginTop:'auto'}}>
                                            <div className="btn" style={{flex:1}} onClick={() => setPendingData(null)}>{t('dm_cancel')}</div>
                                            <div className="btn primary" style={{flex:1}} onClick={confirmImport}>{t('dm_confirm')}</div>
                                        </div>
                                    </div>
                                 )}
                            </div>
                        )}

                        {/* Integrated Image Export Module */}
                        {mode === 'image' && <ImageExportPanel />}
                    </div>
                </motion.div>
            </motion.div>
        )}
        </AnimatePresence>
    );
};
