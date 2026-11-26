<script setup>
import { computed, nextTick, ref } from 'vue'
import { storeToRefs } from 'pinia'
import AppTabbar from '../components/AppTabbar.vue'
import TaskCard from '../components/TaskCard.vue'
import TaskForm from '../components/TaskForm.vue'
import TaskListControls from '../components/TaskListControls.vue'
import { useTasksStore } from '../store/tasks'
import { useProjectsStore } from '../store/projects'
import {
  persistenceState,
  retrySave,
} from '../services/persistence'
import {
  exportJSON,
  readImportJSON,
} from '../services/dataTransfer'
import '../css/task-components.css'
import '../css/task-form.css'
import '../css/task-list.css'

const taskStore = useTasksStore()
const projectStore = useProjectsStore()

const {
  tasks,
  visibleTasks,
  totalTasks,
  completedPercent,
  searchText,
  selectedStatus,
  selectedPriority,
  selectedProject,
  sortOrder,
  onlyIncomplete,
  onlyWithoutDueDate,
} = storeToRefs(taskStore)

const { projects, projectStats } = storeToRefs(projectStore)

const formVisible = ref(false)
const editingId = ref(null)
const formAnchor = ref(null)
const feedback = ref('')
const projectName = ref('')
const projectFeedback = ref('')

const importInput = ref(null)
const importBusy = ref(false)
const transferMessage = ref('')

const editingTask = computed(() =>
  tasks.value.find((task) => task.id === editingId.value) ?? null
)

const defaultProjectId = computed(() =>
  selectedProject.value === 'all'
    ? 'general'
    : selectedProject.value
)

const currentProject = computed(() =>
  projects.value.find(
    (project) => project.id === selectedProject.value,
  )
)

const saveMessage = computed(() => {
  if (persistenceState.status === 'loading') {
    return 'Завантаження локальних даних…'
  }

  if (persistenceState.status === 'saving') {
    return 'Збереження змін у IndexedDB…'
  }

  if (persistenceState.status === 'saved') {
    if (persistenceState.lastOperation === 'delete') {
      return 'Запис видалено з IndexedDB методом delete(). Усі зміни збережено.'
    }

    return 'Усі зміни збережено в цьому браузері.'
  }

  return persistenceState.error || 'Помилка локального збереження.'
})

