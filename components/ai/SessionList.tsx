/**
 * 会话列表组件
 * 集成 useAISession Hook，实现会话列表和日期筛选
 * 
 * Requirements: 3.4
 */

import React, { memo, useCallback, useMemo, useState } from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  Clock, 
  X,
  Plus,
  Save,
  List,
  ChevronUp,
  ChevronDown
} from 'lucide-react';
import type { ISavedSession } from '../../types/ai';
import { ANIMATION_CONFIG, buttonVariants, iconButtonVariants } from '../../constants/animations';

// ============================================================================
// 动画配置
// ============================================================================

/**
 * 会话项入场动画 Variants
 */
const sessionItemVariants: Variants = {
  initial: { 
    opacity: 0, 
    x: -10 
  },
  animate: { 
    opacity: 1, 
    x: 0,
    transition: { 
      duration: ANIMATION_CONFIG.micro.duration,
      ease: ANIMATION_CONFIG.micro.ease,
    },
  },
  exit: { 
    opacity: 0, 
    x: -10,
    transition: { 
      duration: ANIMATION_CONFIG.micro.duration,
    },
  },
};

/**
 * 下拉面板动画 Variants
 */
const dropdownVariants: Variants = {
  initial: { 
    opacity: 0, 
    y: 10 
  },
  animate: { 
    opacity: 1, 
    y: 0,
    transition: { 
      duration: ANIMATION_CONFIG.micro.duration,
      ease: ANIMATION_CONFIG.micro.ease,
    },
  },
  exit: { 
    opacity: 0, 
    y: 10,
    transition: { 
      duration: ANIMATION_CONFIG.micro.duration,
    },
  },
};

// ============================================================================
// 类型定义
// ============================================================================

export interface ISessionListProps {
  /** 所有保存的会话 */
  sessions: ISavedSession[];
  /** 当前会话 ID */
  currentSessionId: string | null;
  /** 是否有聊天历史 (用于控制保存按钮状态) */
  hasChatHistory: boolean;
  /** 加载会话回调 */
  onLoadSession: (session: ISavedSession) => void;
  /** 删除会话回调 */
  onDeleteSession: (id: string) => void;
  /** 保存当前会话回调 */
  onSaveSession: () => void;
  /** 新建会话回调 */
  onNewSession: () => void;
  /** 是否为 1999 主题 */
  is1999Theme?: boolean;
  /** 翻译函数 */
  t: (key: string) => string;
}

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 获取本地日期字符串 (YYYY-MM-DD)
 */
const getLocalDateStr = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * 格式化时间
 */
const formatTime = (timestamp: number): string => {
  return new Date(timestamp).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  });
};

// ============================================================================
// 子组件
// ============================================================================

interface ISessionItemProps {
  session: ISavedSession;
  isActive: boolean;
  onLoad: () => void;
  onDelete: (e: React.MouseEvent) => void;
  is1999Theme?: boolean;
}

/**
 * 会话项组件
 */
