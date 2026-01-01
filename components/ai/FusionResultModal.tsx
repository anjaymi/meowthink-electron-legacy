/**
 * Fusion Result Modal - 融合结果预览弹窗
 * 显示融合/变体生成结果，支持编辑和导出
 */

import React, { useState } from 'react';
import { 
  X, 
  Save, 
  Download, 
  RefreshCw, 
  Image as ImageIcon,
  Edit,
  Check,
  Users,
  Sparkles,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

type StyleCategory = 'fantasy' | 'cyberpunk' | 'urban' | 'horror';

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
  avatar?: string;
}

interface FusionResult {
  character: CharacterTemplate;
  prompt: string;
  sourceCharacters: CharacterTemplate[];
  confidence?: number;
  suggestions?: string[];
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

// ============================================================================
// Props
// ============================================================================

interface FusionResultModalProps {
  result: FusionResult;
  isOpen: boolean;
  onClose: () => void;
  onSave: (character: CharacterTemplate) => void;
  onRegenerate: () => void;
  onExport: (format: 'json' | 'markdown' | 'node') => void;
  onGenerateImage?: () => void;
  isRegenerating?: boolean;
  isGeneratingImage?: boolean;
  language?: 'zh' | 'en';
}

// ============================================================================
// Editable Field Component
// ============================================================================

interface EditableFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  placeholder?: string;
}

