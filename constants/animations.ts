/**
 * 动画配置常量
 * 统一管理所有 Framer Motion 动画参数
 * 
 * 规范: 所有 duration, ease, stiffness 参数必须从此文件导入
 */

import type { Variants, Transition } from 'framer-motion';

// ============================================================================
// 基础配置
// ============================================================================

/**
 * 微交互动画配置 (按钮、图标等)
 * Duration: 0.1s - 0.2s
 */
export const MICRO_ANIMATION = {
  duration: 0.15,
  ease: 'easeOut' as const,
  scale: {
    tap: 0.95,
    hover: 1.02,
  },
  opacity: {
    hover: 0.9,
    disabled: 0.5,
  },
} as const;

/**
 * 页面/模态框过渡动画配置
 */
export const PAGE_TRANSITION = {
  duration: 0.3,
  ease: [0.4, 0, 0.2, 1] as const, // ease-out-cubic
} as const;

/**
 * 节点动画配置 (脑图核心)
 */
export const NODE_ANIMATION = {
  duration: 0.2,
  ease: 'easeOut' as const,
  spring: {
    stiffness: 300,
    damping: 30,
  },
} as const;

/**
 * 列表项动画配置
 */
export const LIST_ANIMATION = {
  duration: 0.15,
  staggerChildren: 0.05,
  ease: 'easeOut' as const,
} as const;

// ============================================================================
// 统一导出配置对象
// ============================================================================

export const ANIMATION_CONFIG = {
  micro: MICRO_ANIMATION,
  page: PAGE_TRANSITION,
  node: NODE_ANIMATION,
  list: LIST_ANIMATION,
} as const;

// ============================================================================
// 预定义 Variants
// ============================================================================

/**
 * 按钮动画 Variants
 * 使用方式: <motion.button variants={buttonVariants} initial="initial" whileHover="whileHover" whileTap="whileTap">
 */
export const buttonVariants: Variants = {
  initial: { 
    scale: 1, 
    opacity: 1 
  },
  whileHover: { 
    scale: MICRO_ANIMATION.scale.hover,
    opacity: MICRO_ANIMATION.opacity.hover,
    transition: { 
      duration: MICRO_ANIMATION.duration,
      ease: MICRO_ANIMATION.ease,
    },
  },
  whileTap: { 
    scale: MICRO_ANIMATION.scale.tap,
    transition: { 
      duration: MICRO_ANIMATION.duration,
      ease: MICRO_ANIMATION.ease,
    },
  },
  disabled: {
    opacity: MICRO_ANIMATION.opacity.disabled,
    scale: 1,
  },
};

/**
 * 图标按钮动画 Variants (更轻微的反馈)
 */
export const iconButtonVariants: Variants = {
  initial: { 
    scale: 1, 
    opacity: 0.7 
  },
  whileHover: { 
    scale: 1.05,
    opacity: 1,
    transition: { 
      duration: MICRO_ANIMATION.duration,
      ease: MICRO_ANIMATION.ease,
    },
  },
  whileTap: { 
    scale: 0.9,
    transition: { 
      duration: MICRO_ANIMATION.duration,
      ease: MICRO_ANIMATION.ease,
    },
  },
};

/**
 * 淡入淡出动画 Variants
 */
export const fadeVariants: Variants = {
  initial: { opacity: 0 },
  animate: { 
    opacity: 1,
    transition: { duration: PAGE_TRANSITION.duration },
  },
  exit: { 
    opacity: 0,
    transition: { duration: PAGE_TRANSITION.duration },
  },
};

/**
 * 滑入动画 Variants (从下方)
 */
export const slideUpVariants: Variants = {
  initial: { 
    opacity: 0, 
    y: 20 
  },
  animate: { 
    opacity: 1, 
    y: 0,
    transition: { 
      duration: PAGE_TRANSITION.duration,
      ease: PAGE_TRANSITION.ease,
    },
  },
  exit: { 
    opacity: 0, 
    y: 20,
    transition: { 
      duration: PAGE_TRANSITION.duration,
      ease: PAGE_TRANSITION.ease,
    },
  },
};

/**
 * 缩放淡入动画 Variants (模态框)
 */
export const scaleVariants: Variants = {
  initial: { 
    opacity: 0, 
    scale: 0.95 
  },
  animate: { 
    opacity: 1, 
    scale: 1,
    transition: { 
      duration: PAGE_TRANSITION.duration,
      ease: PAGE_TRANSITION.ease,
    },
  },
  exit: { 
    opacity: 0, 
    scale: 0.95,
    transition: { 
      duration: PAGE_TRANSITION.duration,
      ease: PAGE_TRANSITION.ease,
    },
  },
};

/**
 * 列表容器动画 Variants
 */
export const listContainerVariants: Variants = {
  initial: { opacity: 0 },
  animate: { 
    opacity: 1,
    transition: { 
      staggerChildren: LIST_ANIMATION.staggerChildren,
    },
  },
  exit: { opacity: 0 },
};

/**
 * 列表项动画 Variants
 */
