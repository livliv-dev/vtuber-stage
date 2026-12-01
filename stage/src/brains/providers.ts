// The usual OpenAI-compatible chat APIs: endpoints, key pages, model preference patterns, and ready-to-use defaults.
export type Provider = { id: string; label: string; base: string; keyUrl?: string; noKey?: boolean; prefer?: RegExp; defaultModel?: string }

export const PROVIDERS: Provider[] = [
  { id: 'qwen', label: '阿里云百炼', base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', keyUrl: 'https://bailian.console.aliyun.com/', prefer: /^qwen-flash$/, defaultModel: 'qwen-flash' },
  { id: 'openai', label: 'OpenAI', base: 'https://api.openai.com/v1', keyUrl: 'https://platform.openai.com/api-keys', prefer: /^gpt-[\d.]+-mini$/, defaultModel: 'gpt-4o-mini' },
  { id: 'deepseek', label: 'DeepSeek', base: 'https://api.deepseek.com/v1', keyUrl: 'https://platform.deepseek.com/api_keys', prefer: /chat/, defaultModel: 'deepseek-chat' },
  { id: 'kimi', label: 'Kimi', base: 'https://api.moonshot.cn/v1', keyUrl: 'https://platform.moonshot.cn/console/api-keys', defaultModel: 'moonshot-v1-8k' },
  { id: 'zhipu', label: '智谱', base: 'https://open.bigmodel.cn/api/paas/v4', keyUrl: 'https://open.bigmodel.cn/usercenter/apikeys', prefer: /flash/, defaultModel: 'glm-4-flash' },
  { id: 'siliconflow', label: '硅基流动', base: 'https://api.siliconflow.cn/v1', keyUrl: 'https://cloud.siliconflow.cn/account/ak', prefer: /DeepSeek-V3|Qwen3/, defaultModel: 'deepseek-ai/DeepSeek-V3' },
  { id: 'openrouter', label: 'OpenRouter', base: 'https://openrouter.ai/api/v1', keyUrl: 'https://openrouter.ai/keys', defaultModel: 'openai/gpt-4o-mini' },
  { id: 'ollama', label: 'Ollama', base: 'http://localhost:11434/v1', noKey: true },
  { id: 'custom', label: '其他', base: '' },
]
