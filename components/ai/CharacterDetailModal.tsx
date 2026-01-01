/**
 * Character Detail Modal - 角色详情弹窗
 * 显示角色完整信息和操作按钮
 */

import React from 'react';
import { 
  X, 
  Check, 
  Copy, 
  Download, 
  Edit, 
  Trash2, 
  Sparkles,
  BookOpen,
  Palette,
  Lightbulb,
  Quote,
  Tag,
  Zap,
  Users
} from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

type StyleCategory = 'fantasy' | 'cyberpunk' | 'urban' | 'horror';
type NodeSubtype = 'FACTION' | 'WEAPON' | 'OUTFIT' | 'PSYCH' | 'TRAIT' | 'DATA';

interface CharacterTemplate {
  id: string;
  name: { zh?: string; en?: string };
  category: StyleCategory;
  lore?: string;
  medium?: string;
  aesthetic?: string;
  inspiration?: string;
  quote?: string;
  positioning?: string[];
  rarity?: number;
  element?: string;
  role?: string;
  tags?: string[];
  avatar?: string;
  isGenerated?: boolean;
  sourceCharacters?: string[];
  createdAt?: number;
}

interface TagMappingPreview {
  attribute: string;
  value: string;
  subtype: NodeSubtype;
}

// ============================================================================
// Constants
// ============================================================================

const STYLE_CATEGORIES: Record<StyleCategory, { zh: string; en: string; icon: string }> = {
  fantasy: { zh: '西幻类', en: 'Fantasy', icon: '🏰' },
  cyberpunk: { zh: '机能类', en: 'Cyberpunk', icon: '🤖' },
  urban: { zh: '潮酷类', en: 'Urban', icon: '🎨' },
  horror: { zh: '怪谈类', en: 'Horror', icon: '👻' },
};

const RARITY_COLORS: Record<number, string> = {
  1: '#9ca3af',
  2: '#22c55e',
  3: '#3b82f6',
  4: '#a855f7',
  5: '#f59e0b',
  6: '#ef4444',
};

const SUBTYPE_COLORS: Record<NodeSubtype, string> = {
  FACTION: '#3b82f6',
  WEAPON: '#ef4444',
  OUTFIT: '#a855f7',
  PSYCH: '#ec4899',
  TRAIT: '#22c55e',
  DATA: '#6b7280',
};

const SUBTYPE_NAMES: Record<NodeSubtype, { zh: string; en: string }> = {
  FACTION: { zh: '阵营', en: 'Faction' },
  WEAPON: { zh: '武器', en: 'Weapon' },
  OUTFIT: { zh: '服装', en: 'Outfit' },
  PSYCH: { zh: '心理', en: 'Psychology' },
  TRAIT: { zh: '特质', en: 'Trait' },
  DATA: { zh: '数据', en: 'Data' },
};

// ============================================================================
// Props
// ============================================================================

interface CharacterDetailModalProps {
  character: CharacterTemplate;
  isOpen: boolean;
  onClose: () => void;
  isSelected?: boolean;
  onSelect?: () => void;
  onGenerateVariant?: () => void;
  onExport?: (format: 'json' | 'markdown' | 'node') => void;
  onFork?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  tagMappingPreview?: TagMappingPreview[];
  isBuiltIn?: boolean;
  language?: 'zh' | 'en';
}

// ============================================================================
// Component
// ============================================================================

