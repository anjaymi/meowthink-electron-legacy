/**
 * AI 角色文案批量生成工具
 * 
 * 读取基础角色数据，使用 AI 批量生成文案（lore, aesthetic, inspiration, quote）
 * 
 * 使用方法:
 *   node scripts/ai-lore-generator.cjs --input=./data/characters.json --output=./data/characters_with_lore.json
 *   node scripts/ai-lore-generator.cjs --input=./data/characters.json --api-key=YOUR_API_KEY
 * 
 * 支持的 AI 服务:
 *   - Gemini (默认)
 *   - SiliconFlow
 *   - OpenAI 兼容接口
 */

const fs = require('fs');
const https = require('https');
const path = require('path');

// ============================================================================
// 配置
// ============================================================================

const CONFIG = {
  // AI 服务配置
  ai: {
    // 默认使用 Gemini
    provider: 'gemini',
    
    // Gemini 配置
    gemini: {
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      model: 'gemini-1.5-flash',
    },
    
    // SiliconFlow 配置
    siliconflow: {
      baseUrl: 'https://api.siliconflow.cn/v1',
      model: 'Qwen/Qwen2.5-7B-Instruct',
    },
    
    // OpenAI 兼容配置
    openai: {
      baseUrl: 'https://api.openai.com/v1',
      model: 'gpt-3.5-turbo',
    },
  },
  
  // 生成配置
  generation: {
    // 每个请求之间的延迟（毫秒）
    delay: 2000,
    // 最大重试次数
    maxRetries: 3,
    // 批量大小（一次生成几个角色）
    batchSize: 5,
  },
};

// ============================================================================
// 提示词模板
// ============================================================================

const SYSTEM_PROMPT = `你是一个专业的游戏角色文案创作者，擅长为角色创作富有文学性和神秘感的背景故事。

你的任务是为游戏角色生成以下内容：
1. lore (背景故事): 100-200字的角色背景，要有神秘感和文学性
2. aesthetic (美学风格): 用空格分隔的感官关键词，描述角色的视觉、听觉、嗅觉特征
3. inspiration (灵感来源): 用空格分隔的概念关键词，描述角色设计的灵感元素
4. quote (角色语录): 一句代表性的角色台词，要有个性和深度

风格要求：
- 文字要有诗意和神秘感
- 避免直白的描述，多用隐喻和暗示
- 保持与角色元素/属性的一致性
- 语录要简短有力，能体现角色性格`;

function buildPrompt(characters) {
  const charList = characters.map((c, i) => {
    return `${i + 1}. 名称: ${c.name}
   英文名: ${c.nameEn || '无'}
   稀有度: ${c.rarity}星
   元素: ${c.element || '未知'}
   职业: ${c.role || '未知'}
   标签: ${(c.tags || []).join(', ') || '无'}`;
  }).join('\n\n');
  
  return `请为以下角色生成文案：

${charList}

请以 JSON 数组格式返回，每个角色包含：
{
  "name": "角色名",
  "lore": "背景故事",
  "aesthetic": "美学关键词",
  "inspiration": "灵感关键词",
  "quote": "角色语录"
}

只返回 JSON 数组，不要其他内容。`;
}

// ============================================================================
// AI API 调用
// ============================================================================

