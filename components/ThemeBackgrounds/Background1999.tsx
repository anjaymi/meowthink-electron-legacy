import React from 'react';
import { motion } from 'framer-motion';

export const Background1999: React.FC = () => {
    return (
        <div className="bg-deco" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
            {/* 
               The CSS for .bg-deco handles:
               - Radial Gradient Vignette
               - Noise Texture
               - ::before -> Rain Animation
               - ::after -> Fog/Blur Animation
            */}
            
            {/* Explicit Vignette Overlay for stronger effect */}
            <div style={{
                position: 'absolute',
                inset: 0,
                background: 'radial-gradient(circle at 50% 50%, transparent 40%, rgba(20, 10, 5, 0.4) 80%, rgba(0, 0, 0, 0.8) 100%)',
                pointerEvents: 'none',
                zIndex: 1
            }} />
            
            {/* Orange Glow Source (Bottom Left) */}
            <div style={{
                position: 'absolute',
                bottom: '-20%',
                left: '-10%',
                width: '60%',
                height: '60%',
                background: 'radial-gradient(circle, rgba(255, 110, 40, 0.15) 0%, transparent 70%)',
                filter: 'blur(80px)',
                pointerEvents: 'none',
                zIndex: 1,
                mixBlendMode: 'screen'
            }} />
        </div>
    );
};
