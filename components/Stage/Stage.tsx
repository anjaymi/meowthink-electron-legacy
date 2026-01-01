
import React, { useRef, useState, useMemo, useEffect } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import { useApp } from '../../context/AppProvider';
import { NodeItem } from './NodeItem';
import { ContextMenu } from '../ContextMenu';
import { SelectionToolbar } from './SelectionToolbar';
import { NodeData } from '../../types';
import { ThemeBackground } from '../ThemeBackgrounds/ThemeBackground';
import { ZOOM_ANIMATION } from '../../constants/animations';

// STATIC DIMENSION LOOKUP TABLE
// Defines exact width/height for every node type in every theme.
// This guarantees JS calculations always match CSS rendering.
const THEME_DIMS: Record<string, { root: {w:number, h:number}, folder: {w:number, h:number}, normal: {w:number, h:number}, mini: {w:number, h:number}, image: {w:number, h:number} }> = {
    zzz: {
        root: { w: 700, h: 320 },
        folder: { w: 260, h: 60 }, /* UPDATED: VCR Size */
        normal: { w: 240, h: 110 },
        mini: { w: 240, h: 110 },
        image: { w: 200, h: 200 }
    },
    arknights: {
        root: { w: 660, h: 400 },
        folder: { w: 240, h: 60 }, /* UPDATED: Compass Size */
        normal: { w: 180, h: 80 },
        mini: { w: 180, h: 80 },
        image: { w: 200, h: 200 }
    },
    '1999': {
        root: { w: 500, h: 300 },
        folder: { w: 260, h: 60 }, 
        normal: { w: 160, h: 100 },
        mini: { w: 160, h: 100 },
        image: { w: 200, h: 200 }
    },
    ios: {
        root: { w: 600, h: 220 },
        folder: { w: 240, h: 60 }, /* UPDATED: Mac Mini Size (Compact) */
        normal: { w: 300, h: 80 },
        mini: { w: 150, h: 150 },
        image: { w: 200, h: 200 }
    },
    splatoon: {
        root: { w: 500, h: 350 },
        folder: { w: 280, h: 80 },
        normal: { w: 220, h: 120 },
        mini: { w: 160, h: 160 },
        image: { w: 200, h: 200 }
    },
    lab: {
        root: { w: 760, h: 380 },
        folder: { w: 260, h: 60 }, 
        normal: { w: 220, h: 90 }, 
        mini: { w: 200, h: 90 },
        image: { w: 200, h: 200 }
    },
    nintendo: { 
        root: { w: 400, h: 280 }, /* UPDATED: Landscape Industrial Terminal */
        folder: { w: 280, h: 50 }, /* UPDATED: Gold Bus Unit */
        normal: { w: 160, h: 80 }, 
        mini: { w: 160, h: 80 },
        image: { w: 200, h: 200 } 
    },
    blueprint: { 
        root: { w: 600, h: 380 },  /* ARCHIVE THEME: Large Manifest Card */
        folder: { w: 400, h: 50 }, /* ARCHIVE THEME: Wide Index Tab */
        normal: { w: 220, h: 120 }, 
        mini: { w: 220, h: 120 },
        image: { w: 200, h: 200 } 
    },
    deathstranding: {
        root: { w: 320, h: 420 },
        folder: { w: 260, h: 60 },
        normal: { w: 200, h: 120 },
        mini: { w: 150, h: 100 },
        image: { w: 200, h: 200 }
    },
    
    // Default
    default: {
        root: { w: 760, h: 380 },
        folder: { w: 300, h: 100 },
        normal: { w: 180, h: 80 },
        mini: { w: 160, h: 80 },
        image: { w: 200, h: 200 }
    }
};

// Fallbacks for other themes
THEME_DIMS['noir'] = THEME_DIMS['default'];
THEME_DIMS['terminal'] = THEME_DIMS['default'];

// --- IMAGE COMPRESSION UTILITY ---
// Prevents "Quota Exceeded" by ensuring images stored in LocalStorage are small JPEGs
const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                const MAX_SIZE = 600; // Limit max dimension to 600px
                
                if (width > height) {
                    if (width > MAX_SIZE) {
                        height *= MAX_SIZE / width;
                        width = MAX_SIZE;
                    }
                } else {
                    if (height > MAX_SIZE) {
                        width *= MAX_SIZE / height;
                        height = MAX_SIZE;
                    }
                }
                
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(img, 0, 0, width, height);
                // Compress to JPEG with 0.6 quality
                resolve(canvas.toDataURL('image/jpeg', 0.6)); 
            };
            img.onerror = reject;
            img.src = e.target?.result as string;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

