import { useEffect } from 'react'

import { useClinicalStore } from '@/app/state/useClinicalStore'
import type { ClinicalSyncSnapshot, DailyPatient } from '@/types/clinical'

type SyncMessage =
  | {
      type: 'hello' | 'push'
      snapshot: ClinicalSyncSnapshot
    }
  | {
      type: 'snapshot'
      snapshot: ClinicalSyncSnapshot
    }

const SYNC_PORT = '4174'

function getPatientMutationTime(patient: DailyPatient) {
  return Number(new Date(patient.updatedAt || 0)) || 0
}

function deriveLastMutatedAt(patientsToday: DailyPatient[], lastMutatedAt?: string) {
  const explicit = Number(new Date(lastMutatedAt || 0)) || 0
  const fallback = patientsToday.reduce((latest, patient) => {
    return Math.max(latest, getPatientMutationTime(patient))
  }, 0)

  return new Date(Math.max(explicit, fallback, 0)).toISOString()
}

function getSnapshotSignature(snapshot: ClinicalSyncSnapshot) {
  return JSON.stringify({
    patientsToday: snapshot.patientsToday,
    lastMutatedAt: snapshot.lastMutatedAt,
  })
}

function getSnapshotFromStore() {
  const state = useClinicalStore.getState()

  return {
    patientsToday: state.patientsToday,
    lastMutatedAt: deriveLastMutatedAt(state.patientsToday, state.lastMutatedAt),
  } satisfies ClinicalSyncSnapshot
}

function isRemoteSnapshotNewer(remoteSnapshot: ClinicalSyncSnapshot, localSnapshot: ClinicalSyncSnapshot) {
  const remoteTime = Number(new Date(remoteSnapshot.lastMutatedAt || 0)) || 0
  const localTime = Number(new Date(localSnapshot.lastMutatedAt || 0)) || 0

  if (remoteTime !== localTime) {
    return remoteTime > localTime
  }

  return getSnapshotSignature(remoteSnapshot) !== getSnapshotSignature(localSnapshot)
}

export default function SyncManager() {
  useEffect(() => {
    let socket: WebSocket | undefined
    let reconnectTimer: number | undefined
    let applyingRemoteSnapshot = false
    let lastSentSignature = ''
    let disposed = false

    const syncUrl = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.hostname}:${SYNC_PORT}`

    function applyRemoteSnapshot(snapshot: ClinicalSyncSnapshot) {
      const normalizedSnapshot = {
        patientsToday: snapshot.patientsToday || [],
        lastMutatedAt: deriveLastMutatedAt(snapshot.patientsToday || [], snapshot.lastMutatedAt),
      } satisfies ClinicalSyncSnapshot

      const currentSnapshot = getSnapshotFromStore()

      if (!isRemoteSnapshotNewer(normalizedSnapshot, currentSnapshot)) {
        return
      }

      applyingRemoteSnapshot = true

      const currentActivePatientId = useClinicalStore.getState().activePatientId
      const stillExists = normalizedSnapshot.patientsToday.some(
        (patient) => patient.id === currentActivePatientId,
      )

      useClinicalStore.setState({
        patientsToday: normalizedSnapshot.patientsToday,
        activePatientId: stillExists ? currentActivePatientId : undefined,
        lastMutatedAt: normalizedSnapshot.lastMutatedAt,
      })

      lastSentSignature = getSnapshotSignature(normalizedSnapshot)
      applyingRemoteSnapshot = false
    }

    function sendSnapshot(type: 'hello' | 'push') {
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        return
      }

      const snapshot = getSnapshotFromStore()
      const signature = getSnapshotSignature(snapshot)

      if (type === 'push' && signature === lastSentSignature) {
        return
      }

      lastSentSignature = signature
      const message: SyncMessage = {
        type,
        snapshot,
      }

      socket.send(JSON.stringify(message))
    }

    function connect() {
      if (disposed) {
        return
      }

      socket = new WebSocket(syncUrl)

      socket.addEventListener('open', () => {
        sendSnapshot('hello')
      })

      socket.addEventListener('message', (event) => {
        try {
          const message = JSON.parse(event.data) as SyncMessage

          if (message.type === 'snapshot') {
            applyRemoteSnapshot(message.snapshot)
          }
        } catch {
          return
        }
      })

      socket.addEventListener('close', () => {
        if (disposed) {
          return
        }

        reconnectTimer = window.setTimeout(connect, 1500)
      })

      socket.addEventListener('error', () => {
        socket?.close()
      })
    }

    const unsubscribe = useClinicalStore.subscribe((state) => {
      if (applyingRemoteSnapshot) {
        return
      }

      const snapshot = {
        patientsToday: state.patientsToday,
        lastMutatedAt: deriveLastMutatedAt(state.patientsToday, state.lastMutatedAt),
      } satisfies ClinicalSyncSnapshot

      const signature = getSnapshotSignature(snapshot)

      if (signature === lastSentSignature) {
        return
      }

      if (socket?.readyState === WebSocket.OPEN) {
        lastSentSignature = signature
        socket.send(
          JSON.stringify({
            type: 'push',
            snapshot,
          } satisfies SyncMessage),
        )
      }
    })

    const startSync = () => {
      connect()
    }

    if (useClinicalStore.persist.hasHydrated()) {
      startSync()
    } else {
      const unsubscribeHydration = useClinicalStore.persist.onFinishHydration(() => {
        unsubscribeHydration()
        startSync()
      })
    }

    return () => {
      disposed = true
      unsubscribe()

      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer)
      }

      socket?.close()
    }
  }, [])

  return null
}
