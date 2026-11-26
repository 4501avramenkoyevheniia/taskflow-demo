import { reactive } from 'vue'
import { useTasksStore } from '../store/tasks'
import { useProjectsStore } from '../store/projects'
import {
  readSnapshot,
  writeSnapshot,
  deleteTaskRecord,
} from './database'

export const persistenceState = reactive({
  status: 'loading',
  error: '',
  canRetry: false,
  lastSavedAt: null,
  lastOperation: '',
})

let taskStore = null
let projectStore = null
let enabled = false
let writing = false
let revision = 0
let savedRevision = 0
let lastRequestedSnapshot = ''
let savedSnapshot = null
let scheduled = false

function makeSnapshot() {
  return JSON.parse(JSON.stringify({
    tasks: taskStore.tasks,
    projects: projectStore.projects,
    nextProjectId: projectStore.nextProjectId,
  }))
}

// Шукаємо видалення одного завдання без інших змін.
function findSingleDeletion(previous, current) {
  if (
    !previous ||
    previous.tasks.length !== current.tasks.length + 1
  ) {
    return null
  }

  if (
    previous.nextProjectId !== current.nextProjectId ||
    JSON.stringify(previous.projects) !== JSON.stringify(current.projects)
  ) {
    return null
  }

  const currentIds = new Set(
    current.tasks.map((task) => task.id),
  )

  const deleted = previous.tasks.filter(
    (task) => !currentIds.has(task.id),
  )

  if (deleted.length !== 1) return null

  const remaining = previous.tasks.filter(
    (task) => task.id !== deleted[0].id,
  )

  return JSON.stringify(remaining) === JSON.stringify(current.tasks)
    ? deleted[0].id
    : null
}

async function flushChanges() {
  if (!enabled || writing) return

  writing = true

  try {
    while (savedRevision < revision) {
      const targetRevision = revision
      const snapshot = makeSnapshot()
      const deletedId = findSingleDeletion(savedSnapshot, snapshot)

      try {
        if (deletedId !== null) {
          persistenceState.lastSavedAt =
            await deleteTaskRecord(deletedId)

          persistenceState.lastOperation = 'delete'
        } else {
          persistenceState.lastSavedAt =
            await writeSnapshot(snapshot)

          persistenceState.lastOperation = 'snapshot'
        }

        savedSnapshot = snapshot
        savedRevision = targetRevision
      } catch (error) {
        console.error('TaskFlow: збереження не вдалося:', error)

        persistenceState.status = 'error'
        persistenceState.error =
          'Зміни поки що залишилися лише в пам’яті.'
        persistenceState.canRetry = true

        return
      }
    }

    persistenceState.status = 'saved'
    persistenceState.error = ''
    persistenceState.canRetry = false
  } finally {
    writing = false
  }
}

function requestSave(force = false) {
  if (!enabled) return

  const fingerprint = JSON.stringify(makeSnapshot())

  if (!force && fingerprint === lastRequestedSnapshot) {
    return
  }

  lastRequestedSnapshot = fingerprint
  revision += 1

  persistenceState.status = 'saving'
  persistenceState.error = ''
  persistenceState.canRetry = false

  void flushChanges()
}

function onStoreChanged() {
  if (scheduled) return

  scheduled = true

  queueMicrotask(() => {
    scheduled = false
    requestSave()
  })
}

export function retrySave() {
  if (!enabled || persistenceState.status !== 'error') {
    return
  }

  requestSave(true)
}

export async function initializePersistence(pinia) {
  taskStore = useTasksStore(pinia)
  projectStore = useProjectsStore(pinia)

  try {
    const snapshot = await readSnapshot()

    if (snapshot.initialized) {
      if (
        !Array.isArray(snapshot.tasks) ||
        !Array.isArray(snapshot.projects)
      ) {
        throw new Error('Некоректний формат локальних даних.')
      }

      // Відновлюємо час із бази, а не поточний час запуску.
      persistenceState.lastSavedAt = snapshot.lastSavedAt

      const calculatedNextId = snapshot.projects.reduce(
        (maximum, project) => {
          const match = /^project-(\d+)$/.exec(String(project.id))

          return Math.max(
            maximum,
            match ? Number(match[1]) : 0,
          )
        },
        0,
      ) + 1

      projectStore.$patch({
        projects: snapshot.projects,

        nextProjectId:
          Number.isSafeInteger(snapshot.nextProjectId) &&
          snapshot.nextProjectId >= calculatedNextId
            ? snapshot.nextProjectId
            : calculatedNextId,
      })

      taskStore.$patch({
        tasks: snapshot.tasks,
      })
    } else {
      persistenceState.lastSavedAt =
        await writeSnapshot(makeSnapshot())

      persistenceState.lastOperation = 'snapshot'
    }

    savedSnapshot = makeSnapshot()
    lastRequestedSnapshot = JSON.stringify(savedSnapshot)

    persistenceState.status = 'saved'
    enabled = true

    taskStore.$subscribe(onStoreChanged, {
      detached: true,
      flush: 'sync',
    })

    projectStore.$subscribe(onStoreChanged, {
      detached: true,
      flush: 'sync',
    })
  } catch (error) {
    console.error('TaskFlow: IndexedDB недоступна:', error)

    persistenceState.status = 'error'
    persistenceState.error =
      'Не вдалося відкрити або відновити локальні дані. ' +
      'Працює лише тимчасовий стан; наявну базу не перезаписано.'
    persistenceState.canRetry = false
  }
}