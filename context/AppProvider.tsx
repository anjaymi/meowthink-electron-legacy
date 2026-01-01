
import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { AppConfig, CableData, GroupData, NodeData, ProjectData, ToolType, Theme, ProjectFile, ProjectFolder, AppMode } from '../types';
import { I18N, DEFAULT_TAGS, CHARACTER_TAGS, SCENE_TAGS, getDefaultTagsByMode } from '../constants/i18n';
import { simplifyText, simplifyError } from '../utils/textSimplifier';
import { GoogleGenAI } from "@google/genai";
import { storage } from '../utils/storage';
import { getHookSystem } from '../utils/extensions/hookSystem';
import { useHistory, setGlobalHistoryManager, HistoryState } from '../hooks/useHistory';
import { getExtensionManager } from '../utils/extensions/extensionManager';
import { createExtensionAPI, setExtensionAPI } from '../utils/extensions/extensionApi';
import { loadEnabledExtensions } from '../utils/extensions/extensionLoader';

interface AppState {
  projects: ProjectData[];
  folders: ProjectFolder[];
  curPid: string | null;
  viewingFolderId: string | null; 
  nodes: NodeData[];
  cables: CableData[];
  groups: GroupData[];
  view: { x: number; y: number; zoom: number };
  config: AppConfig;
  tags: Record<string, string>;
  activeTool: ToolType;
  connectSrc: number | null;
  toasts: Array<{id: number, msg: string}>;
  isSettingsOpen: boolean;
  settingsTab: 'system' | 'ai';
  isDataMgrOpen: boolean;
  isAIConfigOpen: boolean;
  isAIGenOpen: boolean;
  isCommandOpen: boolean;
  // NEW: System Halt States
  isCloseModalOpen: boolean;
  isSystemHalted: boolean;
  // NEW: Delete Confirmation State
  deletePrompt: { id: string, type: 'folder' | 'project', name: string } | null;
  isLoaded: boolean; 
}

interface AppContextType extends AppState {
  t: (key: string) => string;
  setNodes: React.Dispatch<React.SetStateAction<NodeData[]>>;
  setCables: React.Dispatch<React.SetStateAction<CableData[]>>;
  setView: React.Dispatch<React.SetStateAction<{ x: number; y: number; zoom: number }>>;
  setActiveTool: (tool: ToolType) => void;
  setConnectSrc: (id: number | null) => void;
  addNode: (node: NodeData) => Promise<void>;
  updateNode: (id: number, updates: Partial<NodeData>) => Promise<void>;
  updateNodes: (updates: {id: number, data: Partial<NodeData>}[]) => void;
  deleteNode: (id: number) => Promise<void>;
  deleteNodes: (ids: number[]) => void;
  addCable: (from: number, to: number) => Promise<void>;
  updateCable: (index: number, label: string) => void;
  deleteCable: (index: number) => Promise<void>;
  newProject: () => void;
  switchProject: (pid: string) => void;
  deleteProject: (pid: string) => void;
  saveProject: () => Promise<void>;
  showToast: (msg: string) => void;
  toggleTheme: () => void;
  toggleLang: () => void;
  toggleSidebar: () => void;
  sidebarCollapsed: boolean;
  setIsSettingsOpen: (isOpen: boolean) => void;
  openSettingsTab: (tab: 'system' | 'ai') => void;
  setIsDataMgrOpen: (isOpen: boolean) => void;
  setIsAIConfigOpen: (isOpen: boolean) => void;
  setIsAIGenOpen: (isOpen: boolean) => void;
  setIsCommandOpen: (isOpen: boolean) => void;
  // NEW: System Halt Actions
  setIsCloseModalOpen: (isOpen: boolean) => void;
  haltSystem: () => void;
  setDeletePrompt: (prompt: { id: string, type: 'folder' | 'project', name: string } | null) => void;
  updateConfig: (updates: Partial<AppConfig>) => void;
  loadProjectData: (data: ProjectFile) => void;
  setNodeParent: (childId: number, parentId: number) => void;
  createSidebarFolder: () => void;
  deleteSidebarFolder: (id: string) => void;
  renameSidebarFolder: (id: string, name: string) => void;
  toggleFolderCollapse: (id: string) => void;
  moveProjectToFolder: (pid: string, folderId?: string) => void;
  expandNodeWithAI: (nodeId: number, customPrompt?: string) => Promise<void>;
  unpackFolder: (folderId: number) => void;
  openFolderAll: (folderId: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within AppProvider");
  return context;
};

const DEFAULT_CONFIG: AppConfig = {
    provider: 'openai',
    url: 'https://api.openai.com/v1/chat/completions',
    key: '',
    keys: [],
    activeKeyIndex: 0,
    apiPool: [],
    activeApiIndex: 0,
    useProxy: false,
    model: 'gpt-4o',
    lang: 'zh',
    theme: 'lab',
    mode: 'character',        // 默认角色模式
    simplifyText: false,
    enableCollapse: false,
    enableTools: true,
    disabledDefaultTags: [],
    customTags: {},
    hasSeenModeSelector: false
};

const normalizeAiConfig = (cfg: AppConfig): AppConfig => {
    const rawKeys = Array.isArray(cfg.keys) ? cfg.keys : [];
    const keys = rawKeys.map(k => (k || '').trim()).filter(Boolean);

    const rawPool = Array.isArray(cfg.apiPool) ? cfg.apiPool : [];
    // 保留 apiPool 中的所有字段：key, url, model, provider, name
    const poolFromApiPool = rawPool
        .map(p => ({
            key: (p?.key || '').trim(),
            url: (p?.url || '').trim() || '',
            model: (p?.model || '').trim() || '',
            provider: p?.provider || 'openai',
            name: (p?.name || '').trim() || ''
        }));
    // 不再过滤空 key，允许用户先填写其他字段

    const poolFromKeys = keys.map(k => ({ key: k, url: '', model: '', provider: 'openai' as const, name: '' }));
    const poolFromKey = (cfg.key || '').trim() 
        ? [{ key: (cfg.key || '').trim(), url: cfg.url || '', model: cfg.model || '', provider: cfg.provider || 'openai', name: '' }] 
        : [];

    // 优先使用 apiPool，如果为空则从 keys 或 key 迁移
    const apiPool = poolFromApiPool.length > 0 ? poolFromApiPool : (poolFromKeys.length > 0 ? poolFromKeys : poolFromKey);

    let activeApiIndex = Number.isInteger(cfg.activeApiIndex) ? cfg.activeApiIndex : (Number.isInteger(cfg.activeKeyIndex) ? cfg.activeKeyIndex : 0);
    if (activeApiIndex < 0) activeApiIndex = 0;
    if (apiPool.length > 0 && activeApiIndex >= apiPool.length) activeApiIndex = 0;

    const activeEntry = apiPool.length > 0 ? apiPool[activeApiIndex] : null;
    const activeKey = activeEntry?.key || (cfg.key || '').trim();

    // AUTO-MIGRATE: Removed forced downgrade based on user feedback that 2.5 quota is sufficient
    let model = cfg.model;
    if (cfg.provider === 'gemini') {
        if (!model || model === 'gemini-1.5-flash' || model === 'gemini-3-flash-preview') {
            model = 'gemini-2.0-flash';
        }
    }

    return {
        ...cfg,
        model,
        mode: cfg.mode || 'character',  // 确保 mode 有默认值
        hasSeenModeSelector: cfg.hasSeenModeSelector ?? false,  // 确保有默认值
        keys: apiPool.map(p => p.key).filter(Boolean),
        activeKeyIndex: activeApiIndex,
        apiPool,
        activeApiIndex,
        key: activeKey,
        useProxy: !!cfg.useProxy,
        disabledDefaultTags: Array.isArray(cfg.disabledDefaultTags) ? cfg.disabledDefaultTags : []
    };
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // State
  const [isLoaded, setIsLoaded] = useState(false);
  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [folders, setFolders] = useState<ProjectFolder[]>([]);
  const [curPid, setCurPid] = useState<string | null>(null);
  const [viewingFolderId, setViewingFolderId] = useState<string | null>(null);
  
  const [nodes, setNodes] = useState<NodeData[]>([]);
  const [cables, setCables] = useState<CableData[]>([]);
  const [groups, setGroups] = useState<GroupData[]>([]);
  
  // Refs 用于扩展 API 访问最新状态（避免闭包陷阱）
  const nodesRef = useRef<NodeData[]>([]);
  const cablesRef = useRef<CableData[]>([]);
  
  // 同步 refs 与状态
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);
  
