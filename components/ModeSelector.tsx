import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { User, MapPin, Sparkles, Tv, Radio, BookOpen, Crosshair, Zap } from 'lucide-react';
import { useApp } from '../context/AppProvider';
import { MODAL_ANIMATION, MICRO_ANIMATION } from '../constants/animations';
import { AppMode, Theme } from '../types';

// 模式卡片动画 Variants
const cardVariants: Variants = {
    initial: { scale: 1, opacity: 1 },
    whileHover: { 
        scale: MICRO_ANIMATION.scale.hover,
        transition: { duration: MICRO_ANIMATION.duration, ease: MICRO_ANIMATION.ease }
    },
    whileTap: { 
        scale: MICRO_ANIMATION.scale.tap,
        transition: { duration: MICRO_ANIMATION.duration, ease: MICRO_ANIMATION.ease }
    },
};

// 主题样式配置 - 根据各主题设置页面的美术风格适配
const getThemeStyles = (theme: Theme) => {
    switch (theme) {
        case 'lab':
            // Lab: 浅灰工业风，橙红+绿色，圆角
            return {
                overlay: 'rgba(0, 0, 0, 0.4)',
                modalBg: '#f5f5f5',
                modalBorder: '1px solid #ddd',
                titleColor: '#FF5722',
                textColor: '#333',
                mutedColor: '#888',
                cardBg: '#fff',
                cardBorder: '1px solid #ddd',
                cardActiveBg: '#FF5722',
                cardActiveColor: '#fff',
                tagBg: '#eee',
                tagActiveBg: 'rgba(255,255,255,0.3)',
                accentPrimary: '#FF5722',
                accentSecondary: '#4CAF50',
                fontFamily: 'var(--font-code)',
                borderRadius: 8,
                // 装饰元素
                hasCornerDeco: true,
                hasStripes: false,
                hasPaperTexture: false,
                hasGoldBorder: false,
                hasDotPattern: false,
                boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
            };
        case 'zzz':
            // ZZZ: 浅灰+黄色，圆角，粗黑边框，斜条纹背景
            return {
                overlay: 'rgba(0, 0, 0, 0.4)',
                modalBg: '#e5e5e5',
                modalBorder: '3px solid #000',
                titleColor: '#000',
                textColor: '#000',
                mutedColor: '#555',
                cardBg: '#fff',
                cardBorder: '2px solid #000',
                cardActiveBg: '#FFEE00',
                cardActiveColor: '#000',
                tagBg: '#e0e0e0',
                tagActiveBg: 'rgba(0,0,0,0.1)',
                accentPrimary: '#FFEE00',
                accentSecondary: '#00FFFF',
                fontFamily: '"Rajdhani", var(--font-code), sans-serif',
                borderRadius: 8,
                // 装饰元素
                hasCornerDeco: false,
                hasStripes: true,
                hasPaperTexture: false,
                hasGoldBorder: false,
                hasDotPattern: false,
                boxShadow: '4px 4px 0 rgba(0,0,0,0.3)',
            };
        case 'arknights':
            // Arknights: 白色背景，青色+黄色高亮，科技感角标
            return {
                overlay: 'rgba(0, 0, 0, 0.5)',
                modalBg: '#f8f8f8',
                modalBorder: '1px solid #ddd',
                titleColor: '#00A8CC',
                textColor: '#333',
                mutedColor: '#888',
                cardBg: '#fff',
                cardBorder: '1px solid #ddd',
                cardActiveBg: '#00BCD4',
                cardActiveColor: '#fff',
                tagBg: '#eee',
                tagActiveBg: 'rgba(255,255,255,0.3)',
                accentPrimary: '#00BCD4',
                accentSecondary: '#FFC107',
                fontFamily: 'var(--font-code)',
                borderRadius: 2,
                // 装饰元素
                hasCornerDeco: true,
                hasStripes: false,
                hasPaperTexture: false,
                hasGoldBorder: false,
                hasDotPattern: false,
                boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
            };
        case '1999':
            // 1999: 羊皮纸质感，橙棕色，复古打字机风格
            return {
                overlay: 'rgba(20, 15, 10, 0.6)',
                modalBg: '#dad8d4',
                modalBorder: '2px solid #2C1810',
                titleColor: '#2C1810',
                textColor: '#2C1810',
                mutedColor: '#7A6A60',
                cardBg: '#F7F4EB',
                cardBorder: '1px solid #ad8d62',
                cardActiveBg: '#b86839',
                cardActiveColor: '#F7F4EB',
                tagBg: '#e8e0d0',
                tagActiveBg: 'rgba(255,255,255,0.5)',
                accentPrimary: '#b86839',
                accentSecondary: '#B71C1C',
                fontFamily: '"Cinzel", serif',
                borderRadius: 0,
                // 装饰元素
                hasCornerDeco: false,
                hasStripes: false,
                hasPaperTexture: true,
                hasGoldBorder: false,
                hasDotPattern: false,
                boxShadow: '0 8px 30px rgba(44, 24, 16, 0.3)',
            };
        case 'octopath':
            // Octopath: 深棕+金色，中世纪幻想，羊皮纸
            return {
                overlay: 'rgba(15, 10, 5, 0.75)',
                modalBg: '#1a1816',
                modalBorder: '2px solid #c5a059',
                titleColor: '#c5a059',
                textColor: '#dcd6ce',
                mutedColor: '#a89f91',
                cardBg: '#2b2622',
                cardBorder: '1px solid #4a443e',
                cardActiveBg: '#c5a059',
                cardActiveColor: '#1a1816',
                tagBg: '#3a322b',
                tagActiveBg: 'rgba(197,160,89,0.2)',
                accentPrimary: '#c5a059',
                accentSecondary: '#8b3a3a',
                fontFamily: '"Cinzel", serif',
                borderRadius: 0,
                // 装饰元素
                hasCornerDeco: false,
                hasStripes: false,
                hasPaperTexture: false,
                hasGoldBorder: true,
                hasDotPattern: false,
                boxShadow: '0 10px 40px rgba(0,0,0,0.6)',
            };
        case 'deathstranding':
            // Death Stranding: 浅灰+蓝色，简洁科技
            return {
                overlay: 'rgba(0, 0, 0, 0.4)',
                modalBg: '#f8f8f8',
                modalBorder: '1px solid #00BFFF',
                titleColor: '#00BFFF',
                textColor: '#111',
                mutedColor: '#666',
                cardBg: '#fff',
                cardBorder: '1px solid #ddd',
                cardActiveBg: '#00BFFF',
                cardActiveColor: '#fff',
                tagBg: '#e8e8e8',
                tagActiveBg: 'rgba(255,255,255,0.5)',
                accentPrimary: '#00BFFF',
                accentSecondary: '#FF6B35',
                fontFamily: 'var(--font-code)',
                borderRadius: 4,
                // 装饰元素
                hasCornerDeco: false,
                hasStripes: false,
                hasPaperTexture: false,
                hasGoldBorder: false,
                hasDotPattern: false,
                boxShadow: '0 4px 20px rgba(0,191,255,0.15)',
            };
        case 'splatoon':
            // Splatoon: 白色背景，荧光绿+粉色，涂鸦风格，大圆角，网点装饰
            return {
                overlay: 'rgba(0, 0, 0, 0.4)',
                modalBg: '#fff',
                modalBorder: '3px solid #000',
                titleColor: '#D4FF00',
                textColor: '#000',
                mutedColor: '#666',
                cardBg: '#fff',
                cardBorder: '2px solid #000',
                cardActiveBg: '#D4FF00',
                cardActiveColor: '#000',
                tagBg: '#f0f0f0',
                tagActiveBg: 'rgba(0,0,0,0.1)',
                accentPrimary: '#D4FF00',
                accentSecondary: '#FF00FF',
                fontFamily: 'var(--font-ui)',
                borderRadius: 12,
                // 装饰元素
                hasCornerDeco: false,
                hasStripes: false,
                hasPaperTexture: false,
                hasGoldBorder: false,
                hasDotPattern: true,
                boxShadow: '4px 4px 0 rgba(0,0,0,0.2)',
            };
        case 'ios':
        default:
            // iOS: 毛玻璃，蓝色高亮，大圆角
            return {
                overlay: 'rgba(0, 0, 0, 0.4)',
                modalBg: 'rgba(255,255,255,0.95)',
                modalBorder: 'none',
                titleColor: '#1d1d1f',
                textColor: '#1d1d1f',
                mutedColor: '#86868b',
                cardBg: '#fff',
                cardBorder: '1px solid #d2d2d7',
                cardActiveBg: '#007AFF',
                cardActiveColor: '#fff',
                tagBg: '#e8e8ed',
                tagActiveBg: 'rgba(255,255,255,0.5)',
                accentPrimary: '#007AFF',
                accentSecondary: '#34C759',
                fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif',
                borderRadius: 16,
                // 装饰元素
                hasCornerDeco: false,
                hasStripes: false,
                hasPaperTexture: false,
                hasGoldBorder: false,
                hasDotPattern: false,
                boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
            };
    }
};

