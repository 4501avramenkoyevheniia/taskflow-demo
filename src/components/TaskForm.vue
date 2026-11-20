<script setup>
import { computed, reactive, ref } from 'vue'

const props = defineProps({
  task: { type: Object, default: null },
  projects: { type: Array, default: () => [] },
  defaultProjectId: { type: String, default: 'general' },
})

const emit = defineEmits(['save', 'cancel'])

const form = reactive({
  title: props.task?.title ?? '',
  description: props.task?.description ?? '',
  status: props.task?.status ?? 'todo',
  priority: props.task?.priority ?? 'medium',
  category: props.task?.category ?? 'learning',
  dueDate: props.task?.dueDate ?? '',
  projectId: props.task?.projectId ?? props.defaultProjectId,
})

const showErrors = ref(false)
const isEditing = computed(() => props.task !== null)

const statusLabels = {
  todo: 'Заплановано',
  progress: 'У роботі',
  done: 'Виконано',
}

const priorityLabels = {
  low: 'Низький',
  medium: 'Середній',
  high: 'Високий',
}

const categoryLabels = {
  learning: 'Навчання',
  work: 'Робота',
  personal: 'Особисте',
}

const titleRemaining = computed(() => 80 - form.title.length)
const descriptionRemaining = computed(() => 500 - form.description.length)

const selectedProject = computed(() =>
  props.projects.find((project) => project.id === form.projectId)
)

function clearForm() {
  form.title = ''
  form.description = ''
  form.status = 'todo'
  form.priority = 'medium'
  form.category = 'learning'
  form.dueDate = ''
  form.projectId = props.defaultProjectId
  showErrors.value = false
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

  const date = new Date(value + 'T12:00:00')
  if (Number.isNaN(date.getTime())) return false

  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return [year, month, day].join('-') === value
}

function isPastDate(value) {
  const selectedDate = new Date(value + 'T00:00:00')
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return selectedDate < today
}

const errors = computed(() => {
  const result = {}
  const title = form.title.trim()
  const description = form.description.trim()

  if (!title) {
    result.title = 'Вкажіть назву завдання.'
  } else if (title.length < 3) {
    result.title = 'Назва має містити щонайменше 3 символи.'
  } else if (title.length > 80) {
    result.title = 'Максимальна довжина — 80 символів.'
  }

  if (description.length > 500) {
    result.description = 'Опис не повинен перевищувати 500 символів.'
  }

  if (!Object.hasOwn(statusLabels, form.status)) {
    result.status = 'Оберіть коректний статус.'
  }

  if (!Object.hasOwn(priorityLabels, form.priority)) {
    result.priority = 'Оберіть коректний пріоритет.'
  }

  if (!Object.hasOwn(categoryLabels, form.category)) {
    result.category = 'Оберіть коректну категорію.'
  }

  if (!selectedProject.value) {
    result.projectId = 'Оберіть проєкт зі списку.'
  }

  if (form.dueDate) {
    if (!isValidDate(form.dueDate)) {
      result.dueDate = 'Укажіть коректну дату завершення.'
    } else if (
      isPastDate(form.dueDate) &&
      !(isEditing.value && form.dueDate === props.task?.dueDate)
    ) {
      result.dueDate = 'Дата завершення не може бути в минулому.'
    }
  }

  return result
})

function submitForm() {
  showErrors.value = true

  if (Object.keys(errors.value).length > 0) return

  emit('save', {
    title: form.title.trim(),
    description: form.description.trim(),
    status: form.status,
    priority: form.priority,
    category: form.category,
    dueDate: form.dueDate,
    projectId: form.projectId,
  })
}
</script>