const lastSavedText = computed(() => {
  if (!persistenceState.lastSavedAt) {
    return 'Час ще не записано. Створіть або змініть завдання.'
  }

  const date = new Date(persistenceState.lastSavedAt)

  if (Number.isNaN(date.getTime())) {
    return 'Час збереження недоступний.'
  }

  return date.toLocaleString('uk-UA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
})

function downloadBackup() {
  try {
    exportJSON(taskStore, projectStore)
    transferMessage.value =
      'JSON-файл підготовлено для завантаження.'
  } catch (error) {
    transferMessage.value = 'Помилка експорту: ' + error.message
  }
}

function chooseImport() {
  importInput.value?.click()
}

async function importBackup(event) {
  const file = event.target.files?.[0]
  if (!file || importBusy.value) return

  importBusy.value = true
  transferMessage.value = ''

  try {
    const snapshot = await readImportJSON(file)

    const confirmed = window.confirm(
      `Імпортувати ${snapshot.tasks.length} завдань і ` +
      `${snapshot.projects.length} проєктів? ` +
      'Поточні завдання та проєкти буде замінено даними з файлу.',
    )

    if (!confirmed) {
      transferMessage.value = 'Імпорт скасовано.'
      return
    }

    cancelForm()

    projectStore.$patch({
      projects: snapshot.projects,
      nextProjectId: snapshot.nextProjectId,
    })

    taskStore.$patch({
      tasks: snapshot.tasks,
    })

    taskStore.resetFilters()
    feedback.value = ''
    projectFeedback.value = ''

    transferMessage.value =
      'Дані імпортовано. Дочекайтеся підтвердження локального збереження.'
  } catch (error) {
    transferMessage.value = 'Помилка імпорту: ' + error.message
  } finally {
    importBusy.value = false
    event.target.value = ''
  }
}

function createProject() {
  const project = projectStore.addProject(projectName.value)

  if (!project) {
    projectFeedback.value =
      'Введіть унікальну назву проєкту від 3 до 40 символів.'
    return
  }

  projectName.value = ''
  taskStore.resetFilters()
  selectedProject.value = project.id
  projectFeedback.value = `Проєкт «${project.title}» створено.`
}

function moveCurrentProjectToProgress() {
  const project = currentProject.value
  if (!project) return

  const confirmed = window.confirm(
    `Перевести всі завдання проєкту «${project.title}» у статус «У роботі»?`,
  )

  if (!confirmed) return

  const changed = taskStore.moveProjectTasksToProgress(project.id)

  projectFeedback.value = changed
    ? `Змінено статус завдань: ${changed}.`
    : 'Усі завдання проєкту вже мають статус «У роботі».'
}

async function scrollToForm() {
  await nextTick()

  formAnchor.value?.scrollIntoView({
    behavior: 'smooth',
    block: 'start',
  })
}

async function createTask() {
  editingId.value = null
  formVisible.value = true
  feedback.value = ''
  await scrollToForm()
}

async function editTask(id) {
  editingId.value = id
  formVisible.value = true
  feedback.value = ''
  await scrollToForm()
}

function cancelForm() {
  formVisible.value = false
  editingId.value = null
}

function saveTask(data) {
  const isEditing = editingId.value !== null

  const saved = isEditing
    ? taskStore.updateTask({ id: editingId.value, ...data })
    : taskStore.addTask(data)

  if (!saved) {
    feedback.value =
      'Не вдалося зберегти завдання. Перевірте дані форми й назву.'
    return
  }

  feedback.value = isEditing
    ? `Завдання «${saved.title}» оновлено.`
    : `Завдання «${saved.title}» створено.`

  cancelForm()
  selectedStatus.value = 'all'
  selectedPriority.value = 'all'
}

function handleDelete(id) {
  const task = tasks.value.find((item) => item.id === id)
  if (!task) return

  const confirmed = window.confirm(
    `Видалити завдання «${task.title}»?`,
  )

  if (!confirmed || !taskStore.deleteTask(id)) return

  if (editingId.value === id) cancelForm()

  feedback.value = `Завдання «${task.title}» видалено.`
}
</script>

<template>
  <f7-page name="tasks" class="tf3-page">
    <f7-navbar title="Мої завдання" />

    <div class="tf3-container">
      <section class="tf3-hero">
        <div class="tf3-eyebrow">TASKFLOW / TASK MANAGER</div>

        <h1>Керування завданнями і проєктами</h1>
        <p>Створюйте проєкти й організуйте завдання.</p>

        <button
          type="button"
          class="tf4-new-task"
          @click="createTask"
        >
          + Додати завдання
        </button>
      </section>

      <section
        class="tf7-persistence"
        :class="'tf7-persistence--' + persistenceState.status"
        role="status"
        aria-live="polite"
      >
        <strong>Локальне збереження</strong>
        <span>{{ saveMessage }}</span>

        <span>
          <strong>Останнє успішне збереження:</strong>
          {{ lastSavedText }}
        </span>

        <button
          v-if="persistenceState.canRetry"
          type="button"
          class="tf5-btn"
          @click="retrySave"
        >
          Повторити збереження
        </button>
      </section>

      <section class="tf5-panel" aria-label="Резервна копія даних">
        <h2>Резервна копія даних</h2>

        <button
          type="button"
          class="tf5-btn"
          :disabled="importBusy"
          @click="downloadBackup"
        >
          Експорт JSON
        </button>

        <button
          type="button"
          class="tf5-btn"
          :disabled="importBusy"
          @click="chooseImport"
        >
          {{ importBusy ? 'Перевірка файлу…' : 'Імпорт JSON' }}
        </button>

        <input
          ref="importInput"
          type="file"
          accept=".json,application/json"
          hidden
          @change="importBackup"
        />

        <p v-if="transferMessage" role="status" aria-live="polite">
          {{ transferMessage }}
        </p>
      </section>

      <p v-if="feedback" class="tf4-feedback" role="status">
        {{ feedback }}
      </p>

      <section
        v-if="formVisible"
        ref="formAnchor"
        class="tf4-form-section"
      >
        <TaskForm
          :key="editingId ?? 'new'"
          :task="editingTask"
          :projects="projects"
          :default-project-id="defaultProjectId"
          @save="saveTask"
          @cancel="cancelForm"
        />
      </section>

      <section class="tf5-panel tf6-project-panel">
        <h2>Мої проєкти</h2>

        <form class="tf6-project-form" @submit.prevent="createProject">
          <label for="tf6-project-name">
            Назва нового проєкту

            <input
              id="tf6-project-name"
              v-model="projectName"
              type="text"
              maxlength="40"
              placeholder="Наприклад, Лабораторні"
            />
          </label>

          <button type="submit" class="tf5-btn">
            Створити проєкт
          </button>
        </form>

        <p
          v-if="projectFeedback"
          class="tf6-project-feedback"
          role="status"
        >
          {{ projectFeedback }}
        </p>

        <div class="tf6-project-grid">
          <button
            v-for="project in projects"
            :key="project.id"
            type="button"
            class="tf6-project-card"
            :aria-pressed="selectedProject === project.id"
            @click="selectedProject = project.id"
          >
            <strong>{{ project.title }}</strong>
            <span>Завдань: {{ projectStats[project.id].total }}</span>
            <span>
              Виконано: {{ projectStats[project.id].completedPercent }}%
            </span>
          </button>
        </div>

        <button
          v-if="currentProject && projectStats[currentProject.id].total > 0"
          type="button"
          class="tf5-btn tf5-reset"
          @click="moveCurrentProjectToProgress"
        >
          Перевести всі завдання проєкту в роботу
        </button>
      </section>

      <TaskListControls
        v-model:search="searchText"
        v-model:status="selectedStatus"
        v-model:priority="selectedPriority"
        v-model:project="selectedProject"
        v-model:sort="sortOrder"
        v-model:only-incomplete="onlyIncomplete"
        v-model:only-without-due-date="onlyWithoutDueDate"
        :projects="projects"
        @reset="taskStore.resetFilters"
      />

      <section class="tf3-section">
        <div class="tf3-section-heading">
          <div>
            <div class="tf3-eyebrow">TASK LIST</div>
            <h2>Список завдань</h2>
          </div>

          <div class="tf3-counter">
            Показано: {{ visibleTasks.length }} із {{ totalTasks }}
            · Виконано всього: {{ completedPercent }}%
          </div>
        </div>

        <div v-if="totalTasks === 0" class="tf5-empty">
          <p>
            Список завдань порожній.
            Створіть нове завдання, щоб почати.
          </p>

          <button type="button" class="tf5-btn" @click="createTask">
            Додати завдання
          </button>
        </div>

        <div v-else-if="visibleTasks.length" class="tf3-task-grid">
          <TaskCard
            v-for="task in visibleTasks"
            :key="task.id"
            :task="task"
            :project-title="projectStore.projectTitle(task.projectId)"
            :editable="true"
            @status-change="taskStore.setTaskStatus"
            @priority-change="taskStore.setTaskPriority"
            @edit="editTask"
            @delete="handleDelete"
          />
        </div>

        <div v-else class="tf5-empty">
          <p>За поточними умовами завдань не знайдено.</p>

          <button
            type="button"
            class="tf5-btn"
            @click="taskStore.resetFilters"
          >
            Показати всі завдання
          </button>
        </div>
      </section>
    </div>

    <AppTabbar active="tasks" />
  </f7-page>
</template>