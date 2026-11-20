import { defineStore } from 'pinia'
import initialTasks from '../data/tasks'
import { useProjectsStore } from './projects'

const allowedStatuses = ['todo', 'progress', 'done']
const allowedPriorities = ['low', 'medium', 'high']
const allowedCategories = ['learning', 'work', 'personal']

const priorityWeight = { high: 3, medium: 2, low: 1 }
const statusOrder = { progress: 0, todo: 1, done: 2 }

function normalizeText(value) {
  return value.trim().toLocaleLowerCase('uk-UA')
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const date = new Date(value + 'T12:00:00')
  if (Number.isNaN(date.getTime())) return false

  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return [year, month, day].join('-') === value
}

function normalizeTaskData(data, projects) {
  if (!data || typeof data !== 'object') return null

  const title = typeof data.title === 'string' ? data.title.trim() : ''
  const description = typeof data.description === 'string'
    ? data.description.trim()
    : ''
  const dueDate = data.dueDate ?? ''

  if (title.length < 3 || title.length > 80) return null
  if (description.length > 500) return null
  if (!allowedStatuses.includes(data.status)) return null
  if (!allowedPriorities.includes(data.priority)) return null
  if (!allowedCategories.includes(data.category)) return null
  if (dueDate !== '' && !validDate(dueDate)) return null

  const projectId = projects.some((project) => project.id === data.projectId)
    ? data.projectId
    : 'general'

  return {
    title,
    description,
    status: data.status,
    priority: data.priority,
    category: data.category,
    dueDate,
    projectId,
  }
}

function hasDuplicateTitle(tasks, title, excludeId = null) {
  const normalizedTitle = normalizeText(title)

  return tasks.some((task) => (
    task.id !== excludeId && normalizeText(task.title) === normalizedTitle
  ))
}

export const useTasksStore = defineStore('tasks', {
  state: () => ({
    tasks: initialTasks.map((task) => ({
      ...task,
      category: task.category || 'learning',
      projectId: task.projectId ?? 'general',
    })),
    searchText: '',
    selectedStatus: 'all',
    selectedPriority: 'all',
    selectedProject: 'all',
    sortOrder: 'newest',
    onlyIncomplete: false,
    onlyWithoutDueDate: false,
  }),

  getters: {
    totalTasks: (state) => state.tasks.length,

    completedTasks: (state) =>
      state.tasks.filter((task) => task.status === 'done').length,

    progressTasks: (state) =>
      state.tasks.filter((task) => task.status === 'progress').length,

    plannedTasks: (state) =>
      state.tasks.filter((task) => task.status === 'todo').length,

    completedPercent() {
      return this.totalTasks
        ? Math.round(this.completedTasks / this.totalTasks * 100)
        : 0
    },

    activeTasks: (state) =>
      state.tasks
        .filter((task) => task.status !== 'done')
        .sort((a, b) => priorityWeight[b.priority] - priorityWeight[a.priority])
        .slice(0, 3),

    visibleTasks: (state) => {
      const search = normalizeText(state.searchText)

      const filtered = state.tasks.filter((task) => {
        const matchesSearch =
          !search ||
          normalizeText(task.title).includes(search) ||
          normalizeText(task.description ?? '').includes(search)

        const matchesStatus =
          state.selectedStatus === 'all' || task.status === state.selectedStatus

        const matchesPriority =
          state.selectedPriority === 'all' || task.priority === state.selectedPriority

        const matchesProject =
          state.selectedProject === 'all' || task.projectId === state.selectedProject

        const matchesIncomplete = !state.onlyIncomplete || task.status !== 'done'
        const matchesDueDate = !state.onlyWithoutDueDate || !task.dueDate

        return matchesSearch && matchesStatus && matchesPriority &&
          matchesProject && matchesIncomplete && matchesDueDate
      })

      return filtered.sort((a, b) => {
        const newestFirst = b.id - a.id

        if (state.sortOrder === 'title') {
          return a.title.localeCompare(b.title, 'uk-UA') || newestFirst
        }

        if (state.sortOrder === 'priority') {
          return priorityWeight[b.priority] - priorityWeight[a.priority] || newestFirst
        }

        if (state.sortOrder === 'status') {
          return statusOrder[a.status] - statusOrder[b.status] || newestFirst
        }

        if (state.sortOrder === 'dueDate' || state.sortOrder === 'dueDateDesc') {
          if (!a.dueDate && !b.dueDate) return newestFirst
          if (!a.dueDate) return 1
          if (!b.dueDate) return -1

          const byDate = state.sortOrder === 'dueDateDesc'
            ? b.dueDate.localeCompare(a.dueDate)
            : a.dueDate.localeCompare(b.dueDate)

          return byDate || newestFirst
        }

        return newestFirst
      })
    },
  },

  actions: {
    addTask(data) {
      const projectsStore = useProjectsStore()
      const values = normalizeTaskData(data, projectsStore.projects)

      if (!values || hasDuplicateTitle(this.tasks, values.title)) return null

      const nextId = this.tasks.reduce(
        (maxId, task) => Math.max(maxId, task.id), 0,
      ) + 1

      const task = { id: nextId, ...values }
      this.tasks.push(task)

      return task
    },

    updateTask({ id, ...data }) {
      const task = this.tasks.find((item) => item.id === Number(id))
      if (!task) return null

      const projectsStore = useProjectsStore()
      const values = normalizeTaskData(
        { ...data, projectId: data.projectId ?? task.projectId },
        projectsStore.projects,
      )

      if (!values || hasDuplicateTitle(this.tasks, values.title, task.id)) {
        return null
      }

      Object.assign(task, values)
      return task
    },

    deleteTask(id) {
      const index = this.tasks.findIndex((task) => task.id === Number(id))
      if (index === -1) return false

      this.tasks.splice(index, 1)
      return true
    },

    setTaskStatus({ id, status }) {
      if (!allowedStatuses.includes(status)) return false

      const task = this.tasks.find((item) => item.id === Number(id))
      if (!task) return false

      task.status = status
      return true
    },

    setTaskPriority({ id, priority }) {
      if (!allowedPriorities.includes(priority)) return false

      const task = this.tasks.find((item) => item.id === Number(id))
      if (!task) return false

      task.priority = priority
      return true
    },

    moveProjectTasksToProgress(projectId) {
      const tasksToUpdate = this.tasks.filter(
        (task) => task.projectId === projectId && task.status !== 'progress',
      )

      for (const task of tasksToUpdate) {
        task.status = 'progress'
      }

      return tasksToUpdate.length
    },

    resetFilters() {
      this.searchText = ''
      this.selectedStatus = 'all'
      this.selectedPriority = 'all'
      this.selectedProject = 'all'
      this.sortOrder = 'newest'
      this.onlyIncomplete = false
      this.onlyWithoutDueDate = false
    },
  },
})