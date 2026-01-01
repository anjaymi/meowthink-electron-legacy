import React from 'react';

export const BackgroundZZZ: React.FC = () => {
    return (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0, overflow: 'hidden' }}>
            {/* Base Background Color (Light Gray/Off-White) */}
            <div style={{
                position: 'absolute',
                inset: 0,
                backgroundColor: '#e5e5e5',
                zIndex: 0
            }} />

            {/* Halftone / Scanline Pattern */}
            <div style={{
                position: 'absolute',
                inset: 0,
                backgroundImage: `
                    linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0) 50%, rgba(0,0,0,0.05) 50%, rgba(0,0,0,0.05)),
                    linear-gradient(rgba(0, 0, 0, 0.08) 1px, transparent 1px),
                    linear-gradient(90deg, rgba(0, 0, 0, 0.08) 1px, transparent 1px)
                `,
                backgroundSize: '100% 4px, 40px 40px, 40px 40px',
                zIndex: 1
            }} />

            {/* Vignette Overlay (CRT Curve Shadow) */}
            <div style={{
                position: 'absolute',
                inset: 0,
                background: 'radial-gradient(circle at center, transparent 50%, rgba(0,0,0,0.05) 90%, rgba(0,0,0,0.2) 100%)',
                zIndex: 2,
                pointerEvents: 'none'
            }} />
        </div>
    );
};
