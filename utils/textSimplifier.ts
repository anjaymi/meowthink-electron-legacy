
// 角色模式的简化文本映射
export const CHARACTER_TEXT_MAP: Record<string, string> = {
    '插入新档案': '新建角色',
    '新建档案阵列': '新建文件夹',
    '空白档案': '新角色',
    '新建数据节点': '添加信息',
    '新建图像节点': '添加图片',
    '档案模式': '普通模式',
    '档案磁带': '角色档案',
    '核心档案': '主要内容',
    '档案已插入': '角色已创建',
    '档案已销毁': '角色已删除',
    '档案转移至': '移动角色到',
    '物理销毁': '删除',
    '部署 NAS 服务器': '创建分类文件夹',
    'NAS 服务器': '文件夹',
    '档案阵列': '文件夹',
    '新档案': '新角色',
};

// 场景模式的简化文本映射（覆盖角色模式的特定词汇）
export const SCENE_TEXT_MAP: Record<string, string> = {
    '插入新档案': '新建场景',
    '新建档案阵列': '新建文件夹',
    '空白档案': '新场景',
    '新建数据节点': '添加信息',
    '新建图像节点': '添加图片',
    '档案模式': '普通模式',
    '档案磁带': '场景档案',
    '核心档案': '主要内容',
    '档案已插入': '场景已创建',
    '档案已销毁': '场景已删除',
    '档案转移至': '移动场景到',
    '物理销毁': '删除',
    '部署 NAS 服务器': '创建分类文件夹',
    'NAS 服务器': '文件夹',
    '档案阵列': '文件夹',
    '新档案': '新场景',
    // 场景模式特有的替换
    '新建角色': '新建场景',
    '新角色': '新场景',
    '角色档案': '场景档案',
    '角色已创建': '场景已创建',
    '角色已删除': '场景已删除',
    '移动角色到': '移动场景到',
    '角色名字': '场景名称',
    '角色设定': '场景设定',
    '角色描述': '场景描述',
    'AI 生成角色': 'AI 生成场景',
    '生成角色卡': '生成场景卡',
    // 通用文本在场景模式下的覆盖
    '空文件夹 // 请新建角色': '空文件夹 // 请新建场景',
    '确定删除这个角色吗？': '确定删除这个场景吗？',
    '档案_': '场景_',
    '生成节点图谱': '生成场景卡',
    // AI 相关
    'ROOT NODE NAME': '场景名称',
    '根节点名称': '场景名称',
    'ATTRIBUTES': '场景设定',
    '属性列表': '场景设定',
};

