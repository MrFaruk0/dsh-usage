import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  consumeCodexReset,
  normalizeAntigravityPayload,
  normalizeCodexSnapshot,
  readAntigravity,
  readCodex,
  renderUsageText,
  resetMessage,
  runJsonCommand,
  windowLabel,
} from '../usage-core.js'

const spawnProbe = spawnSync(process.execPath, ['-e', 'process.stdout.write("ok")'], { encoding: 'utf8' })
const CHILD_PROCESSES_BLOCKED = Boolean(spawnProbe.error) || spawnProbe.stdout !== 'ok'
const spawnSkip = CHILD_PROCESSES_BLOCKED ? 'child processes are blocked in this environment' : false

function createTrackedSignal() {
  const controller = new AbortController()
  let activeListeners = 0
  let added = 0
  let removed = 0
  const signal = {
    get aborted() { return controller.signal.aborted },
    addEventListener(type, listener, options) {
      activeListeners++
      added++
      controller.signal.addEventListener(type, listener, options)
    },
    removeEventListener(type, listener, options) {
      activeListeners--
      removed++
      controller.signal.removeEventListener(type, listener, options)
    },
  }
  return {
    signal,
    abort: () => controller.abort(),
    stats: () => ({ activeListeners, added, removed }),
  }
}

test('zh-CN localization covers windows, snapshots, summary text and reset messages', () => {
  assert.equal(windowLabel(300, 'zh-CN'), '5 小时限额')
  assert.equal(windowLabel(10080, 'zh-CN'), '每周限额')
  assert.equal(windowLabel(1440, 'zh-CN'), '1 天限额')
  assert.equal(windowLabel(120, 'zh-CN'), '2 小时限额')
  assert.equal(windowLabel(90, 'zh-CN'), '90 分钟限额')
  assert.equal(windowLabel(null, 'zh-CN'), '限额窗口')

  const codex = normalizeCodexSnapshot({
    ordinaryUsageAllowed: false,
    rateLimits: {
      planType: 'plus',
      primary: { usedPercent: 25, windowDurationMins: 300, resetsAt: 1_800_000_000 },
    },
    rateLimitResetCredits: {
      availableCount: 1,
      credits: [{ status: 'available', title: 'Demo credit', expiresAt: 1_800_086_400 }],
    },
  }, 'zh-CN')
  assert.match(codex.text, /警告：后端当前已禁用常规用量。/)
  assert.match(codex.text, /套餐: plus/)
  assert.match(codex.text, /5 小时限额: 剩余 75%/)
  assert.match(codex.text, /重置/)
  assert.match(codex.text, /重置额度：1 可用/)
  assert.match(codex.text, /到期时间/)

  const agy = normalizeAntigravityPayload({
    status: 'SUCCESS',
    command: {
      data: {
        groups: [{ name: 'Gemini', buckets: [{ window: 'weekly', remaining_fraction: 0.4, reset_time: '2027-01-02T12:00:00Z' }] }],
      },
    },
  }, 'zh-CN')
  assert.match(agy.text, /每周限额: 剩余 40%/)
  assert.match(agy.text, /重置/)

  const summary = renderUsageText({ fetchedAt: 1_800_000_000_000, codex, antigravity: agy }, 'zh-CN')
  assert.match(summary, /^用量快照 · /)
  assert.match(resetMessage('noCredit', 'zh-CN'), /没有可用的重置额度/)
})

test('normalize errors use safe codes and never echo raw provider responses', () => {
  assert.throws(
    () => normalizeAntigravityPayload({ status: 'FAILED', response: 'Sign in again sk-secret-123' }, 'en'),
    error => error.code === 'disconnected' && error.message === 'Sign in again',
  )
  assert.throws(
    () => normalizeAntigravityPayload({ status: 'FAILED', response: 'internal stack sk-secret-456' }, 'en'),
    error => error.code === 'failed' && !/sk-secret-456/.test(error.message),
  )
  assert.throws(
    () => normalizeCodexSnapshot({}, 'en'),
    error => error.code === 'empty',
  )
  assert.throws(
    () => normalizeAntigravityPayload({ status: 'SUCCESS', command: { data: { groups: [] } } }, 'en'),
    error => error.code === 'empty',
  )
})

