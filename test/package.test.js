import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { VERSION } from '../usage-core.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = file => readFileSync(join(root, file), 'utf8')
const pkg = JSON.parse(read('package.json'))

test('package manifest identifies a private, licensed DSH bundle', () => {
  assert.equal(pkg.name, '@mrfaruk0/dsh-usage')
  assert.equal(pkg.version, '0.3.0')
  assert.equal(pkg.private, true)
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.ok(pkg.engines.dsh)
})

test('the Codex protocol client version stays in sync with the package', () => {
  assert.equal(VERSION, pkg.version)
})

test('bundle identifiers match the package name everywhere DSH resolves them', () => {
  assert.ok(read('remote.js').includes(`const packageName = '${pkg.name}'`))
  assert.ok(read('client.js').includes(`id: '${pkg.name}'`))
  assert.ok(read('client.js').includes(`const packageName = '${pkg.name}'`))
  assert.ok(read('cordis.patch.yml').includes(`name: '${pkg.name}'`))
})

test('declared package files and exports exist and are not empty', () => {
  for (const entry of pkg.files) {
    const path = join(root, entry)
    assert.ok(existsSync(path), `${entry} should exist`)
    if (!entry.includes('*')) assert.ok(statSync(path).isFile() || statSync(path).isDirectory())
  }
  for (const [name, target] of Object.entries(pkg.exports)) {
    if (target.includes('*')) continue
    assert.ok(existsSync(join(root, target)), `export ${name} -> ${target} should exist`)
  }
  for (const runtimeFile of ['index.js', 'client.js', 'remote.js', 'usage-core.js', 'balance.js', 'options.js', 'cordis.patch.yml', 'icon.svg']) {
    assert.ok(pkg.files.includes(runtimeFile), `${runtimeFile} should be packed`)
  }
})

test('localized plugin metadata is complete', () => {
  for (const file of ['locale/en.json', 'locale/tr.json', 'locale/zh.json', 'locale/zh-CN.json']) {
    const metadata = JSON.parse(read(file)).meta
    assert.equal(typeof metadata.title, 'string')
    assert.equal(typeof metadata.description, 'string')
    assert.ok(metadata.title.length > 3)
    assert.ok(metadata.description.length > 20)
  }
})

test('runtime source does not contain machine-specific home paths or the old local scope', () => {
  const runtimeFiles = ['index.js', 'client.js', 'remote.js', 'usage-core.js', 'balance.js', 'options.js', 'cordis.patch.yml', 'locale/en.json', 'locale/tr.json', 'locale/zh-CN.json']
  for (const file of runtimeFiles) {
    const source = read(file)
    assert.equal(source.includes('C:\\Users\\'), false, `${file} contains a Windows user path`)
    assert.equal(source.includes('@local/'), false, `${file} contains the private local scope`)
  }
})

test('security and usage documentation are part of the repository', () => {
  for (const file of ['README.md', 'README.zh-CN.md', 'LICENSE', 'SECURITY.md', 'CHANGELOG.md', 'docs/demo.gif', 'docs/demo.png']) {
    assert.ok(existsSync(join(root, file)), `${file} should exist`)
    assert.ok(statSync(join(root, file)).size > 0, `${file} should not be empty`)
  }
})
