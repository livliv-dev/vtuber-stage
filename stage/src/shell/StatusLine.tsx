// The console's status line: small tags for where things stand, each one a way to change it. 模型, 声音, 直播间,
// 引擎 (AIRI or the standard one, and why), and 公开记忆 / 私聊: the scope the start would get, and the one place to
// choose private, which is offered only for 只有我 with no output on. Running, the
// session's own state joins them.
import { tr } from '../i18n'
import { brainReady, useBrainConfig } from '../brain'
import { chooseEngine, engineReason } from '../brains/select'
import { features } from '../core/platform'
import { talk, useConversation } from '../conversation'
import { useChat } from '../danmaku'
import { participants, useScene, type Goal } from '../scene'
import { useActiveSpeech, voiceRoute } from '../voiceApi'
import { optionsOf } from './goals'
import { planNow, startGoesOut } from './start'
import { readiness } from './checks'
import { useChecks } from './useChecks'

function ChecklistTag({ goal, partner, onChecklist }: { goal: Goal; partner: boolean; onChecklist: () => void }) {
  const { ready, of } = readiness(useChecks(goal, partner))
  return <button className={`st-tag${ready === of ? ' ok' : ' need'}`} onClick={onChecklist}>{tr('准备清单')}<b className="num">{ready}/{of}</b></button>
}

export function StatusLine({ goal, partner, onModel, onVoice, onAudience, onChecklist, onRealtime }: { goal: Goal; partner: boolean; onModel: () => void; onVoice: () => void; onAudience: () => void; onChecklist?: () => void; onRealtime?: () => void }) {
  const { scene } = useScene(), brain = useBrainConfig(), speech = useActiveSpeech(), conv = useConversation(), chat = useChat()
  const ai = participants(scene).filter((c) => c.lines === 'ai' && !c.remote)
  const options = optionsOf(scene.talk, goal, partner), plan = planNow(goal, options)
  const model = brain.kind === 'demo' ? tr('演示') : !brainReady(brain) ? null : brain.kind === 'livliv' ? 'livliv.ai' : brain.model
  // the demo's lines come with their own recorded voices
  const silent = brain.kind === 'demo' ? [] : ai.filter((c) => !c.muted && voiceRoute(c, speech) === 'none')
  const session = conv.running ? conv.mode : 'blocked' in plan ? null : plan.session
  // running: the engine it started on (AIRI, or the standard one for the reason the rule gives); else the one it would
  const engine = session === 'chat' || session === 'live'
    ? conv.running && conv.engine === 'airi' ? { engine: 'airi' as const, reason: 'airi' as const } : chooseEngine(brain, ai, { kind: session }, features)
    : null
  // the scope the session gets: public with any output on, and with what this start turns on itself (a 直播间, a recording)
  const goesOut = startGoesOut(goal, options)
  const scope = conv.running ? conv.scope : conv.output || goesOut ? 'public' : conv.chatScope
  return <div className="status-line" role="group" aria-label={tr('状态')}>
    <button className={`st-tag${model ? ' ok' : ' need'}`} onClick={onModel}>{tr('模型')}<b>{model ?? tr('需要设置')}</b></button>
    {ai.length > 0 && <button className={`st-tag${silent.length ? ' warn' : ' ok'}`} onClick={onVoice}>{tr('声音')}<b>{silent.length ? tr('只有字幕') : '✓'}</b></button>}
    {options.audience === 'live' && <button className="st-tag" onClick={onAudience}>{tr('直播间')}<b>{chat.status === 'on' ? `Twitch ${chat.channel}` : tr('不接弹幕')}</b></button>}
    {ai.length > 0 && (session === 'conversation'
      ? <span className="st-tag quiet" title={tr('多角色自由对谈使用标准对话引擎')}>{tr('引擎')}<b>{tr('标准')}</b></span>
      : engine ? <span className="st-tag quiet" title={engine.engine === 'airi'
        ? (features.vision ? tr('流式逐句回复、工具读取记忆；桌面版支持看窗口与玩游戏') : tr('流式逐句回复、工具读取记忆'))
        : engine.reason === 'cast'
          ? (features.vision ? tr('当前有 {0} 个 AI 角色：使用标准对话引擎（看画面与游戏连接仅支持 1 个 AI 角色）', ai.length) : tr('当前有 {0} 个 AI 角色：使用标准对话引擎', ai.length))
          : engineReason(engine, ai.length)}>{tr('引擎')}<b>{engine.engine === 'airi' ? 'AIRI' : tr('标准（{0}）', engineReason(engine, ai.length))}</b></span> : null)}
    {/* the one place to choose private: only with no output on (OBS, a recording, 好友联播, a 直播间) */}
    <button className={`st-tag scope-tag ${scope}`} aria-label={tr('对话范围')} disabled={conv.running || conv.output || goesOut}
      title={tr(conv.output ? '输出开着，只用公开记忆' : goesOut ? (goal === 'video' ? '录视频时只用公开记忆' : '对直播间时只用公开记忆') : conv.running ? '对话范围' : '切换私聊 / 公开记忆')}
      onClick={() => void talk.setScope(scope === 'private' ? 'public' : 'private')}>{tr(scope === 'public' ? '公开记忆' : '私聊')}</button>
    {conv.running && (conv.mode === 'realtime'
      ? <button className="st-tag live" role="status" onClick={onRealtime}>{tr('实时通话中')}<b className="num">{`${conv.generations}/${conv.generationLimit}`}</b></button>
      : <span className="st-tag live" role="status">{tr(conv.paused ? '已暂停' : conv.waitingAudience ? '等待弹幕' : conv.waitingInput ? '等你说话' : conv.thinking ? '正在思考' : '回应中')}<b className="num">{conv.mode === 'conversation' ? `${conv.turns}/${conv.limit}` : `${conv.generations}/${conv.generationLimit}`}</b></span>)}
    {!conv.running && onChecklist && <ChecklistTag goal={goal} partner={partner} onChecklist={onChecklist} />}
  </div>
}
