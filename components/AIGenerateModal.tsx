
import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppProvider';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Loader, Network, Terminal, Send, Bot, User, Trash2, X, Check, FileText, Plus, Download, MessageSquare, Copy, Sparkles, Highlighter, Save, ChevronUp, ChevronDown, List, Clock, ChevronLeft, ChevronRight, Calendar as CalendarIcon, Tag } from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import { ProjectFile } from '../types';
import { storage } from '../utils/storage';
import { MODAL_ANIMATION } from '../constants/animations';
import { ImageGenPanel } from './ai/ImageGenPanel';
import { useExtensionsOptional } from '../context/ExtensionProvider';

// Tauri 环境检测 - 支持 Tauri 1.x 和 2.x
// 注意：打包后需要检测 tauri:// 协议，因为全局变量可能延迟注入
const isTauriEnv = (): boolean => {
  if (typeof window === 'undefined') return false;
  
  // 方法1: 检测 tauri:// 协议 (最可靠，打包后一定是这个协议)
  const isTauriProtocol = window.location.protocol === 'tauri:' || 
                          window.location.protocol === 'https:' && window.location.hostname === 'tauri.localhost';
  
  // 方法2: 检测全局变量
  const w = window as unknown as { 
    __TAURI__?: unknown;
    __TAURI_IPC__?: unknown;
    __TAURI_INTERNALS__?: unknown;
  };
  const hasTauriGlobal = !!(w.__TAURI__ || w.__TAURI_IPC__ || w.__TAURI_INTERNALS__);
  
  const result = isTauriProtocol || hasTauriGlobal;
  console.log('[isTauriEnv] protocol:', window.location.protocol, 'hostname:', window.location.hostname, 
              '__TAURI__:', !!w.__TAURI__, '__TAURI_INTERNALS__:', !!w.__TAURI_INTERNALS__, 'result:', result);
  return result;
};

// Tauri HTTP 插件 - 用于打包后的跨域请求
let tauriFetch: typeof fetch | null = null;
let tauriFetchInitialized = false;

const initTauriFetch = async () => {
  if (tauriFetchInitialized) return tauriFetch;
  tauriFetchInitialized = true;
  
  if (isTauriEnv()) {
    try {
      const { fetch: tauri_fetch } = await import('@tauri-apps/plugin-http');
      tauriFetch = tauri_fetch;
      console.log('[AIGenerateModal] Tauri HTTP plugin loaded');
      return tauriFetch;
    } catch (e) {
      console.warn('[AIGenerateModal] Tauri HTTP plugin not available');
    }
  }
  return null;
};

const getHttpClient = async (): Promise<typeof fetch> => {
  const tauri = await initTauriFetch();
  console.log('[getHttpClient] using tauri fetch:', !!tauri);
  return tauri || fetch;
};

interface ChatMessage {
    role: 'user' | 'model';
    text: string;
    image?: string; // Base64 image
}

interface SavedSession {
    id: string;
    title: string;
    date: number;
    messages: ChatMessage[];
}

