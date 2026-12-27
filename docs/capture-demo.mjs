import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const require = createRequire(import.meta.url)

const args = new Set(process.argv.slice(2))
const getArg = (flag, fallback) => {
  const idx = process.argv.indexOf(flag)
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback
}

const DEFAULT_BRAVE = 'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe'
const bravePath = getArg('--brave', process.env.DSH_DEMO_BRAVE || DEFAULT_BRAVE)
const clientOverride = getArg('--client', null)
const clientRev = getArg('--rev', null)
const fixedNow = getArg('--now', String(Date.UTC(2026, 11, 27, 13, 15, 0)))

const wantBefore = args.has('--before')
const wantPng = args.has('--png') || args.has('--all')
const wantFrames = args.has('--frames') || args.has('--gif') || args.has('--all')
const wantGif = args.has('--gif') || args.has('--all')
const wantSmoke = args.has('--smoke') || args.has('--all')

if (!wantBefore && !wantPng && !wantFrames && !wantGif && !wantSmoke) {
  console.log('Usage: node docs/capture-demo.mjs [--before] [--png] [--frames] [--gif] [--smoke] [--all] [--brave <exe>] [--client <path>] [--rev <git-rev>]')
  process.exit(0)
}

if (!fs.existsSync(bravePath)) {
  throw new Error(`Brave executable not found at: ${bravePath}. Pass --brave <path> or set DSH_DEMO_BRAVE.`)
}

const pwPath = path.join(repoRoot, 'node_modules', 'demo-tools', 'node_modules', 'playwright-core')
if (!fs.existsSync(pwPath)) {
  throw new Error('Missing playwright-core. Run: npm install --prefix node_modules/demo-tools react@18 react-dom@18 playwright-core')
}
const { chromium } = require(pwPath)

const ALLOW_FILES = new Map([
  ['/docs/demo.html', { path: path.join(repoRoot, 'docs', 'demo.html'), type: 'text/html; charset=utf-8' }],
  ['/node_modules/demo-tools/node_modules/react/umd/react.production.min.js', {
    path: path.join(repoRoot, 'node_modules', 'demo-tools', 'node_modules', 'react', 'umd', 'react.production.min.js'),
    type: 'application/javascript; charset=utf-8',
  }],
  ['/node_modules/demo-tools/node_modules/react-dom/umd/react-dom.production.min.js', {
    path: path.join(repoRoot, 'node_modules', 'demo-tools', 'node_modules', 'react-dom', 'umd', 'react-dom.production.min.js'),
    type: 'application/javascript; charset=utf-8',
  }],
])

let clientSource = null
if (clientRev) {
  clientSource = execFileSync('git', ['show', `${clientRev}:client.js`], { cwd: repoRoot, encoding: 'utf8' })
} else if (clientOverride) {
  clientSource = fs.readFileSync(path.resolve(clientOverride), 'utf8')
}

function startServer() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0]
      if (urlPath === '/favicon.ico') {
        res.writeHead(204)
        res.end()
        return
      }
      if (urlPath === '/client.js') {
        const body = clientSource !== null
          ? clientSource
          : fs.readFileSync(path.join(repoRoot, 'client.js'), 'utf8')
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' })
        res.end(body)
        return
      }
      const allowed = ALLOW_FILES.get(urlPath)
      if (!allowed || !fs.existsSync(allowed.path)) {
        res.writeHead(404)
        res.end('Not found')
        return
      }
      res.writeHead(200, { 'Content-Type': allowed.type, 'Cache-Control': 'no-store' })
      res.end(fs.readFileSync(allowed.path))
    })
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      resolve({ server, origin: `http://127.0.0.1:${addr.port}` })
    })
  })
}

