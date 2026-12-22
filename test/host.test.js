import test from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../index.js'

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
