<script setup>
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import AppTabbar from '../components/AppTabbar.vue'
import TaskCard from '../components/TaskCard.vue'
import TaskCounter from '../components/TaskCounter.vue'
import { useTasksStore } from '../store/tasks'
import { useProjectsStore } from '../store/projects'
import '../css/task-components.css'
import '../css/task-list.css'

const taskStore = useTasksStore()
const projectStore = useProjectsStore()

const {
  tasks,
  totalTasks,
  progressTasks,
  completedTasks,
  plannedTasks,
  completedPercent,
  activeTasks,
} = storeToRefs(taskStore)

const { projects, projectCount, projectStats } = storeToRefs(projectStore)

const selectedTaskId = ref(null)

const selectedTask = computed(() =>
  tasks.value.find((task) => task.id === selectedTaskId.value)
)

function handleTaskSelect({ id }) {
  selectedTaskId.value = id
}
</script>

<template>
  <f7-page name="home" class="tf3-page">
    <f7-navbar title="TaskFlow">
      <f7-nav-right>
        <f7-link href="/server-data/">Серверні дані</f7-link>
        <f7-link href="/about/">Про застосунок</f7-link>
      </f7-nav-right>
    </f7-navbar>

    <div class="tf3-container">
      <section class="tf3-hero">
        <div class="tf3-eyebrow">TASKFLOW / DASHBOARD</div>
        <h1>Панель керування</h1>
        <p>Контролюйте виконання завдань та їхні пріоритети.</p>
        <p>Проєктів: {{ projectCount }}</p>
      </section>

      <section class="tf3-stat-grid">
        <TaskCounter :count="totalTasks" label="Усього завдань" />
        <TaskCounter :count="progressTasks" label="У роботі" />
        <TaskCounter :count="completedTasks" label="Виконано" />
        <TaskCounter :count="plannedTasks" label="Заплановано" />
      </section>

      <section class="tf3-section">
        <div class="tf3-stat">
          <span class="tf3-stat-label">Відсоток виконаних завдань</span>
          <strong>{{ completedPercent }}%</strong>
          <progress
            :value="completedPercent"
            max="100"
            aria-label="Відсоток виконаних завдань"
          ></progress>
        </div>
      </section>

      <section class="tf5-panel" aria-label="Статистика проєктів">
        <h2>Завдання за проєктами</h2>

        <div class="tf6-project-grid">
          <article
            v-for="project in projects"
            :key="project.id"
            class="tf6-project-card"
          >
            <strong>{{ project.title }}</strong>
            <span>Невиконаних: {{ projectStats[project.id].incomplete }}</span>
            <span>Виконано: {{ projectStats[project.id].completedPercent }}%</span>
          </article>
        </div>
      </section>

      <section
        v-if="selectedTask"
        class="tf3-section tf3-stat"
        aria-live="polite"
      >
        <span class="tf3-stat-label">Обране завдання</span>
        <h2 class="tf3-selected-title">{{ selectedTask.title }}</h2>
        <p>{{ selectedTask.description }}</p>

        <button
          type="button"
          class="tf3-action"
          @click="selectedTaskId = null"
        >
          Скасувати вибір
        </button>
      </section>

      <section class="tf3-section">
        <div class="tf3-section-heading">
          <div>
            <div class="tf3-eyebrow">PRIORITY TASKS</div>
            <h2>Актуальні завдання</h2>
          </div>

          <f7-button href="/tasks/" outline small>
            Переглянути всі
          </f7-button>
        </div>

        <div v-if="activeTasks.length" class="tf3-task-grid">
          <TaskCard
            v-for="task in activeTasks"
            :key="task.id"
            :task="task"
            :project-title="projectStore.projectTitle(task.projectId)"
            :selectable="true"
            @status-change="taskStore.setTaskStatus"
            @priority-change="taskStore.setTaskPriority"
            @task-select="handleTaskSelect"
          />
        </div>

        <div v-else class="tf3-empty">
          Наразі немає активних завдань.
        </div>
      </section>
    </div>

    <AppTabbar active="home" />
  </f7-page>
</template>

<style scoped>
progress {
  width: 100%;
  height: 16px;
  accent-color: #35b4e5;
}

.tf3-selected-title {
  margin: 0;
  color: #fff;
  font-size: 20px;
}

.tf3-section-heading h2 {
  color: #243b55;
}
</style>