test('pre-aborted AbortSignal rejects immediately without spawning or adding listeners', async () => {
  const controller = new AbortController()
  controller.abort()
  let addCount = 0
  const signal = {
    get aborted() { return true },
    addEventListener() { addCount++ },
    removeEventListener() {},
  }
  await assert.rejects(
    runJsonCommand('nonexistent-binary-should-not-spawn', [], 5000, signal),
    error => error.name === 'AbortError',
  )
  const codex = await readCodex({ binary: 'nonexistent-binary-should-not-spawn', timeoutMs: 5000, signal })
  const agy = await readAntigravity({ binary: 'nonexistent-binary-should-not-spawn', timeoutMs: 5000, signal })
  await assert.rejects(
    consumeCodexReset({ codexBinary: 'nonexistent-binary-should-not-spawn', timeoutMs: 5000, idempotencyKey: 'k', signal }),
    error => error.name === 'AbortError',
  )
  assert.equal(codex.ok, false)
  assert.equal(codex.error, 'failed')
  assert.equal(agy.ok, false)
  assert.equal(agy.error, 'failed')
  assert.equal(addCount, 0)
})

test('runJsonCommand strips DEEPSEEK_API_KEY case-insensitively and cleans up signal listeners', { skip: spawnSkip }, async () => {
  const keys = ['DEEPSEEK_API_KEY', 'deepseek_api_key', 'DeepSeek_Api_Key']
  const saved = Object.fromEntries(keys.map(key => [key, process.env[key]]))
  const sentinel = 'DSH_USAGE_KEEP_ME'
  process.env.DEEPSEEK_API_KEY = 'secret-upper'
  process.env.deepseek_api_key = 'secret-lower'
  process.env.DeepSeek_Api_Key = 'secret-mixed'
  process.env[sentinel] = 'ok'
  const tracked = createTrackedSignal()
  try {
    const result = await runJsonCommand(
      process.execPath,
      ['-e', 'const found = Object.keys(process.env).filter(k => k.toLowerCase() === "deepseek_api_key"); process.stdout.write(JSON.stringify({ found, keep: process.env.DSH_USAGE_KEEP_ME }))'],
      5000,
      tracked.signal,
    )
    assert.deepEqual(result, { found: [], keep: 'ok' })
    assert.equal(tracked.stats().added, 1)
    assert.equal(tracked.stats().removed, 1)
    assert.equal(tracked.stats().activeListeners, 0)
  } finally {
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key]
      else process.env[key] = saved[key]
    }
    delete process.env[sentinel]
  }
})

test('readAntigravity returns sanitized error codes for missing, disconnected, timeout and failed', { skip: spawnSkip }, async () => {
  const missing = await readAntigravity({ binary: 'definitely-missing-dsh-usage-bin-12345', timeoutMs: 2000, locale: 'zh-CN' })
  assert.equal(missing.ok, false)
  assert.equal(missing.error, 'missing')
  assert.equal(missing.text, '无法读取用量: 未找到 CLI 命令')
  assert.doesNotMatch(missing.text, /definitely-missing-dsh-usage-bin-12345/)

  const failedRun = await readAntigravity({
    binary: process.execPath,
    timeoutMs: 2000,
    locale: 'en',
  })
  assert.equal(failedRun.ok, false)
  assert.equal(failedRun.error, 'failed')
  assert.equal(failedRun.text, 'Could not read usage: Request failed')

  await assert.rejects(
    runJsonCommand(process.execPath, ['-e', 'process.stderr.write("FATAL sk-stderr-leak"); process.exit(2)'], 5000),
    error => error.code === 'failed' && !/sk-stderr-leak/.test(error.message),
  )
  await assert.rejects(
    runJsonCommand(process.execPath, ['-e', 'process.stderr.write("Please sign in again token=sk-auth-leak"); process.exit(1)'], 5000),
    error => error.code === 'disconnected' && error.message === 'Sign in again' && !/sk-auth-leak/.test(error.message),
  )
  await assert.rejects(
    runJsonCommand(process.execPath, ['-e', 'process.stdout.write("{sk-json-leak")'], 5000),
    error => error.code === 'failed' && error.message === 'command did not return JSON' && !/sk-json-leak/.test(error.message),
  )
  await assert.rejects(
    runJsonCommand(process.execPath, ['-e', 'setTimeout(() => {}, 5000)'], 100),
    error => error.code === 'timeout',
  )
})

test('readCodex returns missing for ENOENT and readAntigravity cleans up abort listener on cancel', { skip: spawnSkip }, async () => {
  const missing = await readCodex({ binary: 'definitely-missing-dsh-usage-codex-12345', timeoutMs: 2000 })
  assert.equal(missing.ok, false)
  assert.equal(missing.error, 'missing')
  assert.equal(missing.text, 'Could not read usage: CLI command not found')

  const tracked = createTrackedSignal()
  const promise = readAntigravity({ binary: process.execPath, timeoutMs: 5000, signal: tracked.signal })
  tracked.abort()
  const aborted = await promise
  assert.equal(aborted.ok, false)
  assert.equal(aborted.error, 'failed')
  assert.equal(tracked.stats().activeListeners, 0)
})
