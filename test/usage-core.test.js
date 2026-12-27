import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  normalizeAntigravityPayload,
  normalizeCodexSnapshot,
  renderUsageText,
  resetMessage,
  runJsonCommand,
  windowLabel,
} from '../usage-core.js'

const CODEX_RESULT = {
  ordinaryUsageAllowed: true,
  rateLimits: {
    planType: 'plus',
    primary: { usedPercent: 37, windowDurationMins: 300, resetsAt: 1_800_000_000 },
    secondary: { usedPercent: 120, windowDurationMins: 10080, resetsAt: null },
  },
  rateLimitResetCredits: {
    availableCount: 2,
    credits: [
      { id: 'credit-a', status: 'available', title: 'Synthetic reset A', description: 'Demo credit', expiresAt: 1_800_086_400 },
      { id: 'credit-expired', status: 'redeemed', title: 'Expired credit' },
      { status: 'available', title: null },
    ],
  },
}

const ANTIGRAVITY_PAYLOAD = {
  status: 'SUCCESS',
  command: {
    data: {
      groups: [
        {
          name: 'Gemini Models',
          buckets: [
            { window: 'weekly', remaining_fraction: 0.732, reset_time: '2027-01-02T12:00:00Z' },
            { window: '5h', remaining_fraction: 1.2, reset_time: 'not-a-date' },
          ],
        },
        {
          name: 'Claude and GPT models',
          buckets: [{ window: 'weekly', remaining_fraction: 0.5 }],
        },
      ],
    },
  },
}

// The DSH Windows sandbox can deny child-process pipes (EPERM). Pure parsing
// tests still run there; the spawn tests run in a normal shell and in CI.
const spawnProbe = spawnSync(process.execPath, ['-e', 'process.stdout.write("ok")'], { encoding: 'utf8' })
const CHILD_PROCESSES_BLOCKED = Boolean(spawnProbe.error) || spawnProbe.stdout !== 'ok'
const spawnSkip = CHILD_PROCESSES_BLOCKED ? 'child processes are blocked in this environment' : false

test('Codex snapshot normalizes windows, clamps remaining usage, and filters reset credits', () => {
  const snapshot = normalizeCodexSnapshot(CODEX_RESULT, 'en')
  assert.equal(snapshot.ok, true)
  assert.equal(snapshot.planType, 'plus')
  assert.equal(snapshot.windows.length, 2)
  assert.equal(snapshot.windows[0].label, '5h limit')
  assert.equal(snapshot.windows[0].remainingPercent, 63)
  assert.equal(snapshot.windows[1].label, 'Weekly limit')
  assert.equal(snapshot.windows[1].remainingPercent, 0)
  assert.equal(snapshot.resetCount, 2)
  assert.equal(snapshot.canReset, true)
  assert.equal(snapshot.resetCredits.length, 2)
  assert.deepEqual(snapshot.resetCredits[0], {
    id: 'credit-a',
    title: 'Synthetic reset A',
    description: 'Demo credit',
    expiresAt: 1_800_086_400,
  })
  assert.equal(snapshot.resetCredits[1].id, null)
  assert.equal(snapshot.resetCredits[1].title, null)
  assert.match(snapshot.text, /^Plan: plus/m)
  assert.match(snapshot.text, /5h limit: 63% left/)
  assert.match(snapshot.text, /Weekly limit: 0% left/)
  assert.match(snapshot.text, /Reset credit: 2 available/)
  assert.doesNotMatch(snapshot.text, /Expired credit/)
})

test('Codex snapshot also supports rateLimitsByLimitId.codex and localized text', () => {
  const result = {
    rateLimitsByLimitId: {
      codex: {
        planType: 'plus',
        primary: { usedPercent: 10, windowDurationMins: 300 },
      },
    },
    rateLimitResetCredits: { availableCount: 0, credits: [] },
  }
  const snapshot = normalizeCodexSnapshot(result, 'tr')
  assert.equal(snapshot.windows.length, 1)
  assert.equal(snapshot.resetCount, 0)
  assert.equal(snapshot.canReset, false)
  assert.match(snapshot.text, /5 saatlik: %90 kaldı/)
  assert.match(snapshot.text, /Reset hakkı: yok/)
})

test('Codex snapshot rejects an empty quota response', () => {
  assert.throws(() => normalizeCodexSnapshot({}, 'en'), /did not return any quota windows/)
  assert.throws(() => normalizeCodexSnapshot({}, 'tr'), /kota penceresi döndürmedi/)
})

