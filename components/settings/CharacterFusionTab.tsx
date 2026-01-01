/**
 * Character Fusion Settings Tab - 角色融合设置页面
 * 数据包管理、AI 配置、标签映射预览
 * 使用项目 iOS 风格样式
 */

import React, { useState } from 'react';
import { motion, Variants, useReducedMotion, AnimatePresence } from 'framer-motion';
import { 
  Upload, 
  Download, 
  Trash2, 
  Package, 
  Settings, 
  Database,
  ChevronRight,
  AlertCircle,
  HardDrive,
  Users,
  Wand2,
  Cpu,
  Palette,
  Ghost,
  Clock,
  type LucideIcon
} from 'lucide-react';
import { ANIMATION_CONFIG } from '../../constants/animations';

// ============================================================================
// Types
// ============================================================================

type StyleCategory = 'fantasy' | 'cyberpunk' | 'urban' | 'horror' | 're1999';
type FusionMode = 'balanced' | 'dominant' | 'concept' | 'style';

interface DataPack {
  id: string;
  name: { zh?: string; en?: string };
  version: string;
  author?: string;
  description?: { zh?: string; en?: string };
  characters: Array<{ id: string; name: { zh?: string; en?: string } }>;
  isBuiltIn?: boolean;
}

interface SettingsStorage {
  aiProvider: 'shared' | 'gemini' | 'siliconflow';
  dedicatedApiKey?: string;
  defaultFusionMode: FusionMode;
  defaultLanguage: 'zh' | 'en';
  autoSaveGenerated: boolean;
  showTutorial: boolean;
}

// ============================================================================
// Constants
// ============================================================================

const STYLE_CATEGORIES: Record<string, { zh: string; en: string; icon: LucideIcon }> = {
  fantasy: { zh: '西幻类', en: 'Fantasy', icon: Wand2 },
  cyberpunk: { zh: '机能类', en: 'Cyberpunk', icon: Cpu },
  urban: { zh: '潮酷类', en: 'Urban', icon: Palette },
  horror: { zh: '怪谈类', en: 'Horror', icon: Ghost },
  re1999: { zh: '重返未来1999', en: 'Reverse: 1999', icon: Clock },
};

const FUSION_MODES: Record<FusionMode, { zh: string; en: string }> = {
  balanced: { zh: '均衡融合', en: 'Balanced' },
  dominant: { zh: '主导融合', en: 'Dominant' },
  concept: { zh: '概念融合', en: 'Concept' },
  style: { zh: '风格融合', en: 'Style' },
};

const DEFAULT_SETTINGS: SettingsStorage = {
  aiProvider: 'shared',
  defaultFusionMode: 'balanced',
  defaultLanguage: 'zh',
  autoSaveGenerated: true,
  showTutorial: true,
};

// ============================================================================
// 动画配置
// ============================================================================

const listItemVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
};

// ============================================================================
// Props
// ============================================================================

interface CharacterFusionTabProps {
  builtInPacks?: DataPack[];
  userPacks?: DataPack[];
  settings?: SettingsStorage;
  storageUsage?: { used: number; total: number; percentage: number };
  onImportPack?: (file: File) => Promise<{ success: boolean; error?: string }>;
  onExportPack?: (packId: string) => void;
  onDeletePack?: (packId: string) => void;
  onUpdateSettings?: (settings: Partial<SettingsStorage>) => void;
  onClearGenerated?: () => void;
  language?: 'zh' | 'en';
}

// ============================================================================
// Component
// ============================================================================

