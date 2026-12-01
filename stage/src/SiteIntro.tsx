import { PRODUCT } from './core/product'
import { tr } from './i18n'
// livliv.ai/stage's first visit. On a computer: three featured characters already stand on the stage, one button plays
// their 20-second conversation (recorded voices, subtitles), and three ways in that need no account and no key to try:
// the camera, your own model's key, your own character. On a phone: the same conversation to watch, and the rest on
// a computer (the editor needs room, a camera and keys).
import { useState, type FormEvent } from 'react'
import { Camera, Check, Copy, KeyRound, LoaderCircle, MessageCircle, Pause, Play, SendHorizontal, Square, UserPlus, X } from 'lucide-react'
import { brainReady, useBrainConfig } from './brain'
import { talk, useConversation } from './conversation'
import type { Line } from './core/lines'
import { features } from './core/platform'
import { signInUrl } from './host'
import { openCreate } from './livliv'
import { participants, uid, useScene } from './scene'

const CAST = ['d03ft', 'k01', 'v04']
const avatar = (id: string) => `${import.meta.env.BASE_URL}characters/${id}/avatar.webp`

function DemoButton({ onDemo }: { onDemo: () => Promise<void> }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const play = async () => { setBusy(true); setError(''); try { await onDemo() } catch (e) { setError((e as Error).message) } finally { setBusy(false) } }
  return <>
    <button className="welcome-demo" disabled={busy} onClick={() => void play()}>
      <span className="welcome-cast" aria-hidden="true">{CAST.map((id) => <img key={id} src={avatar(id)} alt="" />)}</span>
      <span className="welcome-demo-copy"><b>{tr('Nana、Sena 与 Kai 三人聊天')}</b><span>{tr('约 20 秒，角色自己的声音、动作和字幕')}</span></span>
      <span className="welcome-play">{busy ? <LoaderCircle size={16} className="spin" /> : <Play size={16} />}{tr('看演示')}</span>
    </button>
    {error && <p className="hint error" role="alert">{error}</p>}
  </>
}

/** a computer's first visit: over the stage, until one of its ways is taken or it is closed */
export function SiteWelcome({ onDemo, onCamera, onModel, onCharacter, onClose }: {
  onDemo: () => Promise<void>; onCamera: () => void; onModel: () => void; onCharacter: () => void; onClose: () => void
}) {
  const ways = [
    { icon: Camera, title: '用摄像头试', hint: '你的表情带动角色，不用账号', act: onCamera },
    { icon: KeyRound, title: '接自己的模型', hint: '填上你的密钥，让角色们自己聊', act: onModel },
    { icon: UserPlus, title: '放自己的角色', hint: 'livliv.ai 的角色、VRM 或 PNG 立绘', act: onCharacter },
  ]
  return <div className="site-welcome card" role="dialog" aria-label={tr('欢迎来到 {0}', PRODUCT.name)} onPointerDown={(e) => e.stopPropagation()}>
    <button className="icon close" aria-label={tr('关闭')} onClick={onClose}><X size={16} /></button>
    <p className="big">{tr('你的 AI 虚拟主播工作室')}</p>
    <p className="hint">{tr('给角色设定好性格，几分钟它就能和你聊天，或者直接开播。也可以自己来演。')}</p>
    <DemoButton onDemo={onDemo} />
    <div className="site-ways">
      {ways.map((w) => <button key={w.title} className="workflow-tile" onClick={w.act}><w.icon size={18} /><b>{tr(w.title)}</b><span>{tr(w.hint)}</span></button>)}
    </div>
  </div>
}

