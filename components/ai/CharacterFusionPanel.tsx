/**
 * Character Fusion Panel - 角色融合面板
 * 角色浏览、选择和融合的主界面
 */

import React, { useState, useMemo, useCallback } from 'react';
import { Search, Filter, Users, Sparkles, Settings, HelpCircle, X, Check } from 'lucide-react';

// ============================================================================
// Types (inline to avoid import issues during development)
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
  tags?: string[];
  avatar?: string;
  isGenerated?: boolean;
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

// ============================================================================
// Props
// ============================================================================

interface CharacterFusionPanelProps {
  characters?: CharacterTemplate[];
  onFuse?: (characters: CharacterTemplate[]) => void;
  onSelectCharacter?: (character: CharacterTemplate) => void;
  onOpenSettings?: () => void;
  language?: 'zh' | 'en';
}

// ============================================================================
// Character Card Component
// ============================================================================

interface CharacterCardProps {
  character: CharacterTemplate;
  isSelected: boolean;
  onSelect: () => void;
  onClick: () => void;
  language: 'zh' | 'en';
}

const CharacterCard: React.FC<CharacterCardProps> = ({
  character,
  isSelected,
  onSelect,
  onClick,
  language,
}) => {
  const name = language === 'zh' 
    ? (character.name.zh || character.name.en || 'Unknown')
    : (character.name.en || character.name.zh || 'Unknown');
  
  const categoryInfo = STYLE_CATEGORIES[character.category];
  const rarityColor = RARITY_COLORS[character.rarity || 1];
  
  return (
    <div
      className={`
        relative p-3 rounded-lg cursor-pointer transition-all duration-200
        ${isSelected 
          ? 'bg-[var(--accent-color)] bg-opacity-20 ring-2 ring-[var(--accent-color)]' 
          : 'bg-[var(--card-bg)] hover:bg-[var(--hover-bg)]'
        }
      `}
      onClick={onClick}
    >
      {/* Selection checkbox */}
      <button
        className={`
          absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center
          transition-all duration-200 z-10
          ${isSelected 
            ? 'bg-[var(--accent-color)] text-white' 
            : 'bg-[var(--bg-secondary)] hover:bg-[var(--hover-bg)]'
          }
        `}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        {isSelected && <Check size={12} />}
      </button>
      
      {/* Avatar placeholder */}
      <div 
        className="w-full aspect-square rounded-lg mb-2 flex items-center justify-center text-3xl"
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
      
      {/* Name */}
      <div className="font-medium text-sm truncate" title={name}>
        {name}
      </div>
      
      {/* Category & Rarity */}
      <div className="flex items-center justify-between mt-1">
        <span className="text-xs text-[var(--text-secondary)]">
          {language === 'zh' ? categoryInfo.zh : categoryInfo.en}
        </span>
        <div className="flex">
          {Array.from({ length: character.rarity || 1 }).map((_, i) => (
            <span key={i} className="text-xs" style={{ color: rarityColor }}>⭐</span>
          ))}
        </div>
      </div>
      
      {/* Medium tag */}
      {character.medium && (
        <div className="mt-2">
          <span 
            className="text-xs px-2 py-0.5 rounded-full"
            style={{ backgroundColor: `${rarityColor}20`, color: rarityColor }}
          >
            {character.medium}
          </span>
        </div>
      )}
      
      {/* Generated badge */}
      {character.isGenerated && (
        <div className="absolute top-2 left-2">
          <Sparkles size={12} className="text-[var(--accent-color)]" />
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Main Component
// ============================================================================

export const CharacterFusionPanel: React.FC<CharacterFusionPanelProps> = ({
  characters = [],
  onFuse,
  onSelectCharacter,
  onOpenSettings,
  language = 'zh',
}) => {
  const isZh = language === 'zh';
  
  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<StyleCategory | 'all'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'rarity' | 'category'>('name');
  const [selectedCharacters, setSelectedCharacters] = useState<CharacterTemplate[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  
  // Filter and sort characters
  const filteredCharacters = useMemo(() => {
    let result = [...characters];
    
    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(c => 
        c.name.zh?.toLowerCase().includes(query) ||
        c.name.en?.toLowerCase().includes(query) ||
        c.tags?.some(t => t.toLowerCase().includes(query)) ||
        c.medium?.toLowerCase().includes(query)
      );
    }
    
    // Filter by category
    if (selectedCategory !== 'all') {
      result = result.filter(c => c.category === selectedCategory);
    }
    
    // Sort
    result.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          const nameA = a.name.zh || a.name.en || '';
          const nameB = b.name.zh || b.name.en || '';
          return nameA.localeCompare(nameB);
        case 'rarity':
          return (b.rarity || 1) - (a.rarity || 1);
        case 'category':
          return a.category.localeCompare(b.category);
        default:
          return 0;
      }
    });
    
    return result;
  }, [characters, searchQuery, selectedCategory, sortBy]);
  
  // Group by category
  const groupedCharacters = useMemo(() => {
    if (selectedCategory !== 'all') {
      return { [selectedCategory]: filteredCharacters };
    }
    
    const groups: Record<string, CharacterTemplate[]> = {};
    for (const char of filteredCharacters) {
      if (!groups[char.category]) {
        groups[char.category] = [];
      }
      groups[char.category].push(char);
    }
    return groups;
  }, [filteredCharacters, selectedCategory]);
  
  // Handlers
  const handleToggleSelect = useCallback((character: CharacterTemplate) => {
    setSelectedCharacters(prev => {
      const isSelected = prev.some(c => c.id === character.id);
      if (isSelected) {
        return prev.filter(c => c.id !== character.id);
      }
      if (prev.length >= 4) {
        return prev; // Max 4 characters
      }
      return [...prev, character];
    });
  }, []);
  
  const handleFuse = useCallback(() => {
    if (selectedCharacters.length >= 2 && onFuse) {
      onFuse(selectedCharacters);
    }
  }, [selectedCharacters, onFuse]);
  
  const handleClearSelection = useCallback(() => {
    setSelectedCharacters([]);
  }, []);
  
  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)]">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-[var(--border-color)]">
        <div className="flex items-center gap-2">
          <Users size={20} className="text-[var(--accent-color)]" />
          <h2 className="font-semibold">
            {isZh ? '角色融合' : 'Character Fusion'}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="p-2 rounded-lg hover:bg-[var(--hover-bg)] transition-colors"
            onClick={onOpenSettings}
            title={isZh ? '设置' : 'Settings'}
          >
            <Settings size={18} />
          </button>
          <button
            className="p-2 rounded-lg hover:bg-[var(--hover-bg)] transition-colors"
            title={isZh ? '帮助' : 'Help'}
          >
            <HelpCircle size={18} />
          </button>
        </div>
      </div>
      
      {/* Search and Filters */}
      <div className="p-4 space-y-3 border-b border-[var(--border-color)]">
        {/* Search */}
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input
            type="text"
            placeholder={isZh ? '搜索角色...' : 'Search characters...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-lg bg-[var(--input-bg)] border border-[var(--border-color)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-color)]"
          />
        </div>
        
        {/* Filter buttons */}
        <div className="flex items-center gap-2">
          <button
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm transition-colors ${
              showFilters ? 'bg-[var(--accent-color)] text-white' : 'bg-[var(--card-bg)] hover:bg-[var(--hover-bg)]'
            }`}
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter size={14} />
            {isZh ? '筛选' : 'Filter'}
          </button>
          
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-1.5 rounded-lg text-sm bg-[var(--card-bg)] border border-[var(--border-color)] focus:outline-none"
          >
            <option value="name">{isZh ? '按名称' : 'By Name'}</option>
            <option value="rarity">{isZh ? '按稀有度' : 'By Rarity'}</option>
            <option value="category">{isZh ? '按分类' : 'By Category'}</option>
          </select>
        </div>
        
        {/* Category filter */}
        {showFilters && (
          <div className="flex flex-wrap gap-2">
            <button
              className={`px-3 py-1 rounded-full text-sm transition-colors ${
                selectedCategory === 'all' 
                  ? 'bg-[var(--accent-color)] text-white' 
                  : 'bg-[var(--card-bg)] hover:bg-[var(--hover-bg)]'
              }`}
              onClick={() => setSelectedCategory('all')}
            >
              {isZh ? '全部' : 'All'}
            </button>
            {(Object.keys(STYLE_CATEGORIES) as StyleCategory[]).map(cat => (
              <button
                key={cat}
                className={`px-3 py-1 rounded-full text-sm transition-colors ${
                  selectedCategory === cat 
                    ? 'bg-[var(--accent-color)] text-white' 
                    : 'bg-[var(--card-bg)] hover:bg-[var(--hover-bg)]'
                }`}
                onClick={() => setSelectedCategory(cat)}
              >
                {STYLE_CATEGORIES[cat].icon} {isZh ? STYLE_CATEGORIES[cat].zh : STYLE_CATEGORIES[cat].en}
              </button>
            ))}
          </div>
        )}
      </div>
      
      {/* Character Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        {Object.entries(groupedCharacters).map(([category, chars]) => {
          const charArray = chars as CharacterTemplate[];
          return (
          <div key={category} className="mb-6">
            {selectedCategory === 'all' && (
              <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-3 flex items-center gap-2">
                <span>{STYLE_CATEGORIES[category as StyleCategory].icon}</span>
                {isZh 
                  ? STYLE_CATEGORIES[category as StyleCategory].zh 
                  : STYLE_CATEGORIES[category as StyleCategory].en
                }
                <span className="text-xs">({charArray.length})</span>
              </h3>
            )}
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {charArray.map(char => (
                <CharacterCard
                  key={char.id}
                  character={char}
                  isSelected={selectedCharacters.some(c => c.id === char.id)}
                  onSelect={() => handleToggleSelect(char)}
                  onClick={() => onSelectCharacter?.(char)}
                  language={language}
                />
              ))}
            </div>
          </div>
        );
        })}
        
        {filteredCharacters.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-[var(--text-secondary)]">
            <Users size={48} className="mb-4 opacity-50" />
            <p>{isZh ? '没有找到角色' : 'No characters found'}</p>
          </div>
        )}
      </div>
      
      {/* Bottom Action Bar */}
      <div className="p-4 border-t border-[var(--border-color)] bg-[var(--bg-secondary)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm text-[var(--text-secondary)]">
              {isZh ? '已选择' : 'Selected'}: {selectedCharacters.length}/4
            </span>
            {selectedCharacters.length > 0 && (
              <button
                className="text-sm text-[var(--accent-color)] hover:underline"
                onClick={handleClearSelection}
              >
                {isZh ? '清除' : 'Clear'}
              </button>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            <button
              className={`
                flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all
                ${selectedCharacters.length >= 2
                  ? 'bg-[var(--accent-color)] text-white hover:opacity-90'
                  : 'bg-[var(--card-bg)] text-[var(--text-secondary)] cursor-not-allowed'
                }
              `}
              onClick={handleFuse}
              disabled={selectedCharacters.length < 2}
            >
              <Sparkles size={16} />
              {isZh ? '开始融合' : 'Start Fusion'}
            </button>
          </div>
        </div>
        
        {/* Selected characters preview */}
        {selectedCharacters.length > 0 && (
          <div className="flex items-center gap-2 mt-3">
            {selectedCharacters.map(char => (
              <div
                key={char.id}
                className="flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--card-bg)] text-sm"
              >
                <span>{STYLE_CATEGORIES[char.category].icon}</span>
                <span className="max-w-[80px] truncate">
                  {char.name.zh || char.name.en}
                </span>
                <button
                  className="ml-1 hover:text-red-500"
                  onClick={() => handleToggleSelect(char)}
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CharacterFusionPanel;
