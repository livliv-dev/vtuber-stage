import type { Features } from '../core/platform'

export type SettingsTabId = 'general' | 'ai' | 'hotkeys' | 'account'
export type SettingsSectionId = 'livliv' | 'model' | 'speech' | 'realtime'
export type SettingsEntry = {
  label: string
  words: string
  tab: SettingsTabId
  section?: SettingsSectionId
  desktop?: 'shell' | 'hotkeys'
  points?: boolean
}

/** what the settings search finds: each setting by the words people look for it with, and the tab it is on */
export const SETTINGS_INDEX: SettingsEntry[] = [
  { label: '用 livliv.ai', words: 'livliv 积分 points 声音 文字 语音识别', tab: 'ai', section: 'livliv', points: true },
  { label: '文字模型', words: '模型 密钥 key api openai deepseek qwen 百炼 ollama model', tab: 'ai', section: 'model' },
  { label: '声音与语音识别', words: '声音 配音 音色 语音 识别 tts asr voice speech', tab: 'ai', section: 'speech' },
  { label: '一个密钥用于全部', words: '密钥 共用 key', tab: 'ai', section: 'speech' },
  { label: '实时通话', words: '实时 通话 realtime 语音通话', tab: 'ai', section: 'realtime' },
  { label: '界面语言', words: '语言 language 中文 english 日本語', tab: 'general' },
  { label: '画面质量', words: '画质 质量 quality', tab: 'general' },
  { label: '手机与网络追踪', words: '手机 vmc 面捕 追踪 iphone tracking', tab: 'general', desktop: 'shell' },
  { label: '控制接口', words: 'api 接口 控制 streamdeck', tab: 'general', desktop: 'shell' },
  { label: 'Neuro 游戏', words: 'neuro 游戏 game', tab: 'general', desktop: 'shell' },
  { label: '恢复默认设置', words: '重置 恢复 reset', tab: 'general' },
  { label: '全局热键', words: '热键 快捷键 hotkey', tab: 'hotkeys', desktop: 'hotkeys' },
  { label: 'livliv.ai 帐号', words: '帐号 账号 登录 积分 livliv account', tab: 'account' },
]

/** entries usable on this host: hides desktop-only stubs on the web */
export function settingsIndexFor(f: Pick<Features, 'shell' | 'globalHotkeys' | 'points'>): SettingsEntry[] {
  return SETTINGS_INDEX.filter((entry) => {
    if (entry.desktop === 'shell' && !f.shell) return false
    if (entry.desktop === 'hotkeys' && !f.globalHotkeys) return false
    if (entry.points && !f.points) return false
    return true
  })
}
