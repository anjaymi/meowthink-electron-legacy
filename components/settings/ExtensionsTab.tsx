/**
 * Extensions Tab - 扩展管理设置面板
 * 显示已安装扩展列表，支持启用/禁用，插件商店
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, Variants, useReducedMotion, AnimatePresence } from 'framer-motion';
import { 
  Package, 
  AlertCircle, 
  Search, 
  ChevronRight,
  Puzzle,
  Shield,
  Info,
  Upload,
  FolderOpen,
  Store,
  Download,
  ExternalLink,
  RefreshCw,
  Check,
  Star,
  X,
  Sparkles,
  Image,
  Wand2,
  Palette,
  Zap,
  Bot,
  Brain,
  Camera,
  FileImage,
  ArrowUp,
  Trash2,
  type LucideIcon
} from 'lucide-react';
import { useExtensionsOptional } from '../../context/ExtensionProvider';
import { IExtensionInfo, ExtensionCategory, ExtensionPermission, IExtensionManifest } from '../../types/extension';
import { ANIMATION_CONFIG } from '../../constants/animations';
import { 
  fetchPluginIndex, 
  searchPlugins, 
  filterByCategory, 
  getInstalledPlugins,
  installPlugin,
  uninstallPlugin,
  getPluginInstallStatus,
  PluginInfo,
  InstallProgress,
} from '../../utils/extensions/pluginStore';

// Icon name to Lucide component mapping for plugin icons
const iconMap: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  puzzle: Puzzle,
  image: Image,
  wand: Wand2,
  wand2: Wand2,
  palette: Palette,
  zap: Zap,
  bot: Bot,
  brain: Brain,
  camera: Camera,
  fileimage: FileImage,
  'file-image': FileImage,
  package: Package,
  store: Store,
};

// Helper to get icon component by name
const getIconByName = (iconName?: string): LucideIcon => {
  if (!iconName) return Puzzle;
  const normalized = iconName.toLowerCase().replace(/[-_]/g, '');
  return iconMap[normalized] || iconMap[iconName.toLowerCase()] || Puzzle;
};

// ============================================================================
// 动画配置 (遵循 button-animation-rules.md)
// ============================================================================

const listItemVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
};

const switchVariants: Variants = {
  initial: { scale: 1 },
  whileHover: { 
    scale: ANIMATION_CONFIG.micro.scale.hover,
    transition: { duration: ANIMATION_CONFIG.micro.duration }
  },
  whileTap: { 
    scale: ANIMATION_CONFIG.micro.scale.tap,
    transition: { duration: ANIMATION_CONFIG.micro.duration }
  },
};

// ============================================================================
// 辅助函数
// ============================================================================

const getCategoryLabel = (category: ExtensionCategory, lang: string): string => {
  const labels: Record<ExtensionCategory, { zh: string; en: string }> = {
    builtin: { zh: '内置', en: 'Built-in' },
    productivity: { zh: '生产力', en: 'Productivity' },
    visualization: { zh: '可视化', en: 'Visualization' },
    export: { zh: '导出', en: 'Export' },
    collaboration: { zh: '协作', en: 'Collaboration' },
    theme: { zh: '主题', en: 'Theme' },
    other: { zh: '其他', en: 'Other' },
  };
  return labels[category]?.[lang === 'zh' ? 'zh' : 'en'] || category;
};

const getStateLabel = (state: string, lang: string): string => {
  const labels: Record<string, { zh: string; en: string }> = {
    registered: { zh: '已注册', en: 'Registered' },
    loading: { zh: '加载中', en: 'Loading' },
    active: { zh: '已启用', en: 'Active' },
    disabled: { zh: '已禁用', en: 'Disabled' },
    error: { zh: '错误', en: 'Error' },
  };
  return labels[state]?.[lang === 'zh' ? 'zh' : 'en'] || state;
};

const getPermissionLabel = (permission: ExtensionPermission, lang: string): string => {
  const labels: Record<ExtensionPermission, { zh: string; en: string }> = {
    nodes: { zh: '节点', en: 'Nodes' },
    cables: { zh: '连线', en: 'Cables' },
    storage: { zh: '存储', en: 'Storage' },
    network: { zh: '网络', en: 'Network' },
    clipboard: { zh: '剪贴板', en: 'Clipboard' },
    filesystem: { zh: '文件系统', en: 'Filesystem' },
  };
  return labels[permission]?.[lang === 'zh' ? 'zh' : 'en'] || permission;
};

// ============================================================================
// 扩展项组件
// ============================================================================

interface ExtensionItemProps {
  extension: IExtensionInfo;
  lang: string;
  onToggle: (id: string, enabled: boolean) => void;
  expanded: boolean;
  onExpand: () => void;
}

const ExtensionItem: React.FC<ExtensionItemProps> = ({
  extension,
  lang,
  onToggle,
  expanded,
  onExpand,
}) => {
  const shouldReduceMotion = useReducedMotion();
  // Simplified: just check if enabled flag is true (state will be 'active' or 'registered')
  const isEnabled = extension.enabled;
  const hasError = extension.state === 'error';

  const itemVariants = shouldReduceMotion ? {} : listItemVariants;
  const toggleVariants = shouldReduceMotion ? {} : switchVariants;

  return (
    <motion.div
      className="extension-item"
      variants={itemVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ duration: 0.2 }}
      style={{
        padding: '12px 16px',
        borderRadius: '8px',
        background: 'var(--ef-bg-secondary, rgba(255,255,255,0.05))',
        marginBottom: '8px',
        border: hasError ? '1px solid var(--color-error, #ff4444)' : '1px solid transparent',
      }}
    >
      {/* 主行 */}
      <div 
        style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          cursor: 'pointer',
        }}
        onClick={onExpand}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
          {/* 图标 */}
          <div 
            style={{ 
              width: 36, 
              height: 36, 
              borderRadius: '8px',
              background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {extension.icon ? (
              // Check if icon is a URL or an icon name
              extension.icon.startsWith('http') || extension.icon.startsWith('/') || extension.icon.startsWith('data:') ? (
                <img 
                  src={extension.icon} 
                  alt="" 
                  style={{ width: 24, height: 24, borderRadius: '4px' }}
                />
              ) : (
                (() => {
                  const IconComponent = getIconByName(extension.icon);
                  return <IconComponent size={20} style={{ opacity: 0.6 }} />;
                })()
              )
            ) : (
              <Puzzle size={20} style={{ opacity: 0.6 }} />
            )}
          </div>

          {/* 信息 */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontWeight: 500, fontSize: '14px' }}>
                {extension.name}
              </span>
              <span 
                style={{ 
                  fontSize: '11px', 
                  opacity: 0.5,
                  padding: '2px 6px',
                  background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
                  borderRadius: '4px',
                }}
              >
                v{extension.version}
              </span>
              {extension.source === 'builtin' && (
                <span 
                  style={{ 
                    fontSize: '10px', 
                    padding: '2px 6px',
                    background: 'var(--ef-accent-primary, #00d4ff)',
                    color: '#000',
                    borderRadius: '4px',
                    fontWeight: 600,
                  }}
                >
                  {lang === 'zh' ? '内置' : 'BUILT-IN'}
                </span>
              )}
            </div>
            <div 
              style={{ 
                fontSize: '12px', 
                opacity: 0.6, 
                marginTop: '2px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {extension.description}
            </div>
          </div>

          {/* 展开箭头 */}
          <motion.div
            animate={{ rotate: expanded ? 90 : 0 }}
            transition={{ duration: 0.15 }}
          >
            <ChevronRight size={16} style={{ opacity: 0.4 }} />
          </motion.div>
        </div>

        {/* 开关 */}
        <motion.label 
          className="switch"
          variants={toggleVariants}
          initial="initial"
          whileHover="whileHover"
          whileTap="whileTap"
          onClick={(e) => e.stopPropagation()}
          style={{ marginLeft: '16px' }}
        >
          <input 
            type="checkbox" 
            checked={extension.source === 'builtin' ? true : isEnabled}
            onChange={(e) => onToggle(extension.id, e.target.checked)}
            disabled={extension.source === 'builtin'}
            title={extension.source === 'builtin' ? (lang === 'zh' ? '内置扩展始终启用' : 'Built-in extensions are always enabled') : ''}
          />
          <span className="slider"></span>
        </motion.label>
      </div>

      {/* 展开详情 */}
      {expanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2 }}
          style={{ 
            marginTop: '12px', 
            paddingTop: '12px',
            borderTop: '1px solid var(--ef-border-light, rgba(255,255,255,0.1))',
          }}
        >
          {/* 使用说明 */}
          {extension.usage && (
            <div 
              style={{ 
                marginBottom: '12px',
                padding: '10px 12px',
                background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
                borderRadius: '6px',
                fontSize: '12px',
                lineHeight: '1.6',
                borderLeft: '3px solid var(--ef-accent-primary, #00d4ff)',
              }}
            >
              <div style={{ fontSize: '11px', opacity: 0.6, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Info size={12} />
                {lang === 'zh' ? '使用说明' : 'How to Use'}
              </div>
              <div style={{ opacity: 0.9 }}>{extension.usage}</div>
            </div>
          )}

          {/* 作者 & 分类 */}
          <div style={{ display: 'flex', gap: '16px', fontSize: '12px', opacity: 0.7 }}>
            <span>{lang === 'zh' ? '作者' : 'Author'}: {extension.author}</span>
            <span>{lang === 'zh' ? '分类' : 'Category'}: {getCategoryLabel(extension.category, lang)}</span>
            <span>{lang === 'zh' ? '状态' : 'Status'}: {getStateLabel(extension.state, lang)}</span>
          </div>

          {/* 权限 */}
          {extension.permissions.length > 0 && (
            <div style={{ marginTop: '8px' }}>
              <div style={{ fontSize: '11px', opacity: 0.5, marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Shield size={12} />
                {lang === 'zh' ? '权限' : 'Permissions'}
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {extension.permissions.map(p => (
                  <span 
                    key={p}
                    style={{
                      fontSize: '10px',
                      padding: '2px 8px',
                      background: 'var(--ef-bg-deep, rgba(0,0,0,0.3))',
                      borderRadius: '4px',
                    }}
                  >
                    {getPermissionLabel(p, lang)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 错误信息 */}
          {hasError && extension.error && (
            <div 
              style={{ 
                marginTop: '8px', 
                padding: '8px 12px',
                background: 'rgba(255, 68, 68, 0.1)',
                borderRadius: '6px',
                fontSize: '12px',
                color: 'var(--color-error, #ff4444)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
              }}
            >
              <AlertCircle size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{extension.error}</span>
            </div>
          )}
        </motion.div>
      )}
    </motion.div>
  );
};

// ============================================================================
// 主组件
// ============================================================================

interface ExtensionsTabProps {
  lang?: string;
}

export const ExtensionsTab: React.FC<ExtensionsTabProps> = ({ lang = 'zh' }) => {
  const extensionContext = useExtensionsOptional();
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'enabled' | 'disabled'>('all');
  const [collapsedGroups, setCollapsedGroups] = useState<Set<'builtin' | 'external'>>(new Set());
  
  // Plugin loading state
  const [isLoadingPlugin, setIsLoadingPlugin] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Plugin Store state
  const [showStore, setShowStore] = useState(false);
  const [storePlugins, setStorePlugins] = useState<PluginInfo[]>([]);
  const [isLoadingStore, setIsLoadingStore] = useState(false);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [storeSearchQuery, setStoreSearchQuery] = useState('');
  const [storeCategory, setStoreCategory] = useState('all');
  const [installedPluginIds, setInstalledPluginIds] = useState<string[]>([]);
  const [installingPluginId, setInstallingPluginId] = useState<string | null>(null);
  const [installProgress, setInstallProgress] = useState<InstallProgress | null>(null);

  // Load plugin store
  const loadPluginStore = async (forceRefresh = false) => {
    setIsLoadingStore(true);
    setStoreError(null);
    try {
      const index = await fetchPluginIndex(forceRefresh);
      setStorePlugins(index.plugins);
      setInstalledPluginIds(getInstalledPlugins());
    } catch (e) {
      setStoreError((e as Error).message);
    } finally {
      setIsLoadingStore(false);
    }
  };

  // Load store when opened
  useEffect(() => {
    if (showStore && storePlugins.length === 0) {
      loadPluginStore();
    }
  }, [showStore]);

  // Filter store plugins
  const filteredStorePlugins = useMemo(() => {
    let result = storePlugins;
    if (storeSearchQuery) {
      result = searchPlugins(result, storeSearchQuery, lang);
    }
    if (storeCategory !== 'all') {
      result = filterByCategory(result, storeCategory);
    }
    return result;
  }, [storePlugins, storeSearchQuery, storeCategory, lang]);

  // Handle plugin install/update
  const handleInstallPlugin = async (plugin: PluginInfo) => {
    console.log('[ExtensionsTab] handleInstallPlugin called for:', plugin.id);
    setInstallingPluginId(plugin.id);
    setInstallProgress({ status: 'idle', progress: 0 });
    
    try {
      console.log('[ExtensionsTab] Calling installPlugin...');
      const result = await installPlugin(plugin, (progress) => {
        console.log('[ExtensionsTab] Progress:', progress);
        setInstallProgress(progress);
      });
      
      console.log('[ExtensionsTab] Install result:', result);
      if (result.success) {
        // Refresh installed list
        setInstalledPluginIds(getInstalledPlugins());
        if (result.needsRestart) {
          alert(lang === 'zh' 
            ? '✅ 插件安装成功！重启应用后生效。' 
            : '✅ Plugin installed! Restart app to activate.');
        } else {
          alert(result.message);
        }
      } else {
        alert(result.message);
      }
    } catch (e) {
      console.error('[ExtensionsTab] Install error:', e);
      alert((e as Error).message);
    } finally {
      setInstallingPluginId(null);
      setInstallProgress(null);
    }
  };

  // Handle plugin uninstall
  const handleUninstallPlugin = async (pluginId: string) => {
    if (!confirm(lang === 'zh' ? '确定要卸载此插件吗？' : 'Uninstall this plugin?')) {
      return;
    }
    
    try {
      const result = await uninstallPlugin(pluginId);
      alert(result.message);
      if (result.success) {
        setInstalledPluginIds(getInstalledPlugins());
      }
    } catch (e) {
      alert((e as Error).message);
    }
  };

  // 如果扩展系统未初始化
  if (!extensionContext) {
    return (
      <div 
        className="animate-fade-in" 
        style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'center',
          justifyContent: 'center',
          padding: '40px 20px',
          opacity: 0.6,
        }}
      >
        <Package size={48} style={{ marginBottom: '16px', opacity: 0.4 }} />
        <p style={{ textAlign: 'center', fontSize: '14px' }}>
          {lang === 'zh' ? '扩展系统未初始化' : 'Extension system not initialized'}
        </p>
      </div>
    );
  }

  const { extensions, isLoading, enableExtension, disableExtension } = extensionContext;

  // Handle plugin file upload (ZIP or folder)
  const handlePluginUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    
    setIsLoadingPlugin(true);
    setLoadError(null);
    
    try {
      // Look for manifest.json in uploaded files
      let manifestFile: File | null = null;
      let manifestContent: IExtensionManifest | null = null;
      
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.name === 'manifest.json' || file.webkitRelativePath?.endsWith('/manifest.json')) {
          manifestFile = file;
          break;
        }
      }
      
      if (!manifestFile) {
        throw new Error(lang === 'zh' ? '未找到 manifest.json 文件' : 'manifest.json not found');
      }
      
      // Parse manifest
      const manifestText = await manifestFile.text();
      manifestContent = JSON.parse(manifestText) as IExtensionManifest;
      
      // Validate manifest
      if (!manifestContent.id || !manifestContent.name || !manifestContent.version) {
        throw new Error(lang === 'zh' ? 'manifest.json 格式无效' : 'Invalid manifest.json format');
      }
      
      // Check if running in Tauri
      const isTauri = typeof window !== 'undefined' && 
        (window.location.protocol === 'tauri:' || 
         (window as unknown as { __TAURI__?: unknown }).__TAURI__);
      
      if (isTauri) {
        // In Tauri, we could potentially load plugins from filesystem
        // For now, show instructions
        const pluginName = typeof manifestContent.name === 'string' 
          ? manifestContent.name 
          : manifestContent.name.zh || manifestContent.name.en;
        
        alert(lang === 'zh' 
          ? `检测到插件 "${pluginName}" (${manifestContent.id})\n\n要安装此插件，请将插件文件夹复制到:\nextensions/external/${manifestContent.id.split('.').pop()}/\n\n然后重启应用。`
          : `Detected plugin "${pluginName}" (${manifestContent.id})\n\nTo install, copy the plugin folder to:\nextensions/external/${manifestContent.id.split('.').pop()}/\n\nThen restart the app.`
        );
      } else {
        // In web mode, show development instructions
        const pluginName = typeof manifestContent.name === 'string' 
          ? manifestContent.name 
          : manifestContent.name.zh || manifestContent.name.en;
        
        alert(lang === 'zh' 
          ? `检测到插件 "${pluginName}" (${manifestContent.id})\n\n由于浏览器安全限制，Web 版本无法动态加载插件。\n\n开发者请将插件添加到:\n1. extensions/external/ 目录\n2. 在 extensionLoader.ts 中注册\n3. 在 AppProvider.tsx 中添加 ID\n4. 重新构建应用`
          : `Detected plugin "${pluginName}" (${manifestContent.id})\n\nDue to browser security, web version cannot load plugins dynamically.\n\nDevelopers: Add plugin to:\n1. extensions/external/ directory\n2. Register in extensionLoader.ts\n3. Add ID in AppProvider.tsx\n4. Rebuild the app`
        );
      }
      
      setShowLoadDialog(false);
      
    } catch (e) {
      const error = e as Error;
      setLoadError(error.message);
    } finally {
      setIsLoadingPlugin(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // 过滤扩展
  const filteredExtensions = useMemo(() => {
    let result = [...extensions];

    // 搜索过滤
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(ext => 
        ext.name.toLowerCase().includes(query) ||
        ext.description.toLowerCase().includes(query) ||
        ext.id.toLowerCase().includes(query)
      );
    }

    // 状态过滤
    if (filter === 'enabled') {
      result = result.filter(ext => ext.enabled);
    } else if (filter === 'disabled') {
      result = result.filter(ext => !ext.enabled);
    }

    // 排序：内置优先，然后按名称
    result.sort((a, b) => {
      if (a.source === 'builtin' && b.source !== 'builtin') return -1;
      if (a.source !== 'builtin' && b.source === 'builtin') return 1;
      return a.name.localeCompare(b.name);
    });

    return result;
  }, [extensions, searchQuery, filter]);

  const handleToggle = async (id: string, enabled: boolean) => {
    if (enabled) {
      await enableExtension(id);
    } else {
      await disableExtension(id);
    }
  };

  const toggleGroupCollapse = (group: 'builtin' | 'external') => {
    const newCollapsed = new Set(collapsedGroups);
    if (newCollapsed.has(group)) {
      newCollapsed.delete(group);
    } else {
      newCollapsed.add(group);
    }
    setCollapsedGroups(newCollapsed);
  };

  // 按来源分组
  const groupedExtensions = useMemo(() => {
    const builtins = filteredExtensions.filter(ext => ext.source === 'builtin');
    const externals = filteredExtensions.filter(ext => ext.source !== 'builtin');
    return { builtins, externals };
  }, [filteredExtensions]);

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* 搜索和过滤 */}
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
        <div 
          style={{ 
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 12px',
            background: 'var(--ef-bg-secondary, rgba(255,255,255,0.05))',
            borderRadius: '8px',
            border: '1px solid var(--ef-border-light, rgba(255,255,255,0.1))',
          }}
        >
          <Search size={16} style={{ opacity: 0.4 }} />
          <input
            type="text"
            placeholder={lang === 'zh' ? '搜索扩展...' : 'Search extensions...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: '14px',
              color: 'inherit',
            }}
          />
        </div>

        {/* 过滤按钮 */}
        <div className="toggle-group" style={{ width: 'auto' }}>
          <button 
            className={`toggle-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
            style={{ padding: '6px 12px', fontSize: '12px' }}
          >
            {lang === 'zh' ? '全部' : 'All'}
          </button>
          <button 
            className={`toggle-btn ${filter === 'enabled' ? 'active' : ''}`}
            onClick={() => setFilter('enabled')}
            style={{ padding: '6px 12px', fontSize: '12px' }}
          >
            {lang === 'zh' ? '已启用' : 'Enabled'}
          </button>
          <button 
            className={`toggle-btn ${filter === 'disabled' ? 'active' : ''}`}
            onClick={() => setFilter('disabled')}
            style={{ padding: '6px 12px', fontSize: '12px' }}
          >
            {lang === 'zh' ? '已禁用' : 'Disabled'}
          </button>
        </div>

        {/* 加载插件按钮 */}
        <motion.button
          className="btn"
          onClick={() => setShowLoadDialog(true)}
          style={{
            padding: '8px 12px',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Upload size={14} />
          {lang === 'zh' ? '本地' : 'Local'}
        </motion.button>

        {/* 插件商店按钮 */}
        <motion.button
          className="btn"
          onClick={() => setShowStore(true)}
          style={{
            padding: '8px 12px',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: 'var(--ef-accent-primary, #00d4ff)',
            color: '#000',
            fontWeight: 600,
          }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Store size={14} />
          {lang === 'zh' ? '插件商店' : 'Plugin Store'}
        </motion.button>
      </div>

      {/* 插件商店面板 */}
      <AnimatePresence>
        {showStore && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            style={{
              overflow: 'hidden',
              background: 'var(--ef-bg-secondary, rgba(255,255,255,0.05))',
              borderRadius: '12px',
              border: '1px solid var(--ef-border-light, rgba(255,255,255,0.1))',
            }}
          >
            <div style={{ padding: '16px' }}>
              {/* Store Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Store size={18} style={{ color: 'var(--ef-accent-primary)' }} />
                  <span style={{ fontWeight: 600, fontSize: '14px' }}>
                    {lang === 'zh' ? '插件商店' : 'Plugin Store'}
                  </span>
                  <span style={{ fontSize: '11px', opacity: 0.5 }}>
                    ({filteredStorePlugins.length} {lang === 'zh' ? '个插件' : 'plugins'})
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <motion.button
                    onClick={() => loadPluginStore(true)}
                    disabled={isLoadingStore}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      opacity: isLoadingStore ? 0.5 : 0.7,
                      padding: '4px',
                    }}
                    whileHover={{ opacity: 1 }}
                    title={lang === 'zh' ? '刷新' : 'Refresh'}
                  >
                    <RefreshCw size={16} className={isLoadingStore ? 'spin' : ''} />
                  </motion.button>
                  <motion.button
                    onClick={() => setShowStore(false)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      opacity: 0.7,
                      padding: '4px',
                    }}
                    whileHover={{ opacity: 1 }}
                  >
                    <X size={16} />
                  </motion.button>
                </div>
              </div>

              {/* Store Search */}
              <div style={{ 
                display: 'flex', 
                gap: '8px', 
                marginBottom: '16px',
                padding: '8px 12px',
                background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
                borderRadius: '8px',
              }}>
                <Search size={16} style={{ opacity: 0.4 }} />
                <input
                  type="text"
                  placeholder={lang === 'zh' ? '搜索插件...' : 'Search plugins...'}
                  value={storeSearchQuery}
                  onChange={(e) => setStoreSearchQuery(e.target.value)}
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    fontSize: '13px',
                    color: 'inherit',
                  }}
                />
              </div>

              {/* Store Error */}
              {storeError && (
                <div style={{
                  padding: '12px',
                  background: 'rgba(255, 68, 68, 0.1)',
                  borderRadius: '8px',
                  marginBottom: '16px',
                  fontSize: '12px',
                  color: '#ff4444',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}>
                  <AlertCircle size={14} />
                  {storeError}
                </div>
              )}

              {/* Store Loading */}
              {isLoadingStore && (
                <div style={{ textAlign: 'center', padding: '40px', opacity: 0.6 }}>
                  <RefreshCw size={24} className="spin" style={{ marginBottom: '12px' }} />
                  <div>{lang === 'zh' ? '加载插件列表...' : 'Loading plugins...'}</div>
                </div>
              )}

              {/* Plugin List */}
              {!isLoadingStore && filteredStorePlugins.length === 0 && (
                <div style={{ textAlign: 'center', padding: '40px', opacity: 0.6 }}>
                  <Package size={32} style={{ marginBottom: '12px', opacity: 0.4 }} />
                  <div>{lang === 'zh' ? '暂无可用插件' : 'No plugins available'}</div>
                </div>
              )}

              {!isLoadingStore && filteredStorePlugins.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
                  {filteredStorePlugins.map(plugin => {
                    const status = getPluginInstallStatus(plugin);
                    const isInstalling = installingPluginId === plugin.id;
                    const name = lang === 'zh' ? plugin.name.zh : plugin.name.en;
                    const desc = lang === 'zh' ? plugin.description.zh : plugin.description.en;

                    return (
                      <motion.div
                        key={plugin.id}
                        style={{
                          padding: '12px',
                          background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
                          borderRadius: '8px',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '12px',
                        }}
                        whileHover={{ background: 'var(--ef-bg-deep, rgba(0,0,0,0.3))' }}
                      >
                        {/* Icon */}
                        <div style={{
                          width: 40,
                          height: 40,
                          borderRadius: '8px',
                          background: 'var(--ef-bg-secondary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}>
                          {(() => {
                            const IconComponent = getIconByName(plugin.icon);
                            return <IconComponent size={20} style={{ opacity: 0.6 }} />;
                          })()}
                        </div>

                        {/* Info */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 600, fontSize: '13px' }}>{name}</span>
                            <span style={{ fontSize: '10px', opacity: 0.5 }}>v{plugin.version}</span>
                            {status.isInstalled && (
                              <span style={{
                                fontSize: '10px',
                                padding: '2px 6px',
                                background: status.hasUpdate ? '#ff9800' : 'var(--ef-accent-primary)',
                                color: '#000',
                                borderRadius: '4px',
                                fontWeight: 600,
                              }}>
                                {status.hasUpdate 
                                  ? (lang === 'zh' ? `可更新 v${status.localVersion}` : `Update from v${status.localVersion}`)
                                  : (lang === 'zh' ? '已安装' : 'Installed')
                                }
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '11px', opacity: 0.6, marginBottom: '6px' }}>
                            {desc}
                          </div>
                          <div style={{ fontSize: '10px', opacity: 0.4 }}>
                            {lang === 'zh' ? '作者' : 'by'}: {plugin.author}
                            {plugin.stars !== undefined && (
                              <span style={{ marginLeft: '12px' }}>
                                <Star size={10} style={{ verticalAlign: 'middle', marginRight: '2px' }} />
                                {plugin.stars}
                              </span>
                            )}
                          </div>
                          
                          {/* Install Progress */}
                          {isInstalling && installProgress && (
                            <div style={{ marginTop: '8px' }}>
                              <div style={{ 
                                height: '4px', 
                                background: 'var(--ef-bg-secondary)', 
                                borderRadius: '2px',
                                overflow: 'hidden',
                              }}>
                                <div style={{
                                  height: '100%',
                                  width: `${installProgress.progress}%`,
                                  background: installProgress.status === 'error' ? '#ff4444' : 'var(--ef-accent-primary)',
                                  transition: 'width 0.3s ease',
                                }} />
                              </div>
                              <div style={{ fontSize: '10px', opacity: 0.6, marginTop: '4px' }}>
                                {installProgress.message || installProgress.error}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Actions */}
                        <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                          {plugin.homepage && (
                            <motion.a
                              href={plugin.homepage}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                padding: '6px',
                                background: 'var(--ef-bg-secondary)',
                                borderRadius: '6px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                opacity: 0.7,
                              }}
                              whileHover={{ opacity: 1 }}
                              title={lang === 'zh' ? '查看详情' : 'View details'}
                            >
                              <ExternalLink size={14} />
                            </motion.a>
                          )}
                          
                          {/* Uninstall button */}
                          {status.isInstalled && (
                            <motion.button
                              onClick={() => handleUninstallPlugin(plugin.id)}
                              disabled={isInstalling}
                              style={{
                                padding: '6px',
                                background: 'var(--ef-bg-secondary)',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                opacity: 0.7,
                              }}
                              whileHover={{ opacity: 1, background: 'rgba(255,68,68,0.2)' }}
                              whileTap={{ scale: 0.95 }}
                              title={lang === 'zh' ? '卸载' : 'Uninstall'}
                            >
                              <Trash2 size={14} />
                            </motion.button>
                          )}
                          
                          {/* Install/Update button */}
                          <motion.button
                            onClick={() => handleInstallPlugin(plugin)}
                            disabled={isInstalling}
                            style={{
                              padding: '6px 12px',
                              background: status.hasUpdate 
                                ? '#ff9800' 
                                : status.isInstalled 
                                  ? 'var(--ef-bg-secondary)' 
                                  : 'var(--ef-accent-primary)',
                              color: (status.hasUpdate || !status.isInstalled) ? '#000' : 'inherit',
                              border: 'none',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: 600,
                              cursor: isInstalling ? 'wait' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              opacity: isInstalling ? 0.5 : 1,
                            }}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                          >
                            {isInstalling ? (
                              <RefreshCw size={12} className="spin" />
                            ) : status.hasUpdate ? (
                              <ArrowUp size={12} />
                            ) : status.isInstalled ? (
                              <Check size={12} />
                            ) : (
                              <Download size={12} />
                            )}
                            {isInstalling 
                              ? (lang === 'zh' ? '安装中' : 'Installing')
                              : status.hasUpdate
                                ? (lang === 'zh' ? '更新' : 'Update')
                                : status.isInstalled 
                                  ? (lang === 'zh' ? '重新安装' : 'Reinstall')
                                  : (lang === 'zh' ? '安装' : 'Install')
                            }
                          </motion.button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {/* Store Footer */}
              <div style={{
                marginTop: '16px',
                padding: '10px 12px',
                background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
                borderRadius: '6px',
                fontSize: '11px',
                opacity: 0.6,
              }}>
                <Info size={12} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                {lang === 'zh' 
                  ? '桌面版支持一键安装。Web 版需手动安装到 extensions/external/ 目录。'
                  : 'Desktop app supports one-click install. Web version requires manual installation.'
                }
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 加载插件对话框 */}
      {showLoadDialog && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          style={{
            padding: '16px',
            background: 'var(--ef-bg-secondary, rgba(255,255,255,0.05))',
            borderRadius: '12px',
            border: '1px solid var(--ef-border-light, rgba(255,255,255,0.1))',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontWeight: 600, fontSize: '14px' }}>
              {lang === 'zh' ? '加载外置插件' : 'Load External Plugin'}
            </span>
            <button
              onClick={() => { setShowLoadDialog(false); setLoadError(null); }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', opacity: 0.6, fontSize: '18px' }}
            >
              ×
            </button>
          </div>
          
          <div style={{ fontSize: '12px', opacity: 0.7, marginBottom: '16px' }}>
            {lang === 'zh' 
              ? '选择包含 manifest.json 的插件文件夹。插件需要符合 MeowThink 扩展规范。'
              : 'Select a plugin folder containing manifest.json. Plugin must follow MeowThink extension spec.'
            }
          </div>

          {/* Hidden file input for folder selection */}
          <input
            ref={fileInputRef}
            type="file"
            {...{ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>}
            multiple
            style={{ display: 'none' }}
            onChange={(e) => handlePluginUpload(e.target.files)}
          />

          <div style={{ display: 'flex', gap: '12px' }}>
            <motion.button
              className="btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoadingPlugin}
              style={{
                flex: 1,
                padding: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
                border: '2px dashed var(--ef-border-light, rgba(255,255,255,0.2))',
                borderRadius: '8px',
                cursor: 'pointer',
              }}
              whileHover={{ borderColor: 'var(--ef-accent-primary, #00d4ff)' }}
            >
              <FolderOpen size={20} />
              <span>
                {isLoadingPlugin 
                  ? (lang === 'zh' ? '加载中...' : 'Loading...') 
                  : (lang === 'zh' ? '选择插件文件夹' : 'Select Plugin Folder')
                }
              </span>
            </motion.button>
          </div>

          {/* Error message */}
          {loadError && (
            <div style={{
              marginTop: '12px',
              padding: '10px 12px',
              background: 'rgba(255, 68, 68, 0.1)',
              borderRadius: '6px',
              fontSize: '12px',
              color: '#ff4444',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}>
              <AlertCircle size={14} />
              {loadError}
            </div>
          )}

          {/* Info about plugin development */}
          <div style={{
            marginTop: '16px',
            padding: '10px 12px',
            background: 'var(--ef-bg-deep, rgba(0,0,0,0.2))',
            borderRadius: '6px',
            fontSize: '11px',
            opacity: 0.6,
          }}>
            <div style={{ fontWeight: 600, marginBottom: '4px' }}>
              {lang === 'zh' ? '💡 开发提示' : '💡 Dev Tips'}
            </div>
            {lang === 'zh' 
              ? '插件文件夹需包含 manifest.json 和 index.ts。参考 extensions/external/_template 模板。'
              : 'Plugin folder needs manifest.json and index.ts. See extensions/external/_template for reference.'
            }
          </div>
        </motion.div>
      )}

      {/* 加载状态 */}
      {isLoading && (
        <div style={{ textAlign: 'center', padding: '20px', opacity: 0.6 }}>
          {lang === 'zh' ? '加载中...' : 'Loading...'}
        </div>
      )}

      {/* 扩展列表 */}
      {!isLoading && filteredExtensions.length === 0 && (
        <div 
          style={{ 
            textAlign: 'center', 
            padding: '40px 20px',
            opacity: 0.6,
          }}
        >
          <Package size={32} style={{ marginBottom: '12px', opacity: 0.4 }} />
          <p style={{ fontSize: '14px' }}>
            {searchQuery 
              ? (lang === 'zh' ? '未找到匹配的扩展' : 'No matching extensions found')
              : (lang === 'zh' ? '暂无已安装的扩展' : 'No extensions installed')
            }
          </p>
        </div>
      )}

      {!isLoading && filteredExtensions.length > 0 && (
        <div>
          {/* 内置扩展组 */}
          {groupedExtensions.builtins.length > 0 && (
            <div style={{ marginBottom: '24px' }}>
              <motion.div 
                onClick={() => toggleGroupCollapse('builtin')}
                style={{ 
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12px', 
                  fontWeight: 600, 
                  opacity: 0.5, 
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  marginBottom: '12px',
                  paddingLeft: '4px',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
                whileHover={{ opacity: 0.7 }}
                whileTap={{ scale: 0.98 }}
              >
                <motion.div
                  animate={{ rotate: collapsedGroups.has('builtin') ? 0 : 90 }}
                  transition={{ duration: 0.15 }}
                >
                  <ChevronRight size={14} />
                </motion.div>
                {lang === 'zh' ? '内置扩展' : 'Built-in Extensions'}
                <span style={{ opacity: 0.4, fontSize: '11px', marginLeft: 'auto' }}>
                  {groupedExtensions.builtins.length}
                </span>
              </motion.div>
              
              {!collapsedGroups.has('builtin') && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {groupedExtensions.builtins.map(ext => (
                    <ExtensionItem
                      key={ext.id}
                      extension={ext}
                      lang={lang}
                      onToggle={handleToggle}
                      expanded={expandedId === ext.id}
                      onExpand={() => setExpandedId(expandedId === ext.id ? null : ext.id)}
                    />
                  ))}
                </motion.div>
              )}
            </div>
          )}

          {/* 外置扩展组 */}
          {groupedExtensions.externals.length > 0 && (
            <div>
              <motion.div 
                onClick={() => toggleGroupCollapse('external')}
                style={{ 
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12px', 
                  fontWeight: 600, 
                  opacity: 0.5, 
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  marginBottom: '12px',
                  paddingLeft: '4px',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
                whileHover={{ opacity: 0.7 }}
                whileTap={{ scale: 0.98 }}
              >
                <motion.div
                  animate={{ rotate: collapsedGroups.has('external') ? 0 : 90 }}
                  transition={{ duration: 0.15 }}
                >
                  <ChevronRight size={14} />
                </motion.div>
                {lang === 'zh' ? '外置扩展' : 'External Extensions'}
                <span style={{ opacity: 0.4, fontSize: '11px', marginLeft: 'auto' }}>
                  {groupedExtensions.externals.length}
                </span>
              </motion.div>
              
              {!collapsedGroups.has('external') && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {groupedExtensions.externals.map(ext => (
                    <ExtensionItem
                      key={ext.id}
                      extension={ext}
                      lang={lang}
                      onToggle={handleToggle}
                      expanded={expandedId === ext.id}
                      onExpand={() => setExpandedId(expandedId === ext.id ? null : ext.id)}
                    />
                  ))}
                </motion.div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 底部提示 */}
      <div 
        style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '8px',
          padding: '12px',
          background: 'var(--ef-bg-secondary, rgba(255,255,255,0.03))',
          borderRadius: '8px',
          fontSize: '12px',
          opacity: 0.6,
        }}
      >
        <Info size={14} />
        <span>
          {lang === 'zh' 
            ? '扩展可以增强应用功能。内置扩展无法禁用。'
            : 'Extensions enhance app functionality. Built-in extensions cannot be disabled.'
          }
        </span>
      </div>
    </div>
  );
};

export default ExtensionsTab;
