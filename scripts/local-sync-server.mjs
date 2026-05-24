import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { WebSocketServer } from 'ws'

const port = Number(process.argv[2] || '4174')
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const stateFilePath = path.join(__dirname, '..', 'storage', 'local-sync-state.json')

function safeJsonParse(value, fallback) {
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

function normalizeSnapshot(snapshot) {
  const patientsToday = Array.isArray(snapshot?.patientsToday) ? snapshot.patientsToday : []
  const lastMutatedAt =
    typeof snapshot?.lastMutatedAt === 'string' && snapshot.lastMutatedAt.trim()
      ? snapshot.lastMutatedAt
      : new Date(
          patientsToday.reduce((latest, patient) => {
            const updatedAt = Number(new Date(patient?.updatedAt || 0)) || 0
            return Math.max(latest, updatedAt)
          }, 0),
        ).toISOString()

  return {
    patientsToday,
    lastMutatedAt,
  }
}

function getSnapshotTime(snapshot) {
  return Number(new Date(snapshot?.lastMutatedAt || 0)) || 0
}

async function ensureDirectory() {
  await fs.mkdir(path.dirname(stateFilePath), { recursive: true })
}

async function readPersistedState() {
  try {
    const file = await fs.readFile(stateFilePath, 'utf8')
    return normalizeSnapshot(safeJsonParse(file, {}))
  } catch {
    return normalizeSnapshot({})
  }
}

async function writePersistedState(snapshot) {
  await ensureDirectory()
  await fs.writeFile(stateFilePath, JSON.stringify(snapshot, null, 2), 'utf8')
}

let currentSnapshot = await readPersistedState()

const wss = new WebSocketServer({
  port,
  host: '0.0.0.0',
})

async function adoptSnapshot(nextSnapshot) {
  currentSnapshot = normalizeSnapshot(nextSnapshot)
  await writePersistedState(currentSnapshot)
}

function broadcastSnapshot() {
  const payload = JSON.stringify({
    type: 'snapshot',
    snapshot: currentSnapshot,
  })

  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(payload)
    }
  }
}

wss.on('connection', (socket) => {
  socket.send(
    JSON.stringify({
      type: 'snapshot',
      snapshot: currentSnapshot,
    }),
  )

  socket.on('message', async (rawMessage) => {
    const message = safeJsonParse(rawMessage.toString(), null)

    if (!message || (message.type !== 'hello' && message.type !== 'push')) {
      return
    }

    const incomingSnapshot = normalizeSnapshot(message.snapshot)
    const incomingTime = getSnapshotTime(incomingSnapshot)
    const currentTime = getSnapshotTime(currentSnapshot)

    if (incomingTime > currentTime) {
      await adoptSnapshot(incomingSnapshot)
      broadcastSnapshot()
      return
    }

    if (incomingTime === currentTime) {
      const incomingSignature = JSON.stringify(incomingSnapshot)
      const currentSignature = JSON.stringify(currentSnapshot)

      if (incomingSignature !== currentSignature) {
        await adoptSnapshot(incomingSnapshot)
        broadcastSnapshot()
        return
      }
    }

    socket.send(
      JSON.stringify({
        type: 'snapshot',
        snapshot: currentSnapshot,
      }),
    )
  })
})

console.log(`Obstetrix sync server ativo em ws://0.0.0.0:${port}`)