// 通用简化文本映射（两种模式共用）
export const SIMPLIFIED_TEXT_MAP: Record<string, string> = {

    // AI Chat & Session
    'NEW SESSION': '开始新对话',
    '新建会话': '开始新对话',
    'SAVE': '保存进度',
    '保存会话': '保存进度',
    'HISTORY': '往期记录',
    '历史记录': '往期记录',
    'FULL LOG': '查看完整对话',
    '完整日志': '查看完整对话',
    'OPERATOR': '我',
    '操作员': '我',
    'CORE_AI': 'AI助手',
    '核心智能': 'AI助手',
    'COPY': '复制',
    'LOG': '记下来',
    'AI-LOG': '帮我总结',
    '智能摘要': '帮我总结',
    'CHAT': '发给AI',
    '对话': '发给AI',
    '上传参考图': '上传图片给AI',
    '清空记录': '清空聊天',
    'TAGS CN': '识别中文标签',
    '中文标签': '识别中文标签',
    'TAGS EN': '识别英文标签',
    '英文标签': '识别英文标签',
    'Auto-Summary': 'AI 自动总结',
    '自动摘要': 'AI 自动总结',
    'ROOT NODE NAME': '角色名字',
    '根节点名称': '角色名字',
    'ATTRIBUTES': '角色设定',
    '属性列表': '角色设定',
    'MARK': '高亮重点',
    '标记': '高亮重点',
    'Copied to clipboard': '复制成功',
    '已复制到剪贴板': '复制成功',
    'New Terminal Session Started': '新对话开始了',
    '新终端会话已开启': '新对话开始了',
    'No chat to save': '没啥可保存的',
    '没有可保存的对话': '没啥可保存的',
    'Session': '聊天记录',
    '会话': '聊天记录',
    'FULL CONVERSATION LOG': '聊天记录全集',
    '完整对话记录': '聊天记录全集',
    'EXPORT LOG': '导出',
    '导出文档': '导出',
    'Export (.MD)': '存为 Markdown',
    '导出为 Markdown (.md)': '存为 Markdown',
    'Export (.TXT)': '存为纯文本',
    '导出为文本 (.txt)': '存为纯文本',

    // File List / Sidebar
    '空阵列 // 等待档案插入': '空文件夹 // 请新建角色',
    '01号服务器': '新建文件夹',
    '服务器编号': '文件夹编号',
    '运行中': '正常',
    'NAS_ARRAY_': '文件夹_',
    '存储阵列_': '文件夹_',
    '档案_': '角色_',
    '// STORAGE': '', 
    'UNIT-': '目录-',
    'BLK-': '区域-',
    'VIDEO_IN': '视频信号',
    'NO_DATA': '无数据',

    // AI & Data
    'AI 思维扩展': 'AI 帮我想',
    '数据中心': '我的文件',
    '灵感终端 // BRAINSTORM': '灵感聊天室',
    '类型管理': '分类管理',
    '默认类型 (只读)': '自带分类 (不能改)',
    '自定义类型': '我加的分类',
    '管理右键菜单中可用的节点类型。': '设置右键菜单里能选哪些分类。',

    // AI Extended
    'AI 连接设置 // CONNECTION': 'AI 设置',
    '服务商': '平台',
    '接口地址': '服务器地址',
    'API 密钥': '密码 / Key',
    '检测模型': '测试连接',
    '保存配置': '保存设置',
    '视觉数据已链接': '图片已关联',
    '通讯链路错误': '连接失败',
    '数据不足，请先进行对话。': '没内容，先聊几句吧。',
    '通讯链路 // CHAT': '聊天',
    '灵感记录 // LOGS': '我的笔记',
    '摘录': '记下来',
    '智能生成 // AI GENERATION': 'AI 生成',
    '角色描述 / CHARACTER DESCRIPTION': '描述',
    '扫描图像 / SCAN IMAGE': '参考图片',
    '启动生成程序': '开始生成',
    '生成节点图谱': '生成角色卡',
    '运算中...': '正在思考...',
    '确认上传': '确认',

    // Data Center Extended
    '提取数据': '导出文件',
    '注入数据': '导入文件',
    '影像归档': '图片管理',
    '节点数': '信息点数量',
    '链路数': '连接线数量',
    '下载黑匣子': '下载备份',
    '保存 .json 到本地': '保存到电脑',
    '复制到剪贴板': '复制内容',
    '复制数据字符串': '复制所有文字',
    '点击或拖拽文件至此': '点这里上传文件',
    '仅支持 .JSON FORMAT 格式': '只支持 .json 格式',
    '从剪贴板粘贴': '粘贴刚才复制的',
    '数据完整性已验证': '文件检查通过',
    '检测到': '发现',
    '当前会话数据将被覆盖。': '注意：现在的内容会被覆盖。',
    '确认注入': '确认导入',
    '终止操作': '取消',

    // Tools & Editing
    '光标': '选择',
    '链路连接': '连线',
    '断开连接': '断开',
    '框选模式': '多选',
    '上传图像': '上传图片',
    '上传封面': '设置封面',

    // Command Center
    '/// 指令台': '快捷菜单',
    '指令台': '快捷菜单',
    '节点导航': '我的文件',
    '系统操作': '常用功能',
    '视觉协议 (主题)': '换个皮肤',
    '输入指令或搜索...': '搜一下...',

    // Themes (Game Names)
    '协议: ARCHIVE (档案)': '默认主题',
    '协议: F-COM (红白机)': '红白机风格',
    '协议: LAB (实验室)': '命运石之门',
    '协议: ZZZ (空洞)': '绝区零',
    '主题: 八方旅人': '八方旅人',
    '主题: 喷射战士': '喷射战士',
    '协议: ENDFIELD (终末地)': '明日方舟',
    '协议: 1999 (重返未来)': '重返未来1999',
    '协议: DS (死亡搁浅)': '死亡搁浅',
    '协议: IOS (极简)': '极简白色',

    // Settings Modal
    '系统配置': '设置',
    '界面语言': '语言',
    '终端显示语言设置': '选择界面显示的语言',
    '视觉主题': '换个皮肤',
    '显示模式切换': '选择你喜欢的界面风格',
    '悬浮工具栏': '显示工具栏',
    '显示快速操作工具': '屏幕下方的小工具条',
    '自动折叠': '自动收起',
    '隐藏不活跃的数据分支': '把不用的内容自动藏起来',
    '通俗文本模式': '说人话模式',
    '使用通俗易懂的词汇': '把难懂的专业术语换成大白话',
    'AI 连接': 'AI 设置',
    '标签': '标签管理',

    // System & Themes
    '无图像信号': '没图片',
    '启动序列 // 正在加载数据库...': '正在启动...',
    '确认关闭此服务器阵列？': '确定删除这个文件夹吗？',
    '确认销毁档案磁带？': '确定删除这个角色吗？',
    '新档案已插入 // ARCHIVE INSERTED': '新建成功',
    '档案已销毁 // ARCHIVE DESTROYED': '删除成功',
    '系统状态已归档': '保存成功',
    '/// [拖拽] 平移视图  ::  [滚轮] 缩放层级  ::  [右键] 唤起菜单': '提示: 拖动画面 / 滚轮缩放 / 右键菜单',
    '版本 0.56 // 档案模式': '版本 0.56 // 正常模式',

    // Theme Specific (Normalization)
    '新建胶卷': '新建角色',
    '新建案件': '新建文件夹',
    '新信号': '新建角色',
    '新节点': '新建文件夹',
    '开启旅程': '新建角色',
    '新的篇章': '新建文件夹',
    '信号源 // SIGNAL': '信号源',
    'PRTS // 终端列表': '终端列表',
    '玩家1 // 就绪': '玩家1',
    '案件档案': '案件',
    '旅人日志': '日志'
};

