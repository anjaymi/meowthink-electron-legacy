
import React, { useState } from 'react';
import { useApp } from '../context/AppProvider';
import { Camera, Download, Image as ImageIcon, Loader2 } from 'lucide-react';
import { captureStage, downloadImage } from '../utils/capture';

export const ImageExportPanel: React.FC = () => {
    const { t, showToast } = useApp();
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [isCapturing, setIsCapturing] = useState(false);

    const handleCapture = async () => {
        setIsCapturing(true);
        // Small delay to allow UI to render 'Processing' state if needed
        setTimeout(async () => {
            const dataUrl = await captureStage('stage'); // Capture the stage element
            if (dataUrl) {
                setPreviewUrl(dataUrl);
            } else {
                showToast(t('toast_capture_failed')); // Localized
            }
            setIsCapturing(false);
        }, 100);
    };

    const handleDownload = () => {
        if (previewUrl) {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            downloadImage(previewUrl, `MEOWTHINK_ARCHIVE_${timestamp}.png`);
            showToast(t('toast_img_downloaded')); // Localized
        }
    };

    return (
        <div className="dm-container">
            <div style={{
                textAlign: 'center', 
                marginBottom: '20px', 
                padding: '20px', 
                background: 'var(--ef-bg-deep)', 
                borderRadius: 'var(--geo-radius-md)',
                border: '1px dashed var(--ef-border-heavy)'
            }}>
                <div style={{fontSize: '14px', fontWeight: '900', color: 'var(--ef-text-primary)'}}>
                    {t('img_desc')}
                </div>
            </div>

            {/* Preview Area */}
            <div style={{
                flex: 1, 
                minHeight: '200px', 
                background: '#000', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                borderRadius: 'var(--geo-radius-sm)',
                overflow: 'hidden',
                position: 'relative',
                border: '1px solid var(--ef-border-light)'
            }}>
                {isCapturing ? (
                    <div style={{display:'flex', flexDirection:'column', alignItems:'center', gap:'10px', color: 'var(--ef-accent-primary)'}}>
                        <Loader2 size={32} className="animate-spin" />
                        <span style={{fontFamily: 'var(--font-code)', fontSize: '10px'}}>{t('img_processing')}</span>
                    </div>
                ) : previewUrl ? (
                    <img src={previewUrl} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain'}} />
                ) : (
                    <div style={{opacity: 0.3, color: '#fff', display:'flex', flexDirection:'column', alignItems:'center', gap:'10px'}}>
                        <ImageIcon size={48} />
                        <span style={{fontFamily: 'var(--font-code)', fontSize: '12px'}}>{t('img_preview')}</span>
                    </div>
                )}
            </div>

            {/* Actions */}
            <div style={{display: 'flex', gap: '15px', marginTop: '20px'}}>
                <div className="btn" onClick={handleCapture} style={{flex: 1}}>
                    <Camera size={16} style={{marginRight: '8px'}} />
                    {t('img_btn_capture')}
                </div>
                
                <div 
                    className={`btn primary ${!previewUrl ? 'disabled' : ''}`} 
                    onClick={previewUrl ? handleDownload : undefined}
                    style={{
                        flex: 1, 
                        opacity: previewUrl ? 1 : 0.5, 
                        cursor: previewUrl ? 'pointer' : 'not-allowed'
                    }}
                >
                    <Download size={16} style={{marginRight: '8px'}} />
                    {t('img_download_png')}
                </div>
            </div>
        </div>
    );
};
