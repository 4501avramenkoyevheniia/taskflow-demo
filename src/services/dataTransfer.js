const allowedStatuses = ['todo', 'progress', 'done']
const allowedPriorities = ['low', 'medium', 'high']
const allowedCategories = ['learning', 'work', 'personal']

function isObject(value) {
  return value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
}

function isValidDate(value) {
  if (value === '') return true
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

  const date = new Date(value + 'T12:00:00')
  if (Number.isNaN(date.getTime())) return false

  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return [year, month, day].join('-') === value
}

// Експортуємо лише завдання, проєкти та дату експорту.
export function exportJSON(taskStore, projectStore) {
  const data = {
    exportedAt: new Date().toISOString(),

    tasks: taskStore.tasks.map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description ?? '',
      status: task.status,
      priority: task.priority,
      category: task.category ?? 'learning',
      dueDate: task.dueDate ?? '',
      projectId: task.projectId ?? 'general',
    })),

    projects: projectStore.projects.map((project) => ({
      id: project.id,
      title: project.title,
    })),
  }

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: 'application/json;charset=utf-8' },
  )

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  // Framework7 має пропустити це посилання.
  link.classList.add('external')
  link.href = url
  link.download =
    'taskflow-backup-' + data.exportedAt.slice(0, 10) + '.json'
  link.style.display = 'none'

  // Не передаємо натискання обробникам посилань застосунку.
  link.addEventListener('click', (event) => {
    event.stopPropagation()
  })

  document.body.appendChild(link)
  link.click()

  // Даємо браузеру час розпочати завантаження.
  setTimeout(() => {
    link.remove()
    URL.revokeObjectURL(url)
  }, 60000)
}

function validateProjects(projects) {
  const ids = new Set()

  const normalized = projects.map((project) => {
    if (!isObject(project)) {
      throw new Error('Некоректний запис проєкту.')
    }

    if (typeof project.id !== 'string' || !project.id.trim()) {
      throw new Error('Ідентифікатор проєкту має бути непорожнім рядком.')
    }

    if (ids.has(project.id)) {
      throw new Error('Повторюється id проєкту: ' + project.id)
    }

    if (
      typeof project.title !== 'string' ||
      project.title.trim().length < 3 ||
      project.title.trim().length > 40
    ) {
      throw new Error('Назва проєкту має містити від 3 до 40 символів.')
    }

    ids.add(project.id)

    return {
      id: project.id,
      title: project.title.trim(),
    }
  })

  if (!ids.has('general')) {
    throw new Error('У файлі має бути проєкт «Загальні» з id general.')
  }

  return normalized
}

function validateTasks(tasks, projects) {
  const taskIds = new Set()
  const projectIds = new Set(projects.map((project) => project.id))

  return tasks.map((task) => {
    if (!isObject(task)) {
      throw new Error('Некоректний запис завдання.')
    }

    if (!Number.isSafeInteger(task.id) || task.id < 1) {
      throw new Error('Ідентифікатор завдання має бути додатним цілим числом.')
    }

    if (taskIds.has(task.id)) {
      throw new Error('Повторюється id завдання: ' + task.id)
    }

    if (
      typeof task.title !== 'string' ||
      task.title.trim().length < 3 ||
      task.title.trim().length > 80
    ) {
      throw new Error('Назва завдання має містити від 3 до 80 символів.')
    }

    if (
      typeof task.description !== 'string' ||
      task.description.length > 500
    ) {
      throw new Error('Опис має бути рядком до 500 символів.')
    }

    if (!allowedStatuses.includes(task.status)) {
      throw new Error('Некоректний статус завдання.')
    }

    if (!allowedPriorities.includes(task.priority)) {
      throw new Error('Некоректний пріоритет завдання.')
    }

    const category = task.category ?? 'learning'

    if (!allowedCategories.includes(category)) {
      throw new Error('Некоректна категорія завдання.')
    }

    if (
      typeof task.dueDate !== 'string' ||
      !isValidDate(task.dueDate)
    ) {
      throw new Error('Некоректна дата завершення завдання.')
    }

    if (
      typeof task.projectId !== 'string' ||
      !projectIds.has(task.projectId)
    ) {
      throw new Error('Завдання посилається на відсутній проєкт.')
    }

    taskIds.add(task.id)

    return {
      id: task.id,
      title: task.title.trim(),
      description: task.description.trim(),
      status: task.status,
      priority: task.priority,
      category,
      dueDate: task.dueDate,
      projectId: task.projectId,
    }
  })
}

// Перевіряємо файл до заміни поточних даних.
export async function readImportJSON(file) {
  let data

  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error('Не вдалося прочитати JSON-файл.')
  }

  if (
    !isObject(data) ||
    !Array.isArray(data.tasks) ||
    !Array.isArray(data.projects)
  ) {
    throw new Error('Файл повинен містити масиви tasks і projects.')
  }

  const projects = validateProjects(data.projects)
  const tasks = validateTasks(data.tasks, projects)

  const nextProjectId = projects.reduce((maximum, project) => {
    const match = /^project-(\d+)$/.exec(project.id)
    if (!match) return maximum

    const number = Number(match[1])

    if (!Number.isSafeInteger(number) || number >= Number.MAX_SAFE_INTEGER) {
      throw new Error('Завеликий номер проєкту.')
    }

    return Math.max(maximum, number)
  }, 0) + 1

  return { tasks, projects, nextProjectId }
}