export const Stage: React.FC = () => {
  const { 
      nodes, cables, view, setView, activeTool, setActiveTool,
      connectSrc, setConnectSrc, addCable, deleteCable, updateCable, updateNode, updateNodes, deleteNode, deleteNodes, addNode, t,
      showToast, setNodeParent, config, setNodes
  } = useApp();
  
  const stageRef = useRef<HTMLDivElement>(null);
  
  // OPTIMIZATION: Refs for direct DOM manipulation of cables during drag
  const cableRefs = useRef<{[key: number]: SVGPathElement | null}>({});
  const cableHitRefs = useRef<{[key: number]: SVGPathElement | null}>({});

  // --- OPTIMIZED PANNING (MotionValues) ---
  const mvX = useMotionValue(view.x);
  const mvY = useMotionValue(view.y);
  // 使用配置化的缩放动画参数
  const mvZoom = useSpring(view.zoom, ZOOM_ANIMATION.spring);

  // Sync state -> motion value (e.g. Reset View)
  useEffect(() => {
      mvX.set(view.x);
      mvY.set(view.y);
      mvZoom.set(view.zoom);
  }, [view]);

  const [dragState, setDragState] = useState<{
      isDragging: boolean;
      mode: 'pan' | 'node' | 'connect' | 'resize' | 'box'; // Added 'box'
      startX: number;
      startY: number;
      initialViewX?: number;
      initialViewY?: number;
      targetId?: number;
      initialNodeX?: number;
      initialNodeY?: number;
      initialNodeW?: number; // Added for resize
      initialNodeH?: number; // Added for resize
      connectStartId?: number;
      connectStartX?: number;
      connectStartY?: number;
      currentMouseX?: number;
      currentMouseY?: number;
  }>({ isDragging: false, mode: 'pan', startX: 0, startY: 0 });

  // --- BATCH DELETE LISTENER ---
  useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
          if (e.key === 'Delete' || e.key === 'Backspace') {
              // Ignore if typing in input/textarea
              const active = document.activeElement;
              if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
              
              const selectedIds = nodes.filter(n => n.selected).map(n => n.id);
              if (selectedIds.length > 0) {
                  deleteNodes(selectedIds);
              }
          }
      };
      
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nodes, deleteNodes]);

  const [contextMenu, setContextMenu] = useState<{
      visible: boolean;
      x: number;
      y: number;
      targetId: number | null; 
      targetSubtype?: string;
      cableIndex?: number;    
  }>({ visible: false, x: 0, y: 0, targetId: null });

  // ROBUST DIMENSION CALCULATION (Moved up to be accessible)
  const getNodeDims = (n: NodeData) => {
      const themeKey = config.theme in THEME_DIMS ? config.theme : 'default';
      const dims = THEME_DIMS[themeKey] || THEME_DIMS['default'];
      
      // Override: If node has specific size data (e.g. resizable image), use it
      if (n.type === 'image' && n.w && n.h) {
          return { w: n.w, h: n.h };
      }
      
      if (n.type === 'root') return dims.root;
      if (n.type === 'folder') return dims.folder;
      if (n.type === 'image') return dims.image;
      
      // Normal nodes check for mini flag
      return n.mini ? dims.mini : dims.normal;
  };

  const handleContextMenu = (e: React.MouseEvent) => {
      e.preventDefault();
      const offsetX = e.clientX + 10;
      const offsetY = e.clientY + 10;
      const target = e.target as HTMLElement;
      
      const cableHit = target.closest('.cable-hit-zone');
      if (cableHit) {
          setContextMenu({ visible: true, x: offsetX, y: offsetY, targetId: null, cableIndex: Number((cableHit as HTMLElement).dataset.index) });
          return;
      }

      const nodeEl = target.closest('.node') as HTMLElement;
      if (nodeEl) {
          const nodeId = Number(nodeEl.dataset.id);
          const targetNode = nodes.find(n => n.id === nodeId);
          setContextMenu({ 
              visible: true, 
              x: offsetX, 
              y: offsetY, 
              targetId: nodeId,
              targetSubtype: targetNode?.subtype
          });
          return;
      }

      setContextMenu({ visible: true, x: offsetX, y: offsetY, targetId: null });
  };

  const handleMenuAction = (action: string, payload: any) => {
      const getWorldCoords = (screenX: number, screenY: number) => {
          const rect = stageRef.current?.getBoundingClientRect();
          if (!rect) return { x: 0, y: 0 };
          return { x: (screenX - rect.left - view.x) / view.zoom, y: (screenY - rect.top - view.y) / view.zoom };
      };

      if (action === 'RESET_VIEW') setView({ x: 0, y: 0, zoom: 1 });
      else if (action === 'ADD_NODE_PRESET') {
          const { x, y } = getWorldCoords(payload.x, payload.y);
          addNode({ id: Date.now(), type: 'normal', x, y, text: `New ${payload.subtype}`, subtype: payload.subtype });
      } else if (action === 'ADD_NODE_IMAGE') {
           const { x, y } = getWorldCoords(payload.x, payload.y);
           // Use localized text
           addNode({ id: Date.now(), type: 'image', x, y, text: t('node_image_default'), subtype: 'DATA' });
      } else if (action === 'ADD_FOLDER') {
          // Check for existing NAS Limit
          if (nodes.some(n => n.type === 'folder')) {
              showToast(t('nas_limit'));
              return;
          }
          const { x, y } = getWorldCoords(payload.x, payload.y);
          addNode({ 
              id: Date.now(), 
              type: 'folder', // NAS Node Type
              x, y, 
              text: 'SERVER_NODE', 
              subtype: 'NAS' 
          });
      } else if (action === 'DELETE_NODE') {
          if (payload.targetId) deleteNode(payload.targetId);
      } else if (action === 'TOGGLE_MINI') {
           if (payload.targetId) {
               const n = nodes.find(x => x.id === payload.targetId);
               if(n) updateNode(n.id, { mini: !n.mini });
           }
      } else if (action === 'DELETE_CABLE') {
           if (contextMenu.cableIndex !== undefined) deleteCable(contextMenu.cableIndex);
      } else if (action === 'CHANGE_TAG') {
           // 更改节点标签
           if (payload.targetId && payload.newSubtype) {
               updateNode(payload.targetId, { subtype: payload.newSubtype });
               showToast(t('toast_tag_changed') || `标签已更改为 ${payload.newSubtype}`);
           }
      }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
      if (contextMenu.visible) setContextMenu(prev => ({ ...prev, visible: false }));
      if (e.button !== 0) return;
      
      const target = e.target as HTMLElement;

      // --- TOOL: ERASER ---
      if (activeTool === 'eraser') {
          const cableHit = target.closest('.cable-hit-zone');
          if (cableHit) {
              const index = Number((cableHit as HTMLElement).dataset.index);
              deleteCable(index);
          }
          return;
      }

      // --- TOOL: BOX SELECTION ---
      if (activeTool === 'box') {
          // Box selection uses SCREEN coordinates for the fixed overlay
          setDragState({
              isDragging: true,
              mode: 'box',
              startX: e.clientX,
              startY: e.clientY,
              currentMouseX: e.clientX,
              currentMouseY: e.clientY
          });
          return;
      }

      // --- TOOL: PENCIL (Connect from anywhere on node) ---
      if (activeTool === 'pencil') {
          const nodeEl = target.closest('.node') as HTMLElement;
          if (nodeEl) {
              const nid = Number(nodeEl.dataset.id);
              const node = nodes.find(n => n.id === nid);
              if (node) {
                  const dims = getNodeDims(node);
                  // Start from Right Center (Source position default)
                  const startX = node.x + dims.w + 6;
                  const startY = node.y + dims.h / 2;
                  
                  // Initial mouse world pos
                  const rect = stageRef.current?.getBoundingClientRect();
                  if (rect) {
                      const mouseWorldX = (e.clientX - rect.left - view.x) / view.zoom;
                      const mouseWorldY = (e.clientY - rect.top - view.y) / view.zoom;
                      
                      setDragState({ 
                          isDragging: true, 
                          mode: 'connect', 
                          startX: e.clientX, 
                          startY: e.clientY, 
                          connectStartId: nid, 
                          connectStartX: startX, 
                          connectStartY: startY, 
                          currentMouseX: mouseWorldX, 
                          currentMouseY: mouseWorldY 
                      });
                  }
              }
              return;
          }
      }
      
      // 1. Handle Resize (Corner Handle)
      if (target.classList.contains('node-resize-handle') || target.closest('.node-resize-handle')) {
          e.stopPropagation();
          const nodeEl = target.closest('.node') as HTMLElement;
          const nid = Number(nodeEl.dataset.id);
          const node = nodes.find(n => n.id === nid);
          if (node) {
              const currentDims = getNodeDims(node);
              setDragState({
                  isDragging: true,
                  mode: 'resize',
                  startX: e.clientX,
                  startY: e.clientY,
                  targetId: nid,
                  initialNodeW: currentDims.w,
                  initialNodeH: currentDims.h
              });
          }
          return;
      }

      // 2. Handle Connect (Output or Input handle)
      if (target.classList.contains('node-handle')) {
          const nodeEl = target.closest('.node') as HTMLElement;
          const nid = Number(nodeEl.dataset.id);
          const rect = target.getBoundingClientRect();
          const stageRect = stageRef.current?.getBoundingClientRect();
          if (stageRect) {
              const startX = (rect.left + rect.width/2 - stageRect.left - view.x) / view.zoom;
              const startY = (rect.top + rect.height/2 - stageRect.top - view.y) / view.zoom;
              setDragState({ isDragging: true, mode: 'connect', startX: e.clientX, startY: e.clientY, connectStartId: nid, connectStartX: startX, connectStartY: startY, currentMouseX: startX, currentMouseY: startY });
          }
          return;
      }
      
      // 2.5. Connect Mode (Pencil) - START from anywhere on node
      if (activeTool === 'pencil') {
           const nodeEl = target.closest('.node') as HTMLElement;
           if (nodeEl) {
               const id = Number(nodeEl.dataset.id);
               const n = nodes.find(x => x.id === id);
               if (n) {
                   const dims = getNodeDims(n);
                   const startX = n.x + dims.w + 6; // Start from right anchor
                   const startY = n.y + dims.h / 2;
                   
                   setDragState({
                       isDragging: true,
                       mode: 'connect',
                       connectStartId: id,
                       connectStartX: startX,
                       connectStartY: startY,
                       startX: startX,
                       startY: startY,
                       currentMouseX: startX,
                       currentMouseY: startY
                   });
                   return;
               }
           }
      }

      // 3. Prevent Pan when clicking on a node (Node drag is handled by NodeItem)
      if (target.closest('.node')) {
          return;
      }

      // --- CLICK ON EMPTY STAGE: CLEAR SELECTION ---
      // If clicking on background (not node, not tool), clear selection
      // Unless Shift is held (maybe you want to add box selection to existing? usually box replaces)
      if (!e.shiftKey && activeTool !== 'box' && activeTool !== 'pencil' && activeTool !== 'eraser') {
          // If we have selected nodes, clear them
          if (nodes.some(n => n.selected)) {
              updateNodes(nodes.map(n => ({ id: n.id, data: { selected: false } })));
          }
      }

      // 4. Handle Background Interaction (Pan or Box)
      // 只有按住 Shift 键时才触发框选（工具栏的 box 工具已在前面处理）
      if (e.shiftKey) {
           setDragState({ isDragging: true, mode: 'box', startX: e.clientX, startY: e.clientY, currentMouseX: e.clientX, currentMouseY: e.clientY });
      } else if (activeTool !== 'pencil' && activeTool !== 'box') {
           setDragState({ isDragging: true, mode: 'pan', startX: e.clientX, startY: e.clientY, initialViewX: view.x, initialViewY: view.y });
      }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
      if (!dragState.isDragging) return;
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;

      if (dragState.mode === 'box') {
          // Box uses SCREEN coordinates
          setDragState(prev => ({ ...prev, currentMouseX: e.clientX, currentMouseY: e.clientY }));
      } else if (dragState.mode === 'connect') {
          setDragState(prev => ({ ...prev, currentMouseX: (e.clientX - rect.left - view.x) / view.zoom, currentMouseY: (e.clientY - rect.top - view.y) / view.zoom }));
      } else if (dragState.mode === 'pan') {
          // OPTIMIZED: Update MotionValues directly (bypass React Render)
          const newX = (dragState.initialViewX || 0) + (e.clientX - dragState.startX);
          const newY = (dragState.initialViewY || 0) + (e.clientY - dragState.startY);
          mvX.set(newX);
          mvY.set(newY);
      } else if (dragState.mode === 'node' && dragState.targetId) {
          // Handled by NodeItem internally via Framer Drag
      } else if (dragState.mode === 'resize' && dragState.targetId) {
          // Calculate new width/height based on mouse delta and zoom
          const dx = (e.clientX - dragState.startX) / view.zoom;
          const dy = (e.clientY - dragState.startY) / view.zoom;
          
          const targetNode = nodes.find(n => n.id === dragState.targetId);
          if (targetNode && targetNode.selected) {
              // BATCH RESIZE: If dragging a selected node, resize ALL selected nodes
              const updates = nodes.filter(n => n.selected).map(n => {
                   const initialW = (n.id === dragState.targetId ? dragState.initialNodeW : n.w) || getNodeDims(n).w;
                   const initialH = (n.id === dragState.targetId ? dragState.initialNodeH : n.h) || getNodeDims(n).h;
                   
                   return {
                       id: n.id,
                       data: {
                           w: Math.max(100, initialW + dx),
                           h: Math.max(100, initialH + dy)
                       }
                   };
              });
              updateNodes(updates);
          } else {
              // Single Node Resize
              const newW = Math.max(100, (dragState.initialNodeW || 200) + dx); // Min width 100
              const newH = Math.max(100, (dragState.initialNodeH || 200) + dy); // Min height 100
              updateNode(dragState.targetId, { w: newW, h: newH });
          }
      }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
      if (dragState.mode === 'connect' && dragState.connectStartId) {
          const nodeEl = (e.target as HTMLElement).closest('.node') as HTMLElement;
          if (nodeEl) {
              const tid = Number(nodeEl.dataset.id);
              if (tid !== dragState.connectStartId) addCable(dragState.connectStartId, tid);
          }
      } else if (dragState.mode === 'box') {
          // --- BOX SELECTION LOGIC ---
          const rect = stageRef.current?.getBoundingClientRect();
          if (rect) {
              const boxL = Math.min(dragState.startX, dragState.currentMouseX);
              const boxT = Math.min(dragState.startY, dragState.currentMouseY);
              const boxR = Math.max(dragState.startX, dragState.currentMouseX);
              const boxB = Math.max(dragState.startY, dragState.currentMouseY);

              // Convert box to World Coords
              const worldL = (boxL - rect.left - view.x) / view.zoom;
              const worldT = (boxT - rect.top - view.y) / view.zoom;
              const worldR = (boxR - rect.left - view.x) / view.zoom;
              const worldB = (boxB - rect.top - view.y) / view.zoom;

              const selectedIds: number[] = [];
              nodes.forEach(n => {
                  const dims = getNodeDims(n);
                  const nL = n.x;
                  const nT = n.y;
                  const nR = n.x + dims.w;
                  const nB = n.y + dims.h;
                  
                  // Check intersection
                  if (nL < worldR && nR > worldL && nT < worldB && nB > worldT) {
                      selectedIds.push(n.id);
                  }
              });

              // Batch Update Selection
              // If Shift was held during start (implicitly via mode switch) or if we want additive behavior
              // But drag state doesn't track if shift was held at start.
              // However, typically box selection REPLACES unless Shift is held at END (standard OS behavior often uses modifier at click).
              // Let's check e.shiftKey at mouseUp.
              
              const isAdditive = e.shiftKey;

              setNodes(prev => prev.map(n => {
                  const isInBox = selectedIds.includes(n.id);
                  // Additive: Keep existing selection OR add new box selection
                  // Replace: Only keep box selection
                  return { ...n, selected: isAdditive ? (n.selected || isInBox) : isInBox };
              }));
          }
      } else if (dragState.mode === 'pan') {
          // Sync final position to state
          setView(prev => ({ ...prev, x: mvX.get(), y: mvY.get() }));
      }
      setDragState(prev => ({ ...prev, isDragging: false }));
  };

  // Drag and Drop File Handler (With Compression)
  const handleDrop = async (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) {
          try {
              // COMPRESSION STEP: Resize to max 600px and convert to JPEG
              const compressedDataUrl = await compressImage(file);
              
              // Calculate world coordinates for drop position
              const x = (e.clientX - rect.left - view.x) / view.zoom;
              const y = (e.clientY - rect.top - view.y) / view.zoom;
              
              addNode({
                  id: Date.now(),
                  type: 'image', // Creates transparent image node
                  x: x - 100, // Center offset
                  y: y - 100,
                  w: 200, // Explicit default size for resizing
                  h: 200,
                  img: compressedDataUrl, // Use the compressed image
                  text: t('node_image_default'), // Localized text
                  subtype: 'DATA'
              });
          } catch (err) {
              console.error("Image processing failed:", err);
              showToast(t('toast_img_error')); // Localized
          }
      }
  };

  const getNodeAnchor = (nid: number, isSource: boolean) => {
      const n = nodes.find(x => x.id === nid);
      if (!n) return { x: 0, y: 0 };
      
      const { w, h } = getNodeDims(n);
      
      // Force Number cast to avoid string concatenation bugs
      const nx = Number(n.x) || 0;
      const ny = Number(n.y) || 0;
      const nh = h || 80; 

      // Source = Right side (Output)
      if (isSource) {
         // +w moves to right edge
         // +6 moves to center of the 12px handle (which is right: -6px)
         return { x: nx + w + 6, y: ny + nh / 2 };
      } 
      
      // Target = Left side (Input)
      // 0 is left edge
      // -6 moves to center of the 12px handle (which is left: -6px)
      return { x: nx - 6, y: ny + nh / 2 };
  };

  const nodesRef = useRef(nodes);
  useEffect(() => { nodesRef.current = nodes; }, [nodes]);

  // OPTIMIZED: Direct DOM update for cables during node drag
  // This bypasses React state updates for the visual cable lines, eliminating lag
  // Wrapped in useCallback to be stable, reads from nodesRef to be fresh.
  const handleNodeDrag = React.useCallback((nodeId: number, x: number, y: number) => {
      // Find all cables connected to this node
      // Note: cables prop here is closed over. If cables change, Stage re-renders and this is recreated.
      // That is fine. The critical part is nodesRef being fresh.
      cables.forEach((cable, index) => {
          if (cable.from !== nodeId && cable.to !== nodeId) return;

          const isSource = cable.from === nodeId;
          
          // Get the other node from REF (Fresh Data)
          const otherNodeId = isSource ? cable.to : cable.from;
          const otherNode = nodesRef.current.find(n => n.id === otherNodeId);
          if (!otherNode) return;

          // Calculate dimensions for anchor points
          // Use dims from fresh nodes or recalculate (dims are stable mostly)
          const myNode = nodesRef.current.find(n => n.id === nodeId);
          if (!myNode) return;
          
          const myDims = getNodeDims(myNode);
          const otherDims = getNodeDims(otherNode);

          // Calculate anchor points
          // Current Node (Dragging) -> Use x/y passed in (Visual Position)
          // Other Node (Static) -> Use otherNode.x/y (Committed Position)
          let startX, startY, endX, endY;

          if (isSource) {
              // I am Source (From) -> Right Side
              startX = x + myDims.w + 6;
              startY = y + myDims.h / 2;
              
              // Other is Target (To) -> Left Side
              endX = Number(otherNode.x) - 6;
              endY = Number(otherNode.y) + otherDims.h / 2;
          } else {
              // I am Target (To) -> Left Side
              endX = x - 6;
              endY = y + myDims.h / 2;

              // Other is Source (From) -> Right Side
              startX = Number(otherNode.x) + otherDims.w + 6;
              startY = Number(otherNode.y) + otherDims.h / 2;
          }

          const path = getStepPath(startX, startY, endX, endY);
          
          // Direct DOM Update
          if (cableRefs.current[index]) {
              cableRefs.current[index]!.setAttribute('d', path);
          }
          if (cableHitRefs.current[index]) {
              cableHitRefs.current[index]!.setAttribute('d', path);
          }
      });
  }, [cables]); // Re-create if cables change (topology change)

  const getStepPath = (x1: number, y1: number, x2: number, y2: number) => {
      if (config.theme === '1999') {
          return `M ${x1} ${y1} L ${x2} ${y2}`;
      }
      // Archive Theme: Sharp orthogonal lines
      if (config.theme === 'blueprint') {
          const midX = (x1 + x2) / 2;
          return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
      }
      const midX = (x1 + x2) / 2;
      return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
  };

  const getMarkerId = () => {
      if (config.theme === '1999') return "url(#star)";
      if (config.theme === 'blueprint') return ""; // No markers for Archive, just clean lines
      return "url(#dot)";
  };

  // Optimization: Memoize the content layer to avoid re-rendering nodes/cables during Pan/Zoom
  // 计算被折叠节点的子节点ID集合（递归隐藏所有后代）
  const collapsedChildIds = useMemo(() => {
      if (!config.enableCollapse) return new Set<number>();
      
      const hiddenIds = new Set<number>();
      const collapsedNodes = nodes.filter(n => n.collapsed);
      if (collapsedNodes.length === 0) return hiddenIds;
      
      // 递归查找所有后代节点
      const findDescendants = (parentId: number, visited: Set<number>) => {
          for (const cable of cables) {
              // 子节点 (from) 连接到父节点 (to)
              if (cable.to === parentId && !visited.has(cable.from)) {
                  visited.add(cable.from);
                  hiddenIds.add(cable.from);
                  // 递归查找子节点的后代
                  findDescendants(cable.from, visited);
              }
              // 也检查反向：父节点 (from) 连接到子节点 (to)
              if (cable.from === parentId && !visited.has(cable.to)) {
                  visited.add(cable.to);
                  hiddenIds.add(cable.to);
                  findDescendants(cable.to, visited);
              }
          }
      };
      
      // 对于每个被折叠的节点，找到它的所有后代
      for (const collapsedNode of collapsedNodes) {
          const visited = new Set<number>();
          visited.add(collapsedNode.id); // 不隐藏折叠节点本身
          findDescendants(collapsedNode.id, visited);
      }
      
      return hiddenIds;
  }, [nodes, cables, config.enableCollapse]);

  // 过滤可见的节点和连线
  const visibleNodes = useMemo(() => {
      if (!config.enableCollapse) return nodes;
      return nodes.filter(n => !collapsedChildIds.has(n.id));
  }, [nodes, collapsedChildIds, config.enableCollapse]);

  // 过滤可见的连线 - 隐藏连接到被折叠子节点的连线
  const visibleCables = useMemo(() => {
      if (!config.enableCollapse) return cables;
      // 只要连线的任一端点在隐藏集合中，就隐藏该连线
      return cables.filter(c => !collapsedChildIds.has(c.from) && !collapsedChildIds.has(c.to));
  }, [cables, collapsedChildIds, config.enableCollapse]);

  const stageContent = useMemo(() => (
    <>
        <svg style={{ position: 'absolute', top:0, left:0, width:'100%', height:'100%', overflow:'visible', pointerEvents: 'none' }}>
            <defs>
                <marker id="dot" markerWidth="12" markerHeight="12" refX="6" refY="6" viewBox="0 0 12 12">
                    <circle cx="6" cy="6" r="4" fill="#999" />
                </marker>
                <marker id="arrow" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
                    <path d="M0 0 L10 5 L0 10 Z" fill="#999" />
                </marker>
                <marker id="star" markerWidth="16" markerHeight="16" refX="8" refY="8" orient="auto" viewBox="0 0 16 16">
                    <path d="M8 0 L10 5 L16 8 L10 11 L8 16 L6 11 L0 8 L6 5 Z" fill="#C8A050" />
                </marker>
            </defs>
            {visibleCables.map((c, i) => {
                const start = getNodeAnchor(c.from, true);
                const end = getNodeAnchor(c.to, false);
                return (
                    <g key={i}>
                            <path 
                                ref={(el) => (cableRefs.current[i] = el)}
                                d={getStepPath(start.x, start.y, end.x, end.y)} 
                                className={`cable-line ${connectSrc === c.from ? 'cable-flow-active' : ''}`} 
                                markerEnd={getMarkerId()} 
                            />
                            <path 
                                ref={(el) => (cableHitRefs.current[i] = el)}
                                d={getStepPath(start.x, start.y, end.x, end.y)} 
                                className="cable-hit-zone" 
                                stroke="transparent" 
                                strokeWidth="20" 
                                fill="none" 
                                data-index={i} 
                            />
                    </g>
                );
            })}
            {dragState.isDragging && dragState.mode === 'connect' && (
                <path 
                    d={getStepPath(dragState.connectStartX!, dragState.connectStartY!, dragState.currentMouseX!, dragState.currentMouseY!)} 
                    className="cable-line" 
                    style={{ stroke: 'var(--ef-accent-primary, #007AFF)', strokeWidth: 2, strokeDasharray: 'none', opacity: 0.8 }} 
                    markerEnd="url(#arrow)"
                />
            )}
        </svg>
        <div id="layer-nodes">
            {visibleNodes.filter(n => !n.parentId).map(n => (
                <NodeItem 
                    key={n.id} 
                    node={n} 
                    isDragging={false} // Drag managed internally
                    layoutDims={getNodeDims(n)} // FORCE SYNC: Pass calculated dims to render
                    zoom={view.zoom}
                    onNodeDrag={handleNodeDrag}
                />
            ))}
        </div>
    </>
  ), [visibleNodes, visibleCables, connectSrc, config.theme, dragState, view.zoom, handleNodeDrag]);

  return (
    <div 
        className={`stage cursor-${activeTool}`} 
        id="stage" 
        ref={stageRef} 
        onMouseDown={handleMouseDown} 
        onMouseMove={handleMouseMove} 
        onMouseUp={handleMouseUp} 
        onDragOver={(e) => e.preventDefault()} 
        onDrop={handleDrop}
        onWheel={(e) => {
            const rect = stageRef.current?.getBoundingClientRect();
            if (!rect) return;
            const mouseX = e.clientX - rect.left, mouseY = e.clientY - rect.top;
            const worldX = (mouseX - view.x) / view.zoom, worldY = (mouseY - view.y) / view.zoom;
            const newZoom = Math.max(0.1, Math.min(view.zoom - e.deltaY * 0.001, 5));
            setView({ x: mouseX - worldX * newZoom, y: mouseY - worldY * newZoom, zoom: newZoom });
        }} 
        onContextMenu={handleContextMenu}
    >
        <ThemeBackground theme={config.theme} />
        <motion.div 
            style={{ 
                width: '100%', height: '100%', position: 'absolute', top: 0, left: 0, transformOrigin: '0 0',
                willChange: 'transform',
                backfaceVisibility: 'hidden',
                x: mvX,
                y: mvY,
                scale: mvZoom
            }}
        >
            {stageContent}
        </motion.div>
        
        {/* Box Selection Overlay - 使用主题变量适配不同主题颜色 */}
        {dragState.isDragging && dragState.mode === 'box' && (
            <div 
                className="box-selection-overlay"
                style={{
                    position: 'fixed',
                    left: Math.min(dragState.startX, dragState.currentMouseX || 0),
                    top: Math.min(dragState.startY, dragState.currentMouseY || 0),
                    width: Math.abs((dragState.currentMouseX || 0) - dragState.startX),
                    height: Math.abs((dragState.currentMouseY || 0) - dragState.startY),
                    border: '1px solid var(--ef-selection-border, var(--ef-accent-primary))',
                    backgroundColor: 'var(--ef-selection-bg, rgba(0, 122, 255, 0.1))',
                    pointerEvents: 'none',
                    zIndex: 9999
                }} 
            />
        )}

        {/* Selection Toolbar */}
        <SelectionToolbar 
            nodes={nodes} 
            updateNodes={updateNodes} 
            view={view} 
            getNodeDims={getNodeDims}
            lang={config.lang}
        />

        {contextMenu.visible && <ContextMenu x={contextMenu.x} y={contextMenu.y} targetId={contextMenu.targetId} targetSubtype={contextMenu.targetSubtype} cableIndex={contextMenu.cableIndex} onClose={() => setContextMenu(prev => ({ ...prev, visible: false }))} onAction={handleMenuAction} />}
    </div>
  );
};