function callGeminiAPI(apiKey, prompt) {
  return new Promise((resolve, reject) => {
    const url = `${CONFIG.ai.gemini.baseUrl}/models/${CONFIG.ai.gemini.model}:generateContent?key=${apiKey}`;
    const urlObj = new URL(url);
    
    const data = JSON.stringify({
      contents: [
        { role: 'user', parts: [{ text: SYSTEM_PROMPT }] },
        { role: 'model', parts: [{ text: '我理解了，我会为角色创作富有文学性的文案。请提供角色信息。' }] },
        { role: 'user', parts: [{ text: prompt }] },
      ],
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 4096,
      },
    });
    
    const options = {
      hostname: urlObj.hostname,
      port: 443,
      path: urlObj.pathname + urlObj.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data),
      },
    };
    
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(body);
          if (result.error) {
            reject(new Error(result.error.message));
            return;
          }
          const text = result.candidates?.[0]?.content?.parts?.[0]?.text || '';
          resolve(text);
        } catch (e) {
          reject(e);
        }
      });
    });
    
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function callOpenAICompatibleAPI(baseUrl, apiKey, model, prompt) {
  return new Promise((resolve, reject) => {
    const url = `${baseUrl}/chat/completions`;
    const urlObj = new URL(url);
    
    const data = JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: 0.8,
      max_tokens: 4096,
    });
    
    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port || 443,
      path: urlObj.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'Content-Length': Buffer.byteLength(data),
      },
    };
    
    const protocol = url.startsWith('https') ? https : require('http');
    
    const req = protocol.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(body);
          if (result.error) {
            reject(new Error(result.error.message));
            return;
          }
          const text = result.choices?.[0]?.message?.content || '';
          resolve(text);
        } catch (e) {
          reject(e);
        }
      });
    });
    
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

async function callAI(provider, apiKey, prompt) {
  switch (provider) {
    case 'gemini':
      return callGeminiAPI(apiKey, prompt);
    case 'siliconflow':
      return callOpenAICompatibleAPI(
        CONFIG.ai.siliconflow.baseUrl,
        apiKey,
        CONFIG.ai.siliconflow.model,
        prompt
      );
    case 'openai':
      return callOpenAICompatibleAPI(
        CONFIG.ai.openai.baseUrl,
        apiKey,
        CONFIG.ai.openai.model,
        prompt
      );
    default:
      throw new Error(`未知的 AI 服务: ${provider}`);
  }
}

// ============================================================================
// 解析 AI 响应
// ============================================================================

function parseAIResponse(text) {
  // 尝试提取 JSON 数组
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    throw new Error('无法从响应中提取 JSON');
  }
  
  try {
    return JSON.parse(jsonMatch[0]);
  } catch (e) {
    // 尝试修复常见的 JSON 错误
    let fixed = jsonMatch[0]
      .replace(/,\s*}/g, '}')
      .replace(/,\s*\]/g, ']')
      .replace(/'/g, '"');
    return JSON.parse(fixed);
  }
}

// ============================================================================
// 主函数
// ============================================================================

