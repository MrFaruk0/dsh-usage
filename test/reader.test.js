import test from 'node:test'
import assert from 'node:assert/strict'
import { createUsageReader, readWithRetry } from '../usage-core.js'

const ok = { ok: true }
const reader = readers => createUsageReader({ timeoutMs: 3000 }, readers)

test('provider reads resolve independently and concurrent refresh joins the command', async () => {
  let calls = 0, finish
  const usage = reader({ codex: () => ok, antigravity: () => new Promise(resolve => { calls++; finish = resolve }) })
  const command = usage.read(true)
  const refresh = usage.readProvider('antigravity', 'force')
  assert.equal((await usage.readProvider('codex', 'normal')).entry, ok)
  assert.equal(await usage.readProvider('antigravity', 'peek'), null)
  assert.equal(calls, 1)
  finish(ok)
  assert.equal((await command).antigravity, (await refresh).entry)
})

test('freshness starts on completion; peek returns stale results without spawning', async t => {
  let now = 0, calls = 0
  t.mock.method(Date, 'now', () => now)
  const usage = reader({ codex: () => { calls++; now += 16000; return ok } })
  const get = mode => usage.readProvider('codex', mode)
  const first = await get('normal')
  assert.equal(first.fetchedAt, 16000)
  assert.equal(await get('normal'), first)
  now += 15000
  assert.equal(await get('peek'), first)
  assert.equal(calls, 1)
  await get('normal')
  await get('force')
  assert.equal(calls, 3)
  now += 300000
  assert.equal(await get('peek'), null)
})

test('failed refresh preserves the last success but forces revalidation', async () => {
  let success = true
  const usage = createUsageReader({ timeoutMs: 500 }, { codex: () => ({ ok: success }) })
  const first = await usage.readProvider('codex', 'normal')
  success = false
  assert.equal((await usage.readProvider('codex', 'force')).entry.ok, false)
  assert.equal(await usage.readProvider('codex', 'peek'), first)
  assert.equal((await usage.readProvider('codex', 'normal')).entry.ok, false)
})

test('a reset detaches old reads without evicting newer results', async () => {
  let finish
  const usage = reader({ codex: () => finish ? ok : new Promise(resolve => { finish = resolve }) })
  const old = usage.readProvider('codex', 'normal')
  usage.clear()
  const current = await usage.readProvider('codex', 'force')
  finish(ok)
  await assert.rejects(old, /invalidated/)
  assert.equal(await usage.readProvider('codex', 'peek'), current)
})

test('retry shares one budget and skips exhausted timeouts', async t => {
  let now = 0
  t.mock.method(Date, 'now', () => now)
  const budgets = []
  await readWithRetry(ms => { budgets.push(ms); now += 500; return { ok: false } }, 3000)
  assert.deepEqual(budgets, [3000, 2500])
  await readWithRetry(ms => { budgets.push(ms); now += ms; return { ok: false } }, 3000)
  assert.deepEqual(budgets, [3000, 2500, 3000])
})
