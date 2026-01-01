/**
 * 预览面板组件
 * 实现节点预览和编辑功能
 * 
 * Requirements: 6.1
 */

import React, { memo, useCallback } from 'react';
import { motion, Variants } from 'framer-motion';
import { Network, X, Plus } from 'lucide-react';
import type { IExtractedData, IExtractedAttribute } from '../../types/ai';
import { ANIMATION_CONFIG, buttonVariants, iconButtonVariants } from '../../constants/animations';

// ============================================================================
// 动画配置
// ============================================================================

/**
 * 属性项入场动画 Variants
 */
const attributeItemVariants: Variants = {
  initial: { 
    opacity: 0, 
    scale: 0.95 
  },
  animate: { 
    opacity: 1, 
    scale: 1,
    transition: { 
      duration: ANIMATION_CONFIG.micro.duration,
      ease: ANIMATION_CONFIG.micro.ease,
    },
  },
  exit: { 
    opacity: 0, 
    scale: 0.95,
    transition: { 
      duration: ANIMATION_CONFIG.micro.duration,
    },
  },
};

// ============================================================================
// 类型定义
// ============================================================================

export interface IPreviewPanelProps {
  /** 预览数据 */
  data: IExtractedData;
  /** 数据变化回调 */
  onDataChange: (data: IExtractedData) => void;
  /** 确认生成回调 */
  onConfirm: () => void;
  /** 返回聊天回调 */
  onBack: () => void;
  /** 是否为 1999 主题 */
  is1999Theme?: boolean;
  /** 翻译函数 */
  t: (key: string) => string;
}

// ============================================================================
// 子组件
// ============================================================================

interface IAttributeItemProps {
  attribute: IExtractedAttribute;
  index: number;
  onToggle: (index: number, selected: boolean) => void;
  onTextChange: (index: number, text: string) => void;
  onDelete: (index: number) => void;
  is1999Theme?: boolean;
}

/**
 * 属性项组件
 */
const AttributeItem: React.FC<IAttributeItemProps> = memo(({
  attribute,
  index,
  onToggle,
  onTextChange,
  onDelete,
  is1999Theme = false,
}) => {
  const handleToggle = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    onToggle(index, e.target.checked);
  }, [index, onToggle]);

  const handleTextChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onTextChange(index, e.target.value);
  }, [index, onTextChange]);

  const handleDelete = useCallback(() => {
    onDelete(index);
  }, [index, onDelete]);

  return (
    <motion.div
      variants={attributeItemVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={`flex items-center gap-3 p-3 rounded-lg transition-all ${
        attribute.selected
          ? is1999Theme
            ? 'bg-stone-800/60 border border-amber-600/50'
            : 'bg-white/5 border border-blue-500/30'
          : is1999Theme
          ? 'bg-stone-900/40 border border-transparent'
          : 'bg-white/[0.02] border border-transparent'
      } ${attribute.selected ? 'opacity-100' : 'opacity-50'}`}
    >
      {/* 选择框 */}
      <input
        type="checkbox"
        checked={attribute.selected ?? true}
        onChange={handleToggle}
        className="w-4 h-4 cursor-pointer accent-blue-500"
      />

      {/* 内容区域 */}
      <div className="flex-1 min-w-0">
        <textarea
          value={attribute.text}
          onChange={handleTextChange}
          rows={2}
          className={`w-full bg-transparent border-none text-sm font-medium resize-y outline-none ${
            is1999Theme ? 'text-amber-100' : 'text-white'
          }`}
          style={{ lineHeight: 1.25 }}
        />
        <div className="flex gap-1 mt-1">
          <span
            className={`text-[9px] px-1.5 py-0.5 rounded ${
              is1999Theme
                ? 'bg-stone-700/60 text-amber-200/70'
                : 'bg-white/10 text-white/70'
            }`}
          >
            {attribute.subtype}
          </span>
        </div>
      </div>

      {/* 删除按钮 */}
      <motion.button
        variants={iconButtonVariants}
        initial="initial"
        whileHover="whileHover"
        whileTap="whileTap"
        onClick={handleDelete}
        className="p-1 opacity-30 hover:opacity-100 transition-opacity"
      >
        <X size={14} />
      </motion.button>
    </motion.div>
  );
});

AttributeItem.displayName = 'AttributeItem';

// ============================================================================
// 主组件
// ============================================================================

/**
 * 预览面板组件
 * 显示 AI 提取的数据，支持编辑和选择
 */
