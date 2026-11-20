import { defineStore } from 'pinia'
import { useTasksStore } from './tasks'

export const useProjectsStore = defineStore('projects', {
  state: () => ({
    projects: [
      { id: 'general', title: 'Загальні' },
      { id: 'study', title: 'Навчання' },
      { id: 'personal', title: 'Особисті' },
    ],
    nextProjectId: 1,
  }),

  getters: {
    projectCount: (state) => state.projects.length,

    projectTitle: (state) => (id) =>
      state.projects.find((project) => project.id === id)?.title ?? 'Загальні',

    projectStats: (state) => {
      const taskStore = useTasksStore()

      const stats = Object.fromEntries(
        state.projects.map((project) => [
          project.id,
          { total: 0, completed: 0, incomplete: 0, completedPercent: 0 },
        ]),
      )

      for (const task of taskStore.tasks) {
        const projectStats = stats[task.projectId]
        if (!projectStats) continue

        projectStats.total += 1
        if (task.status === 'done') projectStats.completed += 1
      }

      for (const projectStats of Object.values(stats)) {
        const { total, completed } = projectStats

        projectStats.incomplete = total - completed
        projectStats.completedPercent = total
          ? Math.round(completed / total * 100)
          : 0
      }

      return stats
    },
  },

  actions: {
    addProject(rawTitle) {
      const title = String(rawTitle ?? '').trim()

      if (title.length < 3 || title.length > 40) return null

      const normalizedTitle = title.toLocaleLowerCase('uk-UA')
      const duplicate = this.projects.some(
        (project) => project.title.toLocaleLowerCase('uk-UA') === normalizedTitle,
      )

      if (duplicate) return null

      const project = { id: `project-${this.nextProjectId}`, title }

      this.nextProjectId += 1
      this.projects.push(project)

      return project
    },
  },
})