<script setup>
import { ref,onMounted } from 'vue';
import { api } from '../services/secureApi.js';
import { useAuthStore } from '../store/auth.js';
const auth=useAuthStore(),kind=ref('tasks'),rows=ref([]),projects=ref([]),editing=ref(null),title=ref(''),description=ref(''),status=ref('todo'),priority=ref('medium'),projectId=ref(null),deadline=ref(''),error=ref(''),notice=ref(''),busy=ref(false);
const statusLabel={todo:'Нове',in_progress:'У процесі',done:'Виконано'};
const priorityLabel={low:'Низький',medium:'Середній',high:'Високий'};
function reset(){editing.value=null;title.value='';description.value='';status.value='todo';priority.value='medium';projectId.value=null;deadline.value='';}
async function load(){projects.value=await api('/projects');rows.value=kind.value==='projects'?projects.value:await api('/tasks');}
async function run(action){if(busy.value)return;busy.value=true;error.value='';notice.value='';try{await action();}catch(e){error.value=e.message;}finally{busy.value=false;}}
function edit(row){editing.value=row.id;title.value=row.title??row.name;description.value=row.description??'';status.value=row.status??'todo';priority.value=row.priority??'medium';projectId.value=row.project_id??row.projectId??null;deadline.value=row.dueDate??'';}
function save(){return run(async()=>{const data=kind.value==='projects'?{name:title.value,description:description.value}:{title:title.value,description:description.value,status:status.value,priority:priority.value,project_id:projectId.value,dueDate:deadline.value||null};const base='/'+kind.value;await api(editing.value===null?base:base+'/'+editing.value,editing.value===null?'POST':'PUT',data);reset();await load();notice.value='Запис збережено.';});}
function remove(row){if(!window.confirm('Видалити '+(row.title??row.name)+'?'))return;return run(async()=>{await api('/'+kind.value+'/'+row.id,'DELETE');reset();await load();notice.value='Запис видалено.';});}
function projectName(id){return projects.value.find(p=>p.id===id)?.name??'Без проєкту';}
onMounted(()=>run(load));
</script>
<template>
<section class="workspace">
 <header class="workspace-head"><div><h2>Приватний робочий простір</h2><p>{{auth.user.email}}</p></div><button class="secondary" :disabled="busy" @click="run(()=>auth.logout())">Вийти</button></header>
 <label>Розділ<select v-model="kind" :disabled="busy" @change="reset(); run(load)"><option value="tasks">Завдання</option><option value="projects">Проєкти</option></select></label>
 <form @submit.prevent="save">
  <fieldset :disabled="busy">
   <label>Назва<input v-model="title" required :maxlength="kind==='projects'?100:150"></label>
   <label>Опис<textarea v-model="description" maxlength="2000"></textarea></label>
   <template v-if="kind==='tasks'">
    <div class="field-row"><label>Статус<select v-model="status"><option value="todo">Нове</option><option value="in_progress">У процесі</option><option value="done">Виконано</option></select></label>
    <label>Пріоритет<select v-model="priority"><option value="low">Низький</option><option value="medium">Середній</option><option value="high">Високий</option></select></label></div>
    <label>Проєкт<select v-model="projectId"><option :value="null">Без проєкту</option><option v-for="p in projects" :key="p.id" :value="p.id">{{p.name}}</option></select></label>
    <label>Дедлайн<input v-model="deadline" type="date"></label>
   </template>
   <div class="field-row buttons"><button class="primary" type="submit">{{editing===null?'Створити':'Зберегти'}}</button><button class="secondary" type="button" @click="reset">Скасувати</button></div>
  </fieldset>
 </form>
 <p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" class="notice" role="status">{{notice}}</p>
 <p v-if="!rows.length&&!busy">Немає записів</p>
 <article v-for="row in rows" :key="row.id"><div><strong>{{row.title??row.name}}</strong><p v-if="row.description">{{row.description}}</p><p v-if="kind==='tasks'">{{statusLabel[row.status]}} / {{priorityLabel[row.priority]}} / {{projectName(row.project_id??row.projectId)}}</p><p v-if="row.dueDate">Дедлайн: {{row.dueDate}}</p></div><div class="row-actions"><button class="secondary" :disabled="busy" @click="edit(row)">Редагувати</button><button class="danger" :disabled="busy" @click="remove(row)">Видалити</button></div></article>
</section>
</template>