
import React, { useRef, useState, useEffect, useLayoutEffect, useMemo } from 'react';
import { motion, useDragControls, useMotionValue, Variants } from 'framer-motion';
import { NodeData } from '../../types';
import { useApp } from '../../context/AppProvider';
import gsap from 'gsap'; 
import { EditableImage } from './EditableImage'; 
import { NodeExpandModal } from './NodeExpandModal';
import { 
    Scissors, Sword, Shirt, Eye, Tag, Flag, Database, Brain, Ear, Sparkles, Loader2, Disc, Zap, Activity, ScanBarcode, Fingerprint, Upload, FolderOpen, Cpu, Aperture, Signal, Wifi, Battery, MoreHorizontal, MapPin, Star, Command, Compass, ArrowRight, FileText, Scaling, Camera, Box, HardDrive, ChevronDown, ChevronRight
} from 'lucide-react';
import { 
    VINYL_ANIMATION, 
    HOLOGRAM_ANIMATION, 
    GLITCH_ANIMATION,
    NODE_DRAG_ANIMATION,
    MICRO_ANIMATION
} from '../../constants/animations';

interface NodeItemProps {
  node: NodeData;
  isDragging?: boolean; // Kept for API compatibility, but unused
  layoutDims: { w: number, h: number }; 
  zoom?: number; // Added zoom prop
  onNodeDrag?: (id: number, x: number, y: number) => void; // Optimization: Direct DOM update callback
}

// 折叠按钮动画 Variants - 遵循按钮动画规范
const collapseButtonVariants: Variants = {
  initial: { scale: 1, opacity: 0.7 },
  whileHover: { 
    scale: MICRO_ANIMATION.scale.hover,
    opacity: 1,
    transition: { duration: MICRO_ANIMATION.duration, ease: MICRO_ANIMATION.ease }
  },
  whileTap: { 
    scale: MICRO_ANIMATION.scale.tap,
    transition: { duration: MICRO_ANIMATION.duration, ease: MICRO_ANIMATION.ease }
  },
};

// --- INTERNAL: 1999 TYPEWRITER TEXTAREA ---
const TypewriterTextarea: React.FC<{ 
    value: string; 
    onChange: (val: string) => void;
    placeholder?: string;
}> = ({ value, onChange, placeholder }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [displayed, setDisplayed] = useState('');
    const [hasAnimated, setHasAnimated] = useState(false);
    
    useEffect(() => {
        if (!hasAnimated && value) {
            setDisplayed('');
            let i = 0;
            // 使用配置化的打字机间隔
            const timer = setInterval(() => {
                if (i < value.length) {
                    setDisplayed(prev => prev + value.charAt(i));
                    i++;
                } else {
                    clearInterval(timer);
                    setHasAnimated(true);
                }
            }, VINYL_ANIMATION.typewriterInterval);
            return () => clearInterval(timer);
        } else if (!value) {
            setDisplayed('');
            setHasAnimated(true);
        }
    }, []);

    useEffect(() => {
        if (!isEditing && hasAnimated && value !== displayed) {
             setDisplayed(value); 
        }
    }, [value, isEditing, hasAnimated]);

    const startEditing = () => {
        setIsEditing(true);
        setDisplayed(value); 
    };

    const ghostText = isEditing ? value : (hasAnimated ? value : displayed);

    return (
        <div style={{ position: 'relative', width: '100%', minHeight: '60px', marginTop: '5px' }} onClick={startEditing}>
            {/* GHOST ELEMENT: Props open the container based on text content */}
            <div className="note-input" style={{ visibility: 'hidden', position: 'relative', height: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflow: 'hidden' }}>
                {ghostText || placeholder || ""}
                <span style={{opacity:0}}>_</span>
            </div>

            {/* VISIBLE OVERLAY */}
            <div className="note-input" style={{ position: 'absolute', inset: 0, height: '100%', pointerEvents: 'none', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                 {(!isEditing) && <>{displayed}<span className="r1999-cursor"></span></>}
            </div>

            {/* TEXTAREA FOR EDITING */}
            {isEditing && (
                <textarea 
                    className="note-input"
                    style={{ position: 'absolute', inset: 0, height: '100%', resize: 'none', background: 'transparent' }}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    autoFocus
                    onBlur={() => setIsEditing(false)}
                    spellCheck={false}
                />
            )}
        </div>
    );
};

// --- INTERNAL COMPONENT: CINEMATIC GLITCH HOLOGRAM ---
// 使用配置化的 Glitch 动效参数
const GlitchHologram: React.FC<{ src: string }> = ({ src }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const mainImgRef = useRef<HTMLImageElement>(null);
    const sliceARef = useRef<HTMLImageElement>(null);
    const sliceBRef = useRef<HTMLImageElement>(null);
    const whiteBlockRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const ctx = gsap.context(() => {
            gsap.set(mainImgRef.current, { opacity: 0.9, filter: 'grayscale(100%) brightness(1.2)' });
            
            gsap.set([sliceARef.current, sliceBRef.current], { 
                opacity: 0, 
                position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                filter: 'grayscale(100%) contrast(1.5) brightness(1.5)',
                mixBlendMode: 'hard-light'
            });
            
            gsap.set(whiteBlockRef.current, { 
                opacity: 0, 
                position: 'absolute', background: '#FFF', zIndex: 10 
            });

            const getRandomSlice = () => {
                const top = Math.random() * 80;
                const height = 5 + Math.random() * 20; 
                const bottom = 100 - (top + height);
                return `inset(${top}% 0 ${bottom}% 0)`;
            };

            const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.5 });

            // 使用配置化的 Glitch 动效参数
            tl.to([sliceARef.current, sliceBRef.current], {
                opacity: 1,
                duration: GLITCH_ANIMATION.slice.duration,
                onStart: () => {
                    if(sliceARef.current) gsap.set(sliceARef.current, { clipPath: getRandomSlice() });
                    if(sliceBRef.current) gsap.set(sliceBRef.current, { clipPath: getRandomSlice() });
                    
                    if(whiteBlockRef.current) {
                        gsap.set(whiteBlockRef.current, {
                            top: `${Math.random() * 80}%`,
                            left: `${Math.random() * 50}%`,
                            width: `${20 + Math.random() * 40}%`,
                            height: `${2 + Math.random() * 10}%`,
                        })
                    }
                },
                x: () => (Math.random() - 0.5) * GLITCH_ANIMATION.displacement.max,
            })
            .to(whiteBlockRef.current, { opacity: 0.9, duration: GLITCH_ANIMATION.slice.duration }, "<") 
            
            .to([sliceARef.current, sliceBRef.current, whiteBlockRef.current], {
                opacity: 0,
                x: 0,
                duration: GLITCH_ANIMATION.slice.duration,
                delay: GLITCH_ANIMATION.slice.duration 
            })
            
            .to(mainImgRef.current, { x: -5, opacity: 0.5, duration: GLITCH_ANIMATION.slice.duration }, "+=0.2") 
            .to(mainImgRef.current, { x: 5, opacity: 1, duration: GLITCH_ANIMATION.slice.duration })
            .to(mainImgRef.current, { x: 0, duration: GLITCH_ANIMATION.slice.duration })

            .add(() => {
                const decomposeTl = gsap.timeline();
                // 使用配置化的分解动画参数
                for(let i=0; i<GLITCH_ANIMATION.decompose.steps; i++) {
                     decomposeTl.set([sliceARef.current, sliceBRef.current], { 
                         clipPath: () => getRandomSlice(),
                         opacity: Math.random(),
                         x: () => (Math.random() - 0.5) * 60 
                     }, i * GLITCH_ANIMATION.decompose.interval);
                     
                     decomposeTl.set(mainImgRef.current, {
                         scaleY: Math.random() > 0.7 ? 0.9 : 1.05,
                         filter: `grayscale(100%) brightness(${1 + Math.random()}) blur(${Math.random()*2}px)`
                     }, i * GLITCH_ANIMATION.decompose.interval);
                }
                decomposeTl.set([sliceARef.current, sliceBRef.current], { opacity: 0, x: 0 });
                decomposeTl.set(mainImgRef.current, { scaleY: 1, filter: 'grayscale(100%) brightness(1.2)' });
            }, "+=1.5");

        }, containerRef);

        return () => ctx.revert();
    }, [src]);

    return (
        <div ref={containerRef} style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}>
            <img ref={mainImgRef} src={src} draggable={false} className="nas-holo-img" style={{position:'relative', zIndex:1, objectFit: 'contain'}} />
            <img ref={sliceARef} src={src} draggable={false} className="nas-holo-img" style={{position:'absolute', zIndex:2, objectFit: 'contain'}} />
            <img ref={sliceBRef} src={src} draggable={false} className="nas-holo-img" style={{position:'absolute', zIndex:3, objectFit: 'contain'}} />
            <div ref={whiteBlockRef} style={{pointerEvents:'none'}}></div>
        </div>
    );
};