export const SIMPLIFIED_ERROR_MAP: Record<string, string> = {
    "A component is changing an uncontrolled input to be controlled": "有个输入框一开始没有默认值，后来又被程序赋值了，所以 React 提醒可能会出问题。一般给它一个固定默认值（比如空字符串或 false）就行。",
    "useApp must be used within AppProvider": "程序内部错误：组件没放在正确的地方 (Context 丢失)。请联系开发者。"
};

/**
 * Attempts to simplify the given text based on the defined mappings.
 * It checks for exact matches first, then partial matches.
 * @param text The original text to simplify
 * @param mode Optional app mode ('character' | 'scene') for mode-specific translations
 * @returns The simplified text, or the original if no mapping is found
 */
export const simplifyText = (text: string, mode?: 'character' | 'scene'): string => {
    // 根据模式选择映射表
    const modeMap = mode === 'scene' ? SCENE_TEXT_MAP : CHARACTER_TEXT_MAP;
    
    // 1. 先检查模式特定的精确匹配
    if (modeMap[text]) {
        return modeMap[text];
    }
    
    // 2. 检查通用映射的精确匹配
    if (SIMPLIFIED_TEXT_MAP[text]) {
        return SIMPLIFIED_TEXT_MAP[text];
    }

    // 3. 模式特定的部分匹配
    for (const [old, newVal] of Object.entries(modeMap)) {
        if (text.includes(old)) {
            return text.replace(old, newVal);
        }
    }

    // 4. 通用映射的部分匹配
    for (const [old, newVal] of Object.entries(SIMPLIFIED_TEXT_MAP)) {
        if (text.includes(old)) {
            return text.replace(old, newVal);
        }
    }

    return text;
};

/**
 * Simplifies technical error messages for the user.
 * @param msg The original error message
 * @returns The simplified error explanation
 */
export const simplifyError = (msg: string): string => {
    for (const [key, val] of Object.entries(SIMPLIFIED_ERROR_MAP)) {
        if (msg.includes(key)) {
            return val;
        }
    }
    return msg;
};
