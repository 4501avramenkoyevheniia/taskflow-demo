<script setup>
import '../css/task-list.css'

defineProps({
  search: { type: String, default: '' },
  status: { type: String, default: 'all' },
  priority: { type: String, default: 'all' },
  project: { type: String, default: 'all' },
  projects: { type: Array, default: () => [] },
  sort: { type: String, default: 'newest' },
  onlyIncomplete: { type: Boolean, default: false },
  onlyWithoutDueDate: { type: Boolean, default: false },
})

const emit = defineEmits([
  'update:search',
  'update:status',
  'update:priority',
  'update:project',
  'update:sort',
  'update:onlyIncomplete',
  'update:onlyWithoutDueDate',
  'reset',
])
</script>

<template>
  <section class="tf5-panel" aria-label="Керування списком завдань">
    <h2>Пошук і фільтри</h2>

    <div class="tf5-controls-grid">
      <label class="tf5-search">
        Пошук за назвою або описом
        <input
          type="search"
          :value="search"
          placeholder="Введіть слово для пошуку"
          @input="emit('update:search', $event.target.value)"
        />
      </label>

      <label>
        Статус
        <select
          :value="status"
          @change="emit('update:status', $event.target.value)"
        >
          <option value="all">Усі статуси</option>
          <option value="todo">Заплановано</option>
          <option value="progress">У роботі</option>
          <option value="done">Виконано</option>
        </select>
      </label>

      <label>
        Пріоритет
        <select
          :value="priority"
          @change="emit('update:priority', $event.target.value)"
        >
          <option value="all">Усі пріоритети</option>
          <option value="low">Низький</option>
          <option value="medium">Середній</option>
          <option value="high">Високий</option>
        </select>
      </label>

      <label>
        Проєкт
        <select
          :value="project"
          @change="emit('update:project', $event.target.value)"
        >
          <option value="all">Усі проєкти</option>
          <option
            v-for="item in projects"
            :key="item.id"
            :value="item.id"
          >
            {{ item.title }}
          </option>
        </select>
      </label>

      <label>
        Сортування
        <select
          :value="sort"
          @change="emit('update:sort', $event.target.value)"
        >
          <option value="newest">Спочатку нові</option>
          <option value="title">За назвою (А–Я)</option>
          <option value="priority">За пріоритетом</option>
          <option value="status">За статусом</option>
          <option value="dueDate">За терміном</option>
          <option value="dueDateDesc">За терміном (спочатку пізніші)</option>
        </select>
      </label>
    </div>

    <button
      type="button"
      class="tf5-btn tf5-reset"
      :aria-pressed="onlyIncomplete"
      @click="emit('update:onlyIncomplete', !onlyIncomplete)"
    >
      Тільки невиконані ({{ onlyIncomplete ? 'увімкнено' : 'вимкнено' }})
    </button>

    <button
      type="button"
      class="tf5-btn tf5-reset"
      :aria-pressed="onlyWithoutDueDate"
      @click="emit('update:onlyWithoutDueDate', !onlyWithoutDueDate)"
    >
      Лише без терміну ({{ onlyWithoutDueDate ? 'увімкнено' : 'вимкнено' }})
    </button>

    <button
      v-if="search.length > 0"
      type="button"
      class="tf5-btn tf5-reset"
      @click="emit('update:search', '')"
    >
      Очистити пошук
    </button>

    <button
      type="button"
      class="tf5-btn tf5-reset"
      @click="emit('reset')"
    >
      Скинути фільтри
    </button>
  </section>
</template>