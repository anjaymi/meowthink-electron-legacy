import React from 'react';

export const BackgroundOctopath: React.FC = () => {
    return (
        <div className="bg-layer" style={{ 
            position: 'absolute', 
            inset: 0, 
            pointerEvents: 'none', 
            zIndex: 0,
            backgroundColor: '#e3d8c4',
            backgroundImage: `
                radial-gradient(circle at 50% 50%, transparent 10%, rgba(44, 36, 27, 0.4) 50%, rgba(15, 12, 10, 0.95) 100%),
                url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.5'/%3E%3C/svg%3E"),
                radial-gradient(circle at 20% 30%, rgba(139, 115, 85, 0.15) 0%, transparent 40%),
                radial-gradient(circle at 80% 70%, rgba(139, 115, 85, 0.15) 0%, transparent 40%)
            `,
            backgroundBlendMode: 'multiply, overlay, normal, normal',
            backgroundSize: 'cover, 120px 120px, cover, cover'
        }}>
            {/* Dust Motes Animation Container */}
            <div className="bg-deco" style={{ position: 'absolute', inset: 0 }} />
        </div>
    );
};