// 主题特定图标
const getThemeIcon = (theme: Theme) => {
    switch (theme) {
        case 'zzz': return Tv;
        case 'arknights': return Radio;
        case '1999': return BookOpen;
        case 'deathstranding': return Crosshair;
        case 'splatoon': return Zap;
        default: return Sparkles;
    }
};

interface ModeSelectorProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (mode: AppMode) => void;
}

export const ModeSelector: React.FC<ModeSelectorProps> = ({ isOpen, onClose, onSelect }) => {
    const { t, config } = useApp();
    const theme = config.theme || 'lab';
    const styles = getThemeStyles(theme);
    const ThemeIcon = getThemeIcon(theme);
    
    const handleSelect = (mode: AppMode) => {
        onSelect(mode);
        onClose();
    };

    const isCharActive = config.mode === 'character';
    const isSceneActive = config.mode === 'scene';

    // ZZZ 斜条纹背景样式
    const zzzStripeBg = theme === 'zzz' ? {
        backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(0,0,0,0.03) 10px, rgba(0,0,0,0.03) 20px)',
    } : {};

    // 1999 纸张纹理
    const paperTextureBg = styles.hasPaperTexture ? {
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.1'/%3E%3C/svg%3E")`,
    } : {};

    // Splatoon 网点装饰
    const dotPatternBg = styles.hasDotPattern ? {
        backgroundImage: `radial-gradient(circle, rgba(0,0,0,0.08) 1px, transparent 1px)`,
        backgroundSize: '8px 8px',
    } : {};

    // 使用 createPortal 将弹窗渲染到 body，确保遮罩覆盖全屏
    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <motion.div 
                    className="modal-overlay mode-selector-overlay"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: MODAL_ANIMATION.duration * 0.5 }}
                    onClick={onClose}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: styles.overlay,
                        backdropFilter: theme === 'ios' ? 'blur(20px)' : 'blur(4px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 99999
                    }}
                >
                    <motion.div
                        className={`mode-selector-modal theme-${theme}`}
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            position: 'relative',
                            zIndex: 2,
                            background: styles.modalBg,
                            border: styles.modalBorder,
                            borderRadius: styles.borderRadius,
                            padding: theme === 'zzz' ? 24 : 32,
                            maxWidth: 560,
                            width: '90%',
                            boxShadow: styles.boxShadow,
                            fontFamily: styles.fontFamily,
                            ...zzzStripeBg,
                            ...paperTextureBg,
                            ...dotPatternBg,
                        }}
                    >
                        {/* Octopath 金色双线边框装饰 */}
                        {styles.hasGoldBorder && (
                            <div style={{
                                position: 'absolute',
                                inset: 6,
                                border: '1px solid #c5a05966',
                                pointerEvents: 'none',
                            }} />
                        )}

                        {/* 标题区域 */}
                        <div style={{ 
                            textAlign: 'center', 
                            marginBottom: 24,
                            paddingBottom: theme === '1999' ? 16 : 0,
                            borderBottom: theme === '1999' ? '2px solid #2C1810' : 'none',
                        }}>
                            <div style={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                justifyContent: 'center', 
                                gap: 10, 
                                marginBottom: 8 
                            }}>
                                <ThemeIcon size={20} color={styles.titleColor} />
                                <h2 style={{ 
                                    fontSize: theme === 'zzz' ? 18 : 20, 
                                    fontWeight: theme === '1999' || theme === 'octopath' ? 400 : 700, 
                                    color: styles.titleColor,
                                    margin: 0,
                                    letterSpacing: theme === 'zzz' ? '3px' : theme === 'lab' ? '2px' : '0.5px',
                                    textTransform: theme === 'lab' || theme === 'zzz' || theme === 'arknights' ? 'uppercase' : 'none',
                                }}>
                                    {t('mode_select_title')}
                                </h2>
                            </div>
                            <p style={{ 
                                fontSize: 12, 
                                color: styles.mutedColor,
                                margin: 0,
                            }}>
                                {t('mode_select_desc')}
                            </p>
                        </div>

                        {/* 模式卡片容器 */}
                        <div style={{ 
                            display: 'grid', 
                            gridTemplateColumns: 'repeat(3, 1fr)', 
                            gap: theme === 'zzz' ? 12 : 16 
                        }}>
                            {/* 角色模式卡片 */}
                            <motion.div
                                variants={cardVariants}
                                initial="initial"
                                whileHover="whileHover"
                                whileTap="whileTap"
                                onClick={() => handleSelect('character')}
                                style={{
                                    background: isCharActive ? styles.cardActiveBg : styles.cardBg,
                                    border: isCharActive 
                                        ? (theme === 'zzz' ? '3px solid #000' : `2px solid ${styles.accentPrimary}`)
                                        : styles.cardBorder,
                                    borderRadius: styles.borderRadius,
                                    padding: theme === 'zzz' ? 16 : 20,
                                    cursor: 'pointer',
                                    position: 'relative',
                                    overflow: 'hidden',
                                    boxShadow: theme === 'zzz' && isCharActive ? '3px 3px 0 rgba(0,0,0,0.2)' : 'none',
                                }}
                            >
                                {/* Lab/Arknights 角标装饰 */}
                                {styles.hasCornerDeco && (
                                    <div style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        width: 16,
                                        height: 16,
                                        borderLeft: `2px solid ${isCharActive ? styles.cardActiveColor : styles.accentPrimary}`,
                                        borderTop: `2px solid ${isCharActive ? styles.cardActiveColor : styles.accentPrimary}`,
                                    }} />
                                )}

                                {/* Octopath 红色缎带装饰 */}
                                {theme === 'octopath' && (
                                    <div style={{
                                        position: 'absolute',
                                        top: 0,
                                        bottom: 0,
                                        left: 0,
                                        width: 3,
                                        background: isCharActive ? '#1a1816' : '#8b3a3a',
                                        opacity: 0.8,
                                    }} />
                                )}
                                
                                {/* 图标 */}
                                <div style={{ 
                                    width: 40, 
                                    height: 40, 
                                    borderRadius: theme === 'zzz' ? 6 : styles.borderRadius,
                                    background: isCharActive 
                                        ? (theme === 'zzz' ? 'rgba(0,0,0,0.1)' : 'rgba(0,0,0,0.15)') 
                                        : styles.accentPrimary,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginBottom: 12,
                                    border: theme === 'zzz' ? '2px solid #333' : 'none',
                                }}>
                                    <User size={20} color={isCharActive ? styles.cardActiveColor : (theme === 'zzz' ? '#000' : '#fff')} />
                                </div>

                                {/* 标题 */}
                                <h3 style={{ 
                                    fontSize: 14, 
                                    fontWeight: theme === '1999' || theme === 'octopath' ? 500 : 700, 
                                    color: isCharActive ? styles.cardActiveColor : styles.textColor,
                                    marginBottom: 4,
                                    letterSpacing: theme === 'zzz' ? '2px' : theme === 'lab' ? '1px' : 0,
                                    textTransform: theme === 'lab' || theme === 'zzz' ? 'uppercase' : 'none',
                                }}>
                                    {t('mode_character')}
                                </h3>

                                {/* 描述 */}
                                <p style={{ 
                                    fontSize: 10, 
                                    color: isCharActive ? styles.cardActiveColor : styles.mutedColor,
                                    lineHeight: 1.4,
                                    margin: 0,
                                    marginBottom: 10,
                                    opacity: isCharActive ? 0.85 : 1,
                                }}>
                                    {t('mode_character_desc')}
                                </p>

                                {/* 标签 */}
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                    {['发型', '武器', '服装', '阵营', '性格'].map(tag => (
                                        <span key={tag} style={{
                                            fontSize: 9,
                                            padding: '2px 5px',
                                            borderRadius: styles.borderRadius > 4 ? 4 : styles.borderRadius,
                                            background: isCharActive ? styles.tagActiveBg : styles.tagBg,
                                            color: isCharActive ? styles.cardActiveColor : styles.mutedColor,
                                            border: theme === 'zzz' ? '1px solid #333' : 'none',
                                        }}>
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                            </motion.div>

                            {/* 场景模式卡片 */}
                            <motion.div
                                variants={cardVariants}
                                initial="initial"
                                whileHover="whileHover"
                                whileTap="whileTap"
                                onClick={() => handleSelect('scene')}
                                style={{
                                    background: isSceneActive ? styles.cardActiveBg : styles.cardBg,
                                    border: isSceneActive 
                                        ? (theme === 'zzz' ? '3px solid #000' : `2px solid ${styles.accentPrimary}`)
                                        : styles.cardBorder,
                                    borderRadius: styles.borderRadius,
                                    padding: theme === 'zzz' ? 16 : 20,
                                    cursor: 'pointer',
                                    position: 'relative',
                                    overflow: 'hidden',
                                    boxShadow: theme === 'zzz' && isSceneActive ? '3px 3px 0 rgba(0,0,0,0.2)' : 'none',
                                }}
                            >
                                {/* Lab/Arknights 角标装饰 */}
                                {styles.hasCornerDeco && (
                                    <div style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        width: 16,
                                        height: 16,
                                        borderLeft: `2px solid ${isSceneActive ? styles.cardActiveColor : styles.accentSecondary}`,
                                        borderTop: `2px solid ${isSceneActive ? styles.cardActiveColor : styles.accentSecondary}`,
                                    }} />
                                )}

                                {/* Octopath 红色缎带装饰 */}
                                {theme === 'octopath' && (
                                    <div style={{
                                        position: 'absolute',
                                        top: 0,
                                        bottom: 0,
                                        left: 0,
                                        width: 3,
                                        background: isSceneActive ? '#1a1816' : '#8b3a3a',
                                        opacity: 0.8,
                                    }} />
                                )}
                                
                                {/* 图标 */}
                                <div style={{ 
                                    width: 40, 
                                    height: 40, 
                                    borderRadius: theme === 'zzz' ? 6 : styles.borderRadius,
                                    background: isSceneActive 
                                        ? (theme === 'zzz' ? 'rgba(0,0,0,0.1)' : 'rgba(0,0,0,0.15)') 
                                        : styles.accentSecondary,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginBottom: 12,
                                    border: theme === 'zzz' ? '2px solid #333' : 'none',
                                }}>
                                    <MapPin size={20} color={isSceneActive ? styles.cardActiveColor : (theme === 'zzz' ? '#000' : '#fff')} />
                                </div>

                                {/* 标题 */}
                                <h3 style={{ 
                                    fontSize: 14, 
                                    fontWeight: theme === '1999' || theme === 'octopath' ? 500 : 700, 
                                    color: isSceneActive ? styles.cardActiveColor : styles.textColor,
                                    marginBottom: 4,
                                    letterSpacing: theme === 'zzz' ? '2px' : theme === 'lab' ? '1px' : 0,
                                    textTransform: theme === 'lab' || theme === 'zzz' ? 'uppercase' : 'none',
                                }}>
                                    {t('mode_scene')}
                                </h3>

                                {/* 描述 */}
                                <p style={{ 
                                    fontSize: 10, 
                                    color: isSceneActive ? styles.cardActiveColor : styles.mutedColor,
                                    lineHeight: 1.4,
                                    margin: 0,
                                    marginBottom: 10,
                                    opacity: isSceneActive ? 0.85 : 1,
                                }}>
                                    {t('mode_scene_desc')}
                                </p>

                                {/* 标签 */}
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                    {['视角', '透视', '光源', '氛围', '构图'].map(tag => (
                                        <span key={tag} style={{
                                            fontSize: 9,
                                            padding: '2px 5px',
                                            borderRadius: styles.borderRadius > 4 ? 4 : styles.borderRadius,
                                            background: isSceneActive ? styles.tagActiveBg : styles.tagBg,
                                            color: isSceneActive ? styles.cardActiveColor : styles.mutedColor,
                                            border: theme === 'zzz' ? '1px solid #333' : 'none',
                                        }}>
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                            </motion.div>
                        </div>

                        {/* 底部提示 */}
                        <p style={{ 
                            textAlign: 'center', 
                            fontSize: 10, 
                            color: styles.mutedColor,
                            marginTop: 16,
                            marginBottom: 0,
                        }}>
                            {t('mode_switch_hint')}
                        </p>
                        
                        {/* 底部装饰线 */}
                        {(theme === 'lab' || theme === 'arknights') && (
                            <div style={{
                                marginTop: 16,
                                height: 2,
                                background: `linear-gradient(90deg, transparent, ${styles.accentPrimary}, transparent)`,
                                opacity: 0.4,
                            }} />
                        )}

                        {/* ZZZ 底部黄色条 */}
                        {theme === 'zzz' && (
                            <div style={{
                                marginTop: 16,
                                height: 4,
                                background: '#FFEE00',
                            }} />
                        )}
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
};
