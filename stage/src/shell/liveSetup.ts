// 直播间's own settings, beside the start options: its limits (30 minutes and 100 lines unless changed, as its panel
// had), what the characters do while no chat comes in, and in the desktop app a game (Minecraft through Airicraft,
// Factorio through Autorio) or a game window the model sees. Kept for this window; the start (shell/start.ts) reads
// them.
import { useSyncExternalStore } from 'react'
import { validGamePort, type AiriGameConfig } from '../../../protocol/src/airiGame'
import { warmupNow } from '../sessions/budget'

export type LiveSetup = {
  minutes: number
  maxGenerations: number
  /** with no chat coming in: wait quietly (0), or say something every 30, 60 or 120 seconds; null (until chosen): every
   *  30 seconds while no chat source is connected, else wait quietly, following it as it connects or drops (warmupFor) */
  warmupSeconds: 0 | 30 | 60 | 120 | null
  game: AiriGameConfig['game'] | 'window'
  minecraftVision: boolean
  eventsPort: string
  rconPort: string
  /** a game window whose frame goes to the model with each answer; '' for none */
  windowId: string
}

const KEY = 'livliv-stage:live-setup'
const MINUTES = new Set([1, 15, 30, 60, 120])
const WARMUPS = new Set<0 | 30 | 60 | 120 | null>([0, 30, 60, 120, null])
const DEFAULTS: LiveSetup = { minutes: 30, maxGenerations: 100, warmupSeconds: null, game: 'window', minecraftVision: false, eventsPort: '8080', rconPort: '24180', windowId: '' }

/** reads persisted limits & warm-up cadence, ignoring invalid values */
export function readLiveSetup(raw: string | null): Pick<LiveSetup, 'minutes' | 'maxGenerations' | 'warmupSeconds'> {
  const out: Pick<LiveSetup, 'minutes' | 'maxGenerations' | 'warmupSeconds'> = { minutes: DEFAULTS.minutes, maxGenerations: DEFAULTS.maxGenerations, warmupSeconds: DEFAULTS.warmupSeconds }
  if (!raw) return out
  try {
    const v = JSON.parse(raw) as Record<string, unknown>
    if (typeof v?.minutes === 'number' && MINUTES.has(v.minutes)) out.minutes = v.minutes
    if (typeof v?.maxGenerations === 'number' && Number.isInteger(v.maxGenerations) && v.maxGenerations >= 1 && v.maxGenerations <= 500) out.maxGenerations = v.maxGenerations
    if (v?.warmupSeconds === null || (typeof v?.warmupSeconds === 'number' && WARMUPS.has(v.warmupSeconds as 0 | 30 | 60 | 120))) out.warmupSeconds = v.warmupSeconds as 0 | 30 | 60 | 120 | null
  } catch { /* ignore malformed saved setup */ }
  return out
}

function loadInitial(): LiveSetup {
  try { return { ...DEFAULTS, ...readLiveSetup(typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)) } }
  catch { return { ...DEFAULTS } }
}

let state: LiveSetup = loadInitial()
const listeners = new Set<() => void>()

export const liveSetup = {
  get: () => state,
  set(change: Partial<LiveSetup>) {
    state = { ...state, ...change }
    if ('minutes' in change || 'maxGenerations' in change || 'warmupSeconds' in change) {
      try { localStorage.setItem(KEY, JSON.stringify({ minutes: state.minutes, maxGenerations: state.maxGenerations, warmupSeconds: state.warmupSeconds })) } catch { /* private mode */ }
    }
    listeners.forEach((listener) => listener())
  },
}
/** what the characters do with no chat coming in, as the options show it: the choice made, else what the automatic
 *  one does now (sessions/budget.ts warmupNow, which a running 直播间 follows as Twitch connects or drops) */
export const warmupFor = (s: Pick<LiveSetup, 'warmupSeconds'>, chatSource: boolean) => warmupNow(s.warmupSeconds, chatSource) as 0 | 30 | 60 | 120
/** a chat source is connected (connecting doesn't count: a connect that never finishes leaves no chat coming in) */
export const chatSourceOn = (status: 'off' | 'connecting' | 'on' | 'error') => status === 'on'
/** a live session's game and window are chosen for it: once it ends, the next one starts without them (the window may
 *  be gone, and the list is asked again) */
export function endLive() { if (state.game !== 'window' || state.windowId) liveSetup.set({ game: 'window', windowId: '' }) }
export function useLiveSetup() {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener) } }, liveSetup.get)
}

/** what the setup asks of a start: AIRI when a game or a window is chosen; the game's connection; whether its ports
 *  are usable */
export function liveGame(s: LiveSetup) {
  const game: AiriGameConfig | undefined = s.game === 'window' ? undefined
    : s.game === 'minecraft' ? { game: s.game, vision: s.minecraftVision } : { game: s.game, eventsPort: Number(s.eventsPort), rconPort: Number(s.rconPort) }
  return {
    needsAiri: s.game !== 'window' || !!s.windowId, game, windowId: s.windowId,
    portsReady: s.game !== 'factorio' || (validGamePort(Number(s.eventsPort)) && validGamePort(Number(s.rconPort))),
  }
}