export const listItemVariants: Variants = {
  initial: { 
    opacity: 0, 
    x: -10 
  },
  animate: { 
    opacity: 1, 
    x: 0,
    transition: { 
      duration: LIST_ANIMATION.duration,
      ease: LIST_ANIMATION.ease,
    },
  },
  exit: { 
    opacity: 0, 
    x: -10,
    transition: { 
      duration: LIST_ANIMATION.duration,
    },
  },
};

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 创建自定义按钮 Variants
 * @param options 自定义选项
 * @returns Variants 对象
 */
export const createButtonVariants = (options?: {
  hoverScale?: number;
  tapScale?: number;
  duration?: number;
}): Variants => {
  const {
    hoverScale = MICRO_ANIMATION.scale.hover,
    tapScale = MICRO_ANIMATION.scale.tap,
    duration = MICRO_ANIMATION.duration,
  } = options || {};

  return {
    initial: { scale: 1, opacity: 1 },
    whileHover: { 
      scale: hoverScale,
      transition: { duration, ease: MICRO_ANIMATION.ease },
    },
    whileTap: { 
      scale: tapScale,
      transition: { duration, ease: MICRO_ANIMATION.ease },
    },
  };
};

/**
 * 获取 reduced motion 安全的 Variants
 * @param variants 原始 Variants
 * @param shouldReduceMotion 是否减少动画
 * @returns 处理后的 Variants
 */
export const getReducedMotionVariants = (
  variants: Variants,
  shouldReduceMotion: boolean
): Variants => {
  if (shouldReduceMotion) {
    return {};
  }
  return variants;
};

// ============================================================================
// 主题特有动效配置
// ============================================================================

/**
 * 1999 主题 - 黑胶唱片动效
 */
export const VINYL_ANIMATION = {
  spinDuration: 5,
  slideOut: {
    duration: 1.2,
    ease: 'elastic.out(1, 0.75)',
  },
  slideIn: {
    duration: 0.8,
    ease: 'back.in(1.2)',
  },
  spinUp: {
    duration: 2,
    ease: 'power2.in',
  },
  spinDown: {
    duration: 0.6,
    ease: 'power2.out',
  },
  brake: {
    duration: 0.3,
    ease: 'power2.out',
  },
  resume: {
    duration: 1.5,
    ease: 'elastic.out(1, 0.5)',
  },
  float: {
    y: '1.5%',
    duration: 1.5,
    ease: 'sine.inOut',
  },
  typewriterInterval: 30,
} as const;

/**
 * 全息投影动效 (Lab/1999/Nintendo/iOS/ZZZ/Arknights 等)
 */
export const HOLOGRAM_ANIMATION = {
  breathe: {
    duration: 2,
    ease: 'sine.inOut',
  },
  flicker: {
    duration: 0.1,
  },
  initialOpacity: 0.5,
  initialScale: 0.9,
} as const;

/**
 * Glitch 故障效果
 */
export const GLITCH_ANIMATION = {
  slice: {
    duration: 0.05,
  },
  displacement: {
    max: 40,
  },
  decompose: {
    interval: 0.08,
    steps: 5,
  },
} as const;

/**
 * 模态框动效
 */
export const MODAL_ANIMATION = {
  duration: 0.4,
  type: 'spring' as const,
  initial: { scale: 0.95, opacity: 0, y: 20 },
  animate: { scale: 1, opacity: 1, y: 0 },
  exit: { scale: 0.95, opacity: 0, y: 20 },
} as const;

/**
 * 侧边栏动效
 */
export const SIDEBAR_ANIMATION = {
  duration: 0.3,
  ease: 'easeOut' as const,
  collapsedX: -260,
} as const;

/**
 * 节点拖拽动效
 */
export const NODE_DRAG_ANIMATION = {
  spring: {
    damping: 25,
    stiffness: 300,
  },
  dragScale: 1.02,
} as const;

/**
 * 缩放动效 (Stage)
 */
export const ZOOM_ANIMATION = {
  spring: {
    stiffness: 300,
    damping: 30,
  },
} as const;

// ============================================================================
// 主题动效统一导出
// ============================================================================

export const THEME_ANIMATION = {
  vinyl: VINYL_ANIMATION,
  hologram: HOLOGRAM_ANIMATION,
  glitch: GLITCH_ANIMATION,
} as const;

// ============================================================================
// 预定义模态框 Variants
// ============================================================================

/**
 * 模态框动画 Variants
 */
export const modalVariants: Variants = {
  initial: MODAL_ANIMATION.initial,
  animate: {
    ...MODAL_ANIMATION.animate,
    transition: { 
      type: MODAL_ANIMATION.type, 
      duration: MODAL_ANIMATION.duration 
    },
  },
  exit: {
    ...MODAL_ANIMATION.exit,
    transition: { 
      duration: MODAL_ANIMATION.duration 
    },
  },
};

// ============================================================================
// 类型导出
// ============================================================================

export type AnimationConfig = typeof ANIMATION_CONFIG;
export type MicroAnimationConfig = typeof MICRO_ANIMATION;
export type ThemeAnimationConfig = typeof THEME_ANIMATION;
export type ModalAnimationConfig = typeof MODAL_ANIMATION;
