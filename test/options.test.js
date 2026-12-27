import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_TIMEOUT_MS, MIN_TIMEOUT_MS, normalizeLocale, resolveOptions } from '../options.js'

test('defaults to CLI commands on PATH and a 20 second timeout', () => {
  assert.deepEqual(resolveOptions({}, {}), {
    codexBinary: 'codex',
    agyBinary: 'agy',
    timeoutMs: DEFAULT_TIMEOUT_MS,
    locale: 'en',
  })
})

test('explicit config beats environment, which beats PATH defaults', () => {
  const options = resolveOptions(
    { codexBinary: '  C:/custom/codex.exe  ', agyBinary: '' },
    { DSH_USAGE_CODEX_BINARY: 'C:/env/codex.exe', DSH_USAGE_AGY_BINARY: '  /opt/agy  ' },
  )
  assert.equal(options.codexBinary, 'C:/custom/codex.exe')
  assert.equal(options.agyBinary, '/opt/agy')
})

test('blank config and environment values fall through to defaults', () => {
  const options = resolveOptions(
    { codexBinary: '   ', agyBinary: undefined },
    { DSH_USAGE_CODEX_BINARY: '', DSH_USAGE_AGY_BINARY: '  ' },
  )
  assert.equal(options.codexBinary, 'codex')
  assert.equal(options.agyBinary, 'agy')
})

test('timeout accepts numeric values at or above the minimum', () => {
  assert.equal(resolveOptions({ timeoutMs: 5000 }, {}).timeoutMs, 5000)
  assert.equal(resolveOptions({ timeoutMs: '6000' }, {}).timeoutMs, 6000)
  assert.equal(MIN_TIMEOUT_MS, 3000)
})

test('timeout rejects too-small, invalid and non-finite values', () => {
  for (const timeoutMs of [0, 2999, 'fast', Infinity, NaN, null]) {
    assert.equal(resolveOptions({ timeoutMs }, {}).timeoutMs, DEFAULT_TIMEOUT_MS)
  }
})

test('locale supports English, Turkish and Simplified Chinese', () => {
  assert.equal(normalizeLocale('tr'), 'tr')
  assert.equal(normalizeLocale('TR-tr'), 'tr')
  assert.equal(normalizeLocale('zh'), 'zh-CN')
  assert.equal(normalizeLocale('zh-CN'), 'zh-CN')
  assert.equal(normalizeLocale('ZH-cn'), 'zh-CN')
  assert.equal(normalizeLocale('zh_CN'), 'zh-CN')
  assert.equal(normalizeLocale('zh-Hans'), 'zh-CN')
  assert.equal(normalizeLocale('en-US'), 'en')
  assert.equal(normalizeLocale('de'), 'en')
  assert.equal(normalizeLocale(undefined), 'en')
  assert.equal(resolveOptions({ locale: 'tr' }, {}).locale, 'tr')
  assert.equal(resolveOptions({}, { DSH_USAGE_LOCALE: 'tr-TR' }).locale, 'tr')
  assert.equal(resolveOptions({ locale: 'zh-cn' }, {}).locale, 'zh-CN')
  assert.equal(resolveOptions({}, { DSH_USAGE_LOCALE: 'zh-Hans' }).locale, 'zh-CN')
  assert.equal(resolveOptions({ locale: 'en' }, { DSH_USAGE_LOCALE: 'zh-CN' }).locale, 'en')
})