export const PreviewPanel: React.FC<IPreviewPanelProps> = ({
  data,
  onDataChange,
  onConfirm,
  onBack,
  is1999Theme = false,
  t,
}) => {
  // 更新名称
  const handleNameChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    onDataChange({ ...data, name: e.target.value });
  }, [data, onDataChange]);

  // 切换属性选中状态
  const handleToggleAttribute = useCallback((index: number, selected: boolean) => {
    const newAttributes = [...data.attributes];
    newAttributes[index] = { ...newAttributes[index], selected };
    onDataChange({ ...data, attributes: newAttributes });
  }, [data, onDataChange]);

  // 更新属性文本
  const handleTextChange = useCallback((index: number, text: string) => {
    const newAttributes = [...data.attributes];
    newAttributes[index] = { ...newAttributes[index], text };
    onDataChange({ ...data, attributes: newAttributes });
  }, [data, onDataChange]);

  // 删除属性
  const handleDeleteAttribute = useCallback((index: number) => {
    const newAttributes = data.attributes.filter((_, i) => i !== index);
    onDataChange({ ...data, attributes: newAttributes });
  }, [data, onDataChange]);

  // 添加新属性
  const handleAddAttribute = useCallback(() => {
    const newAttribute: IExtractedAttribute = {
      text: t('ai_new_attr'),
      subtype: 'DATA',
      selected: true,
    };
    onDataChange({
      ...data,
      attributes: [...data.attributes, newAttribute],
    });
  }, [data, onDataChange, t]);

  // 计算选中数量
  const selectedCount = data.attributes.filter(a => a.selected).length;

  return (
    <div className="flex flex-col h-full">
      {/* 头部 */}
      <div
        className={`flex items-center justify-between px-5 py-3 border-b ${
          is1999Theme ? 'border-amber-700/30' : 'border-white/10'
        }`}
      >
        <div className="flex items-center gap-3">
          <Network size={18} className={is1999Theme ? 'text-amber-500' : 'text-blue-400'} />
          <span className="text-base font-bold">{t('ai_term_title')}</span>
          <span className="text-xs opacity-50">// PREVIEW</span>
        </div>
        <motion.button
          variants={iconButtonVariants}
          initial="initial"
          whileHover="whileHover"
          whileTap="whileTap"
          onClick={onBack}
          className="p-1.5 rounded hover:bg-white/10 transition-colors"
          title={t('ai_back_chat')}
        >
          <X size={18} />
        </motion.button>
      </div>

      {/* 内容区域 */}
      <div className="flex-1 overflow-y-auto p-5">
        {/* 名称输入 */}
        <div className="mb-5">
          <div className="text-[11px] font-bold opacity-50 mb-2">
            {t('ai_root_node_name')}
          </div>
          <input
            type="text"
            value={data.name}
            onChange={handleNameChange}
            className={`w-full text-base font-bold px-3 py-2.5 rounded-lg ${
              is1999Theme
                ? 'bg-stone-800/60 border border-amber-700/30 text-amber-100'
                : 'bg-white/5 border border-white/10 text-white'
            } focus:outline-none focus:ring-1 ${
              is1999Theme ? 'focus:ring-amber-500/50' : 'focus:ring-blue-500/50'
            }`}
          />
        </div>

        {/* 属性列表 */}
        <div className="text-[11px] font-bold opacity-50 mb-3">
          {t('ai_preview_attributes')} ({selectedCount})
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.attributes.map((attr, idx) => (
            <AttributeItem
              key={idx}
              attribute={attr}
              index={idx}
              onToggle={handleToggleAttribute}
              onTextChange={handleTextChange}
              onDelete={handleDeleteAttribute}
              is1999Theme={is1999Theme}
            />
          ))}

          {/* 添加新属性按钮 */}
          <motion.button
            variants={buttonVariants}
            initial="initial"
            whileHover="whileHover"
            whileTap="whileTap"
            onClick={handleAddAttribute}
            className={`flex items-center justify-center gap-2 p-3 rounded-lg border border-dashed transition-opacity opacity-60 hover:opacity-100 ${
              is1999Theme ? 'border-amber-700/50' : 'border-white/20'
            }`}
          >
            <Plus size={14} />
            <span className="text-xs">{t('ai_add_attr')}</span>
          </motion.button>
        </div>
      </div>

      {/* 底部操作栏 */}
      <div
        className={`flex justify-end gap-3 px-5 py-4 border-t ${
          is1999Theme
            ? 'border-amber-700/30 bg-stone-900/40'
            : 'border-white/10 bg-white/[0.02]'
        }`}
      >
        <motion.button
          variants={buttonVariants}
          initial="initial"
          whileHover="whileHover"
          whileTap="whileTap"
          onClick={onBack}
          className={`px-5 py-2 rounded-lg border transition-colors ${
            is1999Theme
              ? 'border-amber-700/50 hover:bg-amber-900/30'
              : 'border-white/20 hover:bg-white/5'
          }`}
        >
          {t('ai_back_chat')}
        </motion.button>
        <motion.button
          variants={buttonVariants}
          initial="initial"
          whileHover="whileHover"
          whileTap="whileTap"
          onClick={onConfirm}
          className={`flex items-center gap-2 px-6 py-2 rounded-lg font-medium transition-colors ${
            is1999Theme
              ? 'bg-amber-600/80 hover:bg-amber-500/80 text-white'
              : 'bg-blue-500/80 hover:bg-blue-400/80 text-white'
          }`}
        >
          <Network size={16} />
          <span>{t('ai_confirm_gen')}</span>
        </motion.button>
      </div>
    </div>
  );
};

export default PreviewPanel;
