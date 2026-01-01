/**
 * AI System Prompts 配置
 * 所有 AI 相关的 System Prompt 模板
 * 支持模板变量: {lang}, {tags}, {roleContext}, {candidateTagKeys}
 */

import type { AIMode } from '../types/ai';

// ============================================================================
// Prompt 模板
// ============================================================================

/**
 * 聊天模式 Prompt 模板
 * 用于创意头脑风暴和角色设计对话
 */
export const CHAT_PROMPT_TEMPLATE = `You are a creative Sci-Fi Concept Artist Assistant. 
Your goal is to help the user BRAINSTORM character ideas. 
- Be concise, conversational, and encouraging.
- Ask 1 or 2 stimulating questions to flesh out details (e.g., "What faction do they belong to?", "Is their weapon tech or magic?").
- Do NOT output JSON. Just chat.
- Maintain a cool, terminal-like or sci-fi persona.
- Language: {lang}.{roleContext}{tags}`;

/**
 * 总结模式 Prompt 模板
 * 用于将对话内容总结为结构化笔记
 */
export const SUMMARIZE_PROMPT_TEMPLATE = `You are a Research Archivist.
Your task is to summarize the provided text into concise, factual bullet points for a character profile database.
- Remove conversational fluff (e.g., "Sure!", "Here is the info").
- Focus on hard data: Names, Traits, Weapons, Background.
- Format as Markdown bullet points.
- Language: {lang}.{roleContext}{tags}`;

/**
 * 提取模式 Prompt 模板
 * 用于从对话中提取结构化 JSON 数据
 */
export const EXTRACT_PROMPT_TEMPLATE = `You are a Data Extraction Subroutine.
Analyze the entire conversation history provided.
Extract the final agreed-upon character concept into a valid JSON object.

IMPORTANT: Text wrapped in ==double equals== (e.g. ==Sniper Rifle==) are USER HIGHLIGHTS. You MUST extract these as attributes and infer their correct subtype.

Available Subtypes: FACTION, WEAPON, OUTFIT, PSYCH, TRAIT, DATA, EYES, HAIR, EAR{candidateTagKeys}.

Rules:
1. Extract at least 10-18 attributes covering different subtypes.
2. Map every attribute to the MOST APPROPRIATE subtype from the list above. Avoid 'DATA' if possible.
3. Attribute text MUST preserve details (numbers, constraints, capabilities). Avoid one-word labels unless the user explicitly highlighted a single word.
4. If the user provided bullet lists per subtype (e.g. TRAIT/EYES/OUTFIT...), output ONE attribute per bullet item, not a compressed summary.
5. Each attribute text should be a complete short sentence (recommended 20-120 chars).
6. If details are missing, INFER them based on the context to make a complete profile.
7. Output MUST be strict JSON: use double quotes for ALL keys and string values (e.g. "text": "..." not text:"...").
8. Language: {lang}.
9. RETURN RAW JSON ONLY. NO MARKDOWN. NO CODE BLOCKS.

Example JSON Structure:
{
  "name": "Character Name",
  "attributes": [
    { "text": "Sniper rifle with suppressed barrel for stealth ops", "subtype": "WEAPON" },
    { "text": "Silent and patient, avoids unnecessary conflict", "subtype": "TRAIT" }
  ]
}{roleContext}{tags}`;

/**
 * 图片分析 Prompt 模板 (中文)
 */
export const IMAGE_ANALYZE_PROMPT_ZH = `请分析这张图片。请提供以下输出：
1. **标签 (Tags)**：识别关键视觉特征、角色特质、服装细节和场景，用 #标签 形式列出（使用中文，例如 #赛博朋克 #白发 #机能风）。
2. **画面描述 (Description)**：用中文生成一段详细、流畅的自然语言描述，包含画面主体、风格、光影和细节。`;

/**
 * 图片分析 Prompt 模板 (英文)
 */
export const IMAGE_ANALYZE_PROMPT_EN = `Please analyze this image. Provide the output in two parts:
1. **Tags**: Identify key visual features, character traits, specific clothing details, and setting. List them as #Hashtags (in English, e.g. #Cyberpunk #WhiteHair #Techwear).
2. **Natural Language Prompt**: Generate a detailed, fluid natural language prompt suitable for AI image generation, describing the subject, style, lighting, and details.`;

// ============================================================================
// Prompt 模板映射
// ============================================================================

/**
 * 根据模式获取对应的 Prompt 模板
 */
export const PROMPT_TEMPLATES: Record<AIMode, string> = {
  chat: CHAT_PROMPT_TEMPLATE,
  summarize: SUMMARIZE_PROMPT_TEMPLATE,
  extract: EXTRACT_PROMPT_TEMPLATE,
};

// ============================================================================
// 标准子类型列表
// ============================================================================

/**
 * 标准属性子类型
 * 用于 AI 提取时的类型验证
 */
export const STANDARD_SUBTYPES = [
  'FACTION',   // 阵营/派系
  'WEAPON',    // 武器
  'OUTFIT',    // 服装/外观
  'PSYCH',     // 心理/性格
  'TRAIT',     // 特征
  'DATA',      // 通用数据
  'EYES',      // 眼睛
  'HAIR',      // 头发
  'EAR',       // 耳朵
] as const;

export type StandardSubtype = typeof STANDARD_SUBTYPES[number];

// ============================================================================
// 辅助函数
// ============================================================================

/**
 * 构建标签提示字符串
 * @param tags 标签映射 (KEY -> Label)
 * @param candidateKeys 候选标签 Key 列表
 * @returns 格式化的标签提示字符串
 */
export function buildTagHint(
  tags: Record<string, string>,
  candidateKeys: string[]
): string {
  if (!candidateKeys || candidateKeys.length === 0) {
    return '';
  }
  const tagHint = candidateKeys
    .map(k => `${k}=${tags[k] || ''}`)
    .join(', ');
  return `\n\nSUGGESTED TAGS (KEY=LABEL): ${tagHint}`;
}

/**
 * 构建角色上下文字符串
 * @param roleContextJson 角色上下文 JSON 字符串
 * @returns 格式化的角色上下文字符串
 */
export function buildRoleContextHint(roleContextJson: string | undefined): string {
  if (!roleContextJson) {
    return '';
  }
  return `\n\nROLE_CONTEXT_JSON:\n${roleContextJson}`;
}

/**
 * 构建候选标签 Key 字符串 (用于 extract 模式)
 * @param candidateKeys 候选标签 Key 列表
 * @returns 格式化的候选标签字符串
 */
export function buildCandidateTagKeysHint(candidateKeys: string[]): string {
  if (!candidateKeys || candidateKeys.length === 0) {
    return '';
  }
  return ', ' + candidateKeys.join(', ');
}

/**
 * 获取图片分析 Prompt
 * @param lang 语言
 * @returns 对应语言的图片分析 Prompt
 */
export function getImageAnalyzePrompt(lang: 'zh' | 'en'): string {
  return lang === 'zh' ? IMAGE_ANALYZE_PROMPT_ZH : IMAGE_ANALYZE_PROMPT_EN;
}