const EditableField: React.FC<EditableFieldProps> = ({
  label,
  value,
  onChange,
  multiline = false,
  placeholder,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  
  const handleSave = () => {
    onChange(editValue);
    setIsEditing(false);
  };
  
  const handleCancel = () => {
    setEditValue(value);
    setIsEditing(false);
  };
  
  if (isEditing) {
    return (
      <div className="space-y-2">
        <label className="text-sm font-medium text-[var(--text-secondary)]">{label}</label>
        {multiline ? (
          <textarea
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            placeholder={placeholder}
            className="w-full p-3 rounded-lg bg-[var(--input-bg)] border border-[var(--border-color)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-color)] min-h-[100px] resize-y"
          />
        ) : (
          <input
            type="text"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            placeholder={placeholder}
            className="w-full p-3 rounded-lg bg-[var(--input-bg)] border border-[var(--border-color)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-color)]"
          />
        )}
        <div className="flex gap-2">
          <button
            className="px-3 py-1 rounded bg-[var(--accent-color)] text-white text-sm"
            onClick={handleSave}
          >
            <Check size={14} className="inline mr-1" />
            保存
          </button>
          <button
            className="px-3 py-1 rounded bg-[var(--card-bg)] text-sm"
            onClick={handleCancel}
          >
            取消
          </button>
        </div>
      </div>
    );
  }
  
  return (
    <div 
      className="group cursor-pointer p-3 rounded-lg bg-[var(--card-bg)] hover:bg-[var(--hover-bg)] transition-colors"
      onClick={() => setIsEditing(true)}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm font-medium text-[var(--text-secondary)]">{label}</span>
        <Edit size={14} className="opacity-0 group-hover:opacity-100 text-[var(--text-secondary)]" />
      </div>
      <p className="text-sm">{value || <span className="text-[var(--text-secondary)] italic">{placeholder}</span>}</p>
    </div>
  );
};

// ============================================================================
// Main Component
// ============================================================================

export const FusionResultModal: React.FC<FusionResultModalProps> = ({
  result,
  isOpen,
  onClose,
  onSave,
  onRegenerate,
  onExport,
  onGenerateImage,
  isRegenerating = false,
  isGeneratingImage = false,
  language = 'zh',
}) => {
  const isZh = language === 'zh';
  const [editedCharacter, setEditedCharacter] = useState<CharacterTemplate>(result.character);
  const [showPrompt, setShowPrompt] = useState(false);
  const [showSources, setShowSources] = useState(false);
  
  if (!isOpen) return null;
  
  const name = isZh 
    ? (editedCharacter.name.zh || editedCharacter.name.en || 'Unknown')
    : (editedCharacter.name.en || editedCharacter.name.zh || 'Unknown');
  
  const categoryInfo = STYLE_CATEGORIES[editedCharacter.category];
  
  const updateField = (field: keyof CharacterTemplate, value: unknown) => {
    setEditedCharacter(prev => ({ ...prev, [field]: value }));
  };
  
  const handleSave = () => {
    onSave(editedCharacter);
  };
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div 
        className="relative w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-xl bg-[var(--bg-primary)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2">
            <Sparkles size={20} className="text-[var(--accent-color)]" />
            <h2 className="font-semibold">
              {isZh ? '融合结果' : 'Fusion Result'}
            </h2>
            {result.confidence && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--accent-color)]/20 text-[var(--accent-color)]">
                {Math.round(result.confidence * 100)}% {isZh ? '置信度' : 'confidence'}
              </span>
            )}
          </div>
          <button
            className="p-2 rounded-lg hover:bg-[var(--hover-bg)] transition-colors"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        
        {/* Content */}
        <div className="overflow-y-auto max-h-[calc(90vh-180px)] p-4 space-y-4">
          {/* Character Header */}
          <div className="flex items-start gap-4 p-4 rounded-lg bg-[var(--card-bg)]">
            {/* Avatar */}
            <div 
              className="w-24 h-24 rounded-lg flex items-center justify-center text-4xl flex-shrink-0 bg-[var(--bg-secondary)]"
            >
              {editedCharacter.avatar ? (
                <img 
                  src={editedCharacter.avatar} 
                  alt={name}
                  className="w-full h-full object-cover rounded-lg"
                />
              ) : (
                <span>{categoryInfo.icon}</span>
              )}
            </div>
            
            <div className="flex-1">
              {/* Name */}
              <EditableField
                label={isZh ? '角色名称' : 'Name'}
                value={editedCharacter.name.zh || ''}
                onChange={(v) => updateField('name', { ...editedCharacter.name, zh: v })}
                placeholder={isZh ? '输入角色名称' : 'Enter character name'}
              />
              
              <div className="flex items-center gap-4 mt-2 text-sm text-[var(--text-secondary)]">
                <span>{categoryInfo.icon} {isZh ? categoryInfo.zh : categoryInfo.en}</span>
                {editedCharacter.element && <span>• {editedCharacter.element}</span>}
                {editedCharacter.role && <span>• {editedCharacter.role}</span>}
              </div>
            </div>
            
            {/* Generate Image Button */}
            {onGenerateImage && (
              <button
                className={`
                  flex items-center gap-2 px-4 py-2 rounded-lg transition-all
                  ${isGeneratingImage 
                    ? 'bg-[var(--card-bg)] cursor-wait' 
                    : 'bg-[var(--accent-color)] text-white hover:opacity-90'
                  }
                `}
                onClick={onGenerateImage}
                disabled={isGeneratingImage}
              >
                <ImageIcon size={16} className={isGeneratingImage ? 'animate-pulse' : ''} />
                {isGeneratingImage 
                  ? (isZh ? '生成中...' : 'Generating...') 
                  : (isZh ? '生成头像' : 'Generate Avatar')
                }
              </button>
            )}
          </div>
          
          {/* Editable Fields */}
          <div className="space-y-3">
            <EditableField
              label={isZh ? '背景设定' : 'Lore'}
              value={editedCharacter.lore || ''}
              onChange={(v) => updateField('lore', v)}
              multiline
              placeholder={isZh ? '输入背景设定...' : 'Enter lore...'}
            />
            
            <div className="grid grid-cols-2 gap-3">
              <EditableField
                label={isZh ? '介质/本质' : 'Medium'}
                value={editedCharacter.medium || ''}
                onChange={(v) => updateField('medium', v)}
                placeholder={isZh ? '核心概念' : 'Core concept'}
              />
              
              <EditableField
                label={isZh ? '元素' : 'Element'}
                value={editedCharacter.element || ''}
                onChange={(v) => updateField('element', v)}
                placeholder={isZh ? '元素属性' : 'Element'}
              />
            </div>
            
            <EditableField
              label={isZh ? '美学风格' : 'Aesthetic'}
              value={editedCharacter.aesthetic || ''}
              onChange={(v) => updateField('aesthetic', v)}
              placeholder={isZh ? '香调/质感/氛围' : 'Aesthetic description'}
            />
            
            <EditableField
              label={isZh ? '灵感来源' : 'Inspiration'}
              value={editedCharacter.inspiration || ''}
              onChange={(v) => updateField('inspiration', v)}
              placeholder={isZh ? '意象组合' : 'Inspiration sources'}
            />
            
            <EditableField
              label={isZh ? '角色语录' : 'Quote'}
              value={editedCharacter.quote || ''}
              onChange={(v) => updateField('quote', v)}
              placeholder={isZh ? '代表性台词' : 'Character quote'}
            />
            
            <EditableField
              label={isZh ? '定位标签' : 'Positioning'}
              value={editedCharacter.positioning?.join(', ') || ''}
              onChange={(v) => updateField('positioning', v.split(',').map(s => s.trim()).filter(Boolean))}
              placeholder={isZh ? '用逗号分隔' : 'Comma separated'}
            />
          </div>
          
          {/* Suggestions */}
          {result.suggestions && result.suggestions.length > 0 && (
            <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
              <div className="text-sm font-medium text-yellow-600 mb-2">
                {isZh ? '💡 建议' : '💡 Suggestions'}
              </div>
              <ul className="text-sm text-yellow-700 space-y-1">
                {result.suggestions.map((s, i) => (
                  <li key={i}>• {s}</li>
                ))}
              </ul>
            </div>
          )}
          
          {/* Source Characters */}
          <div className="rounded-lg border border-[var(--border-color)]">
            <button
              className="w-full flex items-center justify-between p-3 hover:bg-[var(--hover-bg)] transition-colors"
              onClick={() => setShowSources(!showSources)}
            >
              <div className="flex items-center gap-2 text-sm font-medium">
                <Users size={16} />
                {isZh ? '源角色' : 'Source Characters'} ({result.sourceCharacters.length})
              </div>
              {showSources ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {showSources && (
              <div className="p-3 border-t border-[var(--border-color)]">
                <div className="flex flex-wrap gap-2">
                  {result.sourceCharacters.map(char => (
                    <div 
                      key={char.id}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--card-bg)]"
                    >
                      <span>{STYLE_CATEGORIES[char.category].icon}</span>
                      <span className="text-sm">{char.name.zh || char.name.en}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          
          {/* Prompt (collapsible) */}
          <div className="rounded-lg border border-[var(--border-color)]">
            <button
              className="w-full flex items-center justify-between p-3 hover:bg-[var(--hover-bg)] transition-colors"
              onClick={() => setShowPrompt(!showPrompt)}
            >
              <span className="text-sm font-medium">
                {isZh ? '查看提示词' : 'View Prompt'}
              </span>
              {showPrompt ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {showPrompt && (
              <div className="p-3 border-t border-[var(--border-color)]">
                <pre className="text-xs whitespace-pre-wrap text-[var(--text-secondary)] max-h-[200px] overflow-y-auto">
                  {result.prompt}
                </pre>
              </div>
            )}
          </div>
        </div>
        
        {/* Footer Actions */}
        <div className="flex items-center justify-between p-4 border-t border-[var(--border-color)] bg-[var(--bg-secondary)]">
          <button
            className={`
              flex items-center gap-2 px-4 py-2 rounded-lg transition-all
              ${isRegenerating 
                ? 'bg-[var(--card-bg)] cursor-wait' 
                : 'bg-[var(--card-bg)] hover:bg-[var(--hover-bg)]'
              }
            `}
            onClick={onRegenerate}
            disabled={isRegenerating}
          >
            <RefreshCw size={16} className={isRegenerating ? 'animate-spin' : ''} />
            {isRegenerating 
              ? (isZh ? '重新生成中...' : 'Regenerating...') 
              : (isZh ? '重新生成' : 'Regenerate')
            }
          </button>
          
          <div className="flex items-center gap-2">
            {/* Export dropdown */}
            <div className="relative group">
              <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--card-bg)] hover:bg-[var(--hover-bg)] transition-colors">
                <Download size={16} />
                {isZh ? '导出' : 'Export'}
              </button>
              <div className="absolute right-0 bottom-full mb-2 hidden group-hover:block">
                <div className="bg-[var(--bg-primary)] rounded-lg shadow-lg border border-[var(--border-color)] py-1 min-w-[120px]">
                  <button
                    className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--hover-bg)]"
                    onClick={() => onExport('json')}
                  >
                    JSON
                  </button>
                  <button
                    className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--hover-bg)]"
                    onClick={() => onExport('markdown')}
                  >
                    Markdown
                  </button>
                  <button
                    className="w-full px-4 py-2 text-left text-sm hover:bg-[var(--hover-bg)]"
                    onClick={() => onExport('node')}
                  >
                    {isZh ? '导出为节点' : 'As Nodes'}
                  </button>
                </div>
              </div>
            </div>
            
            {/* Save button */}
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent-color)] text-white hover:opacity-90 transition-all"
              onClick={handleSave}
            >
              <Save size={16} />
              {isZh ? '保存角色' : 'Save Character'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FusionResultModal;