export const CharacterFusionTab: React.FC<CharacterFusionTabProps> = ({
  builtInPacks = [],
  userPacks = [],
  settings = DEFAULT_SETTINGS,
  storageUsage = { used: 0, total: 50 * 1024 * 1024, percentage: 0 },
  onImportPack,
  onExportPack,
  onDeletePack,
  onUpdateSettings,
  onClearGenerated,
  language = 'zh',
}) => {
  const isZh = language === 'zh';
  const shouldReduceMotion = useReducedMotion();
  const [importError, setImportError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [expandedPack, setExpandedPack] = useState<string | null>(null);
  
  const itemVariants = shouldReduceMotion ? {} : listItemVariants;
  
  // Handle file import
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportPack) return;
    
    setIsImporting(true);
    setImportError(null);
    
    try {
      const result = await onImportPack(file);
      if (!result.success) {
        setImportError(result.error || (isZh ? '导入失败' : 'Import failed'));
      }
    } catch {
      setImportError(isZh ? '导入失败' : 'Import failed');
    } finally {
      setIsImporting(false);
      e.target.value = '';
    }
  };
  
  // Format bytes
  const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  };

  // Get pack icon
  const getPackIcon = (packId: string): LucideIcon => {
    const category = packId.replace('builtin_', '');
    return STYLE_CATEGORIES[category]?.icon || Package;
  };
  
  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header */}
      <div style={{ marginBottom: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
          <Users size={18} style={{ color: 'var(--ef-accent-primary, #007AFF)' }} />
          <span style={{ fontWeight: 600, fontSize: '16px' }}>
            {isZh ? '角色融合设置' : 'Character Fusion Settings'}
          </span>
        </div>
        <p style={{ fontSize: '12px', opacity: 0.6 }}>
          {isZh ? '管理数据包、配置 AI 和导出选项' : 'Manage data packs, configure AI and export options'}
        </p>
      </div>
      
      {/* Storage Usage */}
      <div 
        style={{
          padding: '12px 16px',
          borderRadius: '8px',
          background: 'var(--ef-bg-secondary, rgba(255,255,255,0.05))',
          border: '1px solid var(--ef-border-light, rgba(255,255,255,0.1))',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <HardDrive size={14} style={{ opacity: 0.6 }} />
            <span style={{ fontSize: '13px', fontWeight: 500 }}>{isZh ? '存储使用' : 'Storage Usage'}</span>
          </div>
          <span style={{ fontSize: '12px', opacity: 0.6 }}>
            {formatBytes(storageUsage.used)} / {formatBytes(storageUsage.total)}
          </span>
        </div>
        <div 
          style={{ 
            height: '4px', 
            borderRadius: '2px', 
            background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
            overflow: 'hidden',
          }}
        >
          <div 
            style={{ 
              height: '100%', 
              borderRadius: '2px',
              width: `${storageUsage.percentage}%`,
              background: storageUsage.percentage > 80 ? '#ff4444' : 'var(--ef-accent-primary, #007AFF)',
              transition: 'width 0.3s ease',
            }}
          />
        </div>
      </div>
      
      {/* Built-in Data Packs */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Package size={14} style={{ opacity: 0.6 }} />
          <span style={{ fontSize: '13px', fontWeight: 500 }}>{isZh ? '内置数据包' : 'Built-in Data Packs'}</span>
          <span style={{ fontSize: '11px', opacity: 0.4 }}>({builtInPacks.length})</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {builtInPacks.map((pack) => (
            <motion.div 
              key={pack.id}
              variants={itemVariants}
              initial="initial"
              animate="animate"
              style={{
                padding: '12px 16px',
                borderRadius: '8px',
                background: 'var(--ef-bg-secondary, rgba(255,255,255,0.05))',
                border: '1px solid var(--ef-border-light, rgba(255,255,255,0.1))',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div 
                    style={{ 
                      width: 36, 
                      height: 36, 
                      borderRadius: '8px',
                      background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {(() => {
                      const IconComponent = getPackIcon(pack.id);
                      return <IconComponent size={18} style={{ opacity: 0.7 }} />;
                    })()}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontWeight: 500, fontSize: '14px' }}>
                        {isZh ? pack.name.zh : pack.name.en}
                      </span>
                      <span 
                        style={{ 
                          fontSize: '10px', 
                          padding: '2px 6px',
                          background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
                          borderRadius: '4px',
                          opacity: 0.6,
                        }}
                      >
                        v{pack.version}
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', opacity: 0.6, marginTop: '2px' }}>
                      {pack.characters.length} {isZh ? '个角色' : 'characters'}
                      {pack.author && ` • ${pack.author}`}
                    </div>
                  </div>
                </div>
                <span 
                  style={{ 
                    fontSize: '10px', 
                    padding: '3px 8px',
                    background: 'var(--ef-accent-primary, #007AFF)',
                    color: '#fff',
                    borderRadius: '4px',
                    fontWeight: 600,
                  }}
                >
                  {isZh ? '内置' : 'BUILT-IN'}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
      
      {/* User Data Packs */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Database size={14} style={{ opacity: 0.6 }} />
            <span style={{ fontSize: '13px', fontWeight: 500 }}>{isZh ? '用户数据包' : 'User Data Packs'}</span>
          </div>
          <label 
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '6px',
              background: 'var(--ef-accent-primary, #007AFF)',
              color: '#fff',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'opacity 0.15s',
            }}
          >
            <Upload size={14} />
            {isZh ? '导入' : 'Import'}
            <input
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={handleFileSelect}
              disabled={isImporting}
            />
          </label>
        </div>
        
        {importError && (
          <div 
            style={{
              marginBottom: '12px',
              padding: '10px 12px',
              borderRadius: '8px',
              background: 'rgba(255, 68, 68, 0.1)',
              border: '1px solid rgba(255, 68, 68, 0.2)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '12px',
              color: '#ff4444',
            }}
          >
            <AlertCircle size={14} />
            {importError}
          </div>
        )}
        
        {userPacks.length === 0 ? (
          <div 
            style={{
              padding: '32px 20px',
              borderRadius: '8px',
              background: 'var(--ef-bg-secondary, rgba(255,255,255,0.05))',
              border: '1px dashed var(--ef-border-light, rgba(255,255,255,0.15))',
              textAlign: 'center',
            }}
          >
            <Package size={32} style={{ opacity: 0.3, marginBottom: '8px' }} />
            <p style={{ fontSize: '13px', opacity: 0.6 }}>{isZh ? '暂无用户数据包' : 'No user data packs'}</p>
            <p style={{ fontSize: '11px', opacity: 0.4, marginTop: '4px' }}>
              {isZh ? '点击上方按钮导入 JSON 文件' : 'Click import button to add JSON files'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <AnimatePresence>
              {userPacks.map((pack) => (
                <motion.div 
                  key={pack.id}
                  variants={itemVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  style={{
                    borderRadius: '8px',
                    background: 'var(--ef-bg-secondary, rgba(255,255,255,0.05))',
                    border: '1px solid var(--ef-border-light, rgba(255,255,255,0.1))',
                    overflow: 'hidden',
                  }}
                >
                  <div 
                    style={{
                      padding: '12px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                    }}
                    onClick={() => setExpandedPack(expandedPack === pack.id ? null : pack.id)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div 
                        style={{ 
                          width: 36, 
                          height: 36, 
                          borderRadius: '8px',
                          background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Package size={18} style={{ opacity: 0.7 }} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 500, fontSize: '14px' }}>
                          {isZh ? pack.name.zh : pack.name.en}
                        </div>
                        <div style={{ fontSize: '12px', opacity: 0.6, marginTop: '2px' }}>
                          {pack.characters.length} {isZh ? '个角色' : 'characters'} • v{pack.version}
                          {pack.author && ` • ${pack.author}`}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <motion.button
                        onClick={(e: React.MouseEvent) => {
                          e.stopPropagation();
                          onExportPack?.(pack.id);
                        }}
                        style={{
                          padding: '6px',
                          borderRadius: '6px',
                          background: 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          opacity: 0.6,
                        }}
                        whileHover={{ opacity: 1, scale: ANIMATION_CONFIG.micro.scale.hover }}
                        whileTap={{ scale: ANIMATION_CONFIG.micro.scale.tap }}
                        title={isZh ? '导出' : 'Export'}
                      >
                        <Download size={14} />
                      </motion.button>
                      <motion.button
                        onClick={(e: React.MouseEvent) => {
                          e.stopPropagation();
                          onDeletePack?.(pack.id);
                        }}
                        style={{
                          padding: '6px',
                          borderRadius: '6px',
                          background: 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          color: '#ff4444',
                          opacity: 0.6,
                        }}
                        whileHover={{ opacity: 1, scale: ANIMATION_CONFIG.micro.scale.hover }}
                        whileTap={{ scale: ANIMATION_CONFIG.micro.scale.tap }}
                        title={isZh ? '删除' : 'Delete'}
                      >
                        <Trash2 size={14} />
                      </motion.button>
                      <motion.div
                        animate={{ rotate: expandedPack === pack.id ? 90 : 0 }}
                        transition={{ duration: 0.15 }}
                        style={{ opacity: 0.4 }}
                      >
                        <ChevronRight size={16} />
                      </motion.div>
                    </div>
                  </div>
                  
                  <AnimatePresence>
                    {expandedPack === pack.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        style={{
                          padding: '0 16px 12px',
                          borderTop: '1px solid var(--ef-border-light, rgba(255,255,255,0.1))',
                        }}
                      >
                        {pack.description && (
                          <p style={{ fontSize: '12px', opacity: 0.6, marginTop: '12px' }}>
                            {isZh ? pack.description.zh : pack.description.en}
                          </p>
                        )}
                        <div style={{ marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                          {pack.characters.slice(0, 10).map((char) => (
                            <span 
                              key={char.id}
                              style={{
                                fontSize: '10px',
                                padding: '2px 8px',
                                background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
                                borderRadius: '4px',
                              }}
                            >
                              {char.name.zh || char.name.en}
                            </span>
                          ))}
                          {pack.characters.length > 10 && (
                            <span 
                              style={{
                                fontSize: '10px',
                                padding: '2px 8px',
                                background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
                                borderRadius: '4px',
                                opacity: 0.6,
                              }}
                            >
                              +{pack.characters.length - 10}
                            </span>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
      
      {/* AI Configuration */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Settings size={14} style={{ opacity: 0.6 }} />
          <span style={{ fontSize: '13px', fontWeight: 500 }}>{isZh ? 'AI 配置' : 'AI Configuration'}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {/* AI Provider */}
          <div className="setting-row">
            <div>
              <div className="setting-label">{isZh ? 'AI 服务商' : 'AI Provider'}</div>
              <div className="setting-desc">{isZh ? '选择用于角色融合的 AI 服务' : 'Select AI service for character fusion'}</div>
            </div>
            <select
              value={settings.aiProvider}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onUpdateSettings?.({ aiProvider: e.target.value as SettingsStorage['aiProvider'] })}
              className="select"
              style={{ width: '140px' }}
            >
              <option value="shared">{isZh ? '共享配置' : 'Shared Config'}</option>
              <option value="gemini">Gemini</option>
              <option value="siliconflow">{isZh ? '硅基流动' : 'SiliconFlow'}</option>
            </select>
          </div>
          
          {/* Dedicated API Key */}
          {settings.aiProvider !== 'shared' && (
            <div className="setting-row">
              <div>
                <div className="setting-label">API Key</div>
                <div className="setting-desc">{isZh ? '专用 API 密钥' : 'Dedicated API key'}</div>
              </div>
              <input
                type="password"
                value={settings.dedicatedApiKey || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => onUpdateSettings?.({ dedicatedApiKey: e.target.value })}
                placeholder={isZh ? '输入 API Key' : 'Enter API Key'}
                className="input"
                style={{ width: '180px' }}
              />
            </div>
          )}
          
          {/* Default Fusion Mode */}
          <div className="setting-row">
            <div>
              <div className="setting-label">{isZh ? '默认融合模式' : 'Default Fusion Mode'}</div>
              <div className="setting-desc">{isZh ? '新建融合时的默认模式' : 'Default mode for new fusions'}</div>
            </div>
            <select
              value={settings.defaultFusionMode}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onUpdateSettings?.({ defaultFusionMode: e.target.value as FusionMode })}
              className="select"
              style={{ width: '120px' }}
            >
              {Object.entries(FUSION_MODES).map(([key, value]) => (
                <option key={key} value={key}>
                  {isZh ? value.zh : value.en}
                </option>
              ))}
            </select>
          </div>
          
          {/* Default Language */}
          <div className="setting-row">
            <div>
              <div className="setting-label">{isZh ? '输出语言' : 'Output Language'}</div>
              <div className="setting-desc">{isZh ? 'AI 生成内容的语言' : 'Language for AI generated content'}</div>
            </div>
            <div className="toggle-group" style={{ width: '100px' }}>
              <button 
                className={`toggle-btn ${settings.defaultLanguage === 'zh' ? 'active' : ''}`}
                onClick={() => onUpdateSettings?.({ defaultLanguage: 'zh' })}
              >
                中文
              </button>
              <button 
                className={`toggle-btn ${settings.defaultLanguage === 'en' ? 'active' : ''}`}
                onClick={() => onUpdateSettings?.({ defaultLanguage: 'en' })}
              >
                EN
              </button>
            </div>
          </div>
          
          {/* Auto Save */}
          <div className="setting-row">
            <div>
              <div className="setting-label">{isZh ? '自动保存' : 'Auto Save'}</div>
              <div className="setting-desc">{isZh ? '自动保存 AI 生成的角色' : 'Auto save AI generated characters'}</div>
            </div>
            <label className="switch">
              <input 
                type="checkbox" 
                checked={settings.autoSaveGenerated}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => onUpdateSettings?.({ autoSaveGenerated: e.target.checked })}
              />
              <span className="slider"></span>
            </label>
          </div>
        </div>
      </div>
      
      {/* Danger Zone */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <AlertCircle size={14} style={{ color: '#ff4444' }} />
          <span style={{ fontSize: '13px', fontWeight: 500, color: '#ff4444' }}>{isZh ? '危险操作' : 'Danger Zone'}</span>
        </div>
        <div 
          style={{
            padding: '12px 16px',
            borderRadius: '8px',
            background: 'rgba(255, 68, 68, 0.05)',
            border: '1px solid rgba(255, 68, 68, 0.2)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 500 }}>
                {isZh ? '清空生成的角色' : 'Clear Generated Characters'}
              </div>
              <div style={{ fontSize: '11px', opacity: 0.6, marginTop: '2px' }}>
                {isZh ? '删除所有 AI 生成的角色数据' : 'Delete all AI generated character data'}
              </div>
            </div>
            <motion.button
              onClick={onClearGenerated}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                background: '#ff4444',
                color: '#fff',
                border: 'none',
                fontSize: '12px',
                fontWeight: 500,
                cursor: 'pointer',
              }}
              whileHover={{ scale: ANIMATION_CONFIG.micro.scale.hover }}
              whileTap={{ scale: ANIMATION_CONFIG.micro.scale.tap }}
            >
              {isZh ? '清空' : 'Clear'}
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CharacterFusionTab;