  useEffect(() => {
    cablesRef.current = cables;
  }, [cables]);
  
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1 });
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  
  const [activeTool, setActiveTool] = useState<ToolType>('cursor');
  const [connectSrc, setConnectSrc] = useState<number | null>(null);
  const [toasts, setToasts] = useState<Array<{id: number, msg: string}>>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Modals
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'system'|'ai'>('system');
  const [isDataMgrOpen, setIsDataMgrOpen] = useState(false);
  const [isAIConfigOpen, setIsAIConfigOpen] = useState(false);
  const [isAIGenOpen, setIsAIGenOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  
  // System Halt
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
  const [isSystemHalted, setIsSystemHalted] = useState(false);
  
  // History Management (撤销/重做)
  const historySkipRef = useRef(false); // 防止撤销/重做时触发历史记录
  const history = useHistory(
    { nodes: [], cables: [] },
    { maxHistory: 30, debounceMs: 500 }
  );
  // Delete Prompt
  const [deletePrompt, setDeletePrompt] = useState<{ id: string, type: 'folder' | 'project', name: string } | null>(null);

  // --- MIGRATION UTILS ---
  const migrateFromLocalStorage = async () => {
      // Check if we already migrated (by checking IndexedDB presence of config)
      const existingConfig = await storage.get<AppConfig>('ef_config');
      if (existingConfig) return false; // Already uses IndexedDB

      // Check if localStorage has data
      const lsConfig = localStorage.getItem('ef_config');
      const lsProjects = localStorage.getItem('ef_projects');
      const lsFolders = localStorage.getItem('ef_folders');

      if (!lsProjects) return false; // Nothing to migrate

      console.log("/// MIGRATING DATA FROM LOCAL STORAGE TO INDEXEDDB (WAREHOUSE) ///");
      
      // Migrate Config
      if (lsConfig) await storage.set('ef_config', JSON.parse(lsConfig));
      
      // Migrate Global Lists
      if (lsProjects) {
          const parsedProjects = JSON.parse(lsProjects);
          await storage.set('ef_projects', parsedProjects);
          // Migrate Individual Projects
          for (const p of parsedProjects) {
              const key = `ef_p_${p.id}`;
              const pData = localStorage.getItem(key);
              if (pData) {
                  await storage.set(key, JSON.parse(pData));
              }
          }
      }
      
      if (lsFolders) await storage.set('ef_folders', JSON.parse(lsFolders));

      // Optional: Clear LS after successful migration to free up the "Backpack"
      // localStorage.clear(); 
      return true;
  };

  // --- INITIALIZATION (ASYNC) ---
  useEffect(() => {
      const initSystem = async () => {
          // 1. Try Migration
          await migrateFromLocalStorage();

          // 2. Load Global Data from DB
          const savedProjects = await storage.get<ProjectData[]>('ef_projects');
          const savedFolders = await storage.get<ProjectFolder[]>('ef_folders');
          const savedConfig = await storage.get<AppConfig>('ef_config');

          let loadedProjects: ProjectData[] = savedProjects || [];
          let loadedFolders: ProjectFolder[] = savedFolders || [];

          // 3. Set Config
          const mergedConfig = normalizeAiConfig({ ...DEFAULT_CONFIG, ...(savedConfig || {}) });
          setConfig(mergedConfig);
          await storage.set('ef_config', mergedConfig);

          // 4. Initialize Projects
          if (loadedProjects.length === 0) {
              const initId = 'init-' + Date.now();
              loadedProjects = [{ id: initId, name: 'TAPE_001' }];
              setProjects(loadedProjects);
              setCurPid(initId);
              // Initial Node
              setNodes([{ id: 1, type: 'root', x: window.innerWidth/2 - 300, y: window.innerHeight/2 - 200, text: '核心档案' }]);
          } else {
              setProjects(loadedProjects);
              setCurPid(loadedProjects[0].id);
              // Load the first project immediately
              await loadProject(loadedProjects[0].id); 
          }

          setFolders(loadedFolders);
          
          // 5. Initialize Extension System
          try {
              const extensionManager = getExtensionManager();
              
              // 注册内置扩展的 manifest
              // 使用 fetch 加载 JSON 文件（Vite 会处理路径）
              const builtinExtensionIds = [
                  'meowthink.quick-export',
                  'meowthink.markdown-exporter',
                  'meowthink.auto-layout',
                  'meowthink.keyboard-shortcuts',
                  'meowthink.tag-manager',
              ];
              
              // 外置扩展列表
              const externalExtensionIds: string[] = [
                  'meowthink.ai-image-gen',
              ];
              
              // 扩展 ID 到路径的映射
              const extensionPaths: Record<string, string> = {
                  // 内置扩展
                  'meowthink.quick-export': '/extensions/builtin/quick-export/manifest.json',
                  'meowthink.markdown-exporter': '/extensions/builtin/markdown-exporter/manifest.json',
                  'meowthink.auto-layout': '/extensions/builtin/auto-layout/manifest.json',
                  'meowthink.keyboard-shortcuts': '/extensions/builtin/keyboard-shortcuts/manifest.json',
                  'meowthink.tag-manager': '/extensions/builtin/tag-manager/manifest.json',
                  // 外置扩展
                  'meowthink.ai-image-gen': '/extensions/external/ai-image-gen/manifest.json',
              };
              
              for (const extensionId of builtinExtensionIds) {
                  try {
                      const manifestPath = extensionPaths[extensionId];
                      if (!manifestPath) {
                          console.warn(`[AppProvider] Unknown extension: ${extensionId}`);
                          continue;
                      }
                      
                      const response = await fetch(manifestPath);
                      if (!response.ok) {
                          console.warn(`[AppProvider] Failed to fetch manifest for ${extensionId}`);
                          continue;
                      }
                      
                      const manifest = await response.json();
                      await extensionManager.register(manifest, 'builtin');
                      // 自动启用内置扩展
                      await extensionManager.enable(manifest.id);
                      console.log(`[AppProvider] Registered and enabled extension: ${manifest.id}`);
                  } catch (error) {
                      console.warn(`[AppProvider] Failed to register ${extensionId}:`, error);
                  }
              }
              
              // 注册外置扩展
              for (const extensionId of externalExtensionIds) {
                  try {
                      const manifestPath = extensionPaths[extensionId];
                      if (!manifestPath) {
                          console.warn(`[AppProvider] Unknown external extension: ${extensionId}`);
                          continue;
                      }
                      
                      const response = await fetch(manifestPath);
                      if (!response.ok) {
                          console.warn(`[AppProvider] Failed to fetch manifest for ${extensionId}`);
                          continue;
                      }
                      
                      const manifest = await response.json();
                      await extensionManager.register(manifest, 'local');
                      // 自动启用外置扩展
                      await extensionManager.enable(manifest.id);
                      console.log(`[AppProvider] Registered and enabled external extension: ${manifest.id}`);
                  } catch (error) {
                      console.warn(`[AppProvider] Failed to register external ${extensionId}:`, error);
                  }
              }
              
              // 创建扩展 API（传入 AppProvider 的操作回调）
              // 使用 refs 来访问最新状态，避免闭包陷阱
              // 导入 uiRegistry 用于注册扩展命令
              const { getUIRegistry } = await import('../utils/extensions/uiRegistry');
              const uiRegistry = getUIRegistry();
              
              const extensionAPI = createExtensionAPI({
                  extensionId: 'app-core',
                  getNodes: () => nodesRef.current,
                  getNodeById: (id: number) => nodesRef.current.find(n => n.id === id),
                  createNode: (data: Partial<NodeData>) => {
                      const currentNodes = nodesRef.current;
                      // 修复：当节点数组为空时，使用 Date.now() 作为 ID
                      const maxId = currentNodes.length > 0 
                          ? Math.max(...currentNodes.map(n => n.id)) 
                          : Date.now();
                      const newNode: NodeData = {
                          id: maxId + 1,
                          type: data.type || 'normal',
                          x: data.x || 0,
                          y: data.y || 0,
                          text: data.text || '',
                          ...data,
                      };
                      setNodes(prev => [...prev, newNode]);
                      return newNode;
                  },
                  updateNode: (id: number, data: Partial<NodeData>) => {
                      setNodes(prev => prev.map(n => n.id === id ? { ...n, ...data } : n));
                  },
                  deleteNode: (id: number) => {
                      setNodes(prev => prev.filter(n => n.id !== id));
                      setCables(prev => prev.filter(c => c.from !== id && c.to !== id));
                  },
                  getSelectedNodes: () => nodesRef.current.filter(n => n.selected),
                  getCables: () => cablesRef.current,
                  createCable: (from: number, to: number, label?: string) => {
                      const newCable: CableData = { from, to, label };
                      setCables(prev => [...prev, newCable]);
                      return newCable;
                  },
                  deleteCable: (from: number, to: number) => {
                      setCables(prev => prev.filter(c => !(c.from === from && c.to === to)));
                  },
                  subscribeEvent: (event: string, handler: (...args: unknown[]) => void) => {
                      // 简单事件订阅实现
                      const listener = (e: Event) => {
                          if ((e as CustomEvent).detail?.event === event) {
                              handler((e as CustomEvent).detail?.data);
                          }
                      };
                      window.addEventListener('meowthink:event', listener);
                      return {
                          dispose: () => window.removeEventListener('meowthink:event', listener),
                      };
                  },
                  showToast: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => {
                      showToast(message);
                  },
                  getCurrentTheme: () => mergedConfig.theme,
                  translate: (key: string) => t(key),
                  getLocale: () => mergedConfig.lang,
                  // 注册到 uiRegistry，使命令在 CommandPalette 中可见
                  registerCommand: (command) => uiRegistry.registerCommand('app-core', command),
                  registerMenuItem: (item) => uiRegistry.registerMenuItem('app-core', item),
                  registerToolbarButton: (button) => uiRegistry.registerToolbarButton('app-core', button),
                  registerSidebarPanel: (panel) => uiRegistry.registerSidebarPanel('app-core', panel),
                  registerNodeDecorator: (decorator) => uiRegistry.registerNodeDecorator('app-core', decorator),
              });
              
              // Store the API globally for dynamic extension loading
              setExtensionAPI(extensionAPI);
              
              // 加载已启用的扩展
              await loadEnabledExtensions(extensionAPI);
              console.log('[AppProvider] Extensions loaded successfully');
          } catch (error) {
              console.error('[AppProvider] Failed to initialize extensions:', error);
          }
          
          setIsLoaded(true);
      };

      initSystem();
  }, []);

  // Theme Effect
  useEffect(() => {
      document.body.setAttribute('data-theme', config.theme);
  }, [config.theme]);

  // Sidebar State Effect
  useEffect(() => {
      document.body.setAttribute('data-sidebar', sidebarCollapsed ? 'collapsed' : 'open');
  }, [sidebarCollapsed]);

  // Global Keyboard Shortcuts (Ctrl+K)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsCommandOpen((open) => !open);
      }
    }
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  // Undo/Redo Event Listeners (供扩展使用)
  useEffect(() => {
    const handleUndo = () => {
      const prevState = history.undo();
      if (prevState) {
        historySkipRef.current = true;
        setNodes(prevState.nodes);
        setCables(prevState.cables);
        setTimeout(() => { historySkipRef.current = false; }, 100);
      }
    };
    
    const handleRedo = () => {
      const nextState = history.redo();
      if (nextState) {
        historySkipRef.current = true;
        setNodes(nextState.nodes);
        setCables(nextState.cables);
        setTimeout(() => { historySkipRef.current = false; }, 100);
      }
    };
    
    const handleSelectAll = () => {
      setNodes(prev => prev.map(n => ({ ...n, selected: true })));
    };
    
    const handleFocusView = (e: CustomEvent<{ x: number; y: number }>) => {
      const { x, y } = e.detail;
      // 将视图中心移动到指定坐标
      setView(prev => ({
        ...prev,
        x: window.innerWidth / 2 - x,
        y: window.innerHeight / 2 - y,
      }));
    };
    
    const handleSave = () => {
      // 触发保存（使用 Tauri 文件对话框）
      window.dispatchEvent(new CustomEvent('meowthink:triggerSaveDialog'));
    };
    
    window.addEventListener('meowthink:undo', handleUndo);
    window.addEventListener('meowthink:redo', handleRedo);
    window.addEventListener('meowthink:selectAll', handleSelectAll);
    window.addEventListener('meowthink:focusView', handleFocusView as EventListener);
    window.addEventListener('meowthink:save', handleSave);
    
    // 注册全局历史管理器供扩展使用
    setGlobalHistoryManager({
      pushState: (state, action) => history.pushState(state, action),
      undo: history.undo,
      redo: history.redo,
      canUndo: () => history.canUndo,
      canRedo: () => history.canRedo,
    });
    
    return () => {
      window.removeEventListener('meowthink:undo', handleUndo);
      window.removeEventListener('meowthink:redo', handleRedo);
      window.removeEventListener('meowthink:selectAll', handleSelectAll);
      window.removeEventListener('meowthink:focusView', handleFocusView as EventListener);
      window.removeEventListener('meowthink:save', handleSave);
      setGlobalHistoryManager(null);
    };
  }, [history]);

  // 记录节点/连线变化到历史（防抖）
  useEffect(() => {
    if (!isLoaded || historySkipRef.current) return;
    // 只在有实际数据时记录
    if (nodes.length > 0) {
      history.pushState({ nodes, cables }, 'state-change');
    }
  }, [nodes, cables, isLoaded]);

  // UI Ops
  const t = useCallback((key: string): string => {
      const l = config.lang || 'zh';
      let text = (I18N[l] as any)[key] || key;
      
      // Simplify text if enabled, pass mode for mode-aware translations
      if (config.simplifyText && l === 'zh') {
          return simplifyText(text, config.mode);
      }
      
      return text;
  }, [config.lang, config.simplifyText, config.mode]);

  const showToast = (msg: string) => {
      const id = Date.now();
      let safeMsg = msg;
      if (config.simplifyText && config.lang === 'zh') {
          safeMsg = simplifyError(safeMsg);
      }
      setToasts(prev => [...prev, { id, msg: safeMsg }]);
      setTimeout(() => {
          setToasts(prev => prev.filter(t => t.id !== id));
      }, 3000);
  };

  useEffect(() => {
      if (!config.simplifyText || config.lang !== 'zh') return;
      const original = console.error;
      console.error = (...args: any[]) => {
          original(...args);
          const first = args[0];
          const msg = typeof first === 'string' ? first : '';
          if (msg.includes('A component is changing an uncontrolled input to be controlled')) {
              showToast('有个输入框一开始没有默认值，后来又被程序赋值了，所以 React 提醒可能会出问题。一般给它一个固定默认值（比如空字符串或 false）就行。');
          }
      };
      return () => {
          console.error = original;
      };
  }, [config.simplifyText, config.lang]);

  // Autosave current project state when nodes/cables change
  const skipSave = useRef(false);
  const lastSaveError = useRef<number>(0);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null); // NEW: Track the timer to kill it

  useEffect(() => {
      // CRITICAL: Don't auto-save until system is fully loaded
      if (!isLoaded || !curPid || skipSave.current) return;
      // Don't save if we are in "ALL" view mode (read only aggregation)
      if (viewingFolderId) return;

      // SAFETY: Double check that curPid actually exists in our project list.
      // This prevents saving "phantom" projects if state gets desynced during a delete.
      const currentProjectExists = projects.some(p => p.id === curPid);
      if (!currentProjectExists) return;

      const data: ProjectFile = { nodes, cables, groups };
      
      const doSave = async () => {
          if (skipSave.current) return; // Final check before write
          try {
              // Parallel save for performance
              await Promise.all([
                  storage.set(`ef_p_${curPid}`, data),
                  storage.set('ef_projects', projects),
                  storage.set('ef_folders', folders)
              ]);
          } catch (e: any) {
              console.error("Auto-save failed:", e);
              // IndexedDB rarely throws QuotaExceeded unless HDD is full
              const now = Date.now();
              if (now - lastSaveError.current > 5000) {
                  showToast(t('toast_save_fail')); // Localized
                  lastSaveError.current = now;
              }
          }
      };
      
      // Debounce slightly to prevent rapid writes
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(doSave, 500);
      
      return () => {
          if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      };

  }, [nodes, cables, groups, curPid, projects, folders, viewingFolderId, isLoaded]);

  const loadProject = async (pid: string) => {
      const hookSystem = getHookSystem();
      
      // 触发 beforeProjectLoad 钩子
      const beforeResult = await hookSystem.trigger('beforeProjectLoad', { projectId: pid });
      if (beforeResult.cancel) {
        return; // 操作被取消
      }
      
      skipSave.current = true;
      const data = await storage.get<ProjectFile>(`ef_p_${pid}`);
      if (data) {
          setNodes(data.nodes || []);
          setCables(data.cables || []);
          setGroups(data.groups || []);
      } else {
          setNodes([]); setCables([]); setGroups([]);
      }
      setTimeout(() => { skipSave.current = false; }, 50);
      
      // 触发 afterProjectLoad 钩子
      hookSystem.trigger('afterProjectLoad', { projectId: pid, data });
  };

  const loadProjectData = (data: ProjectFile) => {
      setNodes(data.nodes || []);
      setCables(data.cables || []);
      setGroups(data.groups || []);
      showToast(t('toast_data_injected'));
  };

  const switchProject = async (pid: string) => {
      if (pid === curPid) return;
      setViewingFolderId(null); // Exit "ALL" mode
      setCurPid(pid);
      await loadProject(pid);
  };

  const openFolderAll = async (folderId: string) => {
      // Toggle off if already active
      if (viewingFolderId === folderId) {
          const folderProjects = projects.filter(p => p.folderId === folderId);
          if (folderProjects.length > 0) {
              switchProject(folderProjects[0].id);
          } else {
              setViewingFolderId(null);
              setNodes([]); setCables([]);
          }
          return;
      }

      const folderProjects = projects.filter(p => p.folderId === folderId);
      if (folderProjects.length === 0) {
          showToast(t('folder_empty_hint') || "EMPTY FOLDER");
          return;
      }

      let allNodes: NodeData[] = [];
      let allCables: CableData[] = [];
      
      // Load and Merge all projects (ASYNC loop)
      // Use map + Promise.all to fetch concurrently
      const loadPromises = folderProjects.map(async (p, index) => {
          const data = await storage.get<ProjectFile>(`ef_p_${p.id}`);
          const srcNodes = data?.nodes || [];
          if (srcNodes.length === 0) return { nodes: [], cables: [] };

          const xOffset = index * 850;
          const idBase = (index + 1) * 1_000_000;
          const idMap = new Map<number, number>();

          for (const n of srcNodes) idMap.set(n.id, n.id + idBase);

          const mappedNodes = srcNodes.map(n => ({
              ...n,
              id: idMap.get(n.id)!,
              parentId: n.parentId != null ? idMap.get(n.parentId) : n.parentId,
              x: n.x + xOffset
          }));

          const mappedCables = (data?.cables || [])
              .map(c => {
                  const from = idMap.get(c.from);
                  const to = idMap.get(c.to);
                  if (from == null || to == null) return null;
                  return { ...c, from, to };
              })
              .filter((c): c is CableData => Boolean(c));

          return { nodes: mappedNodes, cables: mappedCables };
      });

      const results = await Promise.all(loadPromises);
      
      results.forEach(res => {
          allNodes = [...allNodes, ...res.nodes];
          allCables = [...allCables, ...res.cables];
      });

      skipSave.current = true;
      setNodes(allNodes);
      setCables(allCables);
      setGroups([]);
      
      setCurPid(null);
      setViewingFolderId(folderId); 
      setView({ x: 100, y: 100, zoom: 0.6 });

      // Localized Toast with replacement
      const msg = t('toast_nas_view').replace('{count}', folderProjects.length.toString());
      showToast(msg);
      setTimeout(() => { skipSave.current = false; }, 50);
  };

  const newProject = () => {
      const newId = 'p-' + Date.now();
      const count = projects.length + 1;
      const prefix = t('def_project_prefix') || "TAPE_";
      const newP: ProjectData = { id: newId, name: `${prefix}${String(count).padStart(3, '0')}` };
      setProjects([...projects, newP]);
      setNodes([{ id: Date.now(), type: 'root', x: window.innerWidth/2 - 340, y: window.innerHeight/2 - 180, text: t('new_char_name') }]);
      setCables([]);
      setGroups([]);
      
      setViewingFolderId(null);
      setCurPid(newId);
      showToast(t('toast_new'));
  };

  const deleteProject = async (pid: string) => {
      // LOCK: Prevent auto-save from interfering while we delete
      // CRITICAL: Immediately kill any pending save timer to prevent "zombie" writes
      skipSave.current = true;
      if (saveTimerRef.current) {
          clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
      }

      try {
          // 1. Remove from DB (Warehouse)
          await storage.del(`ef_p_${pid}`);
          
          // 2. Calculate New List
          const newProjects = projects.filter(p => p.id !== pid);
          
          // 3. Force save the updated list specifically to secure the deletion
          await storage.set('ef_projects', newProjects);
          
          // 4. Update UI List
          setProjects(newProjects);
          
          // 5. Handle Active Project
          if (curPid === pid) {
              if (newProjects.length > 0) {
                  // Switch to next available project
                  const nextId = newProjects[0].id;
                  setCurPid(nextId);
                  
                  // Manual Load to ensure consistent state without triggering auto-save
                  const data = await storage.get<ProjectFile>(`ef_p_${nextId}`);
                  if (data) {
                      setNodes(data.nodes || []);
                      setCables(data.cables || []);
                      setGroups(data.groups || []);
                  } else {
                      setNodes([]); setCables([]); setGroups([]);
                  }
              } else {
                  // No projects left
                  setCurPid(null);
                  setNodes([]); 
                  setCables([]);
                  setGroups([]);
              }
          }
          showToast(t('toast_deleted'));
      } catch (e) {
          console.error("Delete error:", e);
          showToast(t('toast_save_fail'));
      } finally {
          // UNLOCK: Re-enable auto-save after a LONGER delay (1s) to allow React state to fully settle
          setTimeout(() => { skipSave.current = false; }, 1000);
      }
  };

  const saveProject = async () => {
       if (!curPid) return;
       const hookSystem = getHookSystem();
       const data: ProjectFile = { nodes, cables, groups };
       
       // 触发 beforeProjectSave 钩子
       const beforeResult = await hookSystem.trigger('beforeProjectSave', { projectId: curPid, data });
       if (beforeResult.cancel) {
         return; // 操作被取消
       }
       
       try {
           await storage.set(`ef_p_${curPid}`, data);
           await storage.set('ef_projects', projects);
           showToast(t('toast_sys_saved')); // Feedback
           
           // 触发 afterProjectSave 钩子
           hookSystem.trigger('afterProjectSave', { projectId: curPid, data });
       } catch (e: unknown) {
           showToast(t('toast_save_error'));
       }
  };

  // 保存到文件（Ctrl+S 触发）
  const saveToFile = useCallback(async () => {
    if (!curPid) {
      showToast(t('toast_no_project'));
      return;
    }
    
    const data: ProjectFile = { nodes, cables, groups };
    const jsonStr = JSON.stringify(data, null, 2);
    const currentProject = projects.find(p => p.id === curPid);
    const fileName = currentProject?.name || 'mindmap';
    
    // 使用浏览器下载方式（兼容 Tauri 和 Web）
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(config.lang === 'zh' ? '已保存文件' : 'File saved');
  }, [curPid, nodes, cables, groups, projects, config.lang, t]);

  // 监听保存对话框事件
  useEffect(() => {
    const handleTriggerSaveDialog = () => {
      saveToFile();
    };
    
    window.addEventListener('meowthink:triggerSaveDialog', handleTriggerSaveDialog);
    return () => {
      window.removeEventListener('meowthink:triggerSaveDialog', handleTriggerSaveDialog);
    };
  }, [saveToFile]);

  // Node Ops
  const addNode = async (node: NodeData) => {
    const hookSystem = getHookSystem();
    
    // 触发 beforeNodeCreate 钩子
    const beforeResult = await hookSystem.trigger('beforeNodeCreate', { node });
    if (beforeResult.cancel) {
      return; // 操作被取消
    }
    
    // 使用可能被修改的节点数据
    const finalNode = beforeResult.modified as NodeData || node;
    
    setNodes(prev => [...prev, finalNode]);
    
    // 触发 afterNodeCreate 钩子
    hookSystem.trigger('afterNodeCreate', { node: finalNode });
  };
  
  const updateNode = async (id: number, updates: Partial<NodeData>) => {
      const hookSystem = getHookSystem();
      
      // 触发 beforeNodeUpdate 钩子
      const beforeResult = await hookSystem.trigger('beforeNodeUpdate', { id, updates });
      if (beforeResult.cancel) {
        return; // 操作被取消
      }
      
      // 使用可能被修改的更新数据
      const finalUpdates = beforeResult.modified as Partial<NodeData> || updates;
      
      setNodes(prev => {
          const next = prev.map(n => n.id === id ? { ...n, ...finalUpdates } : n);
          // Sync logic: If this is the ROOT node and TEXT changed, update project name
          const targetNode = next.find(n => n.id === id);
          if (targetNode && targetNode.type === 'root' && finalUpdates.text && curPid) {
               setProjects(currentProjects => 
                   currentProjects.map(p => p.id === curPid ? { ...p, name: finalUpdates.text! } : p)
               );
          }
          return next;
      });
      
      // 触发 afterNodeUpdate 钩子
      hookSystem.trigger('afterNodeUpdate', { id, updates: finalUpdates });
  };

  const updateNodes = (updates: {id: number, data: Partial<NodeData>}[]) => {
      setNodes(prev => {
          const updateMap = new Map(updates.map(u => [u.id, u.data]));
          return prev.map(n => {
              const u = updateMap.get(n.id);
              return u ? { ...n, ...u } : n;
          });
      });
  };

  const deleteNode = async (id: number) => {
      const hookSystem = getHookSystem();
      
      // 触发 beforeNodeDelete 钩子
      const beforeResult = await hookSystem.trigger('beforeNodeDelete', { id });
      if (beforeResult.cancel) {
        return; // 操作被取消
      }
      
      setNodes(prev => prev.filter(n => n.id !== id));
      setCables(prev => prev.filter(c => c.from !== id && c.to !== id));
      
      // 触发 afterNodeDelete 钩子
      hookSystem.trigger('afterNodeDelete', { id });
  };

  const deleteNodes = (ids: number[]) => {
      // Filter out ROOT nodes (cannot be deleted)
      const validIds = nodes.filter(n => ids.includes(n.id) && n.type !== 'root').map(n => n.id);
      
      if (validIds.length > 0) {
          setNodes(prev => prev.filter(n => !validIds.includes(n.id)));
          setCables(prev => prev.filter(c => !validIds.includes(c.from) && !validIds.includes(c.to)));
      }
  };
  const setNodeParent = (childId: number, parentId: number) => {
      updateNode(childId, { parentId });
  };
  const unpackFolder = (folderId: number) => {
     // Logic to ungroup nodes
  };

  // Cable Ops
  const addCable = async (from: number, to: number) => {
      if (from === to) return;
      if (cables.some(c => (c.from === from && c.to === to) || (c.from === to && c.to === from))) return;
      
      const hookSystem = getHookSystem();
      
      // 触发 beforeCableCreate 钩子
      const beforeResult = await hookSystem.trigger('beforeCableCreate', { from, to });
      if (beforeResult.cancel) {
        return; // 操作被取消
      }
      
      setCables(prev => [...prev, { from, to }]);
      setConnectSrc(null);
      setActiveTool('cursor');
      
      // 触发 afterCableCreate 钩子
      hookSystem.trigger('afterCableCreate', { from, to });
  };
  const updateCable = (index: number, label: string) => {
      setCables(prev => prev.map((c, i) => i === index ? { ...c, label } : c));
  };
  const deleteCable = async (index: number) => {
      const hookSystem = getHookSystem();
      const cable = cables[index];
      
      // 触发 beforeCableDelete 钩子
      const beforeResult = await hookSystem.trigger('beforeCableDelete', { index, cable });
      if (beforeResult.cancel) {
        return; // 操作被取消
      }
      
      setCables(prev => prev.filter((_, i) => i !== index));
      
      // 触发 afterCableDelete 钩子
      hookSystem.trigger('afterCableDelete', { index, cable });
  };

  const toggleTheme = useCallback(() => {
      const themes: Theme[] = ['lab', 'ios', 'zzz', 'arknights', '1999', 'octopath', 'deathstranding', 'splatoon'];
      const idx = themes.indexOf(config.theme);
      const next = themes[(idx + 1) % themes.length];
      updateConfig({ theme: next });
  }, [config.theme]);

  const toggleLang = () => {
      updateConfig({ lang: config.lang === 'en' ? 'zh' : 'en' });
  };

  const toggleSidebar = () => setSidebarCollapsed(!sidebarCollapsed);
  
  const openSettingsTab = (tab: 'system' | 'ai') => {
      setSettingsTab(tab);
      setIsSettingsOpen(true);
  };

  const updateConfig = (updates: Partial<AppConfig>) => {
      const newConfig = normalizeAiConfig({ ...config, ...updates } as AppConfig);
      setConfig(newConfig);
      storage.set('ef_config', newConfig);
  };
  
  const haltSystem = () => {
        setIsSystemHalted(true);
        setIsCloseModalOpen(false);
        
        // 立即执行关闭，不等待动画，避免白屏
        const doShutdown = async () => {
            try {
                // TAURI EXIT STRATEGY - 直接调用 Rust 强制退出
                if ((window as any).__TAURI_IPC__ || (window as any).__TAURI_INTERNALS__) {
                    try {
                        const { invoke } = await import('@tauri-apps/api/core');
                        // 直接调用 shutdown_app，立即终止进程
                        await invoke('shutdown_app');
                    } catch (rustErr) {
                        console.error("Rust shutdown failed:", rustErr);
                        // 最后备用：直接关闭窗口
                        window.close();
                    }
                } else {
                    // ELECTRON / WEB EXIT STRATEGY
                    window.close();
                }
            } catch (e) {
                console.error("System halt error:", e);
                window.close();
            }
        };
        
        // 立即执行，不延迟
        doShutdown();
    };

  // Folders (Sidebar)
  const createSidebarFolder = () => {
      const id = 'f-' + Date.now();
      const count = folders.length + 1;
      const prefix = t('def_folder_prefix') || "NAS_ARRAY_";
      setFolders([...folders, { id, name: `${prefix}${String(count).padStart(2, '0')}`, collapsed: false }]);
  };
  const deleteSidebarFolder = (id: string) => {
      setProjects(prev => prev.map(p => p.folderId === id ? { ...p, folderId: undefined } : p));
      setFolders(prev => prev.filter(f => f.id !== id));
  };
  const renameSidebarFolder = (id: string, name: string) => {
      setFolders(prev => prev.map(f => f.id === id ? { ...f, name } : f));
  };
  const toggleFolderCollapse = (id: string) => {
      setFolders(prev => prev.map(f => f.id === id ? { ...f, collapsed: !f.collapsed } : f));
  };
  const moveProjectToFolder = (pid: string, folderId?: string) => {
      setProjects(prev => prev.map(p => p.id === pid ? { ...p, folderId } : p));
  };

  const aiExpandQueueRef = React.useRef<Promise<any>>(Promise.resolve());
  const aiExpandLastAtRef = React.useRef<number>(0);
  const aiExpandCacheRef = React.useRef<Map<string, { ts: number; value: string[] }>>(new Map());

  // AI Logic
  const expandNodeWithAI = async (nodeId: number, customPrompt?: string) => {
      const task = async () => {
          const node = nodes.find(n => n.id === nodeId);
          if (!node) return;
          const apiPool = (config.apiPool && config.apiPool.length > 0)
              ? config.apiPool
              : ((config.keys && config.keys.length > 0)
                  ? config.keys.map(k => ({ key: k }))
                  : ((config.key || '').trim() ? [{ key: (config.key || '').trim() }] : []));
          if (apiPool.length === 0) { showToast(t('toast_api_missing')); return; }

          const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
          const minGapMs = 900;
          const now = Date.now();
          const waitMs = Math.max(0, minGapMs - (now - aiExpandLastAtRef.current));
          if (waitMs > 0) await sleep(waitMs);

          const hashString = (str: string) => {
              let h = 5381;
              for (let i = 0; i < str.length; i++) {
                  h = ((h << 5) + h) ^ str.charCodeAt(i);
              }
              return (h >>> 0).toString(36);
          };

          const extractExplicitTagKeys = (input: string, tags: Record<string, string>) => {
              const out = new Set<string>();
              const text = input || '';
              const upper = text.toUpperCase();
              const keys = Object.keys(tags || {}).map(k => k.toUpperCase());

              const hashRe = /#([A-Z0-9_]{2,})/g;
              let m: RegExpExecArray | null;
              while ((m = hashRe.exec(upper))) {
                  const k = m[1];
                  if (keys.includes(k)) out.add(k);
              }

              const colonRe = /(^|\s)([A-Z0-9_]{2,})\s*:/g;
              while ((m = colonRe.exec(upper))) {
                  const k = m[2];
                  if (keys.includes(k)) out.add(k);
              }

              for (const k of keys) {
                  if (upper.includes(k)) out.add(k);
              }

              const lower = text.toLowerCase();
              for (const [kRaw, labelRaw] of Object.entries(tags || {})) {
                  const k = kRaw.toUpperCase();
                  const label = String(labelRaw || '').trim();
                  if (!label) continue;
                  if (label.length >= 2 && lower.includes(label.toLowerCase())) out.add(k);
              }

              return Array.from(out);
          };

          const pickTagCandidates = (input: string, tags: Record<string, string>, usedTypes: Set<string>, max: number) => {
              const text = (input || '').toLowerCase();
              const keys = Object.keys(tags || {});
              const explicit = new Set(extractExplicitTagKeys(input || '', tags));
              if (keys.length <= max) return keys.map(k => k.toUpperCase());

              const scored = keys.map(kRaw => {
                  const key = kRaw.toUpperCase();
                  const label = String(tags[kRaw] || '').toLowerCase();
                  const kLower = key.toLowerCase();
                  let score = 0;

                  if (explicit.has(key)) score += 100;
                  if (usedTypes.has(key)) score += 18;

                  if (text.includes(kLower)) score += 12;
                  if (label && text.includes(label)) score += 12;

                  const parts = kLower.split('_').filter(Boolean);
                  for (const p of parts) {
                      if (p.length >= 2 && text.includes(p)) score += 3;
                  }

                  if (label) {
                      const labelParts = label.split(/[\s/_-]+/).filter(Boolean);
                      for (const p of labelParts) {
                          if (p.length >= 2 && text.includes(p)) score += 2;
                      }
                  }

                  return { key, score };
              });

              scored.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));

              const chosen: string[] = [];
              for (const k of explicit) {
                  if (k && !chosen.includes(k)) chosen.push(k);
              }
              for (const k of Array.from(usedTypes)) {
                  if (k && !chosen.includes(k)) chosen.push(k);
                  if (chosen.length >= Math.min(10, max)) break;
              }
              for (const s of scored) {
                  if (!chosen.includes(s.key)) chosen.push(s.key);
                  if (chosen.length >= max) break;
              }

              return chosen.slice(0, max);
          };

          const capRecord = (rec: Record<string, string[]>, maxItems: number) => {
              const out: Record<string, string[]> = {};
              for (const [k, v] of Object.entries(rec || {})) {
                  if (Array.isArray(v)) out[k] = v.slice(0, maxItems);
              }
              return out;
          };

          const allTags = mergedTags;
          const root = nodes.find(n => n.type === 'root');
          const collectConnectedNormalNodes = (anchorId: number) => {
              const connectedIds = cables
                  .filter(c => c.from === anchorId || c.to === anchorId)
                  .map(c => c.from === anchorId ? c.to : c.from);
              return nodes
                  .filter(n => connectedIds.includes(n.id) && n.type === 'normal')
                  .map(n => ({
                      type: (n.subtype || 'DATA').toUpperCase(),
                      text: (n.text || '').trim()
                  }))
                  .filter(n => !!n.text);
          };
          const rootAttributes = root ? collectConnectedNormalNodes(root.id) : [];
          const rootAttributesByType = rootAttributes.reduce((acc, item) => {
              (acc[item.type] ||= []).push(item.text);
              return acc;
          }, {} as Record<string, string[]>);
          const selectedChildren = collectConnectedNormalNodes(node.id);
          const selectedChildrenByType = selectedChildren.reduce((acc, item) => {
              (acc[item.type] ||= []).push(item.text);
              return acc;
          }, {} as Record<string, string[]>);

          // 构建指令：支持自定义 prompt 或按标签扩展
          // 根据模式调整 prompt 上下文
          const modeContext = config.mode === 'scene' 
              ? 'a scene/environment design profile (focusing on camera angles, lighting, atmosphere, composition)'
              : 'a sci-fi character profile';
          const modeExamples = config.mode === 'scene'
              ? 'For example, if the type is ANGLE, generate specific camera positions. If the type is LIGHTING, generate light source variations.'
              : 'For example, if the type is WEAPON, generate specific upgrades or firing modes. If the type is TRAIT, generate physical manifestations or psychological effects.';
          
          let specificInstruction = `Based on the term "${node.text}", generate 3 related sub-concepts or details for ${modeContext}.`;
          
          if (customPrompt && customPrompt.trim()) {
              // 用户提供了自定义描述
              specificInstruction = `The user has selected an attribute: "${node.text}" (Type: ${node.subtype || 'DATA'}).
              User's custom request: "${customPrompt.trim()}"
              Based on this request, generate 3 specific details or variations that match the user's description.
              Keep the results relevant to the original attribute and the user's intent.
              Context: This is for ${modeContext}.`;
          } else if (node.subtype && node.subtype !== 'DATA' && node.subtype !== 'FOLDER') {
              specificInstruction = `The user has selected a specific attribute: "${node.text}" (Type: ${node.subtype}). 
              Please generate 3 specific details, sub-types, or visual descriptions strictly related to this ${node.subtype}.
              ${modeExamples}
              Avoid generating unrelated types unless they are directly causal.
              Context: This is for ${modeContext}.`;
          }

          // 根据模式选择标准标签
          const standard = config.mode === 'scene'
              ? ['ANGLE', 'PERSPECTIVE', 'SHOT', 'COMPOSITION', 'LENS', 'ENVIRONMENT', 'LIGHTING', 'MOOD', 'WEATHER', 'TIME', 'STYLE', 'DATA']
              : ['FACTION', 'WEAPON', 'OUTFIT', 'PSYCH', 'TRAIT', 'DATA', 'EYES', 'HAIR', 'EAR'];
          const nodeSubtype = (node.subtype || 'DATA').toUpperCase();
          const usedTypes = new Set<string>([
              ...Object.keys(rootAttributesByType || {}).map(k => String(k).toUpperCase()),
              ...Object.keys(selectedChildrenByType || {}).map(k => String(k).toUpperCase())
          ]);
          const allowedTags = (nodeSubtype !== 'DATA' && nodeSubtype !== 'FOLDER')
              ? [nodeSubtype]
              : Array.from(new Set([
                  ...standard,
                  ...pickTagCandidates(
                      `${node.text}\n${root?.text || ''}\n${Object.values(capRecord(rootAttributesByType, 6)).flat().join(' ')}\n${Object.values(capRecord(selectedChildrenByType, 6)).flat().join(' ')}`,
                      allTags,
                      usedTypes,
                      24
                  )
              ])).slice(0, 32);

          const labels = allowedTags.map(k => `${k}=${allTags[k] || ''}`).join('; ');

          const prompt = `${specificInstruction}
          TAG_KEYS: ${allowedTags.join(', ')}
          TAG_LABELS: ${labels}
          ROLE_DATA_JSON: ${JSON.stringify({ root: (root?.text || '').trim(), attributesByType: capRecord(rootAttributesByType, 6) })}
          SELECTED_NODE_JSON: ${JSON.stringify({ text: (node.text || '').trim(), type: nodeSubtype, existingChildrenByType: capRecord(selectedChildrenByType, 6) })}
          Return a JSON array of 3 strings. Each string must be in format "TAG: value".
          TAG must be one of TAG_KEYS; otherwise use "DATA".
          Do not wrap in markdown fences.
          Language: ${config.lang === 'zh' ? 'Chinese' : 'English'}`;

          try {
              let keywords: string[] = [];
              const cacheKey = `expand:${hashString(`${config.provider || ''}|${config.model || ''}|${prompt}`)}`;
              const cached = aiExpandCacheRef.current.get(cacheKey);
              if (cached && Date.now() - cached.ts <= 90_000) {
                  keywords = cached.value;
              } else if (cached) {
                  aiExpandCacheRef.current.delete(cacheKey);
              }
              
              const isQuotaError = (e: any) => {
                  const raw = `${e?.message || ''} ${e?.status || ''} ${e?.code || ''}`.toLowerCase();
                  return raw.includes('429') || raw.includes('quota') || raw.includes('resource_exhausted') || raw.includes('insufficient_quota') || raw.includes('rate limit');
              };

              const withBackoff = async <T,>(fn: () => Promise<T>) => {
                  let attempt = 0;
                  while (true) {
                      try {
                          return await fn();
                      } catch (e: any) {
                          if (!isQuotaError(e) || attempt >= 2) throw e;
                          const retryAfterMs = typeof e?.retryAfterMs === 'number' ? e.retryAfterMs : 0;
                          const base = 800 * Math.pow(2, attempt);
                          const jitter = Math.floor(Math.random() * 250);
                          const wait = Math.max(0, retryAfterMs || (base + jitter));
                          await sleep(wait);
                          attempt++;
                      }
                  }
              };

          const runGemini = async (apiKey: string) => {
            const ai = new GoogleGenAI({ apiKey });
            const res = await ai.models.generateContent({
                model: config.model || 'gemini-1.5-flash',
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                config: { responseMimeType: 'application/json' }
            });
            const rawText = res.text || '[]';
              const cleanText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
              return JSON.parse(cleanText);
          };

          const runOpenAICompat = async (apiKey: string, urlOverride?: string) => {
              const normalizeApiKey = (raw: string) => (raw || '').replace(/\s+/g, '').replace(/[^\x21-\x7E]/g, '');
              const authKey = normalizeApiKey(apiKey);
              if (!authKey) throw new Error(config.lang === 'zh' ? "请先填写 API Key" : "Missing API key");

              let endpoint = (urlOverride || config.url || '').trim();
              if (!endpoint) throw new Error(config.lang === 'zh' ? "请先填写中转/接口地址" : "Missing API endpoint");

              // 检测是否在 Tauri 环境（打包后没有 Vite 代理）
              const isTauri = (() => {
                  if (typeof window === 'undefined') return false;
                  const w = window as any;
                  return !!(w.__TAURI__ || w.__TAURI_IPC__ || w.__TAURI_INTERNALS__);
              })();
              
              if (isTauri) {
                  // Tauri 环境：代理路径 → 原始 API 地址
                  if (endpoint.startsWith('/api/xiaomi')) {
                      endpoint = endpoint.replace(/^\/api\/xiaomi/, 'https://api.xiaomimimo.com');
                  }
                  if (endpoint.startsWith('/api/siliconflow')) {
                      endpoint = endpoint.replace(/^\/api\/siliconflow/, 'https://api.siliconflow.cn/v1');
                  }
                  if (endpoint.startsWith('/api/openrouter')) {
                      endpoint = endpoint.replace(/^\/api\/openrouter/, 'https://openrouter.ai/api/v1');
                  }
                  if (endpoint.startsWith('/api/zhipu')) {
                      endpoint = endpoint.replace(/^\/api\/zhipu/, 'https://open.bigmodel.cn/api/paas/v4');
                  }
                  if (endpoint.startsWith('/api/volcano')) {
                      endpoint = endpoint.replace(/^\/api\/volcano/, 'https://ark.cn-beijing.volces.com/api/v3');
                  }
              } else {
                  // 开发环境：原始 API 地址 → 代理路径
                  if (config.provider === 'xiaomi' || endpoint.includes('api.xiaomimimo.com')) {
                      endpoint = endpoint.replace(/^https?:\/\/api\.xiaomimimo\.com/i, '/api/xiaomi');
                  }
                  if (endpoint.includes('api.siliconflow.cn')) {
                      endpoint = endpoint.replace(/^https?:\/\/api\.siliconflow\.cn\/v1/i, '/api/siliconflow');
                      endpoint = endpoint.replace(/^https?:\/\/api\.siliconflow\.cn/i, '/api/siliconflow');
                  }
                  if (endpoint.includes('openrouter.ai')) {
                      endpoint = endpoint.replace(/^https?:\/\/openrouter\.ai\/api\/v1/i, '/api/openrouter');
                      endpoint = endpoint.replace(/^https?:\/\/openrouter\.ai/i, '/api/openrouter');
                  }
                  if (config.provider === 'zhipu' || endpoint.includes('open.bigmodel.cn')) {
                      endpoint = endpoint.replace(/^https?:\/\/open\.bigmodel\.cn\/api\/paas\/v4/i, '/api/zhipu');
                      endpoint = endpoint.replace(/^https?:\/\/open\.bigmodel\.cn/i, '/api/zhipu');
                  }
                  if (config.provider === 'volcano' || endpoint.includes('ark.cn-beijing.volces.com')) {
                      endpoint = endpoint.replace(/^https?:\/\/ark\.cn-beijing\.volces\.com\/api\/v3/i, '/api/volcano');
                      endpoint = endpoint.replace(/^https?:\/\/ark\.cn-beijing\.volces\.com/i, '/api/volcano');
                  }
              }

              const needsAutoAppend = config.provider === 'custom' || (config.provider === 'gemini' && config.useProxy);
              if (needsAutoAppend && endpoint && !endpoint.includes('/chat/completions')) {
                  if (endpoint.endsWith('/')) endpoint = endpoint.slice(0, -1);
                  endpoint += '/chat/completions';
              }
              const messages = [
                  { role: "system", content: "You are a creative helper. Return JSON array." },
                  { role: "user", content: prompt }
              ];

              // 动态获取 HTTP 客户端（Tauri 环境使用 plugin-http）
              let httpClient = fetch;
              if (isTauri) {
                  try {
                      const { fetch: tauri_fetch } = await import('@tauri-apps/plugin-http');
                      httpClient = tauri_fetch;
                  } catch (e) {
                      console.warn('Tauri HTTP plugin not available, using native fetch');
                  }
              }

              const response = await httpClient(endpoint, {
                  method: 'POST',
                  headers: config.provider === 'xiaomi' 
                      ? { 'Content-Type': 'application/json', 'api-key': authKey }
                      : { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authKey}` },
                  body: JSON.stringify({
                      model: config.model,
                      messages: messages,
                      temperature: 0.7
                  })
              });
              if (!response.ok) {
                  const errText = await response.text();
                  const error: any = new Error(errText || "API ERROR");
                  error.status = response.status;
                  const retryAfter = response.headers.get('retry-after');
                  if (retryAfter) {
                      const sec = Number.parseFloat(retryAfter);
                      if (Number.isFinite(sec) && sec > 0) error.retryAfterMs = Math.floor(sec * 1000);
                  }
                  throw error;
              }

              // 检查响应内容类型，防止解析 HTML 为 JSON
              const responseText = await response.text();
              
              const trimmedResponse = responseText.trim();
              if (trimmedResponse.startsWith('<!DOCTYPE') || trimmedResponse.startsWith('<html')) {
                  throw new Error(
                      config.lang === 'zh' 
                          ? 'API 返回了 HTML 页面而非 JSON。请检查 API 端点地址是否正确。' 
                          : 'API returned HTML instead of JSON. Please check if the API endpoint URL is correct.'
                  );
              }

              let data;
              try {
                  data = JSON.parse(responseText);
              } catch (parseError) {
                  throw new Error(
                      config.lang === 'zh'
                          ? `JSON 解析失败: ${responseText.substring(0, 100)}...`
                          : `JSON parse failed: ${responseText.substring(0, 100)}...`
                  );
              }

              let content = data.choices?.[0]?.message?.content || "[]";
              content = content.replace(/```json/g, '').replace(/```/g, '').trim();
              return JSON.parse(content);
          };

          const shouldUseOpenAICompat = config.provider !== 'gemini' || config.useProxy;

          let lastErr: any = null;
          const baseIndex = Number.isInteger(config.activeApiIndex) ? config.activeApiIndex : (Number.isInteger(config.activeKeyIndex) ? config.activeKeyIndex : 0);
          if (keywords.length === 0) {
              for (let offset = 0; offset < apiPool.length; offset++) {
                  const apiIndex = (baseIndex + offset) % apiPool.length;
                  const apiKey = apiPool[apiIndex].key;
                  const urlOverride = apiPool[apiIndex].url;
                  try {
                      keywords = shouldUseOpenAICompat
                          ? await withBackoff(() => runOpenAICompat(apiKey, urlOverride))
                          : await withBackoff(() => runGemini(apiKey));
                      if (apiIndex !== baseIndex) {
                          updateConfig({ activeApiIndex: apiIndex, activeKeyIndex: apiIndex });
                          showToast(config.lang === 'zh' ? `已自动切换到第 ${apiIndex + 1} 个 API Key` : `Switched to API key #${apiIndex + 1}`);
                      }
                      lastErr = null;
                      break;
                  } catch (e: any) {
                      lastErr = e;
                      if (isQuotaError(e) && offset < apiPool.length - 1) continue;
                      throw e;
                  }
              }
              if (lastErr) throw lastErr;
              if (keywords.length > 0) {
                  aiExpandCacheRef.current.set(cacheKey, { ts: Date.now(), value: keywords });
                  if (aiExpandCacheRef.current.size > 40) {
                      const oldestKey = aiExpandCacheRef.current.keys().next().value;
                      if (oldestKey) aiExpandCacheRef.current.delete(oldestKey);
                  }
              }
          }

          if (keywords.length > 0) {
              const parsed = keywords.map((kw) => {
                  const raw = String(kw || '').trim();
                  if (!raw) return null;

                  let subtype = 'DATA';
                  let text = raw;

                  const separatorIndex = raw.indexOf(':');
                  if (separatorIndex > -1) {
                      const potentialTag = raw.substring(0, separatorIndex).trim().toUpperCase();
                      const potentialText = raw.substring(separatorIndex + 1).trim();
                      if (potentialTag && (potentialTag in allTags)) {
                          subtype = potentialTag;
                          text = potentialText || potentialTag;
                      }
                  }

                  return { subtype, text: text || raw };
              }).filter(Boolean) as Array<{ subtype: string; text: string }>;

              const base = Date.now();
              const newPid = `p-${base}`;
              const rootText = (node.text || '').trim() || t('new_char_name');
              const prefix = t('def_project_prefix') || 'TAPE_';

              setProjects(prev => {
                  const count = prev.length + 1;
                  const fallbackName = `${prefix}${String(count).padStart(3, '0')}`;
                  return [...prev, { id: newPid, name: rootText || fallbackName }];
              });

              const rootId = base;
              const rootX = window.innerWidth / 2 - 340;
              const rootY = window.innerHeight / 2 - 180;

              const nextNodes: NodeData[] = [
                  { id: rootId, type: 'root', x: rootX, y: rootY, text: rootText }
              ];
              const nextCables: CableData[] = [];

              parsed.slice(0, 3).forEach((item, i) => {
                  const id = base + i + 1;
                  nextNodes.push({
                      id,
                      type: 'normal',
                      x: rootX + 260,
                      y: rootY + (i - 1) * 110,
                      text: item.text,
                      subtype: item.subtype,
                      mini: true
                  });
                  nextCables.push({ from: rootId, to: id });
              });

              setNodes(nextNodes);
              setCables(nextCables);
              setGroups([]);
              setViewingFolderId(null);
              setCurPid(newPid);
              showToast(t('toast_new'));
          }
              aiExpandLastAtRef.current = Date.now();
          } catch (e) {
              console.error(e);
              showToast(t('toast_ai_error'));
          }
      };

      const queued = aiExpandQueueRef.current.then(task, task);
      aiExpandQueueRef.current = queued.then(() => undefined, () => undefined);
      return queued;
  };

  // 根据当前模式获取默认标签
  const mergedTags = React.useMemo(() => {
      const disabled = new Set(config.disabledDefaultTags || []);
      // 根据模式选择基础标签集
      const baseTags = config.mode === 'scene' ? SCENE_TAGS : CHARACTER_TAGS;
      const base = Object.fromEntries(Object.entries(baseTags).filter(([k]) => !disabled.has(k)));
      return { ...base, ...(config.customTags || {}) };
  }, [config.customTags, config.disabledDefaultTags, config.mode]);

  // Render a loading state until DB is ready to prevent flashing empty state
  if (!isLoaded) {
      return (
          <div style={{
              position: 'fixed', inset: 0, background: '#000', 
              display: 'flex', alignItems: 'center', justifyContent: 'center', 
              color: '#333', fontFamily: 'monospace', fontSize: '10px'
          }}>
              {/* Fallback hardcoded if t not ready, but t depends on config which is set after load. 
                  So we can try using I18N direct or just English fallback */}
              {I18N[config.lang]?.boot_sequence || "BOOT_SEQUENCE // LOADING_DB..."}
          </div>
      );
  }

  return (
    <AppContext.Provider value={{
        projects, folders, curPid, viewingFolderId, nodes, cables, groups, view, config, tags: mergedTags, activeTool, connectSrc, toasts,
        t, setNodes, setCables, setView, setActiveTool, setConnectSrc, addNode, updateNode, updateNodes, deleteNode, deleteNodes,
        addCable, updateCable, deleteCable, newProject, switchProject, deleteProject, saveProject, showToast,
        toggleTheme, toggleLang, toggleSidebar, sidebarCollapsed,
        isSettingsOpen, setIsSettingsOpen, openSettingsTab, settingsTab,
        isDataMgrOpen, setIsDataMgrOpen, isAIConfigOpen, setIsAIConfigOpen, isAIGenOpen, setIsAIGenOpen, isCommandOpen, setIsCommandOpen,
        isCloseModalOpen, setIsCloseModalOpen, isSystemHalted, haltSystem,
        deletePrompt, setDeletePrompt,
        updateConfig, loadProjectData, setNodeParent,
        createSidebarFolder, deleteSidebarFolder, renameSidebarFolder, toggleFolderCollapse, moveProjectToFolder,
        expandNodeWithAI, unpackFolder, openFolderAll, isLoaded
    }}>
      {children}
    </AppContext.Provider>
  );
};