<template>
  <div class="tf4-form-panel">
    <div class="tf4-form-heading">
      <div>
        <div class="tf3-eyebrow">TASKFLOW / FORM</div>
        <h2>{{ isEditing ? 'Редагування завдання' : 'Нове завдання' }}</h2>
      </div>

      <button type="button" class="tf4-close" @click="emit('cancel')">
        Закрити
      </button>
    </div>

    <form class="tf4-form" novalidate @submit.prevent="submitForm">
      <div class="tf4-field tf4-field--wide">
        <label for="tf4-title">Назва завдання *</label>
        <input
          id="tf4-title"
          v-model.trim="form.title"
          type="text"
          placeholder="Наприклад: Підготувати звіт"
          maxlength="80"
          :aria-invalid="showErrors && !!errors.title"
        />
        <small>Від 3 до 80 символів. Залишилося: {{ titleRemaining }}.</small>
        <p v-if="showErrors && errors.title" class="tf4-error">
          {{ errors.title }}
        </p>
      </div>

      <div class="tf4-field tf4-field--wide">
        <label for="tf4-description">Опис</label>
        <textarea
          id="tf4-description"
          v-model.trim="form.description"
          placeholder="Що потрібно зробити?"
          rows="3"
          maxlength="500"
          :aria-invalid="showErrors && !!errors.description"
        ></textarea>
        <small>Залишилося: {{ descriptionRemaining }} символів.</small>
        <p v-if="showErrors && errors.description" class="tf4-error">
          {{ errors.description }}
        </p>
      </div>

      <div class="tf4-field">
        <label for="tf4-status">Статус *</label>
        <select id="tf4-status" v-model="form.status"
          :aria-invalid="showErrors && !!errors.status"
        >
          <option v-for="(label, value) in statusLabels" :key="value" :value="value">
            {{ label }}
          </option>
        </select>
        <p v-if="showErrors && errors.status" class="tf4-error">
          {{ errors.status }}
        </p>
      </div>

      <div class="tf4-field">
        <label for="tf4-priority">Пріоритет *</label>
        <select id="tf4-priority" v-model="form.priority"
          :aria-invalid="showErrors && !!errors.priority"
        >
          <option v-for="(label, value) in priorityLabels" :key="value" :value="value">
            {{ label }}
          </option>
        </select>
        <p v-if="showErrors && errors.priority" class="tf4-error">
          {{ errors.priority }}
        </p>
      </div>

      <div class="tf4-field">
        <label for="tf4-category">Категорія *</label>
        <select id="tf4-category" v-model="form.category"
          :aria-invalid="showErrors && !!errors.category"
        >
          <option v-for="(label, value) in categoryLabels" :key="value" :value="value">
            {{ label }}
          </option>
        </select>
        <p v-if="showErrors && errors.category" class="tf4-error">
          {{ errors.category }}
        </p>
      </div>

      <div class="tf4-field">
        <label for="tf4-project">Проєкт *</label>
        <select id="tf4-project" v-model="form.projectId"
          :aria-invalid="showErrors && !!errors.projectId"
        >
          <option v-for="project in projects" :key="project.id" :value="project.id">
            {{ project.title }}
          </option>
        </select>
        <p v-if="showErrors && errors.projectId" class="tf4-error">
          {{ errors.projectId }}
        </p>
      </div>

      <div class="tf4-field tf4-field--wide">
        <label for="tf4-date">Дата завершення</label>
        <input
          id="tf4-date"
          v-model="form.dueDate"
          type="date"
          :aria-invalid="showErrors && !!errors.dueDate"
        />
        <p v-if="showErrors && errors.dueDate" class="tf4-error">
          {{ errors.dueDate }}
        </p>
      </div>

      <div class="tf4-preview tf4-field--wide" aria-live="polite">
        <strong>Попередній перегляд</strong>
        <p>{{ form.title || 'Назва нового завдання' }}</p>
        <span>
          {{ statusLabels[form.status] }} ·
          {{ priorityLabels[form.priority] }} ·
          {{ categoryLabels[form.category] }}
        </span>
        <p v-if="selectedProject">Проєкт: {{ selectedProject.title }}</p>
      </div>

      <div class="tf4-actions tf4-field--wide">
        <button type="submit" class="tf4-save">
          {{ isEditing ? 'Зберегти зміни' : 'Створити завдання' }}
        </button>
        <button v-if="!isEditing" type="button" class="tf4-cancel" @click="clearForm">
          Очистити форму
        </button>
        <button type="button" class="tf4-cancel" @click="emit('cancel')">
          Скасувати
        </button>
      </div>
    </form>
  </div>
</template>