test('Antigravity snapshot normalizes groups, fractions and reset timestamps', () => {
  const snapshot = normalizeAntigravityPayload(ANTIGRAVITY_PAYLOAD, 'en')
  assert.equal(snapshot.ok, true)
  assert.equal(snapshot.groups.length, 2)
  assert.equal(snapshot.groups[0].name, 'Gemini Models')
  assert.equal(snapshot.groups[0].windows[0].label, 'Weekly limit')
  assert.equal(snapshot.groups[0].windows[0].window, 'weekly')
  assert.ok(Math.abs(snapshot.groups[0].windows[0].remainingPercent - 73.2) < 1e-9)
  assert.equal(snapshot.groups[0].windows[0].resetsAt, Date.parse('2027-01-02T12:00:00Z') / 1000)
  assert.equal(snapshot.groups[0].windows[1].remainingPercent, 100)
  assert.equal(snapshot.groups[0].windows[1].resetsAt, null)
  assert.equal(snapshot.groups[1].windows[0].label, 'Weekly limit')
  assert.equal(snapshot.groups[1].windows[0].resetsAt, null)
  assert.match(snapshot.text, /Gemini Models:/)
  assert.match(snapshot.text, /Weekly limit: 73% left/)
})

test('Antigravity snapshot localizes text and rejects failed or empty payloads', () => {
  const snapshot = normalizeAntigravityPayload(ANTIGRAVITY_PAYLOAD, 'tr')
  assert.match(snapshot.text, /Haftalık: %73 kaldı/)
  assert.match(snapshot.text, /5 saatlik: %100 kaldı/)
  assert.throws(() => normalizeAntigravityPayload({ status: 'FAILED', response: 'Sign in again' }, 'en'), /Sign in again/)
  assert.throws(() => normalizeAntigravityPayload({ status: 'SUCCESS', command: { data: { groups: [] } } }, 'en'), /did not return any quota groups/)
  assert.throws(() => normalizeAntigravityPayload({ status: 'SUCCESS', command: { data: { groups: [{ name: 'empty' }] } } }, 'en'), /empty result/)
})

test('window labels cover known and generic durations in both locales', () => {
  assert.equal(windowLabel(300, 'en'), '5h limit')
  assert.equal(windowLabel(10080, 'en'), 'Weekly limit')
  assert.equal(windowLabel(1440, 'en'), '1d limit')
  assert.equal(windowLabel(120, 'en'), '2h limit')
  assert.equal(windowLabel(90, 'en'), '90m limit')
  assert.equal(windowLabel(null, 'en'), 'Limit')
  assert.equal(windowLabel(300, 'tr'), '5 saatlik')
  assert.equal(windowLabel(10080, 'tr'), 'Haftalık')
  assert.equal(windowLabel(1440, 'tr'), '1 günlük')
  assert.equal(windowLabel(120, 'tr'), '2 saatlik')
  assert.equal(windowLabel(90, 'tr'), '90 dakikalık')
  assert.equal(windowLabel(undefined, 'tr'), 'Kota penceresi')
})

test('text summary uses localized headers and keeps provider text separate', () => {
  const snapshot = {
    fetchedAt: 1_800_000_000_000,
    codex: normalizeCodexSnapshot(CODEX_RESULT, 'en'),
    antigravity: normalizeAntigravityPayload(ANTIGRAVITY_PAYLOAD, 'en'),
  }
  const en = renderUsageText(snapshot, 'en')
  assert.match(en, /^Usage snapshot · /)
  assert.match(en, /\nCodex\n/)
  assert.match(en, /\nAntigravity\n/)
  assert.match(en, /5h limit: 63% left/)
  const tr = renderUsageText(snapshot, 'tr')
  assert.match(tr, /^Kullanım anlık görüntüsü · /)
  assert.match(tr, /\nCodex\n/)
  assert.match(tr, /\nAntigravity\n/)
})

test('reset outcomes produce localized messages and preserve unknown values', () => {
  assert.match(resetMessage('reset', 'en'), /was used/)
  assert.match(resetMessage('noCredit', 'tr'), /kullanılabilir reset kredisi yok/i)
  assert.equal(resetMessage('newOutcome', 'en'), 'Codex returned: newOutcome')
  assert.equal(resetMessage('newOutcome', 'tr'), 'Codex yanıtı: newOutcome')
})

test('runJsonCommand reads JSON from a fixed argv without a shell', { skip: spawnSkip }, async () => {
  const value = await runJsonCommand(process.execPath, ['-e', 'process.stdout.write(JSON.stringify({ demo: true, value: 42 }))'], 5000)
  assert.deepEqual(value, { demo: true, value: 42 })
})

test('runJsonCommand rejects malformed JSON and non-zero exits', { skip: spawnSkip }, async () => {
  await assert.rejects(
    runJsonCommand(process.execPath, ['-e', 'process.stdout.write("not json")'], 5000),
    /did not return JSON/,
  )
  await assert.rejects(
    runJsonCommand(process.execPath, ['-e', 'process.exitCode = 2'], 5000),
    /exited with code 2/,
  )
})

test('runJsonCommand rejects a command that exceeds its timeout', { skip: spawnSkip }, async () => {
  await assert.rejects(
    runJsonCommand(process.execPath, ['-e', 'setTimeout(() => {}, 5000)'], 100),
    /timed out/,
  )
})
