import { RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import { createTypertRemoteInfo } from '@deepseek-ai/dsh-typert-protocol/remote-info'
import { z } from 'zod'

const packageName = '@mrfaruk0/dsh-usage'
const service = 'usagehub'

const codec = (name, schema) => ({
  mode: 'strict',
  typeSymbol: `${packageName}#${name}`,
  create: () => schema,
  get jsonSchema() { return z.toJSONSchema(schema) },
})
const parameter = (name, valueCodec) => ({ name, wire: name, source: 'json', codec: valueCodec, strictCodec: valueCodec })
const method = (parameters, result) => ({ service, invocation: { kind: 'direct' }, parameters, result })

const windowSchema = z.object({
  id: z.string(),
  label: z.string(),
  durationMinutes: z.number().nullable(),
  usedPercent: z.number().nullable(),
  remainingPercent: z.number().nullable(),
  resetsAt: z.number().nullable(),
})
const snapshotSchema = z.object({
  fetchedAt: z.number(),
  deepseek: z.object({
    ok: z.boolean(), error: z.string().nullable(), available: z.boolean().nullable(), text: z.string(),
    balances: z.array(z.object({
      currency: z.enum(['USD', 'CNY']), total: z.string().nullable(), granted: z.string().nullable(), toppedUp: z.string().nullable(),
    })),
  }),
  codex: z.object({
    ok: z.boolean(),
    error: z.string().nullable(),
    planType: z.string().nullable(),
    windows: z.array(windowSchema),
    resetCount: z.number().nullable(),
    canReset: z.boolean(),
    resetCredits: z.array(z.object({
      id: z.string().nullable(),
      title: z.string().nullable(),
      description: z.string().nullable(),
      expiresAt: z.number().nullable(),
    })),
    text: z.string(),
  }),
  antigravity: z.object({
    ok: z.boolean(),
    error: z.string().nullable(),
    groups: z.array(z.object({
      name: z.string(),
      windows: z.array(z.object({
        label: z.string(),
        window: z.string().nullable(),
        remainingPercent: z.number().nullable(),
        resetsAt: z.number().nullable(),
      })),
    })),
    text: z.string(),
  }),
})
const resetSchema = z.object({ outcome: z.string(), message: z.string() })
const snapshotCodec = codec('usageSnapshot', snapshotSchema)
const resetCodec = codec('resetResult', resetSchema)
const refresh = parameter('refresh', codec('refresh', z.boolean()))
const idempotencyKey = parameter('idempotencyKey', codec('idempotencyKey', z.string().min(1).max(200)))
const creditId = parameter('creditId', codec('creditId', z.string().min(1).max(200).nullable()))

const remote = createTypertRemoteInfo({
  package: packageName,
  methods: {
    'usagehub/read': method([refresh], snapshotCodec),
    'usagehub/readProvider': method([
      parameter('provider', codec('provider', z.enum(['codex', 'antigravity', 'deepseek']))),
      parameter('mode', codec('mode', z.enum(['peek', 'normal', 'force']))),
    ], codec('providerResult', z.object({
      fetchedAt: z.number(), entry: z.union([snapshotSchema.shape.codex, snapshotSchema.shape.antigravity, snapshotSchema.shape.deepseek]),
    }).nullable())),
    'usagehub/consumeReset': method([idempotencyKey, creditId], resetCodec),
  },
}, z)

// The Host loader registers ./typert and disposes it with the package entry.
export const TYPERT = {
  package: packageName,
  face: 'host',
  schemas: [],
  model: { services: [], events: [], objects: [] },
  invocations: remote.descriptors,
}

function ownerCall(ctx, operation, code) {
  const peer = ctx.invocation?.peer
  if (peer?.principal?.kind !== 'owner' || !peer.id) {
    throw new RemoteError('usagehub/forbidden', 'Only the Host owner can read subscription usage.', {})
  }
  return Promise.resolve().then(operation).catch(error => {
    if (error instanceof RemoteError) throw error
    throw new RemoteError(code, 'Kullanım bilgisi şu an alınamadı.', {})
  })
}

export function registerUsageRemote(ctx, operations) {
  return ctx.plugin(class UsageRemote extends TypertRemoteService {
    constructor(ctx) { super(ctx, service) }
    read(refresh) { return ownerCall(this.ctx, () => operations.read(refresh), 'usagehub/read-failed') }
    readProvider(provider, mode) {
      return ownerCall(this.ctx, () => operations.readProvider(provider, mode), 'usagehub/read-failed')
    }
    consumeReset(idempotencyKey, creditId = null) {
      return ownerCall(this.ctx, () => operations.consumeReset(idempotencyKey, creditId), 'usagehub/reset-failed')
    }
  })
}