export const AIGenerateModal: React.FC = () => {
    const { isAIGenOpen, setIsAIGenOpen, config, addNode, updateNode, addCable, t, showToast, view, updateConfig, projects, curPid, nodes, cables, tags: tagMap, setIsSettingsOpen } = useApp();
    const [activeTab, setActiveTab] = useState<'chat' | 'notes' | 'image'>('chat'); // View Toggle
    const [useTagData, setUseTagData] = useState(true); // NEW: Tag Data Toggle
    const is1999 = config.theme === '1999';
    
    // Check if AI Image Gen extension is enabled
    const extensionContext = useExtensionsOptional();
    const isAIImageGenEnabled = extensionContext?.extensions.some(
        ext => ext.id === 'meowthink.ai-image-gen' && ext.enabled
    ) ?? false;
    
    const [promptText, setPromptText] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [rolePid, setRolePid] = useState<string>('');
    const [roleContextJson, setRoleContextJson] = useState<string>('');
    
    // 窗口拖拽状态
    const [modalPosition, setModalPosition] = useState<{x: number, y: number} | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const dragStartRef = useRef<{x: number, y: number, posX: number, posY: number} | null>(null);
    const modalRef = useRef<HTMLDivElement>(null);
    
    // uploadedImg is the confirmed image used for context
    const [uploadedImg, setUploadedImg] = useState<string | null>(null);
    // tempImg is the pending image waiting for confirmation
    const [tempImg, setTempImg] = useState<string | null>(null);
    
    // Load initial state from localStorage if available
    const [chatHistory, setChatHistory] = useState<ChatMessage[]>(() => {
        try {
            const saved = localStorage.getItem('meowthink_ai_chat');
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            console.error("Failed to load chat history", e);
            return [];
        }
    });

    // --- SESSION MANAGEMENT ---
    const [savedSessions, setSavedSessions] = useState<SavedSession[]>([]);
    const [isSessionListOpen, setIsSessionListOpen] = useState(false);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);

    // NEW: Date Filtering
    const getLocalDateStr = (d: Date) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };
    const [sessionFilterDate, setSessionFilterDate] = useState<string>(getLocalDateStr(new Date()));

    const filteredSessions = savedSessions.filter(s => {
        const sDate = getLocalDateStr(new Date(s.date));
        return sDate === sessionFilterDate;
    });

    const adjustDate = (days: number) => {
        const d = new Date(sessionFilterDate);
        d.setDate(d.getDate() + days);
        setSessionFilterDate(getLocalDateStr(d));
    };

    const buildRoleContext = (pid: string, name: string | undefined, file: ProjectFile) => {
        const root = (file.nodes || []).find((n: any) => n.type === 'root');
        const rootId = root?.id;
        const connectedIds = rootId == null ? [] : (file.cables || [])
            .filter((c: any) => c.from === rootId || c.to === rootId)
            .map((c: any) => c.from === rootId ? c.to : c.from);

        const attrs = (file.nodes || [])
            .filter((n: any) => connectedIds.includes(n.id) && n.type === 'normal')
            .map((n: any) => ({
                type: (n.subtype || 'DATA').toUpperCase(),
                text: (n.text || '').trim()
            }))
            .filter((a: any) => !!a.text);

        const attributesByType = attrs.reduce((acc: Record<string, string[]>, a: any) => {
            (acc[a.type] ||= []).push(a.text);
            return acc;
        }, {});

        return {
            pid,
            name: name || pid,
            root: (root?.text || '').trim(),
            attributesByType
        };
    };

    useEffect(() => {
        if (!isAIGenOpen) return;
        if (!rolePid && curPid) setRolePid(curPid);
    }, [isAIGenOpen, curPid]);

    useEffect(() => {
        if (!isAIGenOpen) return;
        const load = async () => {
            if (!rolePid) {
                setRoleContextJson('');
                return;
            }
            const meta = projects.find(p => p.id === rolePid);
            if (rolePid === curPid) {
                const ctx = buildRoleContext(rolePid, meta?.name, { nodes, cables, groups: [] });
                setRoleContextJson(JSON.stringify(ctx));
                return;
            }
            const file = await storage.get<ProjectFile>(`ef_p_${rolePid}`);
            if (!file) {
                setRoleContextJson(JSON.stringify({ pid: rolePid, name: meta?.name || rolePid, missing: true }));
                return;
            }
            const ctx = buildRoleContext(rolePid, meta?.name, file);
            setRoleContextJson(JSON.stringify(ctx));
        };
        load();
    }, [isAIGenOpen, rolePid, curPid, projects, nodes, cables]);

    useEffect(() => {
        const saved = localStorage.getItem('meowthink_ai_sessions');
        if (saved) {
            try {
                setSavedSessions(JSON.parse(saved));
            } catch(e) { console.error("Failed to load sessions", e); }
        }
    }, []);

    const saveCurrentSession = () => {
        if (chatHistory.length === 0) {
            showToast(t('ai_toast_no_chat'));
            return;
        }
        
        // Auto-generate title since prompt() might be unsupported
        const dateStr = new Date().toLocaleString();
        const title = `${t('ai_session_default_title')} ${dateStr}`;

        const newSession: SavedSession = {
            id: Date.now().toString(),
            title,
            date: Date.now(),
            messages: chatHistory
        };

        const updated = [newSession, ...savedSessions];
        setSavedSessions(updated);
        localStorage.setItem('meowthink_ai_sessions', JSON.stringify(updated));
        setCurrentSessionId(newSession.id);
        showToast(t('ai_session_saved'));
    };

    const loadSession = (session: SavedSession) => {
        // Skip confirm to avoid blocking/errors
        setChatHistory(session.messages);
        setCurrentSessionId(session.id);
        setIsSessionListOpen(false);
        showToast(`${t('ai_session_loaded')}: ${session.title}`);
    };

    const deleteSession = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        // Skip confirm to avoid blocking/errors
        const updated = savedSessions.filter(s => s.id !== id);
        setSavedSessions(updated);
        localStorage.setItem('meowthink_ai_sessions', JSON.stringify(updated));
        if (currentSessionId === id) setCurrentSessionId(null);
    };
    
    // NEW: Notebook State with Persistence
    const [noteContent, setNoteContent] = useState(() => {
        return localStorage.getItem('meowthink_ai_notes') || '';
    });
    
    // --- PREVIEW STATE ---
    const [previewData, setPreviewData] = useState<any>(null);
    const [showPreview, setShowPreview] = useState(false);

    // Persist Chat History
    useEffect(() => {
        localStorage.setItem('meowthink_ai_chat', JSON.stringify(chatHistory));
    }, [chatHistory]);

    // Persist Notes
    useEffect(() => {
        localStorage.setItem('meowthink_ai_notes', noteContent);
    }, [noteContent]);
    
    // 窗口拖拽处理
    const handleDragStart = (e: React.MouseEvent) => {
        if ((e.target as HTMLElement).closest('.modal-close')) return;
        setIsDragging(true);
        const rect = modalRef.current?.getBoundingClientRect();
        dragStartRef.current = {
            x: e.clientX,
            y: e.clientY,
            posX: modalPosition?.x ?? (rect ? rect.left : window.innerWidth / 2 - 450),
            posY: modalPosition?.y ?? (rect ? rect.top : window.innerHeight / 2 - 340)
        };
    };
    
    useEffect(() => {
        if (!isDragging) return;
        
        const handleMouseMove = (e: MouseEvent) => {
            if (!dragStartRef.current) return;
            const dx = e.clientX - dragStartRef.current.x;
            const dy = e.clientY - dragStartRef.current.y;
            setModalPosition({
                x: dragStartRef.current.posX + dx,
                y: dragStartRef.current.posY + dy
            });
        };
        
        const handleMouseUp = () => {
            setIsDragging(false);
            dragStartRef.current = null;
        };
        
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging]);
    
    // 重置位置当窗口关闭时
    useEffect(() => {
        if (!isAIGenOpen) {
            setModalPosition(null);
        }
    }, [isAIGenOpen]);
    
    const fileRef = useRef<HTMLInputElement>(null);
    const chatEndRef = useRef<HTMLDivElement>(null);
    const apiQueueRef = useRef<Promise<any>>(Promise.resolve());
    const lastApiAtRef = useRef<number>(0);
    const apiCacheRef = useRef<Map<string, { ts: number; value: string }>>(new Map());

    // Auto-scroll to bottom of chat
    useEffect(() => {
        if (chatEndRef.current && activeTab === 'chat') {
            chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [chatHistory, isAIGenOpen, activeTab]);

    // Initial greeting when opened
    useEffect(() => {
        if (isAIGenOpen && chatHistory.length === 0) {
            setChatHistory([{
                role: 'model',
                text: t('ai_greeting')
            }]);
        }
    }, [isAIGenOpen, config.lang, t]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (ev) => {
                setTempImg(ev.target?.result as string);
                // Wait for confirmation
            };
            reader.readAsDataURL(file);
        }
        e.target.value = '';
    };

    const confirmUpload = () => {
        if (tempImg) {
            setUploadedImg(tempImg);
            // Auto-send image as message context
            setChatHistory(prev => [...prev, {
                role: 'user',
                text: `[${t('ai_image_context')}]`
            }]);
            setTempImg(null);
            showToast(t('ai_visual_linked'));
        }
    };

    const discardUpload = () => {
        setTempImg(null);
    };

    const generateGraph = (data: any, rootImg: string | null) => {
        const centerX = (window.innerWidth / 2 - view.x) / view.zoom;
        const centerY = (window.innerHeight / 2 - view.y) / view.zoom;
        const rootId = Date.now();

        // 1. Create Root Character Node
        addNode({
            id: rootId,
            type: 'root',
            x: centerX - 300, 
            y: centerY - 170,
            text: data.name || t('node_unknown'),
            img: rootImg,
            subtype: 'DATA'
        });

        // 2. Prepare Child Nodes
        const childNodes: Array<{text: string, subtype: string}> = [];
        
        // NEW: Handle dynamic attributes array from AI
        if (data.attributes && Array.isArray(data.attributes)) {
            data.attributes.forEach((attr: any) => {
                if (attr.text) {
                    let subtype = attr.subtype ? attr.subtype.toUpperCase() : 'DATA';
                    // Fallback if subtype is not standard
                    const standardSubtypes = ['FACTION', 'WEAPON', 'OUTFIT', 'PSYCH', 'TRAIT', 'DATA', 'EYES', 'HAIR', 'EAR'];
                    const customSubtypes = Object.keys(tagMap || {}).map(k => k.toUpperCase());
                    const validSubtypes = [...standardSubtypes, ...customSubtypes];

                    if (!validSubtypes.includes(subtype)) {
                         // If still not valid, try to fuzzy match or default to DATA
                         // But if user has custom tags, we should trust them if AI generated them
                         // For now, strict check against known tags + standard
                         subtype = 'DATA';
                    }
                    childNodes.push({ 
                        text: attr.text, 
                        subtype: subtype 
                    });
                }
            });
        } 
        // OLD: Fallback compatibility
        else {
            if (data.faction) childNodes.push({ text: data.faction, subtype: 'FACTION' });
            if (data.weapon) childNodes.push({ text: data.weapon, subtype: 'WEAPON' });
            if (data.appearance) childNodes.push({ text: data.appearance, subtype: 'OUTFIT' });
            if (data.personality) childNodes.push({ text: data.personality, subtype: 'PSYCH' });
            if (Array.isArray(data.traits)) {
                data.traits.forEach((trait: string) => childNodes.push({ text: trait, subtype: 'TRAIT' }));
            }
        }

        // 3. Layout Child Nodes Radially
        const startAngle = -Math.PI / 3; // -60 deg
        const endAngle = Math.PI / 3;   // +60 deg
        
        childNodes.forEach((child, index) => {
            const childId = rootId + index + 1;
            const total = childNodes.length;
            const step = total > 1 ? (endAngle - startAngle) / (total - 1) : 0;
            const angle = startAngle + step * index;
            
            // Calculate relative pos
            const nodeX = (centerX - 300) + 650; 
            const nodeY = (centerY - 170 + 170) + Math.tan(angle) * 200 * (index % 2 === 0 ? 1 : 0.8) + (index - total/2) * 40; 
            
            addNode({
                id: childId,
                type: 'normal',
                x: nodeX,
                y: nodeY,
                text: child.text,
                subtype: child.subtype,
                mini: true 
            });

            addCable(rootId, childId);
        });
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

    const getUsedTagKeys = () => {
        const out = new Set<string>();
        nodes.forEach(n => {
            const s = (n as any)?.subtype;
            if (typeof s === 'string' && s.trim()) out.add(s.toUpperCase());
        });
        try {
            const parsed = roleContextJson ? JSON.parse(roleContextJson) : null;
            const byType = parsed?.attributesByType;
            if (byType && typeof byType === 'object') {
                Object.keys(byType).forEach(k => out.add(String(k).toUpperCase()));
            }
        } catch {}
        return out;
    };

    const pickTagCandidates = (input: string, tags: Record<string, string>, max: number) => {
        const text = (input || '').toLowerCase();
        const keys = Object.keys(tags || {});
        const used = getUsedTagKeys();
        const explicit = new Set(extractExplicitTagKeys(input || '', tags));
        if (keys.length <= max) return keys.map(k => k.toUpperCase());

        const scored = keys.map(kRaw => {
            const key = kRaw.toUpperCase();
            const label = String(tags[kRaw] || '').toLowerCase();
            const kLower = key.toLowerCase();
            let score = 0;

            if (explicit.has(key)) score += 100;
            if (used.has(key)) score += 18;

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
        for (const k of Array.from(used)) {
            if (k && !chosen.includes(k)) chosen.push(k);
            if (chosen.length >= Math.min(10, max)) break;
        }
        for (const s of scored) {
            if (!chosen.includes(s.key)) chosen.push(s.key);
            if (chosen.length >= max) break;
        }

        return chosen.slice(0, max);
    };

    const hashString = (str: string) => {
        let h = 5381;
        for (let i = 0; i < str.length; i++) {
            h = ((h << 5) + h) ^ str.charCodeAt(i);
        }
        return (h >>> 0).toString(36);
    };

    const getCandidateTagKeys = () => {
        const tags = (tagMap || {}) as Record<string, string>;
        const keys = Object.keys(tags);
        if (!useTagData || keys.length === 0) return [];
        const recent = chatHistory.slice(-10).map(m => m.text).join('\n');
        const ctx = `${roleContextJson || ''}\n${promptText || ''}\n${recent}`;
        return pickTagCandidates(ctx, tags, 30);
    };

    const getSystemPrompt = (mode: 'chat' | 'extract' | 'summarize') => {
        const lang = config.lang === 'zh' ? 'Chinese' : 'English';
        
        const tags = (tagMap || {}) as Record<string, string>;
        const candidateKeys = getCandidateTagKeys();
        const tagHint = candidateKeys.map(k => `${k}=${tags[k] || ''}`).join(', ');
        const tagInstruction = (useTagData && candidateKeys.length > 0)
            ? `\n\nSUGGESTED TAGS (KEY=LABEL): ${tagHint}` 
            : "";

        const extra = (roleContextJson ? `\n\nROLE_CONTEXT_JSON:\n${roleContextJson}` : '') + tagInstruction;

        if (mode === 'chat') {
            return `You are a creative Sci-Fi Concept Artist Assistant. 
            Your goal is to help the user BRAINSTORM character ideas. 
            - Be concise, conversational, and encouraging.
            - Ask 1 or 2 stimulating questions to flesh out details (e.g., "What faction do they belong to?", "Is their weapon tech or magic?").
            - Do NOT output JSON. Just chat.
            - Maintain a cool, terminal-like or sci-fi persona.
            - Language: ${lang}.` + extra;
        } else if (mode === 'summarize') {
            return `You are a Research Archivist.
            Your task is to summarize the provided text into concise, factual bullet points for a character profile database.
            - Remove conversational fluff (e.g., "Sure!", "Here is the info").
            - Focus on hard data: Names, Traits, Weapons, Background.
            - Format as Markdown bullet points.
            - Language: ${lang}.` + extra;
        } else {
            return `You are a Data Extraction Subroutine.
            Analyze the entire conversation history provided.
            Extract the final agreed-upon character concept into a valid JSON object.
            
            IMPORTANT: Text wrapped in ==double equals== (e.g. ==Sniper Rifle==) are USER HIGHLIGHTS. You MUST extract these as attributes and infer their correct subtype.
            
            Available Subtypes: FACTION, WEAPON, OUTFIT, PSYCH, TRAIT, DATA, EYES, HAIR, EAR${candidateKeys.length > 0 ? ', ' + candidateKeys.join(', ') : ''}.
            
            Rules:
            1. Extract at least 10-18 attributes covering different subtypes.
            2. Map every attribute to the MOST APPROPRIATE subtype from the list above. Avoid 'DATA' if possible.
            3. Attribute text MUST preserve details (numbers, constraints, capabilities). Avoid one-word labels unless the user explicitly highlighted a single word.
            4. If the user provided bullet lists per subtype (e.g. TRAIT/EYES/OUTFIT...), output ONE attribute per bullet item, not a compressed summary.
            5. Each attribute text should be a complete short sentence (recommended 20-120 chars).
            6. If details are missing, INFER them based on the context to make a complete profile.
            7. Output MUST be strict JSON: use double quotes for ALL keys and string values (e.g. "text": "..." not text:"...").
            8. Language: ${lang}.
            9. RETURN RAW JSON ONLY. NO MARKDOWN. NO CODE BLOCKS.
            
            Example JSON Structure:
            {
              "name": "Character Name",
              "attributes": [
                { "text": "Sniper rifle with suppressed barrel for stealth ops", "subtype": "WEAPON" },
                { "text": "Silent and patient, avoids unnecessary conflict", "subtype": "TRAIT" }
              ]
            }` + extra;
        }
    };

    // --- GENERIC API CALLER ---
    const apiCall = async (mode: 'chat' | 'extract' | 'summarize', userMsg?: string, imageOverride?: string) => {
        const TIMEOUT_MS = 60000; // 60s timeout

        // Helper for timeout (for SDKs that don't support signal)
    const withTimeout = <T,>(promise: Promise<T>): Promise<T> => {
            return Promise.race([
                promise,
                new Promise<T>((_, reject) => setTimeout(() => reject(new Error("Request timed out (60s)")), TIMEOUT_MS))
            ]);
        };

        const getText = (resp: any) => {
            try {
                if (resp.candidates && resp.candidates[0]?.content?.parts?.[0]?.text) {
                    return resp.candidates[0].content.parts[0].text;
                }
                if (typeof resp.text === 'function') return resp.text();
                return resp.text || "";
            } catch (e) {
                console.error("Failed to extract text", e);
                return "";
            }
        };

        const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

        // 构建 API 池
        const apiPool = (config.apiPool && config.apiPool.length > 0)
            ? config.apiPool
            : ((config.keys && config.keys.length > 0)
                ? config.keys.map(k => ({ key: k }))
                : ((config.key || '').trim() ? [{ key: (config.key || '').trim() }] : []));
        if (apiPool.length === 0) {
            throw new Error(config.lang === 'zh' ? "请先填写 API Key" : "Missing API key");
        }

        // 获取当前选中的 API 配置
        const currentApiIndex = Number.isInteger(config.activeApiIndex) && config.activeApiIndex < apiPool.length 
            ? config.activeApiIndex 
            : 0;
        const currentApiEntry = apiPool[currentApiIndex] || {};
        // 优先使用选中配置的字段，否则回退到全局 config
        const activeModel = currentApiEntry.model || config.model || 'gemini-1.5-flash';
        const activeProvider = currentApiEntry.provider || config.provider || 'openai';
        const activeUrl = currentApiEntry.url || config.url || '';

        const getCacheKey = () => {
            const provider = activeProvider || '';
            const model = activeModel || '';
            const lang = config.lang || '';
            const hasImg = Boolean(imageOverride || uploadedImg);
            const recent = chatHistory.slice(-12).map(m => `${m.role}:${m.text}`).join('\n');
            const tags = getCandidateTagKeys().join(',');
            const payload = `${provider}|${model}|${lang}|${mode}|${userMsg || ''}|img:${hasImg ? '1' : '0'}|tags:${tags}|ctx:${roleContextJson || ''}|recent:${recent}`;
            return `${provider}:${mode}:${hashString(payload)}`;
        };

        const getCached = (key: string) => {
            const entry = apiCacheRef.current.get(key);
            if (!entry) return null;
            if (Date.now() - entry.ts > 90_000) {
                apiCacheRef.current.delete(key);
                return null;
            }
            return entry.value;
        };

        const setCached = (key: string, value: string) => {
            const m = apiCacheRef.current;
            m.set(key, { ts: Date.now(), value });
            if (m.size > 40) {
                const oldestKey = m.keys().next().value;
                if (oldestKey) m.delete(oldestKey);
            }
        };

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
                    const waitMs = Math.max(0, retryAfterMs || (base + jitter));
                    await sleep(waitMs);
                    attempt++;
                }
            }
        };

        const runGemini = async (apiKey: string) => {
            const ai = new GoogleGenAI({ apiKey });
            if (mode === 'extract') {
                let fullContext = "";
                chatHistory.forEach(h => fullContext += `${h.role === 'user' ? 'USER' : 'AI'}: ${h.text}\n`);

                const response = await withTimeout(ai.models.generateContent({
                    model: activeModel,
                    contents: [{ role: 'user', parts: [{ text: `CONVERSATION LOG:\n${fullContext}\n\nINSTRUCTION: Extract JSON.` }] }],
                    config: {
                        systemInstruction: getSystemPrompt('extract'),
                        responseMimeType: 'application/json',
                        responseSchema: {
                            type: Type.OBJECT,
                            properties: {
                                name: { type: Type.STRING },
                                attributes: {
                                    type: Type.ARRAY,
                                    items: {
                                        type: Type.OBJECT,
                                        properties: {
                                            text: { type: Type.STRING },
                                            subtype: {
                                                type: Type.STRING,
                                                enum: ["FACTION", "WEAPON", "OUTFIT", "PSYCH", "TRAIT", "DATA", "EYES", "HAIR", "EAR", ...getCandidateTagKeys()]
                                            }
                                        }
                                    }
                                }
                            },
                            required: ["name", "attributes"]
                        }
                    }
                }));
                return getText(response);
            }

            if (mode === 'summarize') {
            const response = await withTimeout(ai.models.generateContent({
                model: activeModel,
                contents: [{ role: 'user', parts: [{ text: userMsg || '' }] }],
                config: { systemInstruction: getSystemPrompt('summarize') }
            }));
                return getText(response);
            }

            const contents = chatHistory.map(msg => ({
                role: msg.role,
                parts: [{ text: msg.text }]
            }));

            if (userMsg) {
                const parts: any[] = [{ text: userMsg }];
                const imgToSend = imageOverride || uploadedImg;
                if (imgToSend) {
                    const base64Data = imgToSend.split(',')[1];
                    const mimeType = imgToSend.split(';')[0].split(':')[1];
                    parts.unshift({ inlineData: { mimeType, data: base64Data } });
                }
                contents.push({ role: 'user', parts: parts });
            }

            const response = await withTimeout(ai.models.generateContent({
                        model: activeModel,
                        contents: contents,
                        config: { systemInstruction: getSystemPrompt('chat') }
            }));
            return getText(response);
        };

        const runOpenAICompat = async (apiKey: string, urlOverride?: string) => {
            const normalizeApiKey = (raw: string) => (raw || '').replace(/\s+/g, '').replace(/[^\x21-\x7E]/g, '');
            const authKey = normalizeApiKey(apiKey);
            if (!authKey) throw new Error(config.lang === 'zh' ? "请先填写 API Key" : "Missing API key");

            let endpoint = (urlOverride || activeUrl || '').trim();
            if (!endpoint) throw new Error(config.lang === 'zh' ? "请先填写中转/接口地址" : "Missing API endpoint");

            // 检测是否在 Tauri 环境（打包后没有 Vite 代理）
            const isTauri = isTauriEnv();
            console.log('[AIGenerateModal] isTauri:', isTauri, 'endpoint before:', endpoint);
            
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
                if (activeProvider === 'xiaomi_official' || activeProvider === 'xiaomi' || endpoint.includes('api.xiaomimimo.com')) {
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
                if (activeProvider === 'zhipu' || endpoint.includes('open.bigmodel.cn')) {
                    endpoint = endpoint.replace(/^https?:\/\/open\.bigmodel\.cn\/api\/paas\/v4/i, '/api/zhipu');
                    endpoint = endpoint.replace(/^https?:\/\/open\.bigmodel\.cn/i, '/api/zhipu');
                }
                if (activeProvider === 'volcano' || endpoint.includes('ark.cn-beijing.volces.com')) {
                    endpoint = endpoint.replace(/^https?:\/\/ark\.cn-beijing\.volces\.com\/api\/v3/i, '/api/volcano');
                    endpoint = endpoint.replace(/^https?:\/\/ark\.cn-beijing\.volces\.com/i, '/api/volcano');
                }
            }

            if (endpoint && !endpoint.includes('/chat/completions')) {
                if (endpoint.endsWith('/')) endpoint = endpoint.slice(0, -1);
                endpoint += '/chat/completions';
            }

            console.log('[AIGenerateModal] endpoint after transform:', endpoint);

            const messages: any[] = [{ role: "system", content: getSystemPrompt(mode) }];

            if (mode === 'summarize') {
                messages.push({ role: "user", content: userMsg || '' });
            } else {
                // 过滤掉系统错误消息，避免 AI 学习并复读错误
                chatHistory
                    .filter(h => !h.text.startsWith('[SYSTEM ERROR]'))
                    .forEach(h => {
                        messages.push({ role: h.role === 'model' ? 'assistant' : 'user', content: h.text });
                    });

                if (userMsg) {
                    const imgToSend = imageOverride || uploadedImg;
                    if (imgToSend && mode === 'chat') {
                        messages.push({
                            role: "user",
                            content: [
                                { type: "text", text: userMsg },
                                { type: "image_url", image_url: { url: imgToSend } }
                            ]
                        });
                    } else {
                        messages.push({ role: "user", content: userMsg });
                    }
                }
            }

            if (mode === 'extract') {
                messages.push({ role: "user", content: "Extract the character profile as JSON now. Return ONLY JSON." });
            }

            const requestBody: any = { model: activeModel, messages: messages, temperature: 0.7 };
            if (mode === 'extract' && activeProvider === 'openai') {
                requestBody.response_format = { type: "json_object" };
            }

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
            const headers: any = { 'Content-Type': 'application/json' };
            if (activeProvider === 'xiaomi_official' || activeProvider === 'xiaomi') {
                headers['api-key'] = authKey;
                headers['Authorization'] = `Bearer ${authKey}`;
            } else {
                headers['Authorization'] = `Bearer ${authKey}`;
            }

            try {
                // 使用适合当前环境的 HTTP 客户端
                const httpClient = await getHttpClient();
                console.log('[AIGenerateModal] Making request to:', endpoint);
                console.log('[AIGenerateModal] Request headers:', JSON.stringify(headers));
                console.log('[AIGenerateModal] Request body model:', requestBody.model);
                
                const response = await httpClient(endpoint, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify(requestBody),
                    signal: controller.signal
                });
                clearTimeout(timeoutId);
                
                console.log('[AIGenerateModal] Response status:', response.status);
                console.log('[AIGenerateModal] Response headers:', JSON.stringify(Object.fromEntries(response.headers.entries())));

                if (!response.ok) {
                    const errText = await response.text();
                    console.error('[AIGenerateModal] Error response:', errText.substring(0, 500));
                    const error: any = new Error(errText || `API Error ${response.status}`);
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
                
                // 如果响应是 HTML 而不是 JSON，抛出明确的错误
                const trimmedResponse = responseText.trim();
                if (trimmedResponse.startsWith('<!DOCTYPE') || trimmedResponse.startsWith('<html')) {
                    console.error('[AIGenerateModal] Received HTML instead of JSON:', responseText.substring(0, 500));
                    throw new Error(
                        config.lang === 'zh' 
                            ? 'API 返回了 HTML 页面而非 JSON。请检查 API 端点地址是否正确。' 
                            : 'API returned HTML instead of JSON. Please check if the API endpoint URL is correct.'
                    );
                }

                try {
                    const data = JSON.parse(responseText);
                    return data.choices?.[0]?.message?.content;
                } catch (parseError) {
                    throw new Error(
                        config.lang === 'zh'
                            ? `JSON 解析失败: ${responseText.substring(0, 100)}...`
                            : `JSON parse failed: ${responseText.substring(0, 100)}...`
                    );
                }
            } catch (e: any) {
                if (e.name === 'AbortError') throw new Error("Request timed out (60s)");
                throw e;
            }
        };

        const shouldUseOpenAICompat = activeProvider !== 'gemini' || config.useProxy;

        // ROBUST POOL CONSTRUCTION: Fallback to single key if pool is empty/broken
        let effectivePool = (apiPool && apiPool.length > 0) ? apiPool : [];
        if (effectivePool.length === 0) {
            if (config.keys && config.keys.length > 0) {
                effectivePool = config.keys.map(k => ({ key: k })).filter(k => !!k.key);
            } else {
                const singleKey = (config.key || '').trim();
                if (singleKey) effectivePool = [{ key: singleKey }];
            }
        }
        
        if (effectivePool.length === 0) {
             throw new Error(config.lang === 'zh' ? "请先填写 API Key" : "Missing API key");
        }

        let lastErr: any = null;
        // 使用前面已定义的 currentApiIndex，确保索引有效
        let validApiIndex = currentApiIndex;
        if (validApiIndex >= effectivePool.length) validApiIndex = 0;

        const task = async () => {
            const cacheKey = getCacheKey();
            const cached = getCached(cacheKey);
            if (cached != null) return cached;

            const minGapMs = 900;
            const now = Date.now();
            const waitMs = Math.max(0, minGapMs - (now - lastApiAtRef.current));
            if (waitMs > 0) await sleep(waitMs);
            for (let offset = 0; offset < effectivePool.length; offset++) {
                const apiIndex = (validApiIndex + offset) % effectivePool.length;
                const entry = effectivePool[apiIndex];
                const apiKey = entry.key;
                const urlOverride = entry.url;
                
                try {
                    const result = shouldUseOpenAICompat
                        ? await withBackoff(() => runOpenAICompat(apiKey, urlOverride))
                        : await withBackoff(() => runGemini(apiKey));
                    if (apiIndex !== currentApiIndex) {
                        updateConfig({ activeApiIndex: apiIndex, activeKeyIndex: apiIndex });
                        showToast(config.lang === 'zh' ? `已自动切换到第 ${apiIndex + 1} 个 API Key` : `Switched to API key #${apiIndex + 1}`);
                    }
                    lastApiAtRef.current = Date.now();
                    if (typeof result === 'string' && result.trim()) setCached(cacheKey, result);
                    return result;
                } catch (e: any) {
                    lastErr = e;
                    const isNetError = e.message && (e.message.includes('Failed to fetch') || e.message.includes('NetworkError'));
                    if ((isQuotaError(e) || isNetError) && offset < effectivePool.length - 1) continue;
                    throw e;
                }
            }
            throw lastErr || new Error(config.lang === 'zh' ? "所有 API Key 都不可用" : "All API keys failed");
        };

        const queued = apiQueueRef.current.then(task, task);
        apiQueueRef.current = queued.then(() => undefined, () => undefined);
        return queued;
    };

    const handleAnalyzeTags = async (lang: 'zh' | 'en') => {
        if (!tempImg) return;
        
        const imgData = tempImg;
        setUploadedImg(imgData);
        setTempImg(null);
        
        const promptZh = "请分析这张图片。请提供以下输出：\n1. **标签 (Tags)**：识别关键视觉特征、角色特质、服装细节和场景，用 #标签 形式列出（使用中文，例如 #赛博朋克 #白发 #机能风）。\n2. **画面描述 (Description)**：用中文生成一段详细、流畅的自然语言描述，包含画面主体、风格、光影和细节。";
        const promptEn = "Please analyze this image. Provide the output in two parts:\n1. **Tags**: Identify key visual features, character traits, specific clothing details, and setting. List them as #Hashtags (in English, e.g. #Cyberpunk #WhiteHair #Techwear).\n2. **Natural Language Prompt**: Generate a detailed, fluid natural language prompt suitable for AI image generation, describing the subject, style, lighting, and details.";

        const prompt = lang === 'zh' ? promptZh : promptEn;

        // Add to history visually
        setChatHistory(prev => [...prev, {
            role: 'user',
            text: `[REQUEST: Analyze Image Tags (${lang === 'zh' ? 'Chinese' : 'English'})]`, 
            image: imgData 
        }]);
        
        setIsLoading(true);

        try {
            const aiReply = await apiCall('chat', prompt, imgData);
            if (aiReply) {
                setChatHistory(prev => [...prev, { role: 'model', text: aiReply }]);
            } else {
                showToast("AI returned empty response.");
            }
        } catch (e: any) {
            showToast(t('ai_comm_error'));
            setChatHistory(prev => [...prev, { role: 'model', text: `[SYSTEM ERROR]: ${e.message}` }]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSendMessage = async () => {
        if (!promptText.trim()) return;
        const txt = promptText;
        setPromptText('');
        setIsLoading(true);

        // Optimistic UI update
        const newHistory = [...chatHistory, { role: 'user', text: txt } as ChatMessage];
        setChatHistory(newHistory);

        try {
            const aiReply = await apiCall('chat', txt);
            if (aiReply) {
                setChatHistory(prev => [...prev, { role: 'model', text: aiReply }]);
            } else {
                showToast("AI returned empty response.");
            }
        } catch (e: any) {
            showToast(t('ai_comm_error'));
            setChatHistory(prev => [...prev, { role: 'model', text: `[SYSTEM ERROR]: ${e.message}` }]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleFinalize = async () => {
        if (chatHistory.length < 2) {
            showToast(t('ai_data_insufficient'));
            return;
        }
        const tryParseJson = (raw: string) => {
            const normalizeQuotes = (s: string) => s
                .replace(/[\\u201C\\u201D]/g, '"')
                .replace(/[\\u2018\\u2019]/g, "'");

            const quoteBareKeys = (s: string) => s.replace(/([\\{,]\\s*)([A-Za-z_][A-Za-z0-9_]*)(\\s*:)/g, '$1"$2"$3');
            const stripTrailingCommas = (s: string) => s.replace(/,\\s*([}\\]])/g, '$1');

            const attempts = [
                raw,
                normalizeQuotes(raw),
                stripTrailingCommas(quoteBareKeys(normalizeQuotes(raw)))
            ];

            let lastErr: any = null;
            for (const a of attempts) {
                try {
                    return { ok: true as const, value: JSON.parse(a), used: a };
                } catch (e: any) {
                    lastErr = e;
                }
            }
            return { ok: false as const, error: lastErr };
        };

        const expandAttrText = (raw: string) => {
            const txt = String(raw || '').replace(/\r\n/g, '\n').trim();
            if (!txt) return [];
            const lines = txt.split('\n').map(s => s.trim()).filter(Boolean);
            const looksLikeBullets = lines.filter(l => /^[-*•\u2022—]\s+/.test(l)).length;
            if (lines.length >= 2 && looksLikeBullets >= 2) {
                const startAt = lines[0].endsWith(':') && /^[-*•\u2022—]\s+/.test(lines[1]) ? 1 : 0;
                return lines.slice(startAt).map(l => l.replace(/^[-*•\u2022—]\s+/, '').trim()).filter(Boolean);
            }
            const single = txt.replace(/^[-*•\u2022—]\s+/, '').trim();
            return single ? [single] : [];
        };

        setIsGenerating(true);
        try {
            const jsonStr = await apiCall('extract');
            if (jsonStr) {
                console.log("Raw AI JSON Response:", jsonStr);

                // 1. Attempt to find JSON object wrapper
                let cleanJson = jsonStr;
                const firstBrace = jsonStr.indexOf('{');
                const lastBrace = jsonStr.lastIndexOf('}');
                
                if (firstBrace !== -1 && lastBrace !== -1) {
                    cleanJson = jsonStr.substring(firstBrace, lastBrace + 1);
                } else {
                    // Fallback cleanup
                    cleanJson = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();
                }

                try {
                    const parsed = tryParseJson(cleanJson);
                    if (!parsed.ok) throw parsed.error;
                    const data = parsed.value as any;
                    
                    // NEW: Inject selected state for preview
                    if (data.attributes && Array.isArray(data.attributes)) {
                        const expanded: any[] = [];
                        data.attributes.forEach((attr: any) => {
                            const parts = expandAttrText(attr?.text);
                            if (parts.length <= 1) {
                                expanded.push({ ...attr, text: parts[0] ?? attr?.text });
                                return;
                            }
                            parts.forEach(p => expanded.push({ ...attr, text: p }));
                        });

                        data.attributes = expanded
                            .filter(a => String(a?.text || '').trim())
                            .map((attr: any) => ({ ...attr, selected: true }));
                    }

                    setPreviewData(data);
                    setShowPreview(true);
                } catch (parseErr) {
                    console.error("JSON Parse Error:", parseErr, "Content:", cleanJson);
                    showToast("Error: AI returned invalid data format.");
                }
            } else {
                showToast("AI returned empty response. Try again.");
            }
        } catch (e: any) {
            showToast(e.message || t('ai_gen_failed'));
            console.error(e);
        } finally {
            setIsGenerating(false);
        }
    };

    // --- NOTEBOOK FUNCTIONS ---
    const [isSummarizing, setIsSummarizing] = useState(false);

    const addToNotebook = (text: string) => {
        setNoteContent(prev => prev + (prev ? '\n\n' : '') + `> ${text}`);
        showToast(t('ai_note_added'));
    };

    const handleSmartSummarize = async (text: string) => {
        if (!config.key) {
            showToast(t('ai_error_no_key'));
            return;
        }
        setIsSummarizing(true);
        try {
            const summary = await apiCall('summarize', text);
            if (summary) {
                setNoteContent(prev => prev + (prev ? '\n\n' : '') + `### ${t('ai_auto_summary_title')}\n${summary}`);
                showToast(t('ai_note_added'));
            }
        } catch (e: any) {
            console.error(e);
            showToast(e.message || "Summary Failed");
        } finally {
            setIsSummarizing(false);
        }
    };

    const downloadNotebook = (format: 'md' | 'txt') => {
        if (!noteContent) {
            showToast(t('ai_data_insufficient')); 
            return;
        }
        
        let content = noteContent;
        let mimeType = 'text/markdown';
        let extension = 'md';

        if (format === 'txt') {
            mimeType = 'text/plain';
            extension = 'txt';
            // Optional: Strip markdown if needed, but keeping it is usually fine for "Text"
        }

        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `MEOWTHINK_LOG_${new Date().toISOString().slice(0,10)}.${extension}`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(t('toast_download'));
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    }

    // --- HIGHLIGHT FEATURES (Selection Menu Implementation) ---
    const [selectionTooltip, setSelectionTooltip] = useState<{x: number, y: number, text: string, msgIndex: number} | null>(null);

    // Handle Selection (Mouse Up)
    const handleSelection = (e: React.MouseEvent) => {
        // Prevent default browser selection menu if we want to override completely? No, let's keep it.
        // We just want to show OUR menu.

        const selection = window.getSelection();
        if (!selection || selection.isCollapsed || !selection.toString().trim()) {
            setSelectionTooltip(null);
            return;
        }

        const text = selection.toString();
        
        // Try to find the message index context
        let index = -1;
        let node = selection.anchorNode;
        if (node && node.nodeType === 3) node = node.parentNode;
        
        // Traverse up to find chat-bubble
        const bubble = (node as HTMLElement)?.closest('.chat-bubble');
        if (bubble && bubble.hasAttribute('data-msg-index')) {
            index = parseInt(bubble.getAttribute('data-msg-index') || '-1');
        }

        // Calculate position
        let x = e.clientX;
        let y = e.clientY - 40; // Default above mouse

        try {
            const range = selection.getRangeAt(0);
            const rect = range.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                x = rect.left + (rect.width / 2);
                y = rect.top - 10;
            }
        } catch (err) {
            console.warn("Could not get range rect", err);
        }

        console.log("Selection detected:", { text, index, x, y });

        setSelectionTooltip({
            x,
            y,
            text,
            msgIndex: index
        });
    };

    // Close menu on click elsewhere (handled by window click listener usually, but we need to be careful not to close immediately on mouse up)
    // Actually, selection change or mousedown elsewhere should clear it.
    useEffect(() => {
        const handleMouseDown = (e: MouseEvent) => {
             // If clicking inside tooltip, do nothing (handled by stopPropagation on tooltip)
             // If clicking outside, clear tooltip
             // We check target closest .selection-tooltip
             if (!(e.target as HTMLElement).closest('.selection-tooltip')) {
                 // Don't clear immediately if we are just selecting text?
                 // No, standard behavior: click clears previous selection/menu
                 // But wait, if we are starting a NEW selection, we want to clear the OLD one.
                 // Let's rely on selectionchange? No, simple mousedown is fine.
                 setSelectionTooltip(null);
             }
        };
        window.addEventListener('mousedown', handleMouseDown);
        return () => window.removeEventListener('mousedown', handleMouseDown);
    }, []);

    const applyHighlight = () => {
        if (!selectionTooltip) return;
        const { msgIndex, text } = selectionTooltip;
        
        // If we couldn't find the index (rare), we can't mark persistent state
        if (msgIndex === -1) {
            showToast("Cannot mark: Context lost");
            return;
        }

        const msg = chatHistory[msgIndex];
        if (!msg) return;

        if (msg.text.includes(`==${text}==`)) {
            setSelectionTooltip(null);
            window.getSelection()?.removeAllRanges();
            return;
        }

        const newText = msg.text.replace(text, `==${text}==`);
        
        const newHistory = [...chatHistory];
        newHistory[msgIndex] = { ...msg, text: newText };
        setChatHistory(newHistory);
        
        setSelectionTooltip(null);
        window.getSelection()?.removeAllRanges();
    };

    const renderMessageText = (text: string) => {
        const parts = text.split(/(==[\s\S]*?==)/g);
        return parts.map((part, i) => {
            if (part.startsWith('==') && part.endsWith('==')) {
                return <mark key={i} className="highlight-mark" style={{backgroundColor: 'rgba(255, 255, 0, 0.3)', color: 'inherit', borderRadius: '2px', padding: '0 2px'}}>{part.slice(2, -2)}</mark>;
            }
            return part;
        });
    };

    const handleSummarizeAll = async () => {
        setIsSummarizing(true);
        try {
            // Concatenate all history
            let fullText = chatHistory.map(m => `${m.role}: ${m.text}`).join('\n');
            const summary = await apiCall('summarize', fullText);
            if (summary) {
                setNoteContent(prev => prev + (prev ? '\n\n' : '') + `### Full Conversation Log\n${summary}`);
                showToast(t('ai_note_added'));
            }
        } catch (e) {
            showToast("Log Failed");
        } finally {
            setIsSummarizing(false);
        }
    };

    const handleNewSession = () => {
        setChatHistory([]);
        setUploadedImg(null);
        setTempImg(null);
        setPreviewData(null);
        setShowPreview(false);
        showToast(t('ai_toast_session_started'));
    };

    const handleConfirmGeneration = () => {
        if (!previewData) return;
        
        // Filter out unchecked items
        const finalData = {
            ...previewData,
            attributes: previewData.attributes.filter((a: any) => a.selected)
        };
        
        generateGraph(finalData, uploadedImg);
        showToast(t('ai_toast_gen_success'));
        setIsAIGenOpen(false);
        setShowPreview(false);
        setPreviewData(null);
        
        // Reset for next time
        setTimeout(() => {
            setChatHistory([]);
            setUploadedImg(null);
            setTempImg(null);
        }, 500);
    };

    return (
        <AnimatePresence>
        {isAIGenOpen && (
            <motion.div 
                className="modal-overlay" 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={is1999 ? { zIndex: 2000 } : undefined}
            >
                {/* Context Menu - Portal to Body */}
                {selectionTooltip && createPortal(
                    <div 
                        className="selection-tooltip"
                        style={{
                            left: selectionTooltip.x,
                            top: selectionTooltip.y,
                            transform: 'translate(-50%, -100%)', // Center and move above
                            zIndex: 2147483647, // Max Z-Index
                            pointerEvents: 'auto',
                            userSelect: 'none', // Prevent selection inside tooltip
                        }}
                        onMouseDown={e => { e.stopPropagation(); e.preventDefault(); }}
                        onClick={e => e.stopPropagation()} 
                    >
                        <div className="btn" style={{opacity: selectionTooltip.msgIndex === -1 ? 0.3 : 1, pointerEvents: selectionTooltip.msgIndex === -1 ? 'none' : 'auto'}} onClick={(e) => { e.stopPropagation(); applyHighlight(); }}>
                            <Highlighter size={12} />
                            <span style={{fontSize:'9px', marginLeft:4}}>{t('ai_btn_mark')}</span>
                        </div>
                        {selectionTooltip.msgIndex === -1 && <div className="separator"></div>}
                        
                        <div className="btn" onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(selectionTooltip.text);
                            showToast(t('ai_toast_copied'));
                            setSelectionTooltip(null);
                            window.getSelection()?.removeAllRanges();
                        }}>
                            <Copy size={12} />
                            <span style={{fontSize:'9px', marginLeft:4}}>{t('ai_btn_copy')}</span>
                        </div>
                        
                        <div className="btn" style={{opacity: selectionTooltip.msgIndex === -1 ? 0.3 : 1, pointerEvents: selectionTooltip.msgIndex === -1 ? 'none' : 'auto'}} onClick={(e) => {
                            e.stopPropagation();
                            addToNotebook(selectionTooltip.text);
                            setSelectionTooltip(null);
                            window.getSelection()?.removeAllRanges();
                        }}>
                            <Plus size={12} />
                            <span style={{fontSize:'9px', marginLeft:4}}>{t('ai_btn_log')}</span>
                        </div>
                    </div>,
                    document.body
                )}

                <motion.div 
                    ref={modalRef}
                    className="modal-box ai-terminal-modal" 
                    onClick={e => e.stopPropagation()}
                    initial={MODAL_ANIMATION.initial}
                    animate={MODAL_ANIMATION.animate}
                    exit={MODAL_ANIMATION.exit}
                    transition={{ type: MODAL_ANIMATION.type, duration: MODAL_ANIMATION.duration }}
                    style={{
                        display: 'flex', 
                        flexDirection: 'column',
                        zIndex: is1999 ? 2001 : undefined,
                        ...(modalPosition ? {
                            position: 'fixed',
                            left: modalPosition.x,
                            top: modalPosition.y,
                            transform: 'none'
                        } : {})
                    }}
                >
                    {/* --- PREVIEW MODE --- */}
                    {showPreview && previewData ? (
                        <div style={{display:'flex', flexDirection:'column', height:'100%'}}>
                            <div className="modal-header" style={{padding: '10px 20px', borderBottom:'1px solid var(--ef-border-light)'}}>
                                <span style={{fontSize: '16px', display:'flex', alignItems:'center', gap:'10px', fontWeight:'bold'}}>
                                    <Network size={18} />
                                    {t('ai_term_title')} // Reusing title or use "Confirm Nodes"
                                    <span style={{fontSize:'12px', opacity:0.5, fontWeight:'normal'}}>// PREVIEW</span>
                                </span>
                                <div className="modal-close" onClick={() => setShowPreview(false)} title={t('ai_back_chat')}>
                                    <X size={18} />
                                </div>
                            </div>

                            <div style={{flex:1, overflowY:'auto', padding:'20px'}}>
                                <div style={{marginBottom:'20px'}}>
                                    <div style={{fontSize:'11px', fontWeight:'bold', opacity:0.5, marginBottom:'5px'}}>{t('ai_root_node_name')}</div>
                                    <input 
                                        type="text" 
                                        className="n-input"
                                        value={previewData.name} 
                                        onChange={(e) => setPreviewData({...previewData, name: e.target.value})}
                                        style={{width:'100%', fontSize:'16px', fontWeight:'bold', padding:'10px', background:'var(--ef-bg-deep)', border:'1px solid var(--ef-border-light)'}}
                                    />
                                </div>

                                <div style={{fontSize:'11px', fontWeight:'bold', opacity:0.5, marginBottom:'10px'}}>{t('ai_preview_attributes')} ({previewData.attributes.filter((a:any)=>a.selected).length})</div>
                                
                                <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(280px, 1fr))', gap:'10px'}}>
                                    {previewData.attributes.map((attr: any, idx: number) => (
                                        <div 
                                            key={idx} 
                                            style={{
                                                display:'flex', alignItems:'center', gap:'10px', 
                                                padding:'10px', 
                                                background: attr.selected ? 'var(--ef-bg-panel)' : 'var(--ef-bg-deep)',
                                                border: attr.selected ? '1px solid var(--ef-accent-primary)' : '1px solid transparent',
                                                borderRadius:'4px',
                                                opacity: attr.selected ? 1 : 0.5,
                                                transition: 'all 0.2s'
                                            }}
                                        >
                                            <input 
                                                type="checkbox" 
                                                checked={attr.selected} 
                                                onChange={(e) => {
                                                    const newAttrs = [...previewData.attributes];
                                                    newAttrs[idx].selected = e.target.checked;
                                                    setPreviewData({...previewData, attributes: newAttrs});
                                                }}
                                                style={{cursor:'pointer'}}
                                            />
                                            
                                            <div style={{flex:1}}>
                                                <textarea
                                                    value={attr.text}
                                                    rows={2}
                                                    onChange={(e) => {
                                                        const newAttrs = [...previewData.attributes];
                                                        newAttrs[idx].text = e.target.value;
                                                        setPreviewData({...previewData, attributes: newAttrs});
                                                    }}
                                                    style={{
                                                        width:'100%', background:'transparent', border:'none',
                                                        fontSize:'13px', fontWeight:'bold', color:'var(--ef-text-primary)',
                                                        outline:'none', resize:'vertical', lineHeight: 1.25
                                                    }}
                                                />
                                                <div style={{display:'flex', gap:'5px', marginTop:'2px'}}>
                                                    <span style={{fontSize:'9px', padding:'1px 4px', background:'var(--ef-bg-deep)', borderRadius:'2px', opacity:0.7}}>
                                                        {attr.subtype}
                                                    </span>
                                                </div>
                                            </div>

                                            <div 
                                                style={{cursor:'pointer', opacity:0.3}} 
                                                className="hover:opacity-100"
                                                onClick={() => {
                                                    const newAttrs = previewData.attributes.filter((_:any, i:number) => i !== idx);
                                                    setPreviewData({...previewData, attributes: newAttrs});
                                                }}
                                            >
                                                <X size={14}/>
                                            </div>
                                        </div>
                                    ))}
                                    
                                    {/* Add New Attribute Button */}
                                    <div 
                                        style={{
                                            display:'flex', alignItems:'center', justifyContent:'center', gap:'5px',
                                            padding:'10px', border:'1px dashed var(--ef-border-light)', borderRadius:'4px',
                                            cursor:'pointer', opacity:0.6
                                        }}
                                        className="hover:opacity-100"
                                        onClick={() => {
                                            setPreviewData({
                                                ...previewData, 
                                                attributes: [...previewData.attributes, { text: t('ai_new_attr'), subtype: "DATA", selected: true }]
                                            });
                                        }}
                                    >
                                        <Plus size={14}/>
                                        <span style={{fontSize:'12px'}}>{t('ai_add_attr')}</span>
                                    </div>
                                </div>
                            </div>

                            <div style={{
                                padding:'15px 20px', borderTop:'1px solid var(--ef-border-light)', background:'var(--ef-bg-panel)',
                                display:'flex', justifyContent:'flex-end', gap:'10px'
                            }}>
                                <div 
                                    className="btn" 
                                    style={{padding:'8px 20px', border:'1px solid var(--ef-border-heavy)'}}
                                    onClick={() => setShowPreview(false)}
                                >
                                    {t('ai_back_chat')}
                                </div>
                                <div 
                                    className="btn primary" 
                                    style={{padding:'8px 25px', display:'flex', alignItems:'center', gap:'8px'}}
                                    onClick={handleConfirmGeneration}
                                >
                                    <Network size={16} />
                                    <span>{t('ai_confirm_gen')}</span>
                                </div>
                            </div>
                        </div>
                    ) : (
                    /* Standard Content */
                    <>
                    {/* Header - 简洁布局，支持拖拽 */}
                    <div 
                        className="modal-header" 
                        style={{zIndex: 10, flexShrink: 0, padding: '12px 20px', flexDirection: 'row', alignItems: 'center', gap: '12px', cursor: 'move'}}
                        onMouseDown={handleDragStart}
                    >
                        {/* 标题 */}
                        <span style={{fontSize: '16px', display:'flex', alignItems:'center', gap:'10px', flexShrink: 0}}>
                            <Terminal size={18} />
                            {t('ai_term_title')}
                        </span>
                        
                        {/* Tabs: Chat vs Notes vs Image */}
                        <div style={{display:'flex', background:'rgba(0,0,0,0.1)', borderRadius:'4px', padding:'2px', flexShrink: 0}} onMouseDown={e => e.stopPropagation()}>
                            <div 
                                onClick={() => setActiveTab('chat')}
                                style={{
                                    padding:'4px 12px', fontSize:'12px', fontWeight:'700', 
                                    background: activeTab === 'chat' ? 'var(--ef-accent-primary)' : 'transparent',
                                    color: activeTab === 'chat' ? '#000' : 'inherit',
                                    borderRadius:'2px', cursor:'pointer', display:'flex', gap:5, alignItems:'center'
                                }}
                            >
                                <MessageSquare size={12}/> {t('ai_tab_chat')}
                            </div>
                            <div 
                                onClick={() => setActiveTab('notes')}
                                style={{
                                    padding:'4px 12px', fontSize:'12px', fontWeight:'700', 
                                    background: activeTab === 'notes' ? 'var(--ef-accent-primary)' : 'transparent',
                                    color: activeTab === 'notes' ? '#000' : 'inherit',
                                    borderRadius:'2px', cursor:'pointer', display:'flex', gap:5, alignItems:'center'
                                }}
                            >
                                <FileText size={12}/> {t('ai_tab_notes')}
                            </div>
                            {isAIImageGenEnabled && (
                                <div 
                                    onClick={() => setActiveTab('image')}
                                    style={{
                                        padding:'4px 12px', fontSize:'12px', fontWeight:'700', 
                                        background: activeTab === 'image' ? 'var(--ef-accent-primary)' : 'transparent',
                                        color: activeTab === 'image' ? '#000' : 'inherit',
                                        borderRadius:'2px', cursor:'pointer', display:'flex', gap:5, alignItems:'center'
                                    }}
                                >
                                    <Sparkles size={12}/> {config.lang === 'zh' ? '生图' : 'Image'}
                                </div>
                            )}
                        </div>

                        {/* 角色上下文选择 (TAPE_001) */}
                        <select
                            className="n-input"
                            style={{padding:'6px 10px', background:'var(--ef-bg-main)', border:'1px solid var(--ef-border-heavy)', borderRadius:'4px', fontSize:'11px', minWidth: '140px', maxWidth: '180px'}}
                            value={rolePid}
                            onChange={(e) => setRolePid(e.target.value)}
                            title={config.lang === 'zh' ? '选择角色/项目作为上下文' : 'Select a role/project as context'}
                        >
                            <option value="">{config.lang === 'zh' ? '无上下文' : 'No context'}</option>
                            {projects.map(p => (
                                <option key={p.id} value={p.id}>
                                    {p.name}{p.id === curPid ? (config.lang === 'zh' ? '（当前）' : ' (current)') : ''}
                                </option>
                            ))}
                        </select>

                        {/* 右侧操作按钮 */}
                        <div style={{display:'flex', gap:'10px', marginLeft:'auto', alignItems: 'center', flexShrink: 0}}>
                            <div 
                                style={{cursor:'pointer', opacity:0.6, display:'flex', alignItems:'center', gap:'4px'}} 
                                className="hover:opacity-100"
                                onClick={handleSummarizeAll} 
                                title={t('ai_full_log_title')}
                            >
                                <Sparkles size={14} />
                                <span style={{fontSize:'10px', fontWeight:'bold'}}>{t('ai_full_log')}</span>
                            </div>
                            <div style={{width:'1px', height: '16px', background:'var(--ef-border-light)'}}></div>
                            <div style={{cursor:'pointer', opacity:0.5}} onClick={() => setChatHistory([])} title={t('ai_clear_log')}>
                                <Trash2 size={16} />
                            </div>
                            <div className="modal-close" onClick={() => setIsAIGenOpen(false)} title={t('win_close')}>
                                <X size={18} />
                            </div>
                        </div>
                    </div>
                    
                    {/* Main Content Area */}
                    <div 
                        className="chat-container" 
                        style={{
                            padding:0, 
                            position:'relative',
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden' // Contain children
                        }} 
                    >
                        
                        {/* --- VIEW: CHAT --- */}
                        {activeTab === 'chat' && (
                            <div 
                                style={{
                                    padding:'15px', 
                                    flex: 1,
                                    overflowY:'auto',
                                    height: 'auto' // Let flex handle it
                                }}
                            >
                                {chatHistory.map((msg, i) => (
                                    <div 
                                        key={i} 
                                        data-msg-index={i} 
                                        className={`chat-bubble ${msg.role === 'user' ? 'user' : 'ai'}`}
                                        onMouseUp={handleSelection}
                                    >
                                        <div style={{
                                            fontSize:'9px', fontWeight:'bold', marginBottom:'4px', opacity:0.7, 
                                            display:'flex', alignItems:'center', gap:'4px'
                                        }}>
                                            {msg.role === 'user' ? <User size={10}/> : <Bot size={10}/>}
                                            {msg.role === 'user' ? t('ai_role_operator') : t('ai_role_core')}
                                            
                                            <div style={{marginLeft:'auto', display:'flex', gap:'10px'}}>
                                                {/* Copy Button */}
                                                <div 
                                                    style={{cursor:'pointer', display:'flex', alignItems:'center', gap:'2px', opacity:0.6}}
                                                    className="hover:opacity-100"
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(msg.text);
                                                        showToast(t('toast_copy_clip'));
                                                    }}
                                                    title={t('dm_copy')}
                                                >
                                                    <Copy size={10} />
                                                    <span style={{fontSize:'8px'}}>{t('ai_btn_copy')}</span>
                                                </div>

                                                {/* Add to Notebook Button */}
                                                <div 
                                                    style={{cursor:'pointer', display:'flex', alignItems:'center', gap:'2px', opacity:0.6}}
                                                    className="hover:opacity-100"
                                                    onClick={() => addToNotebook(msg.text)}
                                                    title={t('ai_btn_add_note')}
                                                >
                                                    <Plus size={10} />
                                                    <span style={{fontSize:'8px'}}>{t('ai_btn_log')}</span>
                                                </div>

                                                {/* Smart Summarize Button */}
                                                <div 
                                                    style={{cursor:'pointer', display:'flex', alignItems:'center', gap:'2px', opacity:0.6}}
                                                    className="hover:opacity-100"
                                                    onClick={() => handleSmartSummarize(msg.text)}
                                                    title={t('ai_auto_summary_title')}
                                                >
                                                    {isSummarizing ? <Loader size={10} className="animate-spin"/> : <Sparkles size={10} />}
                                                    <span style={{fontSize:'8px'}}>{t('ai_btn_ailog')}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div style={{whiteSpace: 'pre-wrap'}}>
                                            {renderMessageText(msg.text)}
                                            {msg.image && (
                                                <div style={{marginTop: '10px', background:'white', padding:'5px', borderRadius:'4px'}}>
                                                    <img src={msg.image} style={{maxWidth:'100%', display:'block'}} />
                                                </div>
                                            )}
                                            {/* Terminal Cursor Effect on the last message */}
                                            {i === chatHistory.length - 1 && (
                                                <span className="blinking-cursor">_</span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                                {isLoading && (
                                    <div className="chat-bubble ai">
                                        <Loader size={12} className="animate-spin" />
                                    </div>
                                )}
                                <div ref={chatEndRef}></div>
                            </div>
                        )}

                        {/* --- VIEW: NOTES --- */}
                        {activeTab === 'notes' && (
                            <div className="notes-container" style={{
                                padding: '0', 
                                height: '100%', 
                                display: 'flex', 
                                flexDirection: 'column',
                                background: 'var(--ef-bg-main)'
                            }}>
                                {/* 笔记头部装饰 */}
                                <div style={{
                                    padding: '16px 20px',
                                    borderBottom: '1px solid var(--ef-border-light)',
                                    background: 'var(--ef-bg-panel)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '12px'
                                }}>
                                    <div style={{
                                        width: '8px',
                                        height: '8px',
                                        borderRadius: '50%',
                                        background: 'var(--ef-accent-primary)',
                                        boxShadow: '0 0 8px var(--ef-accent-primary)'
                                    }} />
                                    <span style={{
                                        fontSize: '11px',
                                        fontWeight: '700',
                                        letterSpacing: '0.5px',
                                        textTransform: 'uppercase',
                                        color: 'var(--ef-text-secondary)'
                                    }}>
                                        {t('ai_tab_notes')}
                                    </span>
                                    <span style={{
                                        marginLeft: 'auto',
                                        fontSize: '10px',
                                        color: 'var(--ef-text-muted)',
                                        fontFamily: 'var(--font-code)'
                                    }}>
                                        {noteContent ? `${noteContent.split('\n').length} lines` : '0 lines'}
                                    </span>
                                </div>
                                
                                {/* 笔记内容区域 - 带装饰线 */}
                                <div style={{
                                    flex: 1,
                                    position: 'relative',
                                    overflow: 'hidden'
                                }}>
                                    {/* 左侧装饰线 */}
                                    <div style={{
                                        position: 'absolute',
                                        left: '48px',
                                        top: 0,
                                        bottom: 0,
                                        width: '1px',
                                        background: 'var(--ef-border-light)',
                                        opacity: 0.5,
                                        pointerEvents: 'none'
                                    }} />
                                    
                                    <textarea
                                        className="n-input notes-textarea"
                                        style={{
                                            width: '100%',
                                            height: '100%',
                                            resize: 'none', 
                                            border: 'none', 
                                            padding: '20px 20px 20px 60px', 
                                            fontFamily: 'var(--font-code)', 
                                            fontSize: '13px', 
                                            lineHeight: '1.8',
                                            background: 'transparent',
                                            outline: 'none',
                                            color: 'var(--ef-text-primary)'
                                        }}
                                        value={noteContent}
                                        onChange={(e) => setNoteContent(e.target.value)}
                                        placeholder={t('ai_note_placeholder')}
                                    />
                                </div>
                                
                                {/* 底部工具栏 */}
                                <div style={{
                                    padding: '12px 16px', 
                                    borderTop: '1px solid var(--ef-border-light)', 
                                    background: 'var(--ef-bg-panel)',
                                    display: 'flex', 
                                    justifyContent: 'space-between',
                                    alignItems: 'center'
                                }}>
                                    {/* 左侧: 清空按钮 */}
                                    <div 
                                        className="btn"
                                        style={{
                                            padding: '6px 12px',
                                            fontSize: '11px',
                                            opacity: noteContent ? 1 : 0.4,
                                            pointerEvents: noteContent ? 'auto' : 'none'
                                        }}
                                        onClick={() => {
                                            if (noteContent && window.confirm(t('ai_clear_confirm') || 'Clear all notes?')) {
                                                setNoteContent('');
                                            }
                                        }}
                                    >
                                        <Trash2 size={12} style={{marginRight: 4}}/> 
                                        {t('ai_clear_log')}
                                    </div>
                                    
                                    {/* 右侧: 导出按钮组 */}
                                    <div style={{display: 'flex', gap: '8px'}}>
                                        <div 
                                            className="btn" 
                                            style={{padding: '6px 12px', fontSize: '11px'}}
                                            onClick={() => downloadNotebook('md')}
                                        >
                                            <Download size={12} style={{marginRight: 4}}/> 
                                            {t('ai_export_md')}
                                        </div>
                                        <div 
                                            className="btn primary" 
                                            style={{padding: '6px 12px', fontSize: '11px'}}
                                            onClick={() => downloadNotebook('txt')}
                                        >
                                            <Download size={12} style={{marginRight: 4}}/> 
                                            {t('ai_export_txt')}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* --- VIEW: IMAGE GENERATION --- */}
                        {activeTab === 'image' && isAIImageGenEnabled && (
                            <ImageGenPanel 
                                lang={config.lang}
                                onAddNode={(data) => {
                                    // Add generated image as a new node
                                    const maxX = nodes.length > 0 ? Math.max(...nodes.map(n => n.x)) : view.x;
                                    addNode({
                                        id: Date.now(),
                                        type: 'normal',
                                        x: maxX + 300,
                                        y: view.y + 200,
                                        text: data.text,
                                        img: data.img,
                                        subtype: 'DATA',
                                    });
                                    showToast(config.lang === 'zh' ? '已添加到画布' : 'Added to canvas');
                                }}
                                onSetAvatar={(imageUrl) => {
                                    // Set image as avatar for selected node, or show hint
                                    const selectedNode = nodes.find(n => n.selected);
                                    if (selectedNode) {
                                        updateNode(selectedNode.id, { img: imageUrl });
                                        showToast(config.lang === 'zh' ? '已设为节点图片' : 'Set as node image');
                                    } else {
                                        // No node selected, show hint
                                        showToast(config.lang === 'zh' ? '请先选择一个节点' : 'Please select a node first', 'warning');
                                    }
                                }}
                                onOpenSettings={() => {
                                    setIsAIGenOpen(false);
                                    setIsSettingsOpen(true);
                                }}
                            />
                        )}

                        {/* Sketch Overlay REMOVED */}
                    </div>

                    {/* Confirmed Image Preview Tiny (Linked to Context) */}
                    {uploadedImg && !tempImg && activeTab === 'chat' && (
                        <div style={{padding:'5px 15px', background:'var(--ef-bg-deep)', borderTop:'1px solid var(--ef-border-light)', display:'flex', alignItems:'center', gap:'10px'}}>
                            <div style={{width:'30px', height:'30px', borderRadius:'4px', overflow:'hidden', border:'1px solid #ccc'}}>
                                <img src={uploadedImg} style={{width:'100%', height:'100%', objectFit:'cover'}} />
                            </div>
                            <span style={{fontSize:'10px', opacity:0.6}}>{t('ai_visual_linked')}</span>
                            <div style={{marginLeft:'auto', cursor:'pointer', fontSize:'14px'}} onClick={() => setUploadedImg(null)}>×</div>
                        </div>
                    )}

                    {/* Input Area (Only visible in Chat Mode) */}
                    {activeTab === 'chat' && (
                        <div className="ai-input-area" style={{
                            padding: '15px', 
                            background: 'var(--ef-bg-panel)', 
                            borderTop: '2px solid var(--ef-border-heavy)',
                            display: 'flex', flexDirection: 'column', gap: '10px'
                        }}>
                            {/* Confirmation UI or Standard Input */}
                            {tempImg ? (
                                <motion.div 
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    style={{
                                        display: 'flex', alignItems: 'center', gap: '15px', 
                                        background: 'var(--ef-bg-deep)', padding: '10px', borderRadius: 'var(--geo-radius-sm)',
                                        border: '1px solid var(--ef-accent-primary)'
                                    }}
                                >
                                    <div style={{width: '60px', height: '60px', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--ef-border-light)', flexShrink: 0}}>
                                        <img src={tempImg} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                                    </div>
                                    <div style={{flex: 1, fontSize: '11px', lineHeight: '1.4'}}>
                                        <div style={{fontWeight: '900', color: 'var(--ef-accent-primary)'}}>{t('ai_img_detected')}</div>
                                        <div style={{opacity: 0.7}}>{t('ai_img_upload_prompt')}</div>
                                    </div>
                                    <div style={{display: 'flex', gap: '5px'}}>
                                         <div className="btn" style={{borderColor: 'var(--ef-border-heavy)', color: 'var(--ef-text-muted)', width: '32px', padding:0}} onClick={discardUpload} title={t('btn_cancel')}>
                                            <X size={16} />
                                         </div>
                                         
                                         {/* Chat Link */}
                                         <div className="btn" style={{padding: '0 10px', fontSize:'10px', border:'1px solid var(--ef-border-light)'}} onClick={confirmUpload} title={t('ai_visual_linked')}>
                                            <MessageSquare size={14} style={{marginRight: 4}} />
                                            <span>{t('ai_btn_chat_link')}</span>
                                         </div>

                                         {/* Tag Analyze Buttons */}
                                         <div className="btn primary" style={{padding: '0 8px', fontSize:'10px'}} onClick={() => handleAnalyzeTags('zh')} title={t('ai_btn_tags_cn')}>
                                            <Tag size={14} style={{marginRight: 4}} />
                                            <span>{t('ai_btn_tags_cn')}</span>
                                         </div>
                                         <div className="btn primary" style={{padding: '0 8px', fontSize:'10px'}} onClick={() => handleAnalyzeTags('en')} title={t('ai_btn_tags_en')}>
                                            <Tag size={14} style={{marginRight: 4}} />
                                            <span>{t('ai_btn_tags_en')}</span>
                                         </div>
                                    </div>
                                </motion.div>
                            ) : (
                                <>
                                    {/* 输入框区域 - 类似截图的卡片式设计 */}
                                    <div style={{
                                        background: 'var(--ef-bg-deep)',
                                        borderRadius: '8px',
                                        border: '1px solid var(--ef-border-light)',
                                        overflow: 'hidden'
                                    }}>
                                        {/* 输入框 + 右侧按钮 */}
                                        <div style={{display: 'flex', alignItems: 'flex-start', padding: '12px'}}>
                                            <textarea 
                                                className="n-input"
                                                style={{
                                                    flex: 1,
                                                    resize: 'none',
                                                    minHeight: '60px',
                                                    maxHeight: '120px',
                                                    padding: '8px 12px',
                                                    fontSize: '13px',
                                                    border: 'none',
                                                    borderRadius: '4px',
                                                    background: 'transparent',
                                                    color: 'var(--ef-text-primary)',
                                                    outline: 'none'
                                                }}
                                                placeholder={t('ai_gen_placeholder')}
                                                value={promptText}
                                                onChange={(e) => setPromptText(e.target.value)}
                                                onKeyDown={handleKeyDown}
                                                rows={2}
                                            />
                                            
                                            {/* 右侧操作区 */}
                                            <div style={{display: 'flex', flexDirection: 'column', gap: '8px', marginLeft: '12px', alignItems: 'flex-end'}}>
                                                {/* 上传按钮 */}
                                                <div 
                                                    className="btn" 
                                                    style={{padding:'6px 10px', height:'32px', fontSize: '11px'}} 
                                                    onClick={() => fileRef.current?.click()} 
                                                    title={t('ai_upload_ref')}
                                                >
                                                    <Camera size={14} />
                                                    <input type="file" ref={fileRef} accept="image/*" style={{display:'none'}} onChange={handleFileSelect} />
                                                </div>
                                                
                                                {/* 发送按钮 */}
                                                <div 
                                                    className="btn primary"
                                                    style={{
                                                        padding: '6px 16px', 
                                                        height: '32px',
                                                        fontSize: '11px',
                                                        opacity: promptText ? 1 : 0.5,
                                                        cursor: promptText ? 'pointer' : 'not-allowed',
                                                    }}
                                                    onClick={handleSendMessage}
                                                >
                                                    <Send size={12} style={{marginRight: 4}} />
                                                    {config.lang === 'zh' ? '发送' : 'Send'}
                                                </div>
                                            </div>
                                        </div>
                                        
                                        {/* 底部控制栏 - 类似截图的布局 */}
                                        <div style={{
                                            display: 'flex', 
                                            alignItems: 'center', 
                                            justifyContent: 'space-between',
                                            padding: '10px 12px',
                                            borderTop: '1px solid var(--ef-border-light)',
                                            background: 'var(--ef-bg-main)',
                                            gap: '12px'
                                        }}>
                                            {/* 左侧：模型选择 + TAGS */}
                                            <div style={{display: 'flex', alignItems: 'center', gap: '10px', flex: 1}}>
                                                {/* 模型选择下拉框 */}
                                                <select
                                                    className="n-input"
                                                    style={{
                                                        padding: '6px 10px', 
                                                        background: 'var(--ef-bg-deep)', 
                                                        border: '1px solid var(--ef-border-light)', 
                                                        borderRadius: '6px', 
                                                        fontSize: '11px', 
                                                        minWidth: '160px',
                                                        cursor: 'pointer'
                                                    }}
                                                    value={String(config.activeApiIndex || 0)}
                                                    onChange={(e) => {
                                                        const idx = Number(e.target.value);
                                                        updateConfig({ activeApiIndex: idx, activeKeyIndex: idx });
                                                    }}
                                                    title={config.lang === 'zh' ? '选择 AI 模型' : 'Select AI Model'}
                                                >
                                                    {(config.apiPool && config.apiPool.length > 0) ? (
                                                        config.apiPool.map((entry, idx) => (
                                                            <option key={idx} value={String(idx)}>
                                                                {/* 优先显示：自定义名称 > 模型名 > 服务商+序号 */}
                                                                {entry.name || entry.model || `${entry.provider || config.provider} #${idx + 1}`}
                                                            </option>
                                                        ))
                                                    ) : (
                                                        /* 如果没有配置 apiPool，显示当前的单一配置 */
                                                        <option value="0">
                                                            {config.model || `${config.provider || 'API'}`}
                                                        </option>
                                                    )}
                                                </select>

                                                {/* TAGS 开关 */}
                                                <div 
                                                    style={{
                                                        display: 'flex', 
                                                        alignItems: 'center', 
                                                        gap: '6px', 
                                                        cursor: 'pointer',
                                                        padding: '6px 10px',
                                                        borderRadius: '6px',
                                                        background: useTagData ? 'var(--ef-bg-deep)' : 'transparent',
                                                        border: '1px solid var(--ef-border-light)'
                                                    }}
                                                    onClick={() => setUseTagData(!useTagData)}
                                                    title={config.lang === 'zh' ? '开启/关闭 Tag 数据库' : 'Toggle Tag Database'}
                                                >
                                                    <span style={{fontSize: '11px', fontWeight: '600', opacity: 0.8}}>TAGS</span>
                                                    <div style={{
                                                        width: '32px', 
                                                        height: '18px', 
                                                        background: useTagData ? 'var(--ef-accent-primary)' : 'var(--ef-bg-main)',
                                                        borderRadius: '10px', 
                                                        position: 'relative', 
                                                        transition: 'all 0.2s'
                                                    }}>
                                                        <div style={{
                                                            width: '14px', 
                                                            height: '14px', 
                                                            background: '#fff', 
                                                            borderRadius: '50%',
                                                            position: 'absolute', 
                                                            top: '2px', 
                                                            left: useTagData ? '16px' : '2px', 
                                                            transition: 'all 0.2s',
                                                            boxShadow: '0 1px 3px rgba(0,0,0,0.3)'
                                                        }}/>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* 右侧：会话管理 + 生成按钮 */}
                                            <div style={{display: 'flex', alignItems: 'center', gap: '8px', position: 'relative'}}>
                                                {/* 会话管理按钮组 */}
                                                <div 
                                                    className="btn" 
                                                    style={{height: '28px', padding: '0 8px', fontSize: '10px'}}
                                                    onClick={handleNewSession}
                                                    title={t('ai_btn_new_session')}
                                                >
                                                    <Plus size={12}/>
                                                </div>

                                                <div 
                                                    className="btn" 
                                                    style={{height: '28px', padding: '0 8px', fontSize: '10px', opacity: chatHistory.length > 0 ? 1 : 0.5}}
                                                    onClick={saveCurrentSession}
                                                    title={t('ai_btn_save_session')}
                                                >
                                                    <Save size={12}/>
                                                </div>

                                                <div 
                                                    className="btn"
                                                    style={{height: '28px', padding: '0 8px', fontSize: '10px', background: isSessionListOpen ? 'var(--ef-bg-deep)' : 'transparent'}}
                                                    onClick={() => setIsSessionListOpen(!isSessionListOpen)}
                                                    title={t('ai_btn_history')}
                                                >
                                                    <List size={12}/>
                                                    {isSessionListOpen ? <ChevronDown size={10}/> : <ChevronUp size={10}/>}
                                                </div>

                                                {/* 生成按钮 */}
                                                <div 
                                                    className={`btn primary ${chatHistory.length < 2 || isGenerating ? 'disabled' : ''}`}
                                                    style={{
                                                        opacity: chatHistory.length < 2 || isGenerating ? 0.5 : 1, 
                                                        cursor: chatHistory.length < 2 || isGenerating ? 'not-allowed' : 'pointer',
                                                        padding: '0 14px', 
                                                        height: '28px',
                                                        display: 'flex', 
                                                        alignItems: 'center', 
                                                        gap: '6px',
                                                        fontSize: '11px'
                                                    }}
                                                    onClick={handleFinalize}
                                                >
                                                    {isGenerating ? <Loader size={12} className="animate-spin" /> : <Network size={12} />}
                                                    <span>{isGenerating ? t('ai_btn_process') : t('ai_btn_generate')}</span>
                                                </div>

                                                {/* History Dropup */}
                                                {isSessionListOpen && (
                                                    <div 
                                                        style={{
                                                            position: 'absolute',
                                                            bottom: '100%', 
                                                            right: 0,
                                                            marginBottom: '8px',
                                                            width: '280px',
                                                            background: 'var(--ef-bg-panel)',
                                                            border: '1px solid var(--ef-border-heavy)',
                                                            borderRadius: '8px',
                                                            zIndex: 200,
                                                            boxShadow: '0 -5px 20px rgba(0,0,0,0.5)',
                                                            display: 'flex',
                                                            flexDirection: 'column',
                                                            overflow: 'hidden'
                                                        }}
                                                        onClick={e => e.stopPropagation()}
                                                    >
                                                        {/* Date Controls */}
                                                        <div style={{
                                                            padding: '8px', 
                                                            borderBottom: '1px solid var(--ef-border-light)', 
                                                            display: 'flex', 
                                                            alignItems: 'center', 
                                                            justifyContent: 'space-between', 
                                                            background: 'var(--ef-bg-deep)',
                                                            fontSize: '11px'
                                                        }}>
                                                            <div className="btn" style={{padding: '2px 6px', height: '24px'}} onClick={() => adjustDate(-1)}>
                                                                <ChevronLeft size={12}/>
                                                            </div>
                                                            
                                                            <div style={{display: 'flex', alignItems: 'center', gap: '6px', position: 'relative', cursor: 'pointer'}} title="Pick Date">
                                                                <CalendarIcon size={12} style={{opacity: 0.7}}/>
                                                                <span style={{fontWeight: 'bold', fontFamily: 'var(--font-code)'}}>{sessionFilterDate}</span>
                                                                <input 
                                                                    type="date" 
                                                                    value={sessionFilterDate} 
                                                                    onChange={e => setSessionFilterDate(e.target.value)}
                                                                    style={{
                                                                        position: 'absolute', 
                                                                        top: 0, 
                                                                        left: 0, 
                                                                        width: '100%', 
                                                                        height: '100%', 
                                                                        opacity: 0, 
                                                                        cursor: 'pointer'
                                                                    }}
                                                                />
                                                            </div>

                                                            <div className="btn" style={{padding: '2px 6px', height: '24px'}} onClick={() => adjustDate(1)}>
                                                                <ChevronRight size={12}/>
                                                            </div>
                                                        </div>

                                                        <div style={{maxHeight: '250px', overflowY: 'auto'}}>
                                                            {filteredSessions.length === 0 ? (
                                                                <div style={{padding: '20px', textAlign: 'center', fontSize: '11px', opacity: 0.5}}>
                                                                    No sessions on {sessionFilterDate}
                                                                </div>
                                                            ) : (
                                                                filteredSessions.map(session => (
                                                                    <div 
                                                                        key={session.id}
                                                                        style={{
                                                                            padding: '10px',
                                                                            borderBottom: '1px solid var(--ef-border-light)',
                                                                            cursor: 'pointer',
                                                                            background: currentSessionId === session.id ? 'rgba(255,255,255,0.05)' : 'transparent'
                                                                        }}
                                                                        className="hover:bg-deep"
                                                                        onClick={() => loadSession(session)}
                                                                    >
                                                                        <div style={{fontSize: '12px', fontWeight: 'bold', display: 'flex', justifyContent: 'space-between'}}>
                                                                            <span style={{whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '180px'}}>{session.title}</span>
                                                                            <div 
                                                                                onClick={(e) => deleteSession(e, session.id)}
                                                                                style={{opacity: 0.5, padding: '2px'}} 
                                                                                className="hover:opacity-100"
                                                                            >
                                                                                <X size={12}/>
                                                                            </div>
                                                                        </div>
                                                                        <div style={{fontSize: '10px', opacity: 0.5, display: 'flex', alignItems: 'center', marginTop: '4px'}}>
                                                                            <Clock size={10} style={{marginRight: 4}}/>
                                                                            {new Date(session.date).toLocaleTimeString()}
                                                                            <span style={{marginLeft: 8}}>{session.messages.length} msgs</span>
                                                                        </div>
                                                                    </div>
                                                                ))
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                    </>
                    )}
                </motion.div>
            </motion.div>
        )}
        </AnimatePresence>
    );
};
