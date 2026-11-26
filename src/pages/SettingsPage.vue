<script setup>
import { computed, onMounted, ref } from 'vue'
import AppTabbar from '../components/AppTabbar.vue'
import { getDatabase } from '../services/database'

const loading = ref(false)
const errorMessage = ref('')
const statistics = ref(null)

const lastSavedText = computed(() => {
  const value = statistics.value?.lastSavedAt

  if (!value) {
    return 'Ще немає записаного часу.'
  }

  const date = new Date(value)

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

// Читаємо кількість записів із бази, а не зі стану Pinia.
async function loadStatistics() {
  if (loading.value) return

  loading.value = true
  errorMessage.value = ''

  try {
    const db = await getDatabase()

    const tx = db.transaction(
      ['tasks', 'projects', 'metadata'],
      'readonly',
    )

    const [taskCount, projectCount, lastSavedAt] = await Promise.all([
      tx.objectStore('tasks').count(),
      tx.objectStore('projects').count(),
      tx.objectStore('metadata').get('lastSavedAt'),
      tx.done,
    ])

    statistics.value = {
      taskCount,
      projectCount,
      lastSavedAt: lastSavedAt ?? null,
    }
  } catch (error) {
    console.error('TaskFlow: не вдалося прочитати статистику:', error)

    errorMessage.value =
      'Не вдалося отримати дані з IndexedDB. Спробуйте оновити.'
  } finally {
    loading.value = false
  }
}

onMounted(loadStatistics)
</script>

<template>
  <f7-page
    name="settings"
    class="tf-settings-page"
    @page:beforein="loadStatistics"
  >
    <f7-navbar title="Налаштування" />

    <div class="tf-settings-container">
      <section class="tf-settings-panel">
        <div class="tf-settings-eyebrow">
          TASKFLOW / НАЛАШТУВАННЯ
        </div>

        <h1>Локальні дані</h1>

        <p>
          Інформація про дані, збережені в цьому браузері.
        </p>

        <p
          v-if="loading"
          role="status"
          aria-live="polite"
        >
          Читання даних із IndexedDB…
        </p>

        <p
          v-else-if="errorMessage"
          class="tf-settings-error"
          role="alert"
        >
          {{ errorMessage }}
        </p>

        <div
          v-else-if="statistics"
          class="tf-settings-grid"
          aria-live="polite"
        >
          <div class="tf-settings-card">
            <span>Збережених завдань</span>
            <strong>{{ statistics.taskCount }}</strong>
          </div>

          <div class="tf-settings-card">
            <span>Збережених проєктів</span>
            <strong>{{ statistics.projectCount }}</strong>
          </div>

          <div class="tf-settings-card tf-settings-time">
            <span>Останнє успішне збереження</span>
            <strong>{{ lastSavedText }}</strong>
          </div>
        </div>

        <button
          type="button"
          class="tf-settings-button"
          :disabled="loading"
          @click="loadStatistics"
        >
          {{ loading ? 'Завантаження…' : 'Оновити дані' }}
        </button>
      </section>
    </div>

    <AppTabbar active="settings" />
  </f7-page>
</template>

<style scoped>
.tf-settings-page {
  background: #f4f6fb;
}

.tf-settings-container {
  width: min(1144px, calc(100% - 32px));
  margin: 24px auto;
  padding-bottom: 90px;
}

.tf-settings-panel {
  padding: 24px;
  border: 1px solid #35516e;
  border-radius: 20px;
  background: #15263b;
  color: #ffffff;
}

.tf-settings-eyebrow {
  margin-bottom: 16px;
  color: #45d5ff;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1.5px;
}

.tf-settings-panel h1 {
  margin: 0 0 16px;
  color: #ffffff;
  font-size: 28px;
}

.tf-settings-panel p {
  color: #c4d5e9;
  line-height: 1.5;
}

.tf-settings-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin: 24px 0;
}

.tf-settings-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  border: 1px solid #52708f;
  border-radius: 14px;
  background: #0c192a;
}

.tf-settings-card span {
  color: #b8cce3;
}

.tf-settings-card strong {
  color: #ffffff;
  font-size: 30px;
}

.tf-settings-time {
  grid-column: 1 / -1;
}

.tf-settings-time strong {
  font-size: 20px;
}

.tf-settings-button {
  width: 100%;
  min-height: 48px;
  padding: 12px 16px;
  border: 1px solid #3abce7;
  border-radius: 12px;
  background: #087da6;
  color: #ffffff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.tf-settings-button:disabled {
  opacity: 0.6;
  cursor: wait;
}

.tf-settings-panel .tf-settings-error {
  color: #ffb5b5;
}

@media (max-width: 600px) {
  .tf-settings-panel {
    padding: 18px;
  }

  .tf-settings-grid {
    grid-template-columns: 1fr;
  }

  .tf-settings-panel h1 {
    font-size: 24px;
  }
}
</style>