/** a phone: the conversation to watch, or lightweight single-character chat when ready; the editor on a computer */
export function PhoneIntro({ onDemo }: { onDemo: () => Promise<void> }) {
  const conv = useConversation(), brain = useBrainConfig(), { scene } = useScene()
  const [copied, setCopied] = useState(false)
  const [line, setLine] = useState(''), [sending, setSending] = useState(false), [chatError, setChatError] = useState('')
  const ai = participants(scene).filter((c) => c.lines === 'ai' && !c.remote)
  const [picked, setPicked] = useState('')
  const target = ai.find((c) => c.id === picked) ?? ai[0]
  const canChat = !!target && brain.kind !== 'demo' && brainReady(brain)
  const copy = async () => {
    try { await navigator.clipboard.writeText(location.origin + location.pathname); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* the address bar has it */ }
  }
  const send = async (event: FormEvent) => {
    event.preventDefault()
    const text = line.trim()
    if (!text || sending) return
    setChatError('')
    if (conv.running && conv.mode === 'chat') {
      setLine('')
      void talk.say(text)
      return
    }
    if (!target) return
    const firstLine: Line = { id: uid(), who: 'me', name: tr('我'), text: text.slice(0, 200), emotion: 'neutral', action: 'none', to: null, human: true }
    setSending(true); setLine('')
    try { await talk.startChat('private', target.id, { line: firstLine, transcribed: false }) }
    catch (error) { setLine(text); setChatError(error instanceof Error ? error.message : String(error)) }
    finally { setSending(false) }
  }
  if (conv.running && conv.mode === 'chat') return <div className="phone-intro running phone-chat card" onPointerDown={(e) => e.stopPropagation()}>
    <div className="phone-chat-head">
      <b>{target?.name ?? PRODUCT.name}</b>
      <span className="hint">{tr(conv.thinking ? '正在思考' : conv.speaking ? '回应中' : '等你说话')}</span>
      <button className="icon" aria-label={tr('停止')} onClick={talk.stop}><Square size={14} /></button>
    </div>
    {(chatError || conv.error) && <p className="hint error" role="alert">{chatError || conv.error}</p>}
    <form className="phone-chat-form" onSubmit={(e) => void send(e)}>
      <input value={line} placeholder={tr('和 {0} 聊点什么…', target?.name ?? '')} aria-label={tr('和角色说话')} onChange={(e) => setLine(e.target.value)} />
      <button type="submit" className="primary icon" aria-label={tr('发送')} disabled={!line.trim() || !!conv.thinking}><SendHorizontal size={15} /></button>
    </form>
  </div>
  if (conv.running) return <div className="phone-intro running" onPointerDown={(e) => e.stopPropagation()}>
    {conv.paused ? <button onClick={talk.resume}><Play size={14} />{tr('继续')}</button> : <button onClick={talk.pause}><Pause size={14} />{tr('暂停')}</button>}
    <button className="icon" aria-label={tr('停止')} onClick={talk.stop}><Square size={14} /></button>
  </div>
  return <div className="phone-intro card" onPointerDown={(e) => e.stopPropagation()}>
    <img className="phone-mark" src={`${import.meta.env.BASE_URL}${PRODUCT.mark}`} alt={PRODUCT.name} />
    <p className="hint">{tr('你的 AI 虚拟主播工作室：会聊天、会记住你，还能直接开播。')}</p>
    <DemoButton onDemo={onDemo} />
    {canChat ? <div className="phone-quick-chat">
      {ai.length > 1 && <div className="phone-chat-pick">{ai.map((c) => <button type="button" key={c.id} className={c.id === target.id ? 'on' : ''} onClick={() => setPicked(c.id)}>{c.name}</button>)}</div>}
      <form className="phone-chat-form" onSubmit={(e) => void send(e)}>
        <input value={line} placeholder={tr('直接跟 {0} 说一句话…', target.name)} aria-label={tr('和角色说话')} disabled={sending} onChange={(e) => setLine(e.target.value)} />
        <button type="submit" className="primary icon" aria-label={tr('发送')} disabled={!line.trim() || sending}>{sending ? <LoaderCircle size={15} className="spin" /> : <SendHorizontal size={15} />}</button>
      </form>
      {chatError && <p className="hint error" role="alert">{chatError}</p>}
    </div> : features.host === 'site' ? <a className="button primary phone-signin" href={signInUrl()}><MessageCircle size={14} />{tr('登录即可在手机和角色聊天')}</a> : null}
    <p className="hint">{tr('编辑、摄像头和接模型，请在电脑上打开这个页面。')}</p>
    <button onClick={() => void copy()}>{copied ? <Check size={14} /> : <Copy size={14} />}{tr(copied ? '已复制' : '复制链接')}</button>
    {/* making a character works on a phone too: the site's own page */}
    <button className="link" onClick={openCreate}>{tr('在 livliv.ai 创建新角色')}</button>
  </div>
}
