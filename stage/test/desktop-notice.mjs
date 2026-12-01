// livliv.ai/stage's note on the desktop app (DesktopNotice.tsx) and web-only trimming, on the site's build with the
// site faked: closing the start page or finishing the demo never ambushes visitors with an unsolicited notice; instead
// it opens contextually from OBS output, Settings → General's compact desktop card / About, or local model hints, and
// hides desktop-only dead stubs (全局热键 tab, 3 desktop sections). Never with the sign-in prompt, on a phone, in OBS,
// or in the desktop app.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { freePort, startVite, testTimeout } from './vite.mjs'

const RELEASES = 'https://github.com/livliv-dev/vtuber-stage/releases/latest'
const errors = []
let server, browser
let signedIn = true
try {
  const port = await freePort(); server = await startVite({ port, env: { VITE_STAGE_HOST: 'livliv' } })
  const origin = 'http://127.0.0.1:' + port
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
  /** app: the desktop app showing livliv.ai/stage (its bridge on the page) */
  const context = async ({ locale = 'zh-Hans', phone = false, userAgent, app = false } = {}) => {
    const c = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: phone, hasTouch: phone, ...(userAgent ? { userAgent } : {}) })
    await c.addInitScript((l) => {
      localStorage.setItem('livliv-stage:locale', l); localStorage.setItem('livliv-stage:coached', '1')
      window.opened = []
      window.open = (url, target) => { window.opened.push([String(url), target]); return null }
    }, locale)
    if (app) await c.addInitScript(() => {
      window.livlivDesktop = { version: 'test', platform: 'darwin', requests: { begin: async () => 'r', cancel: async () => {} }, onCommand: () => () => {},
        hotkeys: { list: async () => [], set: async () => [], enabled: async () => false, enable: async () => [], reset: async () => [] } }
    })
    await c.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.pathname === '/api/me') return route.fulfill({ json: signedIn ? { signed_in: true, email: 'member@example.test', points: 10, plan: 'free', stage_line_points: 0.3 } : { signed_in: false } })
      if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, json: { detail: 'none' } })
      return url.hostname === '127.0.0.1' || ['blob:', 'data:'].includes(url.protocol) ? route.continue() : route.abort()
    })
    return c
  }
  const visit = async (c, { clock = false } = {}) => {
    const page = await c.newPage()
    page.setDefaultTimeout(testTimeout(30000)); page.on('pageerror', (e) => errors.push(e.message))
    if (clock) await page.clock.install()
    await page.goto(origin + '/', { waitUntil: 'networkidle' })
    return page
  }
  const notice = (page) => page.locator('.desktop-notice')
  const none = async (page, why) => { await page.waitForTimeout(500); assert.equal(await notice(page).count(), 0, why) }

  // 1. First visit: closing StartPage or stopping the demo does NOT ambush the user with DesktopNotice.
  //    OBS output exposes the cover warning & contextual desktop link, which opens DesktopNotice cleanly.
  signedIn = true
  let c = await context()
  let page = await visit(c)
  await page.locator('.start-overlay .start-page').waitFor()
  await none(page, 'not with the start page')
  await page.waitForFunction(() => { const a = [...window.__stage.actors.values()]; return a.length === 3 && a.every((x) => x.status === 'ready') }, null, { timeout: testTimeout(60000) })
  await page.locator('.start-overlay .welcome-demo').click()
  await page.waitForFunction(() => window.__stage.conversation().running)
  await page.evaluate(() => window.__stage.talk.stop())
  await none(page, 'not unsolicited after the demo ends')

  // OutputPanel: hides transparent background, surfaces cover warning, and links to DesktopNotice
  await page.locator('.topbar .output-button').click()
  const obs = page.locator('.output-settings')
  await obs.waitFor()
  assert.equal(await obs.getByRole('button', { name: '透明背景', exact: true }).count(), 0, 'no transparent background on web')
  assert.equal(await obs.locator('.output-web-note').isVisible(), true, 'web cover warning visible outside collapsed details')
  await obs.locator('.output-desktop-link').click()
  await notice(page).waitFor()
  assert.equal(await obs.count(), 0, 'OBS popover closed under the notice')
  assert.equal(await notice(page).locator('.big').innerText(), '网页版的限制')
  assert.deepEqual(await notice(page).locator('li').allInnerTexts(), ['同台角色上限为 15 个角色且数量多更容易卡顿（桌面版为 30 个）', 'OBS 只能用绿幕，输出窗口被完全挡住时画面会停',
    '没有好友联播', '不能用手机面捕（iFacialMocap）和 VMC/OSC', '没有全局热键，切到游戏里就控制不了角色', '接不了 Ollama、Voicebox 等本机的模型和声音，以及其他接口', 'AI 不能看窗口、玩游戏'],
  "the browser's limits, each still true of the web version")
  const project = notice(page).locator('.hint.after a')
  assert.deepEqual([await project.innerText(), await project.getAttribute('href'), await project.getAttribute('target')], ['VTuber Stage', 'https://github.com/livliv-dev/vtuber-stage', '_blank'], 'the closing line links the project on GitHub')
  assert.match(await notice(page).locator('.hint.after').innerText(), /^欢迎使用桌面端，以及关注我们的开源项目 VTuber Stage$/)
  await notice(page).getByRole('button', { name: '下载桌面版' }).click()
  assert.deepEqual(await page.evaluate(() => window.opened), [[RELEASES, '_blank']], "GitHub's latest release, in a new tab")
  await notice(page).waitFor({ state: 'detached' })

  // Settings on web: no dead 全局热键 tab, no 3 desktop stub sections; compact .desktop-more card & About link open DesktopNotice
  await page.locator('.topbar button[title="设置"]').click()
  const settings = page.locator('.popover.settings')
  await settings.waitFor()
  assert.equal(await settings.locator('.settings-tabs button', { hasText: '全局热键' }).count(), 0, 'no dead 全局热键 tab on web')
  assert.equal(await settings.locator('.network-panel, .stage-api, .neuro-panel').count(), 0, 'desktop-only stub panels collapsed on web')
  await settings.locator('.desktop-more button', { hasText: '查看网页版与桌面版区别' }).click()
  await notice(page).waitFor()
  assert.equal(await page.locator('.popover.settings').count(), 0, 'settings closed under it')
  await page.keyboard.press('Escape')
  await notice(page).waitFor({ state: 'detached' })

  // Settings › General › About › 桌面版 still opens it too
  await page.locator('.topbar button[title="设置"]').click()
  await settings.locator('.general-about button.link', { hasText: '桌面版' }).click()
  await notice(page).waitFor()
  await page.keyboard.press('Escape')
  await notice(page).waitFor({ state: 'detached' })
  await c.close()

  // 2. English locale + closing start page does not auto-open; local model hint opens DesktopNotice
  c = await context({ locale: 'en' })
  page = await visit(c)
  await page.locator('.start-overlay .start-page .close').click()
  await none(page, 'closing start page stays clean without an unsolicited wall')
  await page.locator('.topbar button[title="Settings"]').click()
  const enSettings = page.locator('.popover.settings')
  await enSettings.locator('.settings-tabs button', { hasText: 'Connect' }).click()
  const modelFold = enSettings.locator('[data-section="model"] button.fold')
  if (await modelFold.count()) await modelFold.click()
  await enSettings.locator('.desktop-hint-link').click()
  await notice(page).waitFor()
  assert.equal(await notice(page).locator('.big').innerText(), 'Limits of the web version')
  assert.equal(await notice(page).locator('.hint.after').innerText(), 'Try the desktop app, and follow our open-source project VTuber Stage')
  await notice(page).getByRole('button', { name: 'Keep using the web version' }).click()
  await notice(page).waitFor({ state: 'detached' })
  assert.deepEqual(await page.evaluate(() => window.opened), [])
  await c.close()

  // 3. Guest: opened DesktopNotice yields to GuestGate (never shown together) and returns once signed in
  signedIn = false
  c = await context()
  page = await visit(c, { clock: true })
  await page.locator('.start-overlay .start-page .close').click()
  await page.locator('.topbar button[title="设置"]').click()
  await page.locator('.desktop-more button', { hasText: '查看网页版与桌面版区别' }).click()
  await notice(page).waitFor()
  await page.clock.fastForward(181_000)
  await page.locator('.guest-gate').waitFor()
  assert.equal(await notice(page).count(), 0, 'never with the sign-in prompt')
  signedIn = true
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await page.locator('.guest-gate').waitFor({ state: 'detached' })
  await notice(page).waitFor()
  await c.close()

  // 4. Phone: its own intro, no notice
  c = await context({ phone: true })
  page = await visit(c)
  await page.locator('.phone-intro').waitFor()
  await none(page, 'not on a phone')
  await c.close()

  // 5. OBS's own browser: never shows desktop notice links or card
  c = await context({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36 OBS/31.0.2' })
  page = await visit(c)
  await page.locator('.start-overlay .start-page .close').click()
  await page.locator('.topbar .output-button').click()
  assert.equal(await page.locator('.output-desktop-link').count(), 0, 'never offered in OBS')
  await none(page, 'never in OBS')
  await c.close()

  // 6. About › 桌面版 with settings opened from the mixer: back to the stage, no popover left over the notice
  c = await context()
  page = await visit(c)
  await page.locator('.start-overlay .start-page .close').click()
  await page.locator('.topbar button[title="调音台"]').click()
  await page.locator('.mixer-settings').click()
  await page.locator('.settings-tabs button', { hasText: '通用' }).click()
  await page.locator('.general-about button.link', { hasText: '桌面版' }).click()
  await notice(page).waitFor()
  assert.equal(await page.locator('.popover').count(), 0, 'no card left open over it')
  await c.close()

  // 7. Desktop app showing livliv.ai/stage: never shows DesktopNotice or .desktop-more card
  c = await context({ app: true })
  page = await visit(c)
  await page.locator('.start-overlay .start-page .close').click().catch(() => {})
  await page.locator('.topbar button[title="设置"]').click()
  await page.locator('.popover.settings').waitFor()
  assert.equal(await page.locator('.desktop-more').count(), 0, 'desktop app shows real desktop controls, not web promo')
  assert.equal(await page.locator('.settings-tabs button', { hasText: '全局热键' }).count(), 1, 'desktop app keeps 全局热键 tab')
  await none(page, 'never in the desktop app')
  await c.close()

  assert.deepEqual(errors, [])
  console.log('test:desktop-notice passed')
} finally {
  await browser?.close(); server?.kill('SIGTERM')
}
