
import React, { useRef, useState } from 'react';
import { useApp } from '../../context/AppProvider';
import { NodeData } from '../../types';
import { RotateCcw, Lock, Unlock, Move, Image as ImageIcon, ZoomIn } from 'lucide-react';

interface EditableImageProps {
    node: NodeData;
    placeholder?: React.ReactNode;
    className?: string;
    forceGrayscale?: boolean;
}

export const EditableImage: React.FC<EditableImageProps> = ({ node, placeholder, className, forceGrayscale }) => {
    const { updateNode, t } = useApp();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    
    // Local state
    const [isDragging, setIsDragging] = useState(false);
    const [isHovered, setIsHovered] = useState(false); // Controls visibility of UI
    
    // LOGIC CHANGE: Fit Mode is ALWAYS 'contain' to ensure full image visibility by default.
    // Unlocked = Drag moves node, Image fixed (full view)
    // Locked = Drag pans image, Image moves (zoom/crop view)
    const src = node.img;
    const locked = node.locked || false; 
    const fitMode = 'contain';
    
    const style = node.imgStyle || { x: 0, y: 0, zoom: 1 };

    // Refs for movement calculation
    const dragStart = useRef({ x: 0, y: 0 });
    const imgStart = useRef({ x: 0, y: 0 });
    const hasMoved = useRef(false);

    // --- 1. ZOOM (Wheel) ---
    const handleWheel = (e: React.WheelEvent) => {
        if (!src) return; 
        // If locked, prevent zoom changes
        if (locked) return;

        e.stopPropagation();
        
        // Sensitivity: 0.0005 for smooth control
        const delta = -e.deltaY * 0.0005; 
        
        // Limits: 0.2x to 5.0x
        const newZoom = Math.min(Math.max(style.zoom + delta, 0.2), 5);
        
        updateNode(node.id, { 
            imgStyle: { ...style, zoom: newZoom }
            // Do NOT auto-lock here. Locked means "Frozen" now.
        });
    };

    // --- 2. RESET (Button) ---
    const handleReset = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (locked) return; // Cannot reset if locked
        updateNode(node.id, { imgStyle: { x: 0, y: 0, zoom: 1 } });
    };

    // --- 3. PAN (Drag - Left Click Only) ---
    const handleMouseDown = (e: React.MouseEvent) => {
        if (e.button !== 0) return; // Only Left Click
        
        // If locked, we DO NOT stop propagation -> Allow Node Dragging
        // If unlocked, we intercept to Pan Image
        if (!src || locked) return; 
        
        e.stopPropagation(); // Stop Node Dragging, Start Image Panning
        e.preventDefault();
        
        setIsDragging(true);
        hasMoved.current = false;
        dragStart.current = { x: e.clientX, y: e.clientY };
        imgStart.current = { x: style.x, y: style.y };

        const handleMouseMove = (ev: MouseEvent) => {
            const dx = ev.clientX - dragStart.current.x;
            const dy = ev.clientY - dragStart.current.y;
            
            // Threshold to distinguish click vs drag
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) hasMoved.current = true;

            updateNode(node.id, { 
                imgStyle: { 
                    ...style, 
                    x: imgStart.current.x + dx, 
                    y: imgStart.current.y + dy 
                } 
            });
        };

        const handleMouseUp = () => {
            setIsDragging(false);
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
    };

    // --- 4. UPLOAD (Click) ---
    const handleClick = (e: React.MouseEvent) => {
        // Only allow upload if Unlocked AND NOT dragged
        if (locked) return;
        
        if (!src || !hasMoved.current) {
            fileInputRef.current?.click();
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (ev) => {
                const result = ev.target?.result as string;
                if (result) {
                    // Reset styling on new image. 
                    updateNode(node.id, { 
                        img: result, 
                        imgStyle: { x: 0, y: 0, zoom: 1 },
                        locked: false // Default to unlocked (editable)
                    });
                }
            };
            reader.readAsDataURL(file);
        }
        e.target.value = ''; // Reset input
    };

    const toggleLock = (e: React.MouseEvent) => {
        e.preventDefault(); 
        e.stopPropagation();
        updateNode(node.id, { locked: !locked });
    };

    // Double click to toggle lock
    const handleDoubleClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (src) {
            updateNode(node.id, { locked: !locked });
        }
    };

    return (
        <div 
            ref={containerRef}
            className={`editable-img-wrapper ${className || ''}`} 
            style={{
                width: '100%', height: '100%',
                overflow: 'hidden', position: 'relative', 
                // Cursor logic: 
                // Locked -> default (or pointer if we want to indicate interaction, but usually default for locked)
                // Unlocked -> grab (to pan)
                cursor: !src ? 'pointer' : (locked ? 'default' : (isDragging ? 'grabbing' : 'grab')),
                // Background - Change black to transparent to avoid "black box" issue
                backgroundColor: src ? 'transparent' : 'rgba(0,0,0,0.02)'
            }}
            onWheel={handleWheel}
            onClick={handleClick}
            onDoubleClick={handleDoubleClick}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            <input type="file" ref={fileInputRef} style={{display:'none'}} accept="image/*" onChange={handleFileChange} />
            
            {src ? (
                <>
                    <img 
                        src={src} 
                        draggable={false}
                        style={{
                            // Always apply transforms
                            transform: `translate(${style.x}px, ${style.y}px) scale(${style.zoom})`,
                            transformOrigin: 'center center',
                            transition: isDragging ? 'none' : 'transform 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                            width: '100%', height: '100%', 
                            objectFit: 'contain', // 使用 contain 确保图片完整显示不被裁切
                            
                            // Pointer events: 
                            // Locked -> none (pass through to container/node)
                            // Unlocked -> auto (capture drag for pan)
                            pointerEvents: locked ? 'none' : 'auto', 
                            filter: forceGrayscale ? 'grayscale(100%) contrast(1.2)' : 'none',
                            userSelect: 'none',
                            position: 'relative', zIndex: 1,
                            willChange: 'transform'
                        }} 
                        onMouseDown={handleMouseDown}
                    />
                    
                    {/* Controls UI (Fade in on Hover) */}
                    <div className="img-controls-overlay" style={{
                        position: 'absolute', top: 6, right: 6, 
                        display: 'flex', gap: 6, zIndex: 9999,
                        opacity: isHovered ? 1 : 0,
                        transition: 'opacity 0.2s',
                        pointerEvents: 'auto'
                    }}>
                        {/* Reset Button (Visible when Unlocked) */}
                        {!locked && (
                            <div 
                                onClick={handleReset} 
                                title={t('img_reset_crop')}
                                style={{
                                    width: 24, height: 24,
                                    background: 'rgba(0,0,0,0.6)', 
                                    color: '#fff', 
                                    borderRadius: 4, 
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    cursor: 'pointer',
                                    backdropFilter: 'blur(4px)',
                                    border: '1px solid rgba(255,255,255,0.2)'
                                }}
                            >
                                <RotateCcw size={12} />
                            </div>
                        )}

                        {/* Lock Button */}
                        <div 
                            onClick={toggleLock} 
                            title={locked ? t('img_unlock_tooltip') : t('img_lock_tooltip')}
                            style={{
                                width: 24, height: 24,
                                background: locked ? 'var(--ef-accent-primary)' : 'rgba(0,0,0,0.6)', 
                                color: '#fff', 
                                borderRadius: 4, 
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                cursor: 'pointer',
                                backdropFilter: 'blur(4px)',
                                border: locked ? '1px solid rgba(0,0,0,0.2)' : '1px solid rgba(255,255,255,0.2)',
                                transition: 'background 0.2s',
                                boxShadow: locked ? '0 0 10px rgba(0,0,0,0.3)' : 'none'
                            }}
                        >
                            {locked ? <Lock size={12} fill="currentColor" /> : <Unlock size={12} />}
                        </div>
                    </div>

                    {/* Hints Overlay */}
                    <div style={{
                        position: 'absolute', bottom: 6, right: 6, 
                        pointerEvents: 'none', 
                        opacity: isHovered ? 0.8 : 0, 
                        color: '#fff',
                        textShadow: '0 1px 2px rgba(0,0,0,0.8)',
                        transition: 'opacity 0.2s', zIndex: 10,
                        display: 'flex', gap: 6
                    }}>
                        {!locked ? (
                            <>
                                <Move size={14} />
                                <ZoomIn size={14} />
                            </>
                        ) : null}
                    </div>
                </>
            ) : (
                <div style={{
                    width:'100%', height:'100%', display:'flex', flexDirection:'column', 
                    alignItems:'center', justifyContent:'center', color: 'var(--ef-text-muted)',
                    gap: 5
                }}>
                    {placeholder || <ImageIcon size={24} opacity={0.5} />}
                </div>
            )}
        </div>
    );
};
