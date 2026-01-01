
export type Theme = 'lab' | 'ios' | 'zzz' | 'arknights' | '1999' | 'octopath' | 'deathstranding' | 'splatoon';
export type Lang = 'en' | 'zh';
export type ToolType = 'cursor' | 'pencil' | 'eraser' | 'box';
export type AppMode = 'character' | 'scene';  // 应用模式：角色设定 / 场景设定

export interface ImgStyle {
  x: number;
  y: number;
  zoom: number;
  fitMode?: 'cover' | 'contain';
}

export interface NodeData {
  id: number;
  type: 'root' | 'normal' | 'image' | 'folder'; 
  subtype?: string; 
  x: number;
  y: number;
  w?: number;
  h?: number;
  text?: string;
  img?: string | null;     // Main Cover Image
  logo?: string | null;    // Faction/Group Logo
  imgStyle?: ImgStyle | null;
  imgZoom?: number;
  mini?: boolean;
  parentId?: number; 
  holoScale?: number;      // NEW: Hologram Projection Scale
  locked?: boolean;        // NEW: Lock image position
  selected?: boolean;      // NEW: Selection state
  collapsed?: boolean;     // NEW: Collapse child nodes
}

export interface CableData {
  from: number;
  to: number;
  label?: string; // Relation text
}

export interface GroupData {
  id: number;
  members: number[];
}

export interface ProjectData {
  id: string;
  name: string;
  folderId?: string; // Links to ProjectFolder
}

export interface ProjectFolder {
    id: string;
    name: string;
    collapsed: boolean;
}

export interface ProjectFile {
  nodes: NodeData[];
  cables: CableData[];
  groups: GroupData[];
}

// API 配置项（支持多模型）
export interface ApiConfigEntry {
  key: string;
  url?: string;
  model?: string;
  provider?: 'openai' | 'gemini' | 'volcano' | 'zhipu' | 'xiaomi' | 'xiaomi_official' | 'xiaomi_or' | 'custom';
  name?: string;  // 用户自定义名称，方便识别
}

export interface AppConfig {
  provider: 'openai' | 'gemini' | 'volcano' | 'zhipu' | 'xiaomi' | 'xiaomi_official' | 'xiaomi_or' | 'custom';
  url: string;
  key: string;
  keys: string[];
  activeKeyIndex: number;
  apiPool: ApiConfigEntry[];
  activeApiIndex: number;
  useProxy: boolean;
  model: string;
  lang: Lang;
  theme: Theme;
  mode: AppMode;              // 应用模式
  enableCollapse: boolean;
  enableTools: boolean;
  simplifyText: boolean;
  disabledDefaultTags: string[];
  customTags?: Record<string, string>;
  hasSeenModeSelector?: boolean;  // 是否已看过模式选择引导
}