export const NodeItem = React.memo(({ node, isDragging, layoutDims, zoom = 1, onNodeDrag }: NodeItemProps) => {
  const { t, updateNode, updateNodes, tags, expandNodeWithAI, config, nodes, cables, activeTool } = useApp();
  const [isDraggingLocal, setIsDraggingLocal] = useState(false);
  const dragControls = useDragControls();
  const isMountedRef = useRef(true);

  useEffect(() => {
      return () => {
          isMountedRef.current = false;
      };
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
        const target = e.target as HTMLElement;
        // Prevent drag if clicking on inputs, textareas, resize handles, or connection handles
        if (
            target.tagName === 'INPUT' || 
            target.tagName === 'TEXTAREA' ||
            target.closest('.node-resize-handle') ||
            target.classList.contains('node-handle') ||
            target.closest('.nodrag')
        ) {
            return;
        }

        // TOOLBAR FIX: If using Pencil (Connect) or Box (Select), let the event bubble to Stage
        // Do NOT start node drag
        if (activeTool === 'pencil' || activeTool === 'box') {
            return;
        }

        e.stopPropagation();

        // --- SHIFT CLICK MULTI-SELECT ---
        if (e.shiftKey) {
            // Toggle selection state
            updateNode(node.id, { selected: !node.selected });
        } else {
            // Normal Click: If node is NOT already selected, select ONLY this node
            // If it IS selected, do nothing (allows dragging a group)
            if (!node.selected) {
                // Clear others and select this one
                const updates = nodes.map(n => ({
                    id: n.id,
                    data: { selected: n.id === node.id }
                }));
                updateNodes(updates);
            }
        }

        dragControls.start(e);
    };
  
  // Optimization: Track current visual position to avoid React re-renders during drag
  // We initialize with the prop value, but update it locally during drag.
  const visualPos = useRef({ x: node.x, y: node.y });
  
  // MotionValues for Manual Control (Fixes Zoom Drag Lag)
  const mvX = useMotionValue(node.x);
  const mvY = useMotionValue(node.y);

  // Sync visualPos when node prop updates (e.g. from undo/redo or initial load)
  useEffect(() => {
      if (!isDraggingLocal) {
          visualPos.current = { x: node.x, y: node.y };
          mvX.set(node.x);
          mvY.set(node.y);
      }
  }, [node.x, node.y, isDraggingLocal]);

  const handleDragEnd = () => {
      setIsDraggingLocal(false);
      const finalX = visualPos.current.x;
      const finalY = visualPos.current.y;
      
      if (node.selected) {
          const deltaX = finalX - node.x;
          const deltaY = finalY - node.y;
          // Use latest nodes from context
          const updates = nodes.filter(n => n.selected).map(n => ({
              id: n.id,
              data: {
                  x: n.id === node.id ? finalX : n.x + deltaX,
                  y: n.id === node.id ? finalY : n.y + deltaY
              }
          }));
          updateNodes(updates);
      } else {
          updateNode(node.id, { x: finalX, y: finalY });
      }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTarget = useRef<'img' | 'logo' | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isExpandModalOpen, setIsExpandModalOpen] = useState(false); // AI 扩展弹窗状态
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  
  const holoPlaceholderRef = useRef<HTMLDivElement>(null);
  const vinylRef = useRef<HTMLDivElement>(null); 
  const spinTweenRef = useRef<gsap.core.Tween | null>(null); 
  
  const [isUpdating, setIsUpdating] = useState(false);
  const updateTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isZZZ = config.theme === 'zzz';
  const isArknights = config.theme === 'arknights';
  const isIOS = config.theme === 'ios';
  const is1999 = config.theme === '1999';
  const isNintendo = config.theme === 'nintendo';
  const isLab = config.theme === 'lab';
  const isArchive = config.theme === 'blueprint';
  const isOctopath = config.theme === 'octopath';
  const isDeathStranding = config.theme === 'deathstranding';
  const isSplatoon = config.theme === 'splatoon';

  const isProjectorStyle = isLab || is1999 || isNintendo || isIOS || isZZZ || isArknights || isArchive || isOctopath || isDeathStranding || isSplatoon;

  // --- DERIVE CONNECTED ATTRIBUTES (For Root Node Display) ---
  const connectedAttributes = useMemo(() => {
      if (node.type !== 'root') return [];
      
      // Find cables where this node is the SOURCE (from) or TARGET (to)
      // Usually Root connects TO children
      const connectedIds = cables
          .filter(c => c.from === node.id || c.to === node.id)
          .map(c => c.from === node.id ? c.to : c.from);
      
      const atts = nodes
          .filter(n => connectedIds.includes(n.id) && n.type === 'normal') // Only show normal nodes as stats
          .map(n => ({
              text: n.text || '???',
              type: n.subtype || 'DATA',
              label: tags[n.subtype || 'DATA'] || n.subtype || 'DATA'
          }));
      
      return atts;
  }, [node.id, nodes, cables, tags]);

  // --- ATTRIBUTE PAGINATION (DYNAMIC CONTENT AWARE) ---
  const [attrPage, setAttrPage] = useState(0);
  
  useEffect(() => { setAttrPage(0); }, [node.id]);

  // Dynamic Pagination Logic
  const pagedAttributes = useMemo(() => {
      // 1. Define Capacity Per Page (Cost System)
      // Arknights: 2x2 grid = 4 slots. 
      // Normal Item = 1 slot.
      // Long Item (>12 chars) = 2 slots (Full Row).
      let maxCost = 6; // Default
      if (isArknights) maxCost = 4; // Restored to 4 (Fits 2x2 grid)
      if (isZZZ) maxCost = 4;
      if (isNintendo) maxCost = 2;
      if (isIOS) maxCost = 2;
      if (is1999) maxCost = 2;
      if (isArchive) maxCost = 1;
      if (isOctopath) maxCost = 5;
      
      const pages: any[][] = [];
      let currentPage: any[] = [];
      let currentCost = 0;
      
      connectedAttributes.forEach(attr => {
          let itemCost = 1;
          // Apply dynamic cost for grid-based layouts
          if (isArknights || isZZZ) {
             const len = attr.text.length;
             // STRICTER LOGIC:
             // > 40 chars: Cost 4 (Takes full page / 2 rows vertical height)
             // > 10 chars: Cost 2 (Takes full row width)
             // Else: Cost 1 (Standard cell)
             if (len > 40) itemCost = 4;
             else if (len > 10) itemCost = 2;
          }
          
          // If single item exceeds max cost, it takes a full page (or truncated)
          if (itemCost > maxCost) itemCost = maxCost;

          if (currentCost + itemCost > maxCost) {
              pages.push(currentPage);
              currentPage = [];
              currentCost = 0;
          }
          
          currentPage.push({ ...attr, _span: itemCost });
          currentCost += itemCost;
      });
      
      if (currentPage.length > 0) pages.push(currentPage);
      return pages.length > 0 ? pages : [[]];
  }, [connectedAttributes, isArknights, isZZZ, isNintendo, isIOS, is1999, isArchive, isOctopath]);

  const totalPages = pagedAttributes.length;
  const currentAttributes = pagedAttributes[attrPage] || [];

  const handleNextPage = (e: React.MouseEvent) => {
      e.stopPropagation();
      setAttrPage(p => (p + 1) % (totalPages || 1));
  };

  useEffect(() => {
    if (textAreaRef.current) {
        textAreaRef.current.style.height = 'auto';
        textAreaRef.current.style.height = textAreaRef.current.scrollHeight + 'px';
    }
  }, [node.text]);

  // --- GSAP ANIMATIONS ---
  // 全息投影呼吸动画 - 使用配置化参数
  useLayoutEffect(() => {
      if (!isProjectorStyle || node.type !== 'folder' || node.logo) return;
      const el = holoPlaceholderRef.current;
      if (!el) return;
      gsap.set(el, { 
          opacity: HOLOGRAM_ANIMATION.initialOpacity, 
          scale: HOLOGRAM_ANIMATION.initialScale 
      });
      const tl = gsap.timeline({ repeat: -1, yoyo: true });
      tl.to(el, { 
          opacity: 1, 
          scale: 1, 
          duration: HOLOGRAM_ANIMATION.breathe.duration, 
          ease: HOLOGRAM_ANIMATION.breathe.ease 
      });
      tl.to(el, { 
          opacity: 0.3, 
          duration: HOLOGRAM_ANIMATION.flicker.duration, 
          delay: Math.random() * 2 
      });
      tl.to(el, { 
          opacity: 1, 
          duration: HOLOGRAM_ANIMATION.flicker.duration 
      });
      return () => { tl.kill(); };
  }, [isProjectorStyle, node.logo, node.type]); 

  // --- 1999 VINYL DISC LOGIC ---
  const hasImage = !!node.img; // Check if image exists

  // 1. SETUP ANIMATION & INITIAL STATE
  // 黑胶唱片动画 - 使用配置化参数
  useLayoutEffect(() => {
      if (!is1999 || node.type !== 'root') return;
      const el = vinylRef.current;
      if (!el) return;

      const ctx = gsap.context(() => {
          // Initialize Spinner (Paused if no image)
          spinTweenRef.current = gsap.to(el, { 
              rotation: 360, 
              duration: VINYL_ANIMATION.spinDuration,
              repeat: -1, 
              ease: "none", 
              paused: true
          });

          // Always float gently (breathing effect) to show it's "alive" inside the sleeve
          gsap.to(el, { 
              y: VINYL_ANIMATION.float.y, 
              duration: VINYL_ANIMATION.float.duration, 
              repeat: -1, 
              yoyo: true, 
              ease: VINYL_ANIMATION.float.ease 
          });

          // Initial Position: Hidden (170px) vs Visible (0px)
          if (hasImage) {
              gsap.set(el, { x: 0 });
              spinTweenRef.current.play();
          } else {
              gsap.set(el, { x: 170 });
          }
      }, el);

      return () => ctx.revert();
  }, [is1999, node.type]);

  // 2. REACT TO IMAGE CHANGES
  // 黑胶唱片滑入滑出动画 - 使用配置化参数
  useEffect(() => {
      if (!is1999 || node.type !== 'root' || !vinylRef.current) return;

      const el = vinylRef.current;

      if (hasImage) {
          // SLIDE OUT ANIMATION (Premium Feel)
          gsap.to(el, { 
              x: 0,
              duration: VINYL_ANIMATION.slideOut.duration, 
              ease: VINYL_ANIMATION.slideOut.ease,
              overwrite: 'auto'
          });
          
          // SPIN UP (Inertia simulation)
          if (spinTweenRef.current) {
              spinTweenRef.current.play();
              gsap.fromTo(spinTweenRef.current, 
                  { timeScale: 0 }, 
                  { 
                      timeScale: 1, 
                      duration: VINYL_ANIMATION.spinUp.duration, 
                      ease: VINYL_ANIMATION.spinUp.ease 
                  }
              );
          }
      } else {
          // SLIDE IN ANIMATION
          gsap.to(el, { 
              x: 170,
              duration: VINYL_ANIMATION.slideIn.duration, 
              ease: VINYL_ANIMATION.slideIn.ease,
              overwrite: 'auto'
          });
          
          // SPIN DOWN
          if (spinTweenRef.current) {
              gsap.to(spinTweenRef.current, { 
                  timeScale: 0, 
                  duration: VINYL_ANIMATION.spinDown.duration, 
                  ease: VINYL_ANIMATION.spinDown.ease,
                  onComplete: () => spinTweenRef.current?.pause() 
              });
          }
      }
  }, [hasImage, is1999, node.type]);

  // 3. DRAG INTERACTION (Only if visible)
  // 拖拽时的刹车/恢复动画 - 使用配置化参数
  useEffect(() => {
      if (!spinTweenRef.current) return;
      
      if (isDragging) {
          gsap.to(spinTweenRef.current, { 
              timeScale: 0, 
              duration: VINYL_ANIMATION.brake.duration, 
              ease: VINYL_ANIMATION.brake.ease 
          });
      } else {
          if (hasImage) {
              spinTweenRef.current.play();
              gsap.to(spinTweenRef.current, { 
                  timeScale: 1, 
                  duration: VINYL_ANIMATION.resume.duration, 
                  ease: VINYL_ANIMATION.resume.ease 
              });
          }
      }
  }, [isDragging, hasImage]);


  const handleTextChange = (val: string) => {
      updateNode(node.id, { text: val });
      if (isLab && node.type === 'root') {
          setIsUpdating(true);
          if (updateTimeout.current) clearTimeout(updateTimeout.current);
          updateTimeout.current = setTimeout(() => setIsUpdating(false), 500);
      }
  };

  const triggerUpload = (field: 'img' | 'logo') => {
      uploadTarget.current = field;
      if (fileInputRef.current) {
          fileInputRef.current.value = ''; 
          fileInputRef.current.click();
      }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file && uploadTarget.current) {
          const reader = new FileReader();
          reader.onload = (ev) => {
              const result = ev.target?.result as string;
              if (result && uploadTarget.current) {
                updateNode(node.id, { [uploadTarget.current]: result });
              }
          };
          reader.readAsDataURL(file);
      }
  };

  const getTypeIcon = (subtype?: string) => {
      const s = subtype || 'DATA';
      const size = 12;
      switch(s) {
          case 'HAIR': return <Scissors size={size} />;
          case 'WEAPON': return <Sword size={size} />;
          case 'OUTFIT': return <Shirt size={size} />;
          case 'EYES': return <Eye size={size} />;
          case 'TRAIT': return <Tag size={size} />;
          case 'FACTION': return <Flag size={size} />;
          case 'PSYCH': return <Brain size={size} />;
          case 'EAR': return <Ear size={size} />;
          case 'DATA': return <Database size={size} />;
          default: return <Sparkles size={size} />;
      }
  };
  
  const getSubtypeLabel = (subtype?: string) => {
      if (!subtype) return 'DATA';
      return tags[subtype] || subtype; 
  };

  const getTypeColor = (subtype?: string) => {
      const s = subtype || 'DATA';
      switch(s) {
          case 'WEAPON': return '#FF3333'; // Red
          case 'TRAIT': return '#FF8800'; // Orange
          case 'FACTION': return '#8844FF'; // Purple
          case 'EYES': return '#00CCFF'; // Cyan
          case 'OUTFIT': return '#FF3399'; // Pink
          case 'PSYCH': return '#33CC33'; // Green
          case 'HAIR': return '#FFCC00'; // Yellow
          case 'DATA': return '#3366FF'; // Blue
          default: return '#999999';
      }
  };

  const handleAIExpand = async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (isAiLoading) return;
      // 打开 AI 扩展弹窗，而不是直接调用 AI
      setIsExpandModalOpen(true);
  };

  // 按标签扩展 - 使用现有逻辑
  const handleExpandByTag = async () => {
      setIsAiLoading(true);
      try {
          await expandNodeWithAI(node.id);
      } finally {
          if (isMountedRef.current) setIsAiLoading(false);
      }
  };

  // 按自定义 prompt 扩展
  const handleExpandByPrompt = async (customPrompt: string) => {
      setIsAiLoading(true);
      try {
          await expandNodeWithAI(node.id, customPrompt);
      } finally {
          if (isMountedRef.current) setIsAiLoading(false);
      }
  };

  // 折叠按钮渲染函数 - 各主题可复用
  const renderCollapseButton = (className: string) => {
      if (!config.enableCollapse) return null;
      return (
          <motion.div
              className={`${className} nodrag`}
              variants={collapseButtonVariants}
              initial="initial"
              whileHover="whileHover"
              whileTap="whileTap"
              onClick={(e) => {
                  e.stopPropagation();
                  updateNode(node.id, { collapsed: !node.collapsed });
              }}
              title={node.collapsed ? t('node_expand') : t('node_collapse')}
          >
              {node.collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
              {node.collapsed && connectedAttributes.length > 0 && (
                  <span className="collapse-count">{connectedAttributes.length}</span>
              )}
          </motion.div>
      );
  };

  const nodeStyle: React.CSSProperties = {
      width: `${layoutDims.w}px`,
      height: `${layoutDims.h}px`,
      minWidth: `${layoutDims.w}px`,
      minHeight: `${layoutDims.h}px`,
      top: 0,
      left: 0,
      position: 'absolute',
      margin: 0, 
  };

  const Handles = () => (
      <>
        <div className="node-handle input-handle" data-id={node.id} title="Input" />
        <div className="node-handle output-handle" data-id={node.id} title="Output" />
      </>
  );

  // --- IMAGE NODE (TRANSPARENT BOX + RESIZABLE) ---
  if (node.type === 'image') {
      const dragClass = isDraggingLocal ? 'dragging' : '';
      return (
        <motion.div 
            id={`n-${node.id}`} 
            className={`node image-node ${dragClass}`} 
            style={{ 
                ...nodeStyle, 
                x: mvX, 
                y: mvY,
                outline: node.selected ? '3px solid var(--ef-selection-border, #007AFF)' : 'none',
                outlineOffset: '2px',
                zIndex: node.selected ? 100 : nodeStyle.zIndex
            }} 
            data-id={node.id}
            initial={{ opacity: 0, scale: 0.9 }}
            drag
            dragListener={false} // Disable default drag listener
            dragControls={dragControls} // Use manual controls
            dragMomentum={false}
            onPointerDown={handlePointerDown} // Manual trigger
            onDragStart={() => {
                setIsDraggingLocal(true);
                visualPos.current = { x: node.x, y: node.y };
            }}
            onDragEnd={handleDragEnd}
            onDrag={(e, info) => {
                // Calculate new position locally with ZOOM CORRECTION
                visualPos.current.x += info.delta.x / zoom;
                visualPos.current.y += info.delta.y / zoom;
                
                // Force update MotionValues to override Framer's default unscaled delta
                mvX.set(visualPos.current.x);
                mvY.set(visualPos.current.y);

                // Update connected cables directly (bypass React state)
                if (onNodeDrag) {
                    onNodeDrag(node.id, visualPos.current.x, visualPos.current.y);
                }
            }}
            animate={{ 
                opacity: 1, 
                scale: isDraggingLocal ? 1.02 : 1
            }}
            transition={{ 
                scale: { type: 'spring', ...NODE_DRAG_ANIMATION.spring },
                opacity: { type: 'spring', ...NODE_DRAG_ANIMATION.spring }
            }}
        >
            <EditableImage 
                node={node} 
                className="rounded-lg overflow-hidden" 
                placeholder={<div style={{display:'flex', flexDirection:'column', alignItems:'center', color:'#666', opacity:0.5, gap:5}}><Upload size={24}/><span style={{fontSize:9}}>{t('node_upload_placeholder')}</span></div>}
             />
             {/* Resize Handle */}
             <div className="node-resize-handle" title="Resize">
                 <Scaling size={12} strokeWidth={3} />
             </div>
             <Handles />
        </motion.div>
      );
  }

  // --- NAS SERVER NODE (PROJECTOR STYLE) ---
  if (node.type === 'folder') {
     const holoScale = node.holoScale || 1.0;
     const wrapperClass = is1999 ? "r1999-projector" : isNintendo ? "fcom-projector" : isIOS ? "ios-projector" : isZZZ ? "zzz-projector" : isArknights ? "ak-projector" : isArchive ? "arc-projector" : isDeathStranding ? "ds-projector" : isSplatoon ? "splat-projector" : "lab-projector";
     
     let PlaceholderIcon = Aperture;
     if (is1999) PlaceholderIcon = Sparkles;
     if (isNintendo) PlaceholderIcon = Activity; 
     if (isIOS) PlaceholderIcon = Command;
     if (isZZZ) PlaceholderIcon = Disc;
     if (isArknights) PlaceholderIcon = Compass;
     if (isArchive) PlaceholderIcon = FileText;
     if (isOctopath) PlaceholderIcon = MapPin;
     if (isSplatoon) PlaceholderIcon = Zap;

     return (
        <motion.div 
            id={`n-${node.id}`} 
            className={`node folder ${isDraggingLocal ? 'is-dragging' : ''}`} 
            style={{ 
                ...nodeStyle,
                outline: node.selected ? '3px solid var(--ef-selection-border, #007AFF)' : 'none',
                outlineOffset: '2px',
                zIndex: node.selected ? 100 : nodeStyle.zIndex
            }} 
            data-id={node.id}
            initial={{ opacity: 0, scale: 0.9, x: node.x, y: node.y }}
            drag
            dragListener={false}
            dragControls={dragControls}
            dragMomentum={false}
            onPointerDown={handlePointerDown}
            onDragStart={() => {
                setIsDraggingLocal(true);
                visualPos.current = { x: node.x, y: node.y };
            }}
            onDragEnd={handleDragEnd}
            onDrag={(e, info) => {
                // Calculate new position locally
                visualPos.current.x += info.delta.x / zoom;
                visualPos.current.y += info.delta.y / zoom;
                
                // Update connected cables directly (bypass React state)
                if (onNodeDrag) {
                    onNodeDrag(node.id, visualPos.current.x, visualPos.current.y);
                }
            }}
            animate={{ 
                opacity: 1, 
                scale: isDraggingLocal ? NODE_DRAG_ANIMATION.dragScale : 1,
                x: isDraggingLocal ? undefined : node.x,
                y: isDraggingLocal ? undefined : node.y
            }}
            transition={{ 
                scale: { type: 'spring', ...NODE_DRAG_ANIMATION.spring },
                opacity: { type: 'spring', ...NODE_DRAG_ANIMATION.spring },
                x: { type: "tween", duration: 0 }, 
                y: { type: "tween", duration: 0 } 
            }}
        >
             <input type="file" ref={fileInputRef} style={{display:'none'}} accept="image/*" onChange={handleFileChange} />
             
             {isSplatoon ? (
                <div className="splat-folder-node">
                    {/* Pop-up Image Display (Only if logo exists) */}
                    {node.logo && (
                        <div className="splat-folder-popup">
                             <img src={node.logo} draggable={false} />
                             <div className="splat-popup-arrow"></div>
                        </div>
                    )}
                    
                    <div className="splat-folder-icon" onClick={() => triggerUpload('logo')}>
                        <PlaceholderIcon size={24} />
                    </div>
                    <input className="splat-folder-input" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder={t('ni_squid_beacon')} />
                </div>
             ) : isOctopath ? (
                <div className="octo-chest-node">
                    {/* Chest Lid / Top Decoration */}
                    <div className="octo-chest-lid">
                        <div className="octo-lid-deco"></div>
                        <div className="octo-lid-lock"></div>
                    </div>

                    {/* Content Area (Like open chest contents or pedestal) */}
                    <div className="octo-chest-body">
                        {/* Image/Hologram */}
                        <div className="octo-chest-content" onClick={() => triggerUpload('logo')}>
                             {node.logo ? (
                                <div className="octo-holo-wrapper">
                                    <img src={node.logo} draggable={false} className="octo-holo-img" />
                                    <div className="octo-holo-glimmer"></div>
                                </div>
                             ) : (
                                <div className="octo-chest-placeholder">
                                    <MapPin size={32} color="#c5a059" strokeWidth={1.5} />
                                </div>
                             )}
                        </div>

                        {/* Label Plate */}
                        <div className="octo-chest-plate">
                            <div className="octo-plate-screw l"></div>
                            <div className="octo-plate-screw r"></div>
                            <div className="octo-plate-label">{t('ni_chronicle')}</div>
                            <input 
                                className="octo-chest-input" 
                                value={node.text || ''} 
                                onChange={(e) => updateNode(node.id, { text: e.target.value })} 
                                placeholder="SERVER_NODE" 
                            />
                        </div>
                    </div>
                    
                    {/* Base */}
                    <div className="octo-chest-base"></div>
                </div>
             ) : isDeathStranding ? (
                <div className="ds-ar-node">
                    {/* Anchor Wrapper for Perfect Alignment */}
                    <div className="ds-ar-anchor">
                        {/* Concentric Rings Container */}
                        <div className="ds-rings-container">
                            <div className="ds-ring-outer"></div>
                            <div className="ds-ring-mid"></div>
                            <div className="ds-ring-inner"></div>
                            <div className="ds-ring-scanner"></div>
                        </div>

                        {/* Central Holographic Content */}
                        <div className="ds-ar-content" onClick={() => triggerUpload('logo')} style={{ transform: `scale(${holoScale})`}}>
                            {node.logo ? (
                                 <img src={node.logo} draggable={false} className="ds-holo-img-content" />
                            ) : (
                                <div className="ds-ar-placeholder">
                                    <Activity size={32} strokeWidth={1.5} />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Floating Label UI */}
                    <div className="ds-ar-ui">
                        <div className="ds-ar-header">
                            <span className="ds-ar-icon"><Box size={10} /></span>
                            <span className="ds-ar-title">{t('ni_cargo_mgt')}</span>
                        </div>
                        <input 
                            className="ds-ar-input" 
                            value={node.text || ''} 
                            onChange={(e) => updateNode(node.id, { text: e.target.value })} 
                            placeholder={t('ni_no_data')} 
                        />
                        <div className="ds-ar-slider" onMouseDown={(e) => e.stopPropagation()}>
                             <input type="range" className="nas-slider" min="0.5" max="1.5" step="0.1" value={holoScale} onChange={(e) => updateNode(node.id, { holoScale: parseFloat(e.target.value) })}/>
                        </div>
                    </div>
                </div>
             ) : isProjectorStyle ? (
                 <div className={`nas-projector-wrapper ${wrapperClass}`}>
                     <div className="nas-holo-cone">
                        <div className="nas-scanline-field"></div>
                        <div className="nas-holo-content" onClick={() => triggerUpload('logo')} style={{ transform: `scale(${holoScale})`}}>
                            {node.logo ? (
                                <GlitchHologram src={node.logo} />
                            ) : (
                                <div ref={holoPlaceholderRef} className="nas-placeholder-icon">
                                    <PlaceholderIcon size={32} strokeWidth={1.5} />
                                    <span>{isArknights ? t('ni_prts_link') : isZZZ ? t('no_signal') : isNintendo ? t('ni_insert_data') : isArchive ? t('ni_index') : t('node_upload_img')}</span>
                                </div>
                            )}
                        </div>
                     </div>
                     
                     <div className="nas-base-unit">
                         {isArknights && (
                             <div className="ak-compass-assembly">
                                 <div className="ak-ring-outer"></div>
                                 <div className="ak-ring-inner"></div>
                                 <div className="ak-core-gem"></div>
                             </div>
                         )}
                         {!isArknights && !isIOS && !isArchive && (
                             <div className="nas-lens-section">
                                 <div className="nas-lens-glass"><div className="nas-lens-reflection"></div></div>
                             </div>
                         )}
                         {isIOS && <div className="ios-mac-logo"><Command size={14} /></div>}
                         {isArchive && <div className="arc-label-block">{t('ni_ref')}</div>}
                         {isOctopath && <div className="octo-book-decoration"></div>}

                         <div className="nas-panel-main">
                             <div className="nas-label-top" style={{
                                 fontFamily: is1999 ? 'Cinzel, serif' : isNintendo ? 'var(--font-code)' : isArknights ? 'Rajdhani, sans-serif' : isOctopath ? 'Cinzel, serif' : 'inherit',
                                 color: is1999 ? '#8c7356' : isNintendo ? '#212121' : isArknights ? '#FFDE00' : isOctopath ? '#d4af37' : 'inherit'
                             }}>
                                 {is1999 ? 'ARCANUM EMITTER // MK-II' : 
                                  isNintendo ? 'F-COM DATA BUS // A-01' : 
                                  isZZZ ? 'HDD SYSTEM // PROXY' : 
                                  isArknights ? 'PRTS TERMINAL // V.9' : 
                                  isIOS ? 'Mac mini' :
                                  isArchive ? 'ARCHIVE INDEX // VOL.1' :
                                  isOctopath ? 'CHRONICLE TOME // VOL. I' :
                                  '((o)) HOLO_EMITTER // UNIT_09'}
                             </div>
                             
                             <div className="nas-lcd-housing">
                                 <div className="nas-lcd-screen">
                                     {!isIOS && !isArknights && !isArchive && !isOctopath && <div className="nas-lcd-pixel-grid"></div>}
                                     <input 
                                        className="nas-lcd-input" 
                                        value={node.text || ''} 
                                        onChange={(e) => updateNode(node.id, { text: e.target.value })} 
                                        placeholder={is1999 ? t('ni_archive_name') : t('ni_server_node')}
                                     />
                                 </div>
                             </div>

                             {!isIOS && !isArchive && !isOctopath && (
                                 <div className="nas-slider-track" onMouseDown={(e) => e.stopPropagation()}>
                                     <input type="range" className="nas-slider" min="0.5" max="1.5" step="0.1" value={holoScale} onChange={(e) => updateNode(node.id, { holoScale: parseFloat(e.target.value) })}/>
                                 </div>
                             )}
                         </div>

                         <div className="nas-lights-col">
                             <div className="nas-light red"></div>
                             <div className="nas-light green"></div>
                             {!isNintendo && !isIOS && !isArchive && !isOctopath && <div className="nas-light yellow"></div>}
                         </div>
                     </div>
                 </div>
             ) : (
                 <div className="generic-folder-node">
                      <div className="icon-area" onClick={() => triggerUpload('logo')}>{node.logo ? <img src={node.logo} draggable={false} style={{objectFit:'contain'}} /> : <FolderOpen size={24} />}</div>
                      <input className="folder-input" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} />
                 </div>
             )}
             <Handles />
        </motion.div>
     );
  }

  // --- ROOT NODE ---
  if (node.type === 'root') {
      const [dsPage, setDsPage] = useState<'profile' | 'tags'>('profile');

    return (
        <motion.div 
            id={`n-${node.id}`} 
            className={`node root ${isDraggingLocal ? 'is-dragging' : ''}`} 
            style={{ 
                ...nodeStyle, 
                x: mvX, 
                y: mvY,
                outline: node.selected ? '3px solid var(--ef-selection-border, #007AFF)' : 'none',
                outlineOffset: '2px',
                zIndex: node.selected ? 100 : nodeStyle.zIndex
            }} 
            data-id={node.id}
            initial={{ opacity: 0, scale: 0.9 }}
            drag
            dragListener={false}
            dragControls={dragControls}
            dragMomentum={false}
            onPointerDown={handlePointerDown}
            onDragStart={() => {
                setIsDraggingLocal(true);
                visualPos.current = { x: node.x, y: node.y };
            }}
            onDragEnd={handleDragEnd}
            onDrag={(e, info) => {
                // Calculate new position locally with ZOOM CORRECTION
                visualPos.current.x += info.delta.x / zoom;
                visualPos.current.y += info.delta.y / zoom;
                
                // Force update MotionValues to override Framer's default unscaled delta
                mvX.set(visualPos.current.x);
                mvY.set(visualPos.current.y);

                if (onNodeDrag) onNodeDrag(node.id, visualPos.current.x, visualPos.current.y);
            }}
            animate={{ 
                opacity: 1, 
                scale: isDraggingLocal ? NODE_DRAG_ANIMATION.dragScale : 1
            }}
            transition={{ 
                scale: { type: 'spring', ...NODE_DRAG_ANIMATION.spring },
                opacity: { type: 'spring', ...NODE_DRAG_ANIMATION.spring }
            }}
        >
            {activeTool === 'pencil' && (
                <div style={{ position: 'absolute', inset: 0, zIndex: 9999, cursor: 'crosshair', background: 'transparent' }} />
            )}
            {is1999 ? (
                <div className="r1999-vinyl-wrapper">
                    <div className="r1999-vinyl-disc" ref={vinylRef}>
                        <div className="grooves"></div>
                        <div className="r1999-orbit-dot gold"></div>
                        <div className="r1999-orbit-dot red"></div>
                        <div className="r1999-orbit-dot orange"></div> 
                        <div className="label"><Star size={16} color="#D4AF37" /></div>
                    </div>
                    <div className="r1999-vinyl-sleeve">
                        <div className="cover-art">
                            <EditableImage 
                                node={node} 
                                className="img-content"
                                placeholder={<Disc size={40} style={{opacity:0.2, color:'#fff'}} />}
                            />
                            <div className="cover-overlay" style={{pointerEvents:'none'}}></div>
                        </div>
                        <div className="sleeve-info">
                            <div className="meta-tag">{t('ni_medium_rare')}</div>
                            <input className="sleeve-title" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder="Arcanist" />
                            <div className="divider-gold"></div>
                            <div className="stats-row">
                                {connectedAttributes.length > 0 ? (
                                    <>
                                        <div style={{maxWidth:'50%'}}>{currentAttributes[0]?.label}: {currentAttributes[0]?.text}</div>
                                        <div style={{maxWidth:'50%'}}>{currentAttributes[1]?.label}: {currentAttributes[1]?.text}</div>
                                        {totalPages > 1 && <div onClick={handleNextPage} style={{cursor:'pointer', marginLeft:'auto'}}><ArrowRight size={12}/></div>}
                                    </>
                                ) : (
                                    <><div>AFFLATUS: STAR</div><div>DMG: MENTAL</div></>
                                )}
                                {renderCollapseButton('r1999-collapse-btn')}
                            </div>
                        </div>
                        <div className="metal-corner"></div>
                    </div>
                </div>
            ) : isNintendo ? (
                <div className="fcom-terminal-card">
                    <div className="fcom-terminal-screen-bezel">
                        <div className="fcom-screen-glass">
                            <EditableImage 
                                node={node}
                                className="fcom-screen-img"
                                placeholder={
                                    <div className="fcom-screen-placeholder">
                                        <Cpu size={32} />
                                        <span>{t('nin_ready')}</span>
                                    </div>
                                }
                            />
                            <div className="fcom-screen-glare"></div>
                            <div className="fcom-screen-scanlines"></div>
                        </div>
                    </div>
                    <div className="fcom-control-deck">
                        <div className="fcom-deck-label-row">
                            <span className="fcom-model-no">{t('nin_model')}</span>
                            <div className="fcom-power-led on"></div>
                        </div>
                        <input className="fcom-name-input" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder={t('ni_code_name')} />
                        <div className="fcom-deco-stripes"></div>
                        <div className="fcom-stats-module">
                            {connectedAttributes.length > 0 ? (
                                <>
                                    {currentAttributes.map((attr, idx) => (
                                        <div key={idx} className="fcom-stat-row">
                                            <span className="label">{attr.text}</span>
                                            <div className="bar-track"><div className="bar-fill" style={{width:'85%', background: idx===0?'#D32F2F':'#D4AF37'}}></div></div>
                                        </div>
                                    ))}
                                    {totalPages > 1 && <div onClick={handleNextPage} style={{position:'absolute', right:5, bottom:5, cursor:'pointer'}}><ArrowRight size={10}/></div>}
                                </>
                            ) : (
                                <>
                                    <div className="fcom-stat-row"><span className="label">{t('ni_sync')}</span><div className="bar-track"><div className="bar-fill" style={{width:'85%', background:'#D32F2F'}}></div></div></div>
                                    <div className="fcom-stat-row"><span className="label">{t('ni_mem')}</span><div className="bar-track"><div className="bar-fill" style={{width:'45%', background:'#D4AF37'}}></div></div></div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            ) : isIOS ? (
                <div className="ios-contact-card"><div className="ios-status-bar"><span style={{fontWeight:600}}>9:41</span><div className="ios-dynamic-island"></div><div style={{display:'flex', gap:4}}><Signal size={12} fill="currentColor" /><Wifi size={12} /><Battery size={12} fill="currentColor" style={{transform:'rotate(90deg)'}} /></div></div><div className="ios-card-content"><div className="ios-avatar-container">
                    <EditableImage 
                        node={node}
                        className="ios-avatar-img"
                        placeholder={<div className="ios-avatar-placeholder"><Camera size={24} color="#C7C7CC" /></div>}
                    />
                    <div className="ios-edit-btn"><Camera size={14} /></div></div>
                    <div className="ios-info-stack">
                        <div className="ios-name-group">
                            <input className="ios-name-input" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder={t('ni_archive_name')} />
                            <div className="ios-subtitle">
                                {connectedAttributes.length > 0 ? (
                                    <span onClick={totalPages > 1 ? handleNextPage : undefined} style={{cursor: totalPages>1?'pointer':'default', display:'flex', alignItems:'center', gap:4}}>
                                        {currentAttributes[0].text} {currentAttributes[1] ? `• ${currentAttributes[1].text}` : ''}
                                        {totalPages > 1 && <ArrowRight size={10} />}
                                    </span>
                                ) : t('ni_icloud')}
                            </div>
                        </div>
                        {renderCollapseButton('ios-collapse-btn')}
                    </div>
                </div></div>
            ) : isArknights ? (
                <div className="ak-root-card" style={{position:'relative', overflow:'hidden'}}>
                    {/* Background Texture - Hexagons or Tactical Grid */}
                    <div style={{
                        position: 'absolute', inset: 0, zIndex: 0,
                        backgroundImage: 'radial-gradient(circle, #e0e0e0 1px, transparent 1px)',
                        backgroundSize: '20px 20px',
                        opacity: 0.5
                    }} />
                    
                    {/* Top Bar */}
                    <div className="ak-top-bar" style={{zIndex:2, position:'relative'}}>
                        <div style={{display:'flex', alignItems:'center', gap:10}}>
                            <span style={{fontWeight:900, fontSize:'14px', letterSpacing:1}}>{t('ak_operator')}</span>
                            <div style={{width:20, height:4, background:'var(--ak-yellow)'}}></div>
                        </div>
                        
                        {/* HEADER PAGINATION */}
                        <div style={{marginLeft:'auto', display:'flex', alignItems:'center', gap:15}}>
                            {/* Pagination Controls */}
                            <div onClick={totalPages > 1 ? handleNextPage : undefined} style={{
                                cursor: totalPages > 1 ? 'pointer' : 'default', display: 'flex', alignItems: 'center', gap: 6,
                                color: totalPages > 1 ? 'var(--ak-yellow)' : '#666', 
                                fontSize: 10, fontWeight: 700, transition: '0.2s',
                                userSelect: 'none'
                            }}>
                                <span style={{opacity: 0.7}}>{t('ni_page')}</span>
                                <span style={{background: totalPages > 1 ? 'var(--ak-yellow)' : '#333', color:'#000', padding:'0 4px', borderRadius:2}}>
                                    {attrPage + 1}
                                </span>
                                <span style={{opacity: 0.5}}>/</span>
                                <span style={{opacity: 0.7}}>{totalPages || 1}</span>
                                {totalPages > 1 && <ArrowRight size={12} />}
                            </div>
                            
                            <span style={{fontSize:'10px', opacity:0.5, fontFamily:'var(--font-code)', borderLeft:'1px solid #444', paddingLeft:15}}>
                                {t('ni_rhodes')}
                            </span>
                        </div>
                    </div>

                    <div className="ak-card-body" style={{zIndex:1, position:'relative', background:'transparent'}}>
                        {/* LEFT: AVATAR SECTION */}
                        <div className="ak-avatar-section" style={{
                            width: 300, // Matched CSS width
                            borderRight: 'none',
                            background: '#dcdcdc',
                            position: 'relative',
                            display: 'flex', alignItems: 'center', justifyContent: 'center' // Center image
                        }}>
                             <div style={{width:'100%', height:'100%', position:'absolute', inset:0}}>
                                <EditableImage 
                                    node={node}
                                    placeholder={<div className="ak-avatar-placeholder"><ScanBarcode size={32} style={{opacity:0.3}}/><span>{t('no_signal')}</span></div>}
                                />
                             </div>
                            {/* Tactical Overlays on Image - Pointer Events None to allow click through */}
                            <div style={{position:'absolute', top:0, left:0, padding:8, zIndex:5, pointerEvents:'none'}}>
                                <div style={{width:8, height:8, background:'var(--ak-yellow)'}}></div>
                            </div>
                            <div style={{position:'absolute', bottom:20, right:0, background:'#000', color:'#FFF', padding:'2px 8px', fontSize:10, fontFamily:'var(--font-code)', fontWeight:700, pointerEvents:'none'}}>
                                NO.{node.id.toString().slice(-3)}
                            </div>
                            {/* Yellow Strip Separator */}
                            <div style={{
                                position:'absolute', top:0, right:0, bottom:0, width:6, 
                                background:'var(--ak-yellow)', zIndex:10,
                                boxShadow: '-2px 0 10px rgba(0,0,0,0.1)',
                                pointerEvents:'none'
                            }}>
                                <div style={{width:'100%', height:40, background:'#000', marginTop:20}}></div>
                                <div style={{width:'100%', height:10, background:'#000', marginTop:10}}></div>
                            </div>
                        </div>

                        {/* RIGHT: DATA SECTION */}
                        <div className="ak-data-section" style={{padding: '15px 25px 25px 25px', display:'flex', flexDirection:'column', position:'relative'}}>
                            
                            {/* HEADER: NAME & CODE */}
                            <div className="ak-name-box" style={{marginBottom: 15, borderBottom:'2px solid #000', paddingBottom:5}}>
                                <div style={{display:'flex', alignItems:'baseline', justifyContent:'space-between'}}>
                                    <div style={{fontSize:10, fontWeight:900, color:'#000', background:'var(--ak-yellow)', padding:'2px 6px', display:'inline-block', marginBottom:4}}>
                                        {t('ni_code_name')}
                                    </div>
                                    <div style={{fontSize:24, fontFamily:'var(--font-code)', color:'#e0e0e0', fontWeight:900, pointerEvents:'none'}}>
                                        #{node.id.toString().slice(-3)}
                                    </div>
                                </div>
                                <input 
                                    className="ak-name-input" 
                                    value={node.text || ''} 
                                    onChange={(e) => updateNode(node.id, { text: e.target.value })} 
                                    placeholder={t('ak_operator')} 
                                    style={{
                                        border:'none', background:'transparent', padding:0, margin:0,
                                        fontSize: 48, lineHeight: 0.9, color: '#111', fontWeight: 900,
                                        fontFamily: 'var(--font-ui)', textTransform: 'uppercase', width:'100%'
                                    }}
                                />
                                <div style={{fontSize:12, color:'#888', fontWeight:700, letterSpacing:2, marginTop:4}}>
                                    {t('ni_personal_archive')}
                                </div>
                            </div>
                            
                            {/* BODY: ATTRIBUTES GRID */}
                            <div className="ak-attributes-grid" style={{
                                display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 15px',
                                flex: 1, alignContent: 'start' 
                            }}>
                                {connectedAttributes.length > 0 ? (
                                    <>
                                        {currentAttributes.map((attr, i) => (
                                            <div key={i} className="ak-attr-cell" style={{
                                                background: '#fff', padding: '4px 8px', 
                                                borderLeft: '3px solid #ccc',
                                                display: 'flex', flexDirection: 'column',
                                                maxHeight: 60, overflow: 'hidden', // LIMIT HEIGHT
                                                gridColumn: attr._span === 2 || attr._span === 4 ? 'span 2' : 'span 1'
                                            }}>
                                                <span style={{fontSize:9, color:'#888', fontWeight:700, textTransform:'uppercase', letterSpacing:1}}>{attr.label}</span>
                                                <span style={{fontSize:15, color:'#000', fontWeight:800, fontFamily:'var(--font-ui)', lineHeight:1.2}}>{attr.text}</span>
                                            </div>
                                        ))}
                                    </>
                                ) : (
                                    <>
                                        {/* Empty State Placeholders */}
                                        <div style={{
                                            gridColumn: 'span 2', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            height: 100, border: '2px dashed #ccc', borderRadius: 4, color: '#999',
                                            fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-code)', flexDirection: 'column', gap: 5
                                        }}>
                                            <Database size={24} style={{opacity: 0.5}} />
                                            <span>{t('ni_no_data_connected')}</span>
                                        </div>
                                    </>
                                )}
                            </div>
                            
                            {/* FOOTER: PAGINATION & DECO - REMOVED (Moved to Top) */}
                        </div>
                    </div>
                    
                    <div className="ak-bottom-strip" style={{zIndex:2, position:'relative'}}>
                        <div className="ak-status-tag" style={{background:'var(--ak-yellow)', color:'#000', fontWeight:800}}>{t('ak_status')}</div>
                        <div style={{flex:1, background: 'repeating-linear-gradient(90deg, #333, #333 1px, transparent 1px, transparent 3px)', height:'100%', opacity:0.1}}></div>
                        {renderCollapseButton('ak-collapse-btn')}
                        <div className="ak-id-tag" style={{background:'#000', color:'#fff'}}>ID: {Date.now().toString().slice(-8)}</div>
                    </div>
                </div>
            ) : isZZZ ? (
                <div className="zzz-card-layout" style={{ 
                    display: 'flex', width: '100%', height: '100%', 
                    background: '#FFFFFF', /* White Background */
                    position: 'relative', overflow: 'hidden', 
                    borderRadius: 24, /* Large Rounded Corners */
                    border: '2px solid #000',
                    boxShadow: '6px 6px 0 rgba(0,0,0,0.1)' 
                }}>
                    {/* Background Deco: Subtle Grid */}
                    <div style={{
                        position: 'absolute', inset: 0,
                        backgroundImage: 'radial-gradient(#E0E0E0 1px, transparent 1px)',
                        backgroundSize: '12px 12px',
                        zIndex: 0,
                        pointerEvents: 'none'
                    }}/>
                    
                    {/* Background Deco: Circle */}
                    <div style={{
                        position: 'absolute', right: -60, top: -60,
                        width: 240, height: 240,
                        background: '#F7F7F7',
                        borderRadius: '50%',
                        zIndex: 0,
                        border: '1px solid #EEE'
                    }}/>

                    {/* Left: Image Area (42%) - Floating & Rounded */}
                    <div className="zzz-img-container" style={{ 
                        width: '42%', height: 'calc(100% - 24px)', 
                        margin: '12px 0 12px 12px',
                        position: 'relative', 
                        borderRadius: 18, /* Rounded Avatar */
                        border: '2px solid #000', 
                        background: '#F0F0F0', 
                        overflow: 'hidden',
                        zIndex: 1
                    }}>
                        <div className="zzz-img-area" style={{ width: '100%', height: '100%', position: 'relative' }}>
                            <EditableImage 
                                node={node}
                                forceGrayscale={false}
                                placeholder={
                                    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection:'column', alignItems: 'center', justifyContent: 'center', background: '#F5F5F5', color: '#999' }}>
                                        <div style={{ fontSize: 40, fontWeight: 900, fontFamily: 'var(--font-ui)', opacity: 0.2 }}>{t('ni_image')}</div>
                                    </div>
                                }
                            />
                            {/* Image Overlays */}
                            <div style={{ 
                                position: 'absolute', top: 12, left: 12, zIndex: 5, 
                                background: 'var(--ef-accent-primary)', color: '#000',
                                padding: '2px 8px', borderRadius: 6, border: '1px solid #000',
                                fontFamily: 'var(--font-code)', fontSize: 10, fontWeight: 800
                            }}>
                                {t('ni_agent')}
                            </div>
                        </div>
                    </div>

                    {/* Right: Content Area */}
                    <div className="zzz-content-area" style={{ 
                        flex: 1, display: 'flex', flexDirection: 'column', 
                        background: 'transparent', padding: '20px 25px',
                        position: 'relative', zIndex: 1 
                    }}>
                        
                        {/* Header */}
                        <div style={{ marginBottom: 15 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#000' }}></div>
                                <div style={{ fontFamily: 'var(--font-code)', fontSize: 10, color: '#666', fontWeight: 700, letterSpacing: 1 }}>
                                    {t('ni_archive_label')} // ARCHIVE
                                </div>
                            </div>
                            <input 
                                className="zzz-title-input" 
                                value={node.text || ''} 
                                onChange={(e) => updateNode(node.id, { text: e.target.value })} 
                                placeholder={t('ni_archive_name')} 
                                style={{ 
                                    width: '100%', background: 'transparent', border: 'none', outline: 'none', 
                                    fontFamily: 'var(--font-ui)', fontWeight: 900, fontSize: 44, color: '#000', 
                                    textTransform: 'uppercase', lineHeight: 0.9, letterSpacing: -1.5,
                                    filter: 'drop-shadow(2px 2px 0 rgba(0,0,0,0.1))'
                                }} 
                            />
                        </div>

                        {/* Attributes Grid */}
                        <div className="zzz-info-grid" style={{ 
                            display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10,
                            background: '#FFF', padding: 12, borderRadius: 16,
                            border: '2px solid #EEE',
                            boxShadow: '0 4px 10px rgba(0,0,0,0.03)'
                        }}>
                            {connectedAttributes.length > 0 ? (
                                <>
                                    {currentAttributes.map((attr, i) => (
                                        <div key={i} style={{ display: 'flex', flexDirection: 'column' }}>
                                            <div style={{ color: '#999', fontFamily: 'var(--font-code)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>
                                                {attr.label}
                                            </div>
                                            <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 800, fontSize: 15, color: '#000' }}>
                                                {attr.text}
                                            </div>
                                        </div>
                                    ))}
                                    {totalPages > 1 && (
                                        <div onClick={handleNextPage} style={{
                                            position:'absolute', right: 25, bottom: 25, cursor:'pointer', 
                                            width: 32, height: 32, display:'flex', alignItems:'center', justifyContent:'center',
                                            background:'#000', borderRadius:'50%', zIndex:10,
                                            boxShadow: '0 4px 10px rgba(0,0,0,0.2)'
                                        }}>
                                            <ArrowRight size={16} color="#FFF" strokeWidth={3} />
                                        </div>
                                    )}
                                </>
                            ) : (
                                <>
                                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                                        <div style={{ color: '#999', fontFamily: 'var(--font-code)', fontSize: 9, fontWeight: 700 }}>{t('ni_rank')}</div>
                                        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 800, fontSize: 15, color: '#000' }}>{t('ni_s_class')}</div>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                                        <div style={{ color: '#999', fontFamily: 'var(--font-code)', fontSize: 9, fontWeight: 700 }}>{t('ni_attr')}</div>
                                        <div style={{ fontFamily: 'var(--font-ui)', fontWeight: 800, fontSize: 15, color: '#000' }}>{t('ni_ether')}</div>
                                    </div>
                                </>
                            )}
                        </div>
                        
                        {/* Footer */}
                        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
                             <div style={{ height: 4, width: 40, background: '#000', borderRadius: 2 }}></div>
                             <div style={{ height: 4, width: 10, background: '#DDD', borderRadius: 2 }}></div>
                             {renderCollapseButton('zzz-collapse-btn')}
                             <div style={{ marginLeft: 'auto', fontFamily: 'var(--font-code)', fontSize: 10, fontWeight: 800, color: '#000', opacity: 0.3 }}>
                                 {t('ni_new_eridu')}
                             </div>
                        </div>
                    </div>
                </div>
            ) : isOctopath ? (
            <div className="octo-root-card">
                <div className="octo-card-frame">
                    <div className="octo-card-header">
                        <div className="octo-header-icon"><Star size={16} color="#d4af37"/></div>
                        <input className="octo-header-title" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder={t('ni_archive_name')} />
                        <div className="octo-header-job">
                            <span>{t('oct_job')}:</span>
                            <strong>{t('ni_traveler')}</strong>
                        </div>
                    </div>
                    <div className="octo-card-body">
                        <div className="octo-portrait-frame">
                            <EditableImage 
                                node={node}
                                className="octo-portrait-img"
                                placeholder={<div className="octo-portrait-placeholder"><Camera size={32} opacity={0.5} color="#8c7356"/></div>}
                            />
                            <div className="octo-frame-deco tl"></div>
                            <div className="octo-frame-deco tr"></div>
                            <div className="octo-frame-deco bl"></div>
                            <div className="octo-frame-deco br"></div>
                        </div>
                        <div className="octo-stats-panel">
                            <div className="octo-stat-header">{t('oct_path')}</div>
                            {connectedAttributes.length > 0 ? (
                                <div className="octo-skills-list">
                                    {currentAttributes.map((attr, i) => (
                                        <div key={i} className="octo-skill-row">
                                            <div className="skill-icon"></div>
                                            <span className="skill-name">{attr.text}</span>
                                            <span className="skill-cost">{Math.floor(Math.random()*20)+5} SP</span>
                                        </div>
                                    ))}
                                    {totalPages > 1 && <div onClick={handleNextPage} className="octo-next-page">▼</div>}
                                </div>
                            ) : (
                                <div className="octo-empty-state">
                                    {t('ni_no_skills')}
                                </div>
                            )}
                        </div>
                    </div>
                    {/* 折叠按钮 - 整合到卡片底部 */}
                    <div className="octo-card-footer">
                        <div className="octo-footer-deco"></div>
                        {renderCollapseButton('octo-collapse-btn')}
                        <div className="octo-footer-deco"></div>
                    </div>
                </div>
            </div>
        ) : isDeathStranding ? (
            <div className="ds-root-card">
                <div className="ds-hazard-strip"></div>
                <div className="ds-card-header">
                    <div className="ds-header-logo">{t('ni_bridges')}</div>
                    <div className="ds-header-id">ID: {node.id.toString().padStart(6, '0')}</div>
                </div>
                
                {dsPage === 'profile' ? (
                    /* PAGE 1: PROFILE */
                    <div className="ds-card-body">
                        <div className="ds-holo-frame">
                            <EditableImage 
                                node={node}
                                className="ds-holo-img"
                                placeholder={<div style={{width:'100%', height:'100%', display:'flex', alignItems:'center', justifyContent:'center'}}><Activity size={48} color="#00A6D6" opacity={0.5} /></div>}
                            />
                            <div className="ds-scanner-overlay"></div>
                            
                            {/* Page Toggle Button (Overlay) */}
                            <div className="ds-page-toggle" onClick={(e) => { e.stopPropagation(); setDsPage('tags'); }}>
                                <ArrowRight size={14} />
                            </div>
                        </div>
                        <div className="ds-stats-grid">
                            <div className="ds-stat-cell">
                                <span className="ds-stat-label">{t('ni_status')}</span>
                                <span className="ds-stat-val" style={{color: '#00A6D6'}}>{t('ni_active')}</span>
                            </div>
                            <div className="ds-stat-cell">
                                <span className="ds-stat-label">{t('ni_chiral_density')}</span>
                                <span className="ds-stat-val" style={{color: '#E2C248'}}>{t('ni_high')}</span>
                            </div>
                        </div>
                        <input className="ds-input-title" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder={t('ni_subject')} />
                    </div>
                ) : (
                    /* PAGE 2: TAGS / DATA */
                    <div className="ds-card-body ds-page-tags">
                        <div className="ds-tags-header">
                            <span>{t('ni_data_log')}</span>
                            <div className="ds-page-back" onClick={(e) => { e.stopPropagation(); setDsPage('profile'); }}>
                                <ArrowRight size={14} style={{transform: 'rotate(180deg)'}} />
                            </div>
                        </div>
                        
                        <div className="ds-tags-list">
                            {connectedAttributes.length > 0 ? (
                                <div style={{display:'flex', flexDirection:'column', gap:6}}>
                                    {currentAttributes.map((attr, i) => (
                                        <div key={i} className="ds-tag-row">
                                            <span className="ds-tag-label">{attr.label}</span>
                                            <div className="ds-tag-line"></div>
                                            <span className="ds-tag-val">{attr.text}</span>
                                        </div>
                                    ))}
                                    {/* Show remaining attributes if pagination in hook handles it, 
                                        but here we just show what's available. 
                                        If there are more pages of attributes, we can use the existing handleNextPage 
                                    */}
                                    {totalPages > 1 && (
                                        <div className="ds-tags-pagination" onClick={handleNextPage}>
                                            <span>{t('ni_next_page')} ({attrPage + 1}/{totalPages})</span>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="ds-no-data">
                                    <Activity size={24} />
                                    <span>{t('ni_no_cargo')}</span>
                                </div>
                            )}
                        </div>

                        <div className="ds-barcode-large"></div>
                    </div>
                )}

                {/* 折叠按钮 - 整合到卡片底部 */}
                <div className="ds-card-footer">
                    {renderCollapseButton('ds-collapse-btn')}
                </div>
                <div className="ds-hazard-strip" style={{marginTop:'auto'}}></div>
            </div>
        ) : isSplatoon ? (
            <div className="splat-root-card">
                <div className="splat-header">
                    <div className="splat-brand">{t('ni_turf_war')}</div>
                    <div className="splat-id">ID: {node.id.toString().padStart(4, '0')}</div>
                </div>
                <div className="splat-body">
                    <div className="splat-img-frame">
                        <EditableImage 
                            node={node}
                            placeholder={<div style={{width:'100%', height:'100%', display:'flex', alignItems:'center', justifyContent:'center', background:'#111'}}><Zap size={48} color="#F600A6"/></div>}
                        />
                    </div>
                    <div className="splat-info">
                        <input className="splat-name-input" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder={t('ni_archive_name')} />
                        <div className="splat-stats">
                            {connectedAttributes.length > 0 ? (
                                <>
                                    {currentAttributes.map((attr, i) => (
                                        <div key={i} className="splat-stat-pill" style={{background: i % 2 === 0 ? '#44F918' : '#F600A6', color: i % 2 === 0 ? '#000' : '#FFF'}}>
                                            <span className="splat-stat-label">{attr.label}</span>
                                            <span className="splat-stat-value">{attr.text}</span>
                                        </div>
                                    ))}
                                    {totalPages > 1 && (
                                        <div className="splat-stat-pill splat-more-btn" onClick={handleNextPage}>
                                            {`${t('ni_page')} ${attrPage + 1}/${totalPages} >>`}
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="splat-stat-pill" style={{background:'#666', color:'#FFF'}}>
                                    <span className="splat-stat-value" style={{textAlign:'center'}}>{t('ni_no_gear')}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
                <div className="splat-footer">
                    {t('ni_ink_world')}
                    {renderCollapseButton('splat-collapse-btn')}
                </div>
            </div>
        ) : isArchive ? (
                <div className="arc-root-card">
                    <div className="arc-header-marquee"><div className="arc-marquee-content"></div></div>
                    <div className="arc-main-title-block">
                        <div className="arc-label-tiny">{t('ni_subject')}:</div>
                        <input className="arc-title-input" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder={t('ni_top_secret')} />
                    </div>
                    <div className="arc-grid-body">
                        <div className="arc-col-left">
                            <div className="arc-tag-black" style={{marginBottom:10}}>{t('ni_case_file')}</div>
                            <div className="arc-big-index">{node.id.toString().slice(-3)}</div>
                        </div>
                        <div className="arc-col-right">
                            <EditableImage 
                                node={node}
                                className="arc-img-cover"
                                placeholder={
                                    <div className="arc-img-placeholder">
                                        <FileText size={48} opacity={0.2} />
                                        <span style={{marginTop:10, fontSize:10, fontWeight:700, letterSpacing:1}}>{t('ni_attachment_missing')}</span>
                                    </div>
                                }
                            />
                        </div>
                    </div>
                    <div className="arc-footer">
                        {connectedAttributes.length > 0 ? (
                            <>
                                <div className="arc-meta-item"><span>{t('ni_ref')}:</span><strong>{currentAttributes[0].text}</strong></div>
                                {totalPages > 1 && <div onClick={handleNextPage} style={{cursor:'pointer', marginLeft:'auto'}}><ArrowRight size={12}/></div>}
                            </>
                        ) : (
                            <div className="arc-meta-item"><span>{t('ni_status')}:</span><strong>{t('ni_pending_review')}</strong></div>
                        )}
                        <div className="arc-tag-black" style={{border:'none', background:'#FF3333', color:'#FFF'}}>{t('ni_top_secret')}</div>
                    </div>
                </div>
            ) : (
                <><div className="tape-screw tl"></div><div className="tape-screw bl"></div><div className="tape-screw br"></div><div className="tape-screw tr"></div>
                <div className="lab-cover-section">
                    <EditableImage 
                        node={node}
                        placeholder={<div className="lab-cover-placeholder"><Upload size={32} /><span style={{fontSize:'10px', fontWeight:800, letterSpacing:'1px'}}>{t('node_upload_cover')}</span></div>}
                    />
                </div>
                <div className="lab-info-section"><div className="lab-orange-header"><span>{t('lab_side_a')}</span></div><div className="lab-info-body"><div className="lab-sub-title">{t('rank_subject')}</div><input className="lab-main-title-input" value={node.text || ''} onChange={(e) => handleTextChange(e.target.value)} placeholder={t('node_blank_tape')} /><div className="lab-thick-line"></div>
                
                {/* NEW: Expanded Multi-line Tags Container */}
                <div className="lab-tags-container">
                    {connectedAttributes.length > 0 ? (
                        <>
                            {currentAttributes.map((attr, i) => (
                                <div key={i} className="lab-tag-pill" title={attr.label}>
                                    <span style={{opacity:0.6, marginRight:4, fontWeight:900}}>{attr.label}:</span>
                                    {attr.text}
                                </div>
                            ))}
                            {totalPages > 1 && (
                                <div className="lab-tag-pill" onClick={handleNextPage} style={{cursor:'pointer', padding:'2px 6px', background:'#ff6600', color:'#fff', border:'none'}}>
                                    <ArrowRight size={12} />
                                </div>
                            )}
                        </>
                    ) : (
                        <>
                            <div className="lab-tag-pill">{t('lab_rec_mode')}</div>
                            <div className="lab-tag-pill">NR: DOLBY_C</div>
                            <div className="lab-tag-pill" style={{opacity:0.5}}>{t('lab_no_data')}</div>
                        </>
                    )}
                </div>
                
                <div className="lab-mech-row">
                    <div className="lab-mech-capsule">
                        <div className="lab-mech-window-glass"></div>
                        <div className={`lab-reel-cross left ${isUpdating ? 'spinning-fast' : 'spinning'}`}></div>
                        <div className={`lab-reel-cross right ${isUpdating ? 'spinning-fast' : 'spinning'}`}></div>
                    </div>
                    {/* Moved Serial Number Here */}
                    <div className="lab-footer-data">
                         <div className="lab-serial-number">NR. 001-A</div>
                         <div className="lab-time-text">60<span>MIN</span></div>
                    </div>
                    {/* 折叠按钮 - 整合到 Lab 主题卡片内 */}
                    {config.enableCollapse && (
                        <motion.div
                            className="lab-collapse-btn nodrag"
                            variants={collapseButtonVariants}
                            initial="initial"
                            whileHover="whileHover"
                            whileTap="whileTap"
                            onClick={(e) => {
                                e.stopPropagation();
                                updateNode(node.id, { collapsed: !node.collapsed });
                            }}
                            title={node.collapsed ? t('node_expand') : t('node_collapse')}
                        >
                            {node.collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                            {node.collapsed && connectedAttributes.length > 0 && (
                                <span className="lab-collapse-count">{connectedAttributes.length}</span>
                            )}
                        </motion.div>
                    )}
                </div></div></div></>
            )}
            
            <Handles />
        </motion.div>
      );
  }

  // --- NORMAL NODE ---
  const typeClass = node.subtype ? `type-${node.subtype}` : 'type-DATA';
  const displayClass = node.mini ? 'micro-tape' : '';

  return (
    <>
    <motion.div 
        id={`n-${node.id}`} 
        className={`node normal ${displayClass} ${typeClass} ${isDraggingLocal ? 'is-dragging' : ''}`} 
        style={{ 
            ...nodeStyle, 
            x: mvX, 
            y: mvY,
            outline: node.selected ? '3px solid var(--ef-selection-border, #007AFF)' : 'none',
            outlineOffset: '2px',
            zIndex: node.selected ? 100 : nodeStyle.zIndex
        }} 
        data-id={node.id}
        initial={{ opacity: 0, scale: 0.9 }}
        drag
        dragListener={false} // Disable default drag listener
        dragControls={dragControls} // Use manual controls
        dragMomentum={false}
        onPointerDown={handlePointerDown} // Manual trigger
        onDragStart={() => {
            setIsDraggingLocal(true);
            visualPos.current = { x: node.x, y: node.y };
        }}
        onDragEnd={handleDragEnd}
        onDrag={(e, info) => {
            // Calculate new position locally with ZOOM CORRECTION
            visualPos.current.x += info.delta.x / zoom;
            visualPos.current.y += info.delta.y / zoom;
            
            // Force update MotionValues to override Framer's default unscaled delta
            mvX.set(visualPos.current.x);
            mvY.set(visualPos.current.y);

            if (onNodeDrag) onNodeDrag(node.id, visualPos.current.x, visualPos.current.y);
        }}
        animate={{ 
            opacity: 1, 
            scale: isDraggingLocal ? NODE_DRAG_ANIMATION.dragScale : 1
        }}
        transition={{ 
            scale: { type: 'spring', ...NODE_DRAG_ANIMATION.spring },
            opacity: { type: 'spring', ...NODE_DRAG_ANIMATION.spring }
        }}
    >
        {activeTool === 'pencil' && (
            <div style={{ position: 'absolute', inset: 0, zIndex: 9999, cursor: 'crosshair', background: 'transparent' }} />
        )}
        {is1999 ? (
            <div className="r1999-torn-note">
                <div className="torn-paper-bg"></div>
                <div className="note-content">
                    <div className="note-header"><div className="note-icon">{getTypeIcon(node.subtype)}</div><span className="note-type">{getSubtypeLabel(node.subtype)}</span><div className="r1999-ai-star" onClick={handleAIExpand}>{isAiLoading ? <Loader2 size={10} className="animate-spin" /> : <Star size={10} fill="currentColor" />}</div></div>
                    <TypewriterTextarea value={node.text || ''} onChange={(val) => updateNode(node.id, { text: val })} placeholder="..." />
                </div>
            </div>
        ) : isDeathStranding ? (
            <div className="ds-item-card">
                <div className="ds-item-content-wrapper">
                    <div className="ds-item-header">
                        <div className="ds-item-icon">{getTypeIcon(node.subtype)}</div>
                        <span className="ds-item-type">{getSubtypeLabel(node.subtype)}</span>
                        <div className="ds-item-id">#{node.id.toString().slice(-3)}</div>
                    </div>
                    <div className="ds-item-body">
                        <textarea 
                            ref={textAreaRef}
                            className="ds-item-input"
                            value={node.text || ''} 
                            onChange={(e) => updateNode(node.id, { text: e.target.value })} 
                            placeholder={t('ni_no_data_short')} 
                        />
                    </div>
                    <div className="ds-item-footer">
                        <div className="ds-barcode"></div>
                        <div className="ds-weight">{(Math.random() * 20 + 5).toFixed(1)} kg</div>
                    </div>
                </div>
            </div>
        ) : isSplatoon ? (
            <div className="splat-item-card">
                <div className="splat-item-header">
                    <div className="splat-item-icon">{getTypeIcon(node.subtype)}</div>
                    <div className="splat-item-type">{getSubtypeLabel(node.subtype)}</div>
                </div>
                <textarea 
                    ref={textAreaRef}
                    className="splat-item-input"
                    value={node.text || ''}
                    onChange={(e) => updateNode(node.id, { text: e.target.value })}
                    placeholder="TAG..."
                />
                <div className="splat-item-sticker">FRESH!</div>
                <div className="ai-btn" onClick={handleAIExpand} style={{position:'absolute', bottom:5, left:5, color:'#F600A6'}}>
                    {isAiLoading ? <Loader2 size={10} className="animate-spin"/> : <Sparkles size={10} />}
                </div>
            </div>
        ) : isNintendo ? (
            <div className="fcom-memory-chip">
                <div className="fcom-chip-header"><div className="fcom-chip-id">DAT-{node.id.toString().slice(-3)}</div><div className="fcom-chip-icon">{getTypeIcon(node.subtype)}</div></div>
                <div className="fcom-chip-body"><textarea ref={textAreaRef} className="fcom-chip-input" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder="..." /></div>
                <div className="fcom-chip-corner"></div><div className="fcom-ai-dot" onClick={handleAIExpand}>{isAiLoading ? <Loader2 size={6} className="animate-spin" color="#D32F2F"/> : <div className="dot"></div>}</div>
                </div>
            ) : isOctopath ? (
                <div className="octo-item-card">
                    <div className="octo-item-bg"></div>
                    <div className="octo-item-content">
                        <div className="octo-item-header">
                            <div className="octo-item-icon">{getTypeIcon(node.subtype)}</div>
                            <div className="octo-item-name">{getSubtypeLabel(node.subtype)}</div>
                            <div className="octo-bp-indicator">
                                <div className="bp-dot"></div><div className="bp-dot"></div>
                            </div>
                        </div>
                        <div className="octo-item-divider"></div>
                        <textarea 
                            ref={textAreaRef}
                            className="octo-item-input"
                            value={node.text || ''}
                            onChange={(e) => updateNode(node.id, { text: e.target.value })}
                            placeholder="..."
                        />
                        <div className="octo-item-ai" onClick={handleAIExpand}>
                            {isAiLoading ? <Loader2 size={10} className="animate-spin" color="#d4af37"/> : <Sparkles size={10} color="#d4af37"/>}
                        </div>
                    </div>
                </div>
            ) : isArchive ? (
            <div className="arc-index-card">
                <div className="arc-card-header"><div className="arc-hole-punch"></div><div className="arc-card-meta">{getSubtypeLabel(node.subtype)}</div><div className="arc-card-ai" onClick={handleAIExpand}>{isAiLoading ? <Loader2 size={10} className="animate-spin"/> : <ArrowRight size={12}/>}</div></div>
                <div className="arc-card-body"><textarea ref={textAreaRef} className="arc-card-input" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder="INPUT DATA..." /></div>
                <div className="arc-card-footer"><div className="arc-footer-line"></div><span className="arc-id-tiny">{node.id.toString().slice(-4)}</span></div>
            </div>
        ) : isIOS ? (
            <div className="ios-glass-widget">
                <div className="ios-widget-icon" style={{background: node.subtype === 'WEAPON' ? 'linear-gradient(135deg, #FF3B30, #FF2D55)' : node.subtype === 'FACTION' ? 'linear-gradient(135deg, #5856D6, #AF52DE)' : node.subtype === 'PSYCH' ? 'linear-gradient(135deg, #FF9500, #FFCC00)' : 'linear-gradient(135deg, #0A84FF, #007AFF)'}}>
                    {getTypeIcon(node.subtype)}
                </div>
                <div className="ios-widget-content">
                    <div className="ios-widget-label">{getSubtypeLabel(node.subtype)}</div>
                    <textarea ref={textAreaRef} className="ios-widget-val" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder={t('node_input_ph')} />
                </div>
                <div className="ios-ai-badge" style={{background:'rgba(255,255,255,0.2)', color:'#fff'}} onClick={handleAIExpand}>
                    {isAiLoading ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />}
                </div>
            </div>
        ) : isArknights ? (
            <div className="ak-node-shell">
                <div className="ak-tag-label">{getSubtypeLabel(node.subtype)}</div>
                <input 
                    className="ak-tag-input" 
                    value={node.text || ''} 
                    onChange={(e) => updateNode(node.id, { text: e.target.value })} 
                    placeholder="..." 
                />
            </div>
        ) : isZZZ ? (
            <div className="zzz-tv-wrapper" style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'stretch', filter: 'drop-shadow(0 10px 20px rgba(0,0,0,0.6))' }}>
                <div className="zzz-tv-chassis" style={{ flex: 1, background: '#181818', border: '3px solid #333', borderRadius: 10, padding: 6, display: 'flex', flexDirection: 'column', position: 'relative', zIndex: 2 }}>
                    <div className="zzz-screen-housing" style={{ flex: 1, background: '#000', border: '2px solid #222', borderRadius: 6, position: 'relative', overflow: 'hidden', display: 'flex' }}><div className="zzz-crt-surface" style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '8px 12px', background: 'radial-gradient(circle at center, #1a1a1a 0%, #000 100%)' }}><div className="zzz-osd-tag" style={{ position: 'absolute', top: 4, left: 6, fontFamily: 'var(--font-code)', fontSize: 8, color: 'var(--ef-accent-primary)', opacity: 0.8, pointerEvents: 'none', zIndex: 10, textShadow: '0 0 5px var(--ef-accent-primary)', letterSpacing: 1 }}>{getSubtypeLabel(node.subtype)}</div><textarea ref={textAreaRef} className="zzz-crt-input" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder="..." style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', resize: 'none', color: '#fff', fontFamily: 'var(--font-code)', fontSize: 14, fontWeight: 700, zIndex: 2, position: 'relative', textShadow: '0 0 4px rgba(255, 255, 255, 0.4)', lineHeight: 1.2, overflow: 'hidden', marginTop: 6 }} /><div className="zzz-scanlines" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 5, background: 'linear-gradient(to bottom, rgba(255,255,255,0), rgba(255,255,255,0) 50%, rgba(0,0,0,0.2) 50%, rgba(0,0,0,0.2))', backgroundSize: '100% 3px', opacity: 0.3 }}></div><div className="zzz-glare" style={{ position: 'absolute', top: '-50%', left: '-50%', width: '200%', height: '200%', background: 'radial-gradient(circle, rgba(255,255,255,0.05) 0%, transparent 60%)', pointerEvents: 'none', zIndex: 6 }}></div></div><div className="zzz-control-panel" style={{ width: 28, background: '#222', borderLeft: '2px solid #111', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '4px 0' }}><div className="zzz-dial-group"><div className="zzz-dial" style={{ width: 12, height: 12, borderRadius: '50%', background: '#080808', border: '1px solid #444', marginBottom: 6 }}></div><div className="zzz-dial" style={{ width: 12, height: 12, borderRadius: '50%', background: '#080808', border: '1px solid #444' }}></div></div><div className="zzz-speaker-grill" style={{ marginTop: 'auto', marginBottom: 5, opacity: 0.5, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ width: 14, height: 1, background: '#000', borderBottom: '1px solid #444', display: 'block' }}></span><span style={{ width: 14, height: 1, background: '#000', borderBottom: '1px solid #444', display: 'block' }}></span><span style={{ width: 14, height: 1, background: '#000', borderBottom: '1px solid #444', display: 'block' }}></span></div><div className="zzz-power-led" style={{ width: 6, height: 6, background: '#5f5', borderRadius: '50%', boxShadow: '0 0 4px #5f5' }}></div></div></div>
                </div>
                <div className="zzz-side-module" onClick={handleAIExpand} style={{ width: 24, marginLeft: -4, marginTop: 10, marginBottom: 10, background: '#FF3300', borderRadius: '0 6px 6px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#000', boxShadow: '4px 0 10px rgba(0,0,0,0.3)', border: '2px solid #333', borderLeft: 'none', zIndex: 1, transition: '0.2s' }}>{isAiLoading ? <Loader2 size={12} className="animate-spin"/> : <Zap size={12} />}</div>
            </div>
        ) : isLab ? (
            <div className={`lab-cassette-shell ${typeClass}`}>
                 {/* Spine */}
                 <div className="lab-cassette-spine">
                     <div className="spine-mark top" style={{background: getTypeColor(node.subtype)}}></div>
                     <div className="spine-label" style={{color: getTypeColor(node.subtype)}}>{node.subtype || 'DAT'}</div>
                     <div className="spine-mark bottom" style={{background: getTypeColor(node.subtype)}}></div>
                 </div>
                 
                 {/* Face */}
                 <div className="lab-cassette-face">
                     <div className="cassette-lines"></div>
                     <div className="cassette-header">
                         <span className="cassette-id">#{node.id.toString().slice(-3)}</span>
                         <span className="cassette-type" style={{color: getTypeColor(node.subtype)}}>{getSubtypeLabel(node.subtype)}</span>
                     </div>
                     <textarea 
                        ref={textAreaRef} 
                        className="cassette-input" 
                        value={node.text || ''} 
                        onChange={(e) => updateNode(node.id, { text: e.target.value })} 
                        onWheel={(e) => e.stopPropagation()} /* STOP PROPAGATION */
                        placeholder={t('node_input_ph')} 
                        style={{ paddingTop: '2px' }} /* Fix: Adjust text padding */
                     />
                     <div className="cassette-footer">
                        <div className="cassette-ai-btn" onClick={handleAIExpand}>
                            {isAiLoading ? <Loader2 size={10} className="animate-spin"/> : "AI_EXE"}
                        </div>
                     </div>
                 </div>
                 
                 {/* Plastic Gloss Overlay */}
                 <div className="lab-cassette-plastic"></div>
            </div>
        ) : (
            <>
                <div className="micro-header"><div className="micro-icon-box">{getTypeIcon(node.subtype)}</div><div className="micro-title">{getSubtypeLabel(node.subtype)}</div><div className="ai-btn" onClick={handleAIExpand}>{isAiLoading ? <Loader2 size={10} className="animate-spin"/> : <Sparkles size={10} />}</div></div>
                <div className="micro-body"><textarea ref={textAreaRef} className="micro-text-area" value={node.text || ''} onChange={(e) => updateNode(node.id, { text: e.target.value })} placeholder={t('node_input_ph')} /></div>
                {!node.mini && (<div className="micro-footer"><div className="micro-spool left"></div><div className="micro-window"></div><div className="micro-spool right"></div></div>)}
            </>
        )}
        <Handles />
    </motion.div>
    
    {/* AI 扩展弹窗 - 仅对 normal 节点显示 */}
    {node.type === 'normal' && (
      <NodeExpandModal
        node={node}
        isOpen={isExpandModalOpen}
        onClose={() => setIsExpandModalOpen(false)}
        onExpandByTag={handleExpandByTag}
        onExpandByPrompt={handleExpandByPrompt}
      />
    )}
    </>
  );
}, (prev, next) => {
    // Custom comparison for performance
    return (
        prev.node === next.node &&
        prev.isDragging === next.isDragging &&
        prev.layoutDims.w === next.layoutDims.w &&
        prev.layoutDims.h === next.layoutDims.h &&
        prev.zoom === next.zoom &&
        prev.onNodeDrag === next.onNodeDrag
    );
});