const SessionItem: React.FC<ISessionItemProps> = memo(({
  session,
  isActive,
  onLoad,
  onDelete,
  is1999Theme = false,
}) => {
  return (
    <motion.div
      variants={sessionItemVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={`p-3 border-b cursor-pointer transition-colors ${
        is1999Theme
          ? `border-amber-700/20 ${isActive ? 'bg-amber-900/30' : 'hover:bg-amber-900/20'}`
          : `border-white/5 ${isActive ? 'bg-white/5' : 'hover:bg-white/[0.03]'}`
      }`}
      onClick={onLoad}
    >
      <div className="flex items-center justify-between">
        <span
          className="text-xs font-bold truncate max-w-[180px]"
          title={session.title}
        >
          {session.title}
        </span>
        <motion.button
          variants={iconButtonVariants}
          initial="initial"
          whileHover="whileHover"
          whileTap="whileTap"
          onClick={onDelete}
          className="p-1 opacity-50 hover:opacity-100 transition-opacity"
        >
          <X size={12} />
        </motion.button>
      </div>
      <div className="flex items-center gap-2 mt-1 text-[10px] opacity-50">
        <Clock size={10} />
        <span>{formatTime(session.date)}</span>
        <span className="ml-2">{session.messages.length} msgs</span>
      </div>
    </motion.div>
  );
});

SessionItem.displayName = 'SessionItem';

// ============================================================================
// 主组件
// ============================================================================

/**
 * 会话列表组件
 * 显示会话列表，支持日期筛选
 */
export const SessionList: React.FC<ISessionListProps> = ({
  sessions,
  currentSessionId,
  hasChatHistory,
  onLoadSession,
  onDeleteSession,
  onSaveSession,
  onNewSession,
  is1999Theme = false,
  t,
}) => {
  // 列表展开状态
  const [isOpen, setIsOpen] = useState(false);
  
  // 日期筛选状态
  const [filterDate, setFilterDate] = useState<string>(getLocalDateStr(new Date()));

  // 筛选后的会话
  const filteredSessions = useMemo(() => {
    return sessions.filter(s => {
      const sessionDate = getLocalDateStr(new Date(s.date));
      return sessionDate === filterDate;
    });
  }, [sessions, filterDate]);

  // 调整日期
  const adjustDate = useCallback((days: number) => {
    const date = new Date(filterDate);
    date.setDate(date.getDate() + days);
    setFilterDate(getLocalDateStr(date));
  }, [filterDate]);

  // 处理日期选择
  const handleDateChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setFilterDate(e.target.value);
  }, []);

  // 切换列表展开
  const toggleList = useCallback(() => {
    setIsOpen(prev => !prev);
  }, []);

  // 处理加载会话
  const handleLoadSession = useCallback((session: ISavedSession) => {
    onLoadSession(session);
    setIsOpen(false);
  }, [onLoadSession]);

  // 处理删除会话
  const handleDeleteSession = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    onDeleteSession(id);
  }, [onDeleteSession]);

  return (
    <div className="relative flex items-center gap-2">
      {/* 新建会话按钮 */}
      <motion.button
        variants={buttonVariants}
        initial="initial"
        whileHover="whileHover"
        whileTap="whileTap"
        onClick={onNewSession}
        className={`flex items-center gap-1 h-7 px-2.5 text-[11px] rounded transition-colors ${
          is1999Theme
            ? 'hover:bg-amber-900/30 border border-amber-700/30'
            : 'hover:bg-white/5 border border-white/10'
        }`}
        title={t('ai_btn_new_session')}
      >
        <Plus size={12} />
        {t('ai_btn_new_session')}
      </motion.button>

      {/* 保存会话按钮 */}
      <motion.button
        variants={hasChatHistory ? buttonVariants : {}}
        initial="initial"
        whileHover={hasChatHistory ? "whileHover" : undefined}
        whileTap={hasChatHistory ? "whileTap" : undefined}
        onClick={onSaveSession}
        disabled={!hasChatHistory}
        className={`flex items-center gap-1 h-7 px-2.5 text-[11px] rounded transition-colors ${
          hasChatHistory ? 'opacity-100' : 'opacity-50 cursor-not-allowed'
        } ${
          is1999Theme
            ? 'hover:bg-amber-900/30 border border-amber-700/30'
            : 'hover:bg-white/5 border border-white/10'
        }`}
      >
        <Save size={12} />
        {t('ai_btn_save_session')}
      </motion.button>

      {/* 历史记录按钮 */}
      <motion.button
        variants={buttonVariants}
        initial="initial"
        whileHover="whileHover"
        whileTap="whileTap"
        onClick={toggleList}
        className={`flex items-center gap-1 h-7 px-2.5 text-[11px] rounded transition-colors ${
          isOpen
            ? is1999Theme
              ? 'bg-amber-900/40'
              : 'bg-white/10'
            : ''
        } ${
          is1999Theme
            ? 'hover:bg-amber-900/30 border border-amber-700/30'
            : 'hover:bg-white/5 border border-white/10'
        }`}
      >
        <List size={12} />
        {t('ai_btn_history')}
        {isOpen ? <ChevronDown size={10} /> : <ChevronUp size={10} />}
      </motion.button>

      {/* 历史记录下拉面板 */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            variants={dropdownVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className={`absolute bottom-full left-0 mb-2 w-72 rounded-lg overflow-hidden shadow-xl z-50 ${
              is1999Theme
                ? 'bg-stone-900 border border-amber-700/30'
                : 'bg-gray-900 border border-white/10'
            }`}
            onClick={e => e.stopPropagation()}
          >
            {/* 日期控制栏 */}
            <div
              className={`flex items-center justify-between px-3 py-2 text-[11px] ${
                is1999Theme
                  ? 'bg-stone-800/60 border-b border-amber-700/20'
                  : 'bg-white/5 border-b border-white/5'
              }`}
            >
              <motion.button
                variants={iconButtonVariants}
                initial="initial"
                whileHover="whileHover"
                whileTap="whileTap"
                onClick={() => adjustDate(-1)}
                className={`p-1 rounded transition-colors ${
                  is1999Theme ? 'hover:bg-amber-900/30' : 'hover:bg-white/10'
                }`}
              >
                <ChevronLeft size={12} />
              </motion.button>

              <div className="relative flex items-center gap-1.5 cursor-pointer">
                <CalendarIcon size={12} className="opacity-70" />
                <span className="font-bold font-mono">{filterDate}</span>
                <input
                  type="date"
                  value={filterDate}
                  onChange={handleDateChange}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </div>

              <motion.button
                variants={iconButtonVariants}
                initial="initial"
                whileHover="whileHover"
                whileTap="whileTap"
                onClick={() => adjustDate(1)}
                className={`p-1 rounded transition-colors ${
                  is1999Theme ? 'hover:bg-amber-900/30' : 'hover:bg-white/10'
                }`}
              >
                <ChevronRight size={12} />
              </motion.button>
            </div>

            {/* 会话列表 */}
            <div className="max-h-64 overflow-y-auto">
              <AnimatePresence mode="popLayout">
                {filteredSessions.length === 0 ? (
                  <div className="p-5 text-center text-[11px] opacity-50">
                    No sessions on {filterDate}
                  </div>
                ) : (
                  filteredSessions.map(session => (
                    <SessionItem
                      key={session.id}
                      session={session}
                      isActive={currentSessionId === session.id}
                      onLoad={() => handleLoadSession(session)}
                      onDelete={(e) => handleDeleteSession(e, session.id)}
                      is1999Theme={is1999Theme}
                    />
                  ))
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SessionList;