async function openVariant(browser, origin, opts) {
  const { width = 920, height = 680, ...query } = opts
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`)
  })
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))

  const sp = new URLSearchParams({ capture: '1', now: fixedNow, ...query })
  await page.goto(`${origin}/docs/demo.html?${sp.toString()}`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__demoReady === true, null, { timeout: 10000 })
  await page.waitForTimeout(opts.waitMs ?? 200)
  return { context, page, errors }
}

async function waitStable(page, ms = 180) {
  await page.waitForTimeout(ms)
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

async function main() {
  const { server, origin } = await startServer()
  let browser
  const report = { before: null, png: null, frames: null, gif: null, smoke: [] }

  try {
    // Playwright assigns a fresh temporary user-data-dir automatically; user profile is never touched.
    browser = await chromium.launch({
      executablePath: bravePath,
      headless: true,
      args: [
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-extensions',
        '--disable-background-networking',
        '--disable-sync',
        '--disable-gpu',
      ],
    })

    if (wantBefore) {
      const outPath = path.join(repoRoot, 'node_modules', 'before.png')
      ensureDir(path.dirname(outPath))
      const { context, page, errors } = await openVariant(browser, origin, {
        width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'default',
      })
      await page.screenshot({ path: outPath })
      const selectors = {
        trigger: await page.locator('.usagehub-trigger').count(),
        pop: await page.locator('.usagehub-pop').count(),
        resetButton: await page.locator('.usagehub-reset-button').count(),
      }
      await context.close()
      report.before = { outPath, selectors, errors }
      console.log('[before]', JSON.stringify(report.before))
      if (errors.length) process.exitCode = 1
    }

    if (wantPng) {
      const outPath = path.join(repoRoot, 'docs', 'demo.png')
      const { context, page, errors } = await openVariant(browser, origin, {
        width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'default',
      })
      await page.screenshot({ path: outPath })
      await context.close()
      report.png = { outPath, errors }
      console.log('[png]', JSON.stringify(report.png))
      if (errors.length) process.exitCode = 1
    }

    if (wantFrames) {
      const framesDir = path.join(repoRoot, 'node_modules', 'demo-frames')
      ensureDir(framesDir)
      const manifest = []
      const { context, page, errors } = await openVariant(browser, origin, {
        width: 820, height: 780, view: 'popover', open: '0', theme: 'dark', locale: 'en', scenario: 'default', waitMs: 200,
      })

      const snap = async (name, durationMs) => {
        const file = path.join(framesDir, name)
        await page.screenshot({ path: file })
        manifest.push({ file: name, durationMs })
      }

      // 1. Composer bar closed
      await snap('01-closed.png', 900)

      // 2. Click real trigger -> popover open
      await page.click('.usagehub-trigger')
      await waitStable(page, 260)
      await snap('02-open.png', 2000)

      // 3. Click resets toggle -> show available reset credits, then click first Use -> confirm panel visible
      const toggleBtn = page.locator('.usagehub-resets-toggle')
      if (await toggleBtn.count()) {
        await toggleBtn.click()
        await waitStable(page, 240)
        await snap('03-resets-list.png', 1600)

        const resetBtn = page.locator('.usagehub-reset-button').first()
        if (await resetBtn.count()) {
          await resetBtn.click()
          await waitStable(page, 220)
          await snap('04-confirm.png', 2100)

          // 4. Click cancel button -> back to resets list
          const cancelBtn = page.locator('.usagehub-confirm button').first()
          if (await cancelBtn.count()) {
            await cancelBtn.click()
            await waitStable(page, 200)
            await snap('05-after-cancel.png', 1000)
          }
        }
      }

      // 5. Close popover via Escape
      await page.keyboard.press('Escape')
      await waitStable(page, 220)
      await snap('06-closed-end.png', 700)

      await context.close()
      const manifestPath = path.join(framesDir, 'manifest.json')
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2))
      report.frames = { framesDir, count: manifest.length, manifestPath, errors }
      console.log('[frames]', JSON.stringify(report.frames))

      if (wantGif) {
        const outGif = path.join(repoRoot, 'docs', 'demo.gif')
        execFileSync('py', ['-3', path.join(repoRoot, 'docs', 'build-gif.py'), '--frames', framesDir, '--manifest', manifestPath, '--out', outGif], {
          stdio: 'inherit',
        })
        report.gif = { outGif, bytes: fs.statSync(outGif).size }
        console.log('[gif]', JSON.stringify(report.gif))
      }
    }

    if (wantSmoke) {
      const smokeDir = path.join(repoRoot, 'node_modules', 'demo-smoke')
      ensureDir(smokeDir)

      const variants = [
        { name: 'old-host', width: 480, height: 720, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'old-host' },
        { name: 'wallet-error', width: 480, height: 720, view: 'popover', open: '1', theme: 'dark', locale: 'tr', scenario: 'wallet-error' },
        { name: 'wallets', width: 320, height: 500, view: 'popover', open: '1', theme: 'light', locale: 'tr', scenario: 'wallets' },
        { name: 'stale', width: 320, height: 520, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'stale' },
        { name: 'tr-settings', width: 320, height: 620, view: 'settings', open: '0', theme: 'light', locale: 'tr', scenario: 'disconnected' },
        { name: 'en-dark-popover', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'default' },
        { name: 'en-light-popover', width: 820, height: 780, view: 'popover', open: '1', theme: 'light', locale: 'en', scenario: 'default' },
        { name: 'tr-dark-popover', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'tr', scenario: 'default' },
        { name: 'zh-CN-dark-popover', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'zh-CN', scenario: 'default' },
        { name: 'zh-dark-popover', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'zh', scenario: 'default' },
        { name: 'narrow-dark-popover', width: 390, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'default' },
        { name: 'narrow-light-popover', width: 390, height: 780, view: 'popover', open: '1', theme: 'light', locale: 'en', scenario: 'default' },
        { name: 'loading', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'loading', waitMs: 220 },
        { name: 'empty', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'empty' },
        { name: 'single', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'single' },
        { name: 'partial', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'partial' },
        { name: 'low', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'low' },
        { name: 'zero', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'zero' },
        { name: 'confirm', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'confirm' },
        { name: 'disconnected', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'disconnected' },
        { name: 'failure', width: 820, height: 780, view: 'popover', open: '1', theme: 'dark', locale: 'en', scenario: 'failure' },
        { name: 'settings-dark', width: 820, height: 760, view: 'settings', open: '0', theme: 'dark', locale: 'en', scenario: 'default' },
        { name: 'settings-light', width: 820, height: 760, view: 'settings', open: '0', theme: 'light', locale: 'en', scenario: 'default' },
      ]

      for (const v of variants) {
        const { name, ...opts } = v
        const { context, page, errors } = await openVariant(browser, origin, opts)
        const outPath = path.join(smokeDir, `${name}.png`)
        await page.screenshot({ path: outPath, fullPage: opts.view === 'settings' })
        const panel = page.locator('.usagehub')
        const text = await panel.innerText()
        if (opts.view === 'popover') {
          const color = await page.locator('.usagehub-pop').evaluate(el => getComputedStyle(el).backgroundColor)
          assert.equal(color, opts.theme === 'dark' ? 'rgb(35, 35, 36)' : 'rgb(255, 255, 255)')
        }
        if (name === 'old-host') {
          assert.match(text, /Quit DSH completely/)
          assert.doesNotMatch(text, /Sign in to DeepSeek/)
          assert.match(text, /72% left/)
        }
        if (name === 'wallet-error') {
          assert.match(text, /Cüzdan okunamadı/)
          await page.getByRole('button', { name: 'Tekrar dene DeepSeek' }).click()
          await page.getByText('API kullanılabilir').waitFor()
        }
        assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1), `Horizontal overflow: ${name}`)
        if (name === 'wallets') assert.ok(text.includes('0,00000000000000000005') && text.includes('CNY'))
        if (name === 'single') assert.equal(await panel.locator('section').count(), 1)
        if (name === 'disconnected') assert.match(text, /No providers to show/)
        if (name === 'stale') {
          assert.match(text, /Last known/)
          await panel.locator('.usagehub-resets-toggle').click()
          assert.ok(await panel.locator('.usagehub-reset-button').first().isDisabled())
        }
        if (name === 'loading') assert.equal(await panel.locator('.uh-skeleton').count(), 3)
        if (name === 'partial') assert.match(text, /Request timed out/)
        if (name === 'zero') {
          assert.match(text, /Insufficient balance/)
          assert.match(text, /Resets:\s*0/)
          await panel.locator('.usagehub-resets-toggle').click()
          await panel.getByText('No reset credits available.').waitFor()
        }
        if (name === 'low') assert.ok(await panel.locator('.uh-low').count())
        if (name === 'en-dark-popover') {
          assert.match(text, /Resets:\s*2/)
          await panel.locator('.usagehub-resets-toggle').click()
          assert.equal(await panel.locator('.usagehub-reset-button').count(), 2)
          await waitStable(page, 220)
          await page.screenshot({ path: path.join(smokeDir, 'en-dark-popover-resets.png') })
          assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Horizontal overflow: en-dark-popover-resets')
          await panel.locator('.usagehub-reset-button').nth(1).click()
          await panel.locator('.usagehub-confirm button').last().click()
          await panel.getByText('Eligible limits reset.').waitFor()
          assert.deepEqual(await page.evaluate(() => window.mockCalls.find(([id]) => id === 'reset')), ['reset', 'credit-demo-2'])
          assert.match(await panel.innerText(), /Resets:\s*1/)
        }
        if (name === 'tr-dark-popover') {
          assert.match(text, /Kullanım ve limitler/)
          assert.match(text, /Sıfırlama hakkı:\s*2/)
          await panel.locator('.usagehub-resets-toggle').click()
          await panel.locator('.usagehub-reset-button').first().click()
          await waitStable(page, 220)
          await page.screenshot({ path: path.join(smokeDir, 'tr-dark-popover-confirm.png') })
          assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Horizontal overflow: tr-dark-popover-confirm')
        }
        if (name === 'zh-CN-dark-popover') assert.match(text, /用量与限额/)
        const selectors = {
          trigger: await page.locator('.usagehub-trigger').count(),
          pop: await page.locator('.usagehub-pop').count(),
          settings: await page.locator('.usagehub-settings').count(),
          resetsToggle: await page.locator('.usagehub-resets-toggle').count(),
          resetButton: await page.locator('.usagehub-reset-button').count(),
          confirm: await page.locator('.usagehub-confirm').count(),
        }
        if (name === 'confirm') {
          assert.equal(await page.evaluate(() => document.activeElement.innerText), 'Cancel')
          await page.keyboard.press('Escape')
          await page.locator('.usagehub-reset-button').first().waitFor()
          assert.equal(await page.locator('.usagehub-confirm').count(), 0)
          await page.keyboard.press('Escape')
          await page.locator('.usagehub-pop').waitFor({ state: 'detached' })
          assert.ok(await page.evaluate(() => document.activeElement.matches('.usagehub-trigger') && !window.mockCalls.some(([id]) => id === 'reset')))
        }
        if (name === 'single') {
          assert.match(text, /Resets:\s*1/)
          await panel.locator('.usagehub-resets-toggle').click()
          assert.equal(await panel.locator('.usagehub-reset-button').count(), 1)
          await panel.locator('.usagehub-reset-button').first().click()
          await panel.locator('.usagehub-confirm button').last().click()
          await panel.getByText('Eligible limits reset.').waitFor()
          assert.deepEqual(await page.evaluate(() => window.mockCalls.find(([id]) => id === 'reset')), ['reset', 'credit-single-1'])
          assert.match(await panel.innerText(), /Resets:\s*0/)
        }
        if (name === 'en-light-popover') {
          await page.getByRole('button', { name: 'Manage providers' }).click()
          await page.getByRole('checkbox', { name: /Codex/ }).uncheck()
          await page.getByRole('button', { name: 'Refresh Antigravity' }).click()
          await page.getByRole('button', { name: 'Back' }).click()
          assert.equal(await panel.locator('section').count(), 2)
          assert.deepEqual(await page.evaluate(() => window.mockCalls.filter(([, mode]) => mode === 'force')), [['antigravity', 'force']])
        }
        await context.close()
        const ok = errors.length === 0 &&
          (opts.view === 'settings' ? selectors.settings === 1 : (selectors.trigger === 1 && selectors.pop === 1)) &&
          (opts.scenario === 'confirm' ? selectors.confirm === 1 : true)
        report.smoke.push({ name, ok, selectors, errors })
      }
      const passed = report.smoke.filter((s) => s.ok).length
      console.log(`[smoke] ${passed}/${report.smoke.length} passed -> ${smokeDir}`)
      for (const s of report.smoke.filter((x) => !x.ok)) {
        console.log('  FAIL:', JSON.stringify(s))
      }
      if (passed !== report.smoke.length) process.exitCode = 1
    }
  } finally {
    if (browser) await browser.close().catch(() => {})
    server.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