async function generateLore(options) {
  const { input, output, apiKey, provider = 'gemini' } = options;
  
  console.log('\n🎭 AI 角色文案批量生成工具');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  if (!input) {
    console.error('❌ 请指定输入文件 (--input)');
    process.exit(1);
  }
  
  if (!apiKey) {
    console.error('❌ 请指定 API Key (--api-key)');
    console.log('\n获取 API Key:');
    console.log('  Gemini: https://makersuite.google.com/app/apikey');
    console.log('  SiliconFlow: https://cloud.siliconflow.cn/');
    process.exit(1);
  }
  
  if (!fs.existsSync(input)) {
    console.error(`❌ 输入文件不存在: ${input}`);
    process.exit(1);
  }
  
  console.log(`📄 输入文件: ${input}`);
  console.log(`🤖 AI 服务: ${provider}`);
  console.log(`📊 批量大小: ${CONFIG.generation.batchSize}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  // 读取输入文件
  const inputData = JSON.parse(fs.readFileSync(input, 'utf8'));
  const characters = inputData.characters || inputData;
  
  if (!Array.isArray(characters) || characters.length === 0) {
    console.error('❌ 输入文件中没有角色数据');
    process.exit(1);
  }
  
  console.log(`📋 共 ${characters.length} 个角色需要生成文案\n`);
  
  // 分批处理
  const results = [];
  const batchSize = CONFIG.generation.batchSize;
  const totalBatches = Math.ceil(characters.length / batchSize);
  
  for (let i = 0; i < characters.length; i += batchSize) {
    const batch = characters.slice(i, i + batchSize);
    const batchNum = Math.floor(i / batchSize) + 1;
    
    console.log(`⏳ 处理批次 ${batchNum}/${totalBatches} (${batch.map(c => c.name).join(', ')})`);
    
    let retries = 0;
    let success = false;
    
    while (!success && retries < CONFIG.generation.maxRetries) {
      try {
        const prompt = buildPrompt(batch);
        const response = await callAI(provider, apiKey, prompt);
        const generated = parseAIResponse(response);
        
        // 合并生成的文案到原始数据
        for (const gen of generated) {
          const original = batch.find(c => c.name === gen.name);
          if (original) {
            results.push({
              ...original,
              lore: gen.lore || original.lore || '',
              aesthetic: gen.aesthetic || original.aesthetic || '',
              inspiration: gen.inspiration || original.inspiration || '',
              quote: gen.quote || original.quote || '',
            });
          }
        }
        
        success = true;
        console.log(`   ✅ 成功生成 ${generated.length} 个角色的文案`);
        
      } catch (e) {
        retries++;
        console.log(`   ⚠️ 失败 (${retries}/${CONFIG.generation.maxRetries}): ${e.message}`);
        
        if (retries < CONFIG.generation.maxRetries) {
          await new Promise(r => setTimeout(r, CONFIG.generation.delay));
        }
      }
    }
    
    if (!success) {
      console.log(`   ❌ 批次 ${batchNum} 生成失败，使用原始数据`);
      results.push(...batch);
    }
    
    // 延迟
    if (i + batchSize < characters.length) {
      await new Promise(r => setTimeout(r, CONFIG.generation.delay));
    }
  }
  
  // 输出结果
  const outputPath = output || input.replace('.json', '_with_lore.json');
  const outputData = {
    ...inputData,
    characters: results,
    generatedAt: new Date().toISOString(),
    aiProvider: provider,
  };
  
  fs.writeFileSync(outputPath, JSON.stringify(outputData, null, 2), 'utf8');
  
  console.log('\n✅ 生成完成!');
  console.log(`📄 输出文件: ${outputPath}`);
  console.log(`📊 成功: ${results.filter(r => r.lore).length}/${characters.length}`);
  
  // 显示示例
  console.log('\n📝 示例角色:');
  results.slice(0, 2).forEach((c, i) => {
    console.log(`\n${i + 1}. ${c.name}`);
    if (c.lore) console.log(`   背景: ${c.lore.slice(0, 60)}...`);
    if (c.aesthetic) console.log(`   美学: ${c.aesthetic.slice(0, 40)}...`);
    if (c.quote) console.log(`   语录: ${c.quote}`);
  });
}

// ============================================================================
// CLI 入口
// ============================================================================

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {};
  
  for (const arg of args) {
    if (arg.startsWith('--')) {
      const [key, value] = arg.slice(2).split('=');
      options[key.replace(/-/g, '_')] = value || true;
    }
  }
  
  // 转换 api-key 为 apiKey
  if (options.api_key) {
    options.apiKey = options.api_key;
    delete options.api_key;
  }
  
  return options;
}

function showHelp() {
  console.log(`
AI 角色文案批量生成工具

使用方法:
  node scripts/ai-lore-generator.cjs [选项]

选项:
  --input=<path>      输入文件路径 (必需)
  --output=<path>     输出文件路径
  --api-key=<key>     AI API Key (必需)
  --provider=<name>   AI 服务 (gemini, siliconflow, openai)
  --help              显示帮助

示例:
  node scripts/ai-lore-generator.cjs --input=./data/chars.json --api-key=YOUR_KEY
  node scripts/ai-lore-generator.cjs --input=./data/chars.json --provider=siliconflow --api-key=YOUR_KEY

获取 API Key:
  Gemini: https://makersuite.google.com/app/apikey
  SiliconFlow: https://cloud.siliconflow.cn/
`);
}

// 主入口
const options = parseArgs();

if (options.help) {
  showHelp();
} else if (options.input && options.apiKey) {
  generateLore(options);
} else {
  showHelp();
}

module.exports = { generateLore };
