/**
 * 节点 AI 扩展弹窗组件
 * 提供两种扩展方式：按标签扩展 / 自然语言补充
 * 支持拖动移动
 */

import React, { useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence, Variants, useDragControls } from 'framer-motion';
import { X, Sparkles, Tag, MessageSquare, Loader2, Zap } from 'lucide-react';
import { NodeData } from '../../types';
import { useApp } from '../../context/AppProvider';
import { MODAL_ANIMATION, MICRO_ANIMATION } from '../../constants/animations';

interface NodeExpandModalProps {
  node: NodeData;
  isOpen: boolean;
  onClose: () => void;
  onExpandByTag: () => Promise<void>;
  onExpandByPrompt: (prompt: string) => Promise<void>;
}

// 弹窗动画 Variants - 遵循动画规范
const modalVariants: Variants = {
  initial: { 
    opacity: 0, 
    scale: 0.95
  },
  animate: { 
    opacity: 1, 
    scale: 1,
    transition: { 
      type: 'spring',
      duration: MODAL_ANIMATION.duration,
      damping: 25,
      stiffness: 300
    }
  },
  exit: { 
    opacity: 0, 
    scale: 0.95,
    transition: { 
      duration: 0.2 
    }
  }
};

// 按钮动画 Variants - 遵循按钮动画规范
const buttonVariants: Variants = {
  initial: { scale: 1, opacity: 1 },
  whileHover: { 
    scale: MICRO_ANIMATION.scale.hover,
    opacity: MICRO_ANIMATION.opacity.hover,
    transition: { duration: MICRO_ANIMATION.duration, ease: MICRO_ANIMATION.ease }
  },
  whileTap: { 
    scale: MICRO_ANIMATION.scale.tap,
    transition: { duration: MICRO_ANIMATION.duration, ease: MICRO_ANIMATION.ease }
  },
  disabled: {
    opacity: MICRO_ANIMATION.opacity.disabled,
    scale: 1
  }
};

// 选项卡动画 Variants
const optionVariants: Variants = {
  initial: { scale: 1, opacity: 0.8 },
  whileHover: { 
    scale: 1.01,
    opacity: 1,
    transition: { duration: MICRO_ANIMATION.duration }
  },
  whileTap: { 
    scale: 0.98,
    transition: { duration: MICRO_ANIMATION.duration }
  }
};

export const NodeExpandModal: React.FC<NodeExpandModalProps> = ({
  node,
  isOpen,
  onClose,
  onExpandByTag,
  onExpandByPrompt
}) => {
  const { t, tags } = useApp();
  const [mode, setMode] = useState<'tag' | 'prompt'>('tag');
  const [customPrompt, setCustomPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  // 拖动控制
  const dragControls = useDragControls();
  const constraintsRef = useRef<HTMLDivElement>(null);

  // 获取标签显示名称
  const getTagLabel = useCallback((subtype?: string) => {
    if (!subtype) return 'DATA';
    return tags[subtype] || subtype;
  }, [tags]);

  // 按标签扩展
  const handleExpandByTag = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      await onExpandByTag();
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  // 按自然语言扩展
  const handleExpandByPrompt = async () => {
    if (isLoading || !customPrompt.trim()) return;
    setIsLoading(true);
    try {
      await onExpandByPrompt(customPrompt.trim());
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  // 关闭时重置状态
  const handleClose = () => {
    if (isLoading) return;
    setMode('tag');
    setCustomPrompt('');
    onClose();
  };
  
  // 开始拖动
  const startDrag = (event: React.PointerEvent) => {
    dragControls.start(event);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={constraintsRef}
          className="node-expand-modal-container"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="node-expand-modal"
            variants={modalVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            drag
            dragControls={dragControls}
            dragListener={false}
            dragMomentum={false}
            dragConstraints={constraintsRef}
            dragElastic={0.1}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 头部 - 可拖动区域 */}
            <div 
              className="node-expand-modal-header"
              onPointerDown={startDrag}
              style={{ cursor: 'grab' }}
            >
              <div className="node-expand-modal-title">
                <Sparkles size={16} />
                <span>{t('ai_expand_title')}</span>
              </div>
              <div className="node-expand-modal-header-actions">
                <motion.button
                  className="node-expand-modal-close"
                  variants={buttonVariants}
                  initial="initial"
                  whileHover="whileHover"
                  whileTap="whileTap"
                  onClick={handleClose}
                  disabled={isLoading}
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <X size={16} />
                </motion.button>
              </div>
            </div>

            {/* 当前节点信息 */}
            <div className="node-expand-modal-info">
              <div className="node-expand-info-tag">
                <Tag size={12} />
                <span>{getTagLabel(node.subtype)}</span>
              </div>
              <div className="node-expand-info-text">
                {node.text || t('node_unknown')}
              </div>
            </div>

            {/* 扩展模式选择 */}
            <div className="node-expand-modal-options">
              {/* 选项1: 按标签扩展 */}
              <motion.div
                className={`node-expand-option ${mode === 'tag' ? 'active' : ''}`}
                variants={optionVariants}
                initial="initial"
                whileHover="whileHover"
                whileTap="whileTap"
                onClick={() => setMode('tag')}
              >
                <div className="node-expand-option-icon">
                  <Zap size={18} />
                </div>
                <div className="node-expand-option-content">
                  <div className="node-expand-option-title">{t('ai_expand_by_tag')}</div>
                  <div className="node-expand-option-desc">{t('ai_expand_by_tag_desc')}</div>
                </div>
              </motion.div>

              {/* 选项2: 自然语言补充 */}
              <motion.div
                className={`node-expand-option ${mode === 'prompt' ? 'active' : ''}`}
                variants={optionVariants}
                initial="initial"
                whileHover="whileHover"
                whileTap="whileTap"
                onClick={() => setMode('prompt')}
              >
                <div className="node-expand-option-icon">
                  <MessageSquare size={18} />
                </div>
                <div className="node-expand-option-content">
                  <div className="node-expand-option-title">{t('ai_expand_by_prompt')}</div>
                  <div className="node-expand-option-desc">{t('ai_expand_by_prompt_desc')}</div>
                </div>
              </motion.div>
            </div>

            {/* 自然语言输入框 (仅在 prompt 模式显示) */}
            <AnimatePresence>
              {mode === 'prompt' && (
                <motion.div
                  className="node-expand-prompt-input"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <textarea
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder={t('ai_expand_prompt_placeholder')}
                    disabled={isLoading}
                    rows={3}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* 操作按钮 */}
            <div className="node-expand-modal-actions">
              <motion.button
                className="node-expand-btn-cancel"
                variants={buttonVariants}
                initial="initial"
                whileHover="whileHover"
                whileTap="whileTap"
                onClick={handleClose}
                disabled={isLoading}
              >
                {t('btn_cancel')}
              </motion.button>
              <motion.button
                className="node-expand-btn-confirm"
                variants={buttonVariants}
                initial="initial"
                whileHover={isLoading ? undefined : "whileHover"}
                whileTap={isLoading ? undefined : "whileTap"}
                onClick={mode === 'tag' ? handleExpandByTag : handleExpandByPrompt}
                disabled={isLoading || (mode === 'prompt' && !customPrompt.trim())}
              >
                {isLoading ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>{t('ai_btn_process')}</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={14} />
                    <span>{t('ai_expand_confirm')}</span>
                  </>
                )}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default NodeExpandModal;
