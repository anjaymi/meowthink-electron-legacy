import React from 'react';
import { useApp } from '../context/AppProvider';
import { Maximize } from 'lucide-react';

export const WindowControls: React.FC = () => {
    const { setIsCloseModalOpen, t } = useApp();
    
    // 最小化窗口
    const handleMinimize = async () => {
        try {
            if ((window as any).__TAURI_IPC__ || (window as any).__TAURI_INTERNALS__) {
                const { invoke } = await import('@tauri-apps/api/core');
                await invoke('minimize_window');
            }
        } catch (e) {
            console.error('Minimize failed:', e);
        }
    };
    
    // 最大化/还原窗口
    const handleMaximize = async () => {
        try {
            if ((window as any).__TAURI_IPC__ || (window as any).__TAURI_INTERNALS__) {
                const { invoke } = await import('@tauri-apps/api/core');
                await invoke('maximize_window');
            } else {
                // Web 环境使用全屏
                if (!document.fullscreenElement) {
                    document.documentElement.requestFullscreen().catch(err => {
                        console.error(`Error attempting to enable full-screen mode: ${err.message}`);
                    });
                } else {
                    if (document.exitFullscreen) {
                        document.exitFullscreen();
                    }
                }
            }
        } catch (e) {
            console.error('Maximize failed:', e);
        }
    };

    return (
        <div className="window-controls">
            <div className="win-btn min" title={t('win_minimize')} onClick={handleMinimize}>−</div>
            <div className="win-btn max" title={t('win_maximize')} onClick={handleMaximize}>
                <Maximize size={12} strokeWidth={3} />
            </div>
            <div className="win-btn close" title={t('win_close')} onClick={() => setIsCloseModalOpen(true)}>×</div>
        </div>
    );
};
