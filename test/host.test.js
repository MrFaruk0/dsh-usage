import test from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../index.js'

test('owner can peek, read and force-refresh a signed-in wallet through the registered Host RPC', async () => {
  let remote, calls = 0
  const account = { getBalance: async () => ({ status: 'ready', value: [{ currency: 'CNY', balance: `${++calls}.25` }], bonusWallets: [] }) }
  const ctx = {
    invocation: { peer: { id: 'fixture', principal: { kind: 'owner' } } },
    get: name => name === 'deepseekAccount' ? account : undefined,
    plugin: service => { remote = service.prototype },
  }
  const dispose = apply(ctx)
  const read = mode => remote.readProvider.call({ ctx }, 'deepseek', mode)
  try {
    assert.equal(await read('peek'), null)
    assert.equal((await read('normal')).entry.balances[0].toppedUp, '1.25')
    assert.equal((await read('force')).entry.balances[0].toppedUp, '2.25')
    assert.equal(calls, 2)
  } finally { dispose() }
})

test('alias collision leaves /kotalar intact and non-owners cannot start reads or resets', async () => {
  const names = []
  let remote
  const ctx = {
    commands: { find() {}, register(command) {
      names.push(command.name)
      if (command.name === 'usage') throw Error('duplicate')
      ctx.command = command
      return () => {}
    } },
    effect: fn => fn(), plugin: service => { remote = service.prototype },
    invocation: { peer: { id: 'guest', principal: { kind: 'guest' } } },
  }
  const dispose = apply(ctx)
  assert.deepEqual(names, ['kotalar', 'usage'])
  assert.equal((await ctx.command.handler()).kind, 'error')
  for (const method of ['read', 'readProvider', 'consumeReset']) {
    assert.throws(() => remote[method].call({ ctx }), /owner/)
  }
  dispose()
})

function loadPlugin(config = {}) {
  const registered = {}
  const ctx = {
    commands: { register(command) { registered.command = command; return () => {} } },
    effect(effect) { return effect() },
    plugin(remoteClass) { registered.remoteClass = remoteClass; return () => {} },
  }
  const dispose = apply(ctx, config)
  return { ...registered, dispose }
}

test('apply registers the slash command and the remote service without calling a CLI', () => {
  const plugin = loadPlugin({ locale: 'en' })
  assert.equal(plugin.command.name, 'kotalar')
  assert.match(plugin.command.description, /Show remaining Codex and Antigravity/)
  assert.equal(typeof plugin.command.handler, 'function')
  assert.equal(typeof plugin.remoteClass, 'function')
  assert.equal(typeof plugin.dispose, 'function')
  plugin.dispose()
})

test('Turkish locale localizes the host command description', () => {
  const plugin = loadPlugin({ locale: 'tr' })
  assert.match(plugin.command.description, /Codex ve Antigravity kalan kullanım/)
  plugin.dispose()
})
