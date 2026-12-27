import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { z } from 'zod'
import { TYPERT } from '../remote.js'

// Execute the actual DSH loader entry without a DOM, Host, network or CLI.
async function client(react = {}, api = {}) {
  const slots = {}
  let plugin, dictionaries, descriptors
  const window = { __ModuleLoader__: { load: mod => { plugin = mod.factory(id => id === 'react' ? react : { z }) } } }
  vm.runInNewContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), {
    window, crypto: { randomUUID: () => 'mock-request' }, setInterval: () => 0, clearInterval() {},
  })
  const ctx = {
    effect: fn => fn(), inject: (_, fn) => ({ await: () => fn(ctx) }),
    locale: { register: (_, dict) => { dictionaries = dict }, bind: () => key => dictionaries.en[key] },
    remote: { usagehub: api, $mount: value => { descriptors = value.descriptors } },
    slots: { inject: (_, fn) => fn(), register: (meta, component) => { slots[meta.name] = { ...meta.inject(), component } } },
  }
  await plugin.apply(ctx)
  return { slots, dictionaries, descriptors }
}

test('Client and Host codecs agree, including wallet nulls and all three providers', async () => {
  const { descriptors, dictionaries, slots } = await client()
  assert.ok(slots['settings.section'] && slots['conversation.input.left'])
  for (const lang of ['en', 'tr', 'zh-CN']) {
    assert.deepEqual(Object.keys(dictionaries[lang]), Object.keys(dictionaries.en))
    assert.ok(Object.values(dictionaries[lang]).every(value => value?.length))
  }
  assert.equal(descriptors.length, TYPERT.invocations.length)
  for (const host of TYPERT.invocations) {
    const browser = descriptors.find(d => d.id === host.id)
    assert.deepEqual(browser.result.jsonSchema, host.result.jsonSchema)
    assert.equal(browser.parameters.length, host.parameters.length)
    host.parameters.forEach((param, i) => assert.deepEqual(browser.parameters[i].codec.jsonSchema, param.codec.jsonSchema))
  }
})

// Minimal hook runner for the confirmation state machine. No DOM clicks, no real RPC.
test('only the second step spends, passes selected creditId, duplicate confirmation joins the lock and refresh invalidates approval', async () => {
  let cursor = 0
  const calls = []
  const memory = [], effects = []
  const react = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useRef(value) { return memory[cursor++] ??= { current: value } },
    useState(initial) {
      const i = cursor++
      if (!(i in memory)) memory[i] = typeof initial === 'function' ? initial() : initial
      return [memory[i], value => { memory[i] = typeof value === 'function' ? value(memory[i]) : value }]
    },
    useEffect(fn) { effects.push(fn) },
  }
  const { slots } = await client(react, {
    readProvider: async (_, mode) => ({ ok: true, value: mode === 'peek' ? null : { fetchedAt: Date.now(), entry: { ok: true, canReset: true, resetCount: 2, resetCredits: [{ id: 'cred-1', title: 'Reset A', description: null, expiresAt: null }, { id: 'cred-2', title: 'Reset B', description: null, expiresAt: null }] } } }),
    consumeReset: async (key, creditId) => { calls.push({ key, creditId }); return { ok: true, value: { outcome: 'reset' } } },
  })
  const page = slots['settings.section']
  function render() {
    cursor = 0
    return page.component(page).children.flat().find(node => node?.props?.id === 'codex').props.ui
  }
  render()
  effects.splice(0).forEach(fn => fn())
  await new Promise(resolve => setImmediate(resolve))
  await render().spend()
  render().setConfirm({ key: 'cred-1', id: 'cred-1', name: 'Reset A' })
  render().setConfirm(null)
  await render().spend()
  render().setConfirm({ key: 'cred-2', id: 'cred-2', name: 'Reset B' })
  render().load('codex', true)
  await new Promise(resolve => setImmediate(resolve))
  await render().spend()
  assert.equal(calls.length, 0)
  render().setConfirm({ key: 'cred-2', id: 'cred-2', name: 'Reset B' })
  const ui = render()
  await Promise.all([ui.spend(), ui.spend()])
  assert.equal(calls.length, 1)
  assert.equal(calls[0].creditId, 'cred-2')
  assert.equal(render().confirm, null)
})
