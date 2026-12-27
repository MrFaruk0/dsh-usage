import test from 'node:test'
import assert from 'node:assert/strict'
import { balanceSource, normalizeBalance, readBalance } from '../balance.js'
import { createUsageReader, renderUsageText } from '../usage-core.js'

const usd = { currency: 'USD', total_balance: '12.48', granted_balance: '2.48', topped_up_balance: '10.00' }
const cny = { currency: 'CNY', total_balance: '0.00000000000000000005', granted_balance: '0', topped_up_balance: '0.00000000000000000005' }
const payload = { is_available: true, balance_infos: [usd, cny] }
const resolveKey = () => ({ key: 'fixture-only' })
const read = (request, options = {}) => readBalance({ resolveKey, request, timeoutMs: 1000, ...options })

test('only exact official API-key candidates and grants are accepted', async () => {
  const endpoint = 'https://api.deepseek.com/user/balance'
  let resolved = 0, calls = 0
  const grant = { kind: 'api-key', endpoint, headers: { Authorization: 'Bearer fixture-only' } }
  const candidate = { kind: 'api-key', endpoint, resolve: () => { resolved++; return grant } }
  const auth = { candidates: spec => spec.destination.url === endpoint && spec.billing === 'api-key' ? [candidate] : [] }
  const source = balanceSource({ get: name => name === 'deepseekAuth' ? auth : null }, 'en', 'test')
  const run = () => read(() => { calls++; return Response.json(payload) }, { resolveKey: source })
  candidate.endpoint = 'https://api.deepseek.com.example.org/user/balance'
  assert.equal((await run()).error, 'unsupported')
  assert.equal(resolved, 0)
  candidate.endpoint = endpoint
  grant.kind = 'account'
  assert.equal((await run()).error, 'unsupported')
  grant.kind = 'api-key'
  grant.endpoint = 'https://proxy.invalid/'
  assert.equal((await run()).error, 'unsupported')
  assert.equal(calls, 0)
  grant.endpoint = endpoint
  assert.equal((await run()).ok, true)
  assert.equal(calls, 1)
})

test('signed-in account uses only public wallet service; never invent totals or availability', async () => {
  const account = { getBalance: () => ({ status: 'ready', value: [{ currency: 'USD', balance: '0E-16' }], bonusWallets: [{ currency: 'CNY', balance: '1E-8' }] }) }
  const source = balanceSource({ get: name => name === 'deepseekAccount' ? account : null }, 'en', 'test')
  const result = await read(() => { throw Error() }, { resolveKey: source })
  assert.equal(result.available, null)
  assert.equal(result.balances[0].total, null)
  assert.equal(result.balances[0].toppedUp, '0E-16')
  assert.equal(result.balances[1].granted, '1E-8')
})

test('pins destination, rejects redirects, projects exact monetary strings and no extra fields', async () => {
  let valid = false
  const result = await read((url, init) => {
    valid = url === 'https://api.deepseek.com/user/balance' && init.method === 'GET' && init.redirect === 'error' &&
      init.headers.Authorization === 'Bearer fixture-only' && init.credentials === 'omit' && !init.body
    return Response.json({ ...payload, debug: 'fixture-only' })
  })
  assert.ok(valid)
  assert.equal(result.available, true)
  assert.deepEqual(result.balances[0], { currency: 'USD', total: '12.48', granted: '2.48', toppedUp: '10.00' })
  assert.equal(result.balances[1].total, cny.total_balance)
  assert.ok(result.text.includes(cny.total_balance))
  assert.ok(!JSON.stringify(result).includes('fixture-only'))
})

test('zero, localized amounts and availability are independent of quota percentages', () => {
  const zero = normalizeBalance({ is_available: false, balance_infos: [{ ...usd, total_balance: '0', topped_up_balance: '0', granted_balance: '0' }] })
  assert.match(zero.text, /Insufficient balance.*\nUSD \$0.00/)
  assert.match(normalizeBalance(payload, 'tr').text, /12,48/)
  assert.match(normalizeBalance(payload, 'zh-CN').text, /充值余额/)
  assert.match(renderUsageText({ fetchedAt: 0, deepseek: zero, codex: {}, antigravity: {} }), /DeepSeek\nInsufficient/)
})

test('missing or unsupported credentials never start a request', async () => {
  let calls = 0
  for (const error of ['missing', 'unsupported']) {
    assert.equal((await read(() => calls++, { resolveKey: () => ({ error }) })).error, error)
  }
  assert.equal(calls, 0)
})

test('malformed, duplicate, oversized and non-decimal responses fail closed', async () => {
  for (const body of ['{', 'x'.repeat(18000), '{}', ...[[], [usd, usd], [{ ...usd, currency: 'EUR' }], [{ ...usd, granted_balance: 4 }], [{ ...usd, total_balance: 'NaN' }]].map(balance_infos => JSON.stringify({ ...payload, balance_infos }))]) {
    assert.equal((await read(() => new Response(body))).error, 'malformed')
  }
})

test('status and thrown errors never expose request, key or body', async () => {
  for (const [status, error] of [[401, 'unauthorized'], [403, 'unauthorized'], [429, 'rateLimited'], [503, 'apiFailed'], [302, 'apiFailed']]) {
    const result = await read(() => new Response('fixture-only', { status }))
    assert.equal(result.error, error)
    assert.ok(!JSON.stringify(result).includes('fixture-only'))
  }
  assert.ok(!JSON.stringify(await read(() => { throw Error('fixture-only') })).includes('fixture-only'))
})

test('distinguishes transport, credential and DSH wallet failures without exposing provider errors', async () => {
  const reject = () => { throw Error('fixture-only') }
  assert.equal((await read(reject)).error, 'network')
  assert.equal((await read(reject, { resolveKey: reject })).error, 'credentials')
  for (const getBalance of [reject, () => ({ status: 'failed' })]) {
    const source = balanceSource({ get: id => id === 'deepseekAccount' ? { getBalance } : undefined }, 'en', 'test')
    const result = await read(reject, { resolveKey: source })
    assert.equal(result.error, 'walletFailed')
    assert.ok(!JSON.stringify(result).includes('fixture-only'))
  }
})

test('deadline aborts the request and covers credential resolution', async () => {
  let signal
  const never = () => new Promise(() => {})
  const guard = setTimeout(() => {}, 1000)
  try {
    assert.equal((await read((_, init) => { signal = init.signal; return never() }, { timeoutMs: 10 })).error, 'timeout')
    assert.ok(signal.aborted)
    assert.equal((await read(never, { resolveKey: never, timeoutMs: 10 })).error, 'timeout')
  } finally { clearTimeout(guard) }
})

test('concurrent refresh joins, CLI failure stays isolated and logout evicts balance', async () => {
  let calls = 0
  const usage = createUsageReader({ timeoutMs: 3000 }, {
    codex: () => ({ ok: false, error: 'missing' }), antigravity: () => ({ ok: true }),
    deepseek: () => ++calls === 1 ? normalizeBalance(payload) : { ok: false, error: 'unauthorized' },
  })
  const [all, one] = await Promise.all([usage.read(true), usage.readProvider('deepseek', 'force')])
  assert.equal(all.deepseek, one.entry)
  assert.equal(all.codex.ok, false)
  assert.equal(await usage.readProvider('deepseek', 'normal'), one)
  assert.equal(calls, 1)
  await usage.readProvider('deepseek', 'force')
  assert.equal(await usage.readProvider('deepseek', 'peek'), null)
  assert.equal(calls, 2)
  await assert.rejects(usage.readProvider('other', 'force'), /Unsupported/)
})