export const CharacterDetailModal: React.FC<CharacterDetailModalProps> = ({
  character,
  isOpen,
  onClose,
  isSelected = false,
  onSelect,
  onGenerateVariant,
  onExport,
  onFork,
  onEdit,
  onDelete,
  tagMappingPreview = [],
  isBuiltIn = false,
  language = 'zh',
}) => {
  const isZh = language === 'zh';
  
  if (!isOpen) return null;
  
  const name = isZh 
    ? (character.name.zh || character.name.en || 'Unknown')
    : (character.name.en || character.name.zh || 'Unknown');
  
  const categoryInfo = STYLE_CATEGORIES[character.category];
  const rarityColor = RARITY_COLORS[character.rarity || 1];
  
  // Generate default tag mapping preview if not provided
  const mappingPreview: TagMappingPreview[] = tagMappingPreview.length > 0 
    ? tagMappingPreview 
    : [
        character.medium && { attribute: isZh ? '介质' : 'Medium', value: character.medium, subtype: 'TRAIT' as NodeSubtype },
        character.aesthetic && { attribute: isZh ? '香调' : 'Aesthetic', value: character.aesthetic, subtype: 'OUTFIT' as NodeSubtype },
        character.inspiration && { attribute: isZh ? '灵感' : 'Inspiration', value: character.inspiration, subtype: 'DATA' as NodeSubtype },
        character.quote && { attribute: isZh ? '语录' : 'Quote', value: character.quote, subtype: 'PSYCH' as NodeSubtype },
        character.positioning?.length && { attribute: isZh ? '定位' : 'Positioning', value: character.positioning.join(', '), subtype: 'FACTION' as NodeSubtype },
      ].filter(Boolean) as TagMappingPreview[];
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div 
        className="relative w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-xl bg-[var(--bg-primary)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-4 border-b border-[var(--border-color)]">
          <div className="flex items-start gap-4">
            {/* Avatar */}
            <div 
              className="w-20 h-20 rounded-lg flex items-center justify-center text-4xl flex-shrink-0"
              style={{ backgroundColor: `${rarityColor}20` }}
            >
              {character.avatar ? (
                <img 
                  src={character.avatar} 
                  alt={name}
                  className="w-full h-full object-cover rounded-lg"
                />
              ) : (
                <span>{categoryInfo.icon}</span>
              )}
            </div>
            
            {/* Basic info */}
            <div>
              <h2 className="text-xl font-bold">{name}</h2>
              <div className="flex items-center gap-2 mt-1 text-sm text-[var(--text-secondary)]">
                <span>{categoryInfo.icon} {isZh ? categoryInfo.zh : categoryInfo.en}</span>
                <span>•</span>
                <span style={{ color: rarityColor }}>
                  {'⭐'.repeat(character.rarity || 1)}
                </span>
              </div>
              {character.element && (
                <div className="mt-1 text-sm">
                  <span className="text-[var(--text-secondary)]">{isZh ? '元素' : 'Element'}: </span>
                  <span>{character.element}</span>
                </div>
              )}
              {character.role && (
                <div className="text-sm">
                  <span className="text-[var(--text-secondary)]">{isZh ? '定位' : 'Role'}: </span>
                  <span>{character.role}</span>
                </div>
              )}
            </div>
          </div>
          
          <button
            className="p-2 rounded-lg hover:bg-[var(--hover-bg)] transition-colors"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        
        {/* Content */}
        <div className="overflow-y-auto max-h-[calc(90vh-200px)] p-4 space-y-4">
          {/* Lore */}
          {character.lore && (
            <div className="p-4 rounded-lg bg-[var(--card-bg)]">
              <div className="flex items-center gap-2 mb-2 text-sm font-medium text-[var(--text-secondary)]">
                <BookOpen size={16} />
                {isZh ? '背景设定' : 'Lore'}
              </div>
              <p className="text-sm leading-relaxed">{character.lore}</p>
            </div>
          )}
          
          {/* Medium */}
          {character.medium && (
            <div className="p-4 rounded-lg bg-[var(--card-bg)]">
              <div className="flex items-center gap-2 mb-2 text-sm font-medium text-[var(--text-secondary)]">
                <Zap size={16} />
                {isZh ? '介质/本质' : 'Medium'}
              </div>
              <p className="text-lg font-medium" style={{ color: rarityColor }}>
                {character.medium}
              </p>
            </div>
          )}
          
          {/* Aesthetic */}
          {character.aesthetic && (
            <div className="p-4 rounded-lg bg-[var(--card-bg)]">
              <div className="flex items-center gap-2 mb-2 text-sm font-medium text-[var(--text-secondary)]">
                <Palette size={16} />
                {isZh ? '美学风格/香调' : 'Aesthetic'}
              </div>
              <p className="text-sm">{character.aesthetic}</p>
            </div>
          )}
          
          {/* Inspiration */}
          {character.inspiration && (
            <div className="p-4 rounded-lg bg-[var(--card-bg)]">
              <div className="flex items-center gap-2 mb-2 text-sm font-medium text-[var(--text-secondary)]">
                <Lightbulb size={16} />
                {isZh ? '灵感来源' : 'Inspiration'}
              </div>
              <p className="text-sm">{character.inspiration}</p>
            </div>
          )}
          
          {/* Quote */}
          {character.quote && (
            <div className="p-4 rounded-lg bg-[var(--card-bg)]">
              <div className="flex items-center gap-2 mb-2 text-sm font-medium text-[var(--text-secondary)]">
                <Quote size={16} />
                {isZh ? '角色语录' : 'Quote'}
              </div>
              <blockquote className="text-sm italic border-l-2 border-[var(--accent-color)] pl-3">
                "{character.quote}"
              </blockquote>
            </div>
          )}
          
          {/* Positioning */}
          {character.positioning && character.positioning.length > 0 && (
            <div className="p-4 rounded-lg bg-[var(--card-bg)]">
              <div className="flex items-center gap-2 mb-2 text-sm font-medium text-[var(--text-secondary)]">
                <Tag size={16} />
                {isZh ? '定位标签' : 'Positioning'}
              </div>
              <div className="flex flex-wrap gap-2">
                {character.positioning.map((pos, i) => (
                  <span 
                    key={i}
                    className="px-2 py-1 rounded-full text-xs"
                    style={{ backgroundColor: `${rarityColor}20`, color: rarityColor }}
                  >
                    {pos}
                  </span>
                ))}
              </div>
            </div>
          )}
          
          {/* Tag Mapping Preview */}
          {mappingPreview.length > 0 && (
            <div className="p-4 rounded-lg bg-[var(--card-bg)]">
              <div className="flex items-center gap-2 mb-3 text-sm font-medium text-[var(--text-secondary)]">
                <Users size={16} />
                {isZh ? '标签映射预览' : 'Tag Mapping Preview'}
              </div>
              <div className="space-y-2">
                {mappingPreview.map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <span className="text-[var(--text-secondary)] w-16">{item.attribute}</span>
                    <span className="text-[var(--text-secondary)]">→</span>
                    <span 
                      className="px-2 py-0.5 rounded text-xs font-medium"
                      style={{ 
                        backgroundColor: `${SUBTYPE_COLORS[item.subtype]}20`,
                        color: SUBTYPE_COLORS[item.subtype]
                      }}
                    >
                      {isZh ? SUBTYPE_NAMES[item.subtype].zh : SUBTYPE_NAMES[item.subtype].en}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {/* Metadata */}
          {(character.isGenerated || character.createdAt) && (
            <div className="p-4 rounded-lg bg-[var(--card-bg)] text-xs text-[var(--text-secondary)]">
              {character.isGenerated && (
                <div className="flex items-center gap-1 mb-1">
                  <Sparkles size={12} />
                  {isZh ? 'AI 生成' : 'AI Generated'}
                </div>
              )}
              {character.sourceCharacters && character.sourceCharacters.length > 0 && (
                <div className="mb-1">
                  {isZh ? '源角色' : 'Source'}: {character.sourceCharacters.join(', ')}
                </div>
              )}
              {character.createdAt && (
                <div>
                  {isZh ? '创建时间' : 'Created'}: {new Date(character.createdAt).toLocaleString()}
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* Footer Actions */}
        <div className="flex items-center justify-between p-4 border-t border-[var(--border-color)] bg-[var(--bg-secondary)]">
          <div className="flex items-center gap-2">
            {/* Select button */}
            <button
              className={`
                flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all
                ${isSelected
                  ? 'bg-[var(--accent-color)] text-white'
                  : 'bg-[var(--card-bg)] hover:bg-[var(--hover-bg)]'
                }
              `}
              onClick={onSelect}
            >
              <Check size={16} />
              {isSelected 
                ? (isZh ? '已选择' : 'Selected')
                : (isZh ? '选择' : 'Select')
              }
            </button>
            
            {/* Generate variant */}
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--card-bg)] hover:bg-[var(--hover-bg)] transition-colors"
              onClick={onGenerateVariant}
            >
              <Sparkles size={16} />
              {isZh ? '生成变体' : 'Variant'}
            </button>
          </div>
          
          <div className="flex items-center gap-2">
            {/* Fork (for built-in) */}
            {isBuiltIn && onFork && (
              <button
                className="p-2 rounded-lg hover:bg-[var(--hover-bg)] transition-colors"
                onClick={onFork}
                title={isZh ? '复制到我的收藏' : 'Copy to My Collection'}
              >
                <Copy size={18} />
              </button>
            )}
            
            {/* Edit (for user characters) */}
            {!isBuiltIn && onEdit && (
              <button
                className="p-2 rounded-lg hover:bg-[var(--hover-bg)] transition-colors"
                onClick={onEdit}
                title={isZh ? '编辑' : 'Edit'}
              >
                <Edit size={18} />
              </button>
            )}
            
            {/* Export */}
            <div className="relative group">
              <button
                className="p-2 rounded-lg hover:bg-[var(--hover-bg)] transition-colors"
                title={isZh ? '导出' : 'Export'}
              >
                <Download size={18} />
              </button>
              <div className="absolute right-0 bottom-full mb-2 hidden group-hover:block">
                <div className="bg-[var(--bg-primary)] rounded-lg shadow-lg border border-[var(--border-color)] py-1 min-w-[120px]">
                  <button
                    className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--hover-bg)]"
                    onClick={() => onExport?.('json')}
                  >
                    JSON
                  </button>
                  <button
                    className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--hover-bg)]"
                    onClick={() => onExport?.('markdown')}
                  >
                    Markdown
                  </button>
                  <button
                    className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--hover-bg)]"
                    onClick={() => onExport?.('node')}
                  >
                    {isZh ? '导出为节点' : 'As Nodes'}
                  </button>
                </div>
              </div>
            </div>
            
            {/* Delete (for generated) */}
            {character.isGenerated && onDelete && (
              <button
                className="p-2 rounded-lg hover:bg-red-500/10 text-red-500 transition-colors"
                onClick={onDelete}
                title={isZh ? '删除' : 'Delete'}
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CharacterDetailModal;
