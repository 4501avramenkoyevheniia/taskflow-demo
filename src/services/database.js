import { openDB } from 'idb'

const DB_NAME = 'taskflow-db'
const DB_VERSION = 1
let databasePromise = null

export function getDatabase() {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(
      new Error('Цей браузер не підтримує IndexedDB.'),
    )
  }

  if (!databasePromise) {
    databasePromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('tasks')) {
          db.createObjectStore('tasks', { keyPath: 'id' })
        }

        if (!db.objectStoreNames.contains('projects')) {
          db.createObjectStore('projects', { keyPath: 'id' })
        }

        if (!db.objectStoreNames.contains('metadata')) {
          db.createObjectStore('metadata')
        }
      },
    }).catch((error) => {
      databasePromise = null
      throw error
    })
  }

  return databasePromise
}

// Відновлюємо дані та час їхнього збереження.
export async function readSnapshot() {
  const db = await getDatabase()
  const tx = db.transaction(
    ['tasks', 'projects', 'metadata'],
    'readonly',
  )

  const [
    tasks,
    projects,
    initialized,
    nextProjectId,
    lastSavedAt,
  ] = await Promise.all([
    tx.objectStore('tasks').getAll(),
    tx.objectStore('projects').getAll(),
    tx.objectStore('metadata').get('initialized'),
    tx.objectStore('metadata').get('nextProjectId'),
    tx.objectStore('metadata').get('lastSavedAt'),
    tx.done,
  ])

  return {
    tasks,
    projects,
    initialized: initialized === true,
    nextProjectId,
    lastSavedAt: lastSavedAt ?? null,
  }
}

// Дані та час збереження записуємо разом.
export async function writeSnapshot(snapshot) {
  const db = await getDatabase()
  const tx = db.transaction(
    ['tasks', 'projects', 'metadata'],
    'readwrite',
  )

  const tasks = tx.objectStore('tasks')
  const projects = tx.objectStore('projects')
  const metadata = tx.objectStore('metadata')
  const lastSavedAt = new Date().toISOString()

  await Promise.all([
    tasks.clear(),
    projects.clear(),

    ...snapshot.tasks.map((task) => tasks.put(task)),
    ...snapshot.projects.map((project) => projects.put(project)),

    metadata.put(true, 'initialized'),
    metadata.put(snapshot.nextProjectId, 'nextProjectId'),
    metadata.put(lastSavedAt, 'lastSavedAt'),

    tx.done,
  ])

  // Повертаємо час лише після успішного завершення транзакції.
  return lastSavedAt
}

// Видалення та оновлення часу теж виконуємо разом.
export async function deleteTaskRecord(id) {
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new Error('Некоректний ідентифікатор завдання.')
  }

  const db = await getDatabase()
  const tx = db.transaction(
    ['tasks', 'metadata'],
    'readwrite',
  )

  const lastSavedAt = new Date().toISOString()

  await Promise.all([
    tx.objectStore('tasks').delete(id),
    tx.objectStore('metadata').put(lastSavedAt, 'lastSavedAt'),
    tx.done,
  ])

  return lastSavedAt
}