<script setup>
import {computed,ref,onMounted,onUnmounted} from 'vue';
import {readBoard,enqueue,discard} from '../services/boardDb.js';
import {syncBoard} from '../services/syncBoard.js';
import {isStatusConflict} from '../services/statusConflict.js';
import {session} from '../services/secureApi.js';
const props=defineProps({owner:{type:String,required:true}});
const columns=[{id:'todo',title:'Нові'},{id:'in_progress',title:'У роботі'},{id:'done',title:'Виконано'}];
const cards=ref([]),pending=ref([]),online=ref(navigator.onLine),busy=ref(false),message=ref(''),ready=ref(false);
const label=status=>columns.find(c=>c.id===status)?.title??status;
const issues=computed(()=>pending.value.filter(x=>x.issue));
const conflictCount=computed(()=>pending.value.filter(isStatusConflict).length);
const display=computed(()=>cards.value.map(c=>{
 const edit=pending.value.find(x=>x.taskId===c.id&&!x.issue);
 return {...c,status:edit?.status??c.status,waiting:!!edit};
}));
const hasPending=id=>pending.value.some(x=>x.taskId===id);
let active=true,channel;
async function read(){const state=await readBoard(props.owner);if(active){cards.value=state.cards;pending.value=state.pending;}}
function signal(){channel?.postMessage({changed:true});}
async function synchronize(){
 if(busy.value||!active)return;
 const token=session.get();if(!token)return;
 busy.value=true;message.value='';
 try{await syncBoard(props.owner,token);await read();signal();}
 catch(e){await read();if(active)message.value=e.status?e.message:'Немає зв’язку. Зміни залишаються у черзі.';}
 finally{if(active){busy.value=false;ready.value=true;}}
}
async function move(card,status){
 if(hasPending(card.id)||status===card.status)return;
 busy.value=true;message.value='';
 try{await enqueue(props.owner,card,status);await read();signal();}
 catch(e){message.value=e.name==='ConstraintError'?'Ця картка вже очікує синхронізації.':e.message;}
 finally{busy.value=false;}
 if(online.value)await synchronize();
}
async function accept(edit){await navigator.locks.request('taskflow-board-'+props.owner,()=>discard(props.owner,edit));await read();signal();}
function connection(){online.value=navigator.onLine;if(online.value)void synchronize();}
onMounted(async()=>{channel=typeof BroadcastChannel==='function'?new BroadcastChannel('taskflow-board-'+props.owner):null;if(channel)channel.onmessage=()=>void read();window.addEventListener('online',connection);window.addEventListener('offline',connection);try{await read();ready.value=true;await synchronize();}catch(e){message.value=e.message;}});
onUnmounted(()=>{active=false;channel?.close();window.removeEventListener('online',connection);window.removeEventListener('offline',connection);});
</script>
<template>
 <section class="workspace board-workspace">
  <header class="board-heading"><h2>Kanban-дошка TaskFlow</h2><div class="board-controls"><span :class="online?'online':'offline'">{{online?'Онлайн':'Офлайн'}}</span><strong>Черга: {{pending.length}}</strong><strong>Конфлікти: {{conflictCount}}</strong><button class="secondary" :disabled="busy" @click="synchronize">Синхронізувати</button></div></header>
  <p v-if="message" class="notice" role="status">{{message}}</p>
  <div v-for="edit in issues" :key="edit.opId" class="error" role="alert"><strong>{{edit.title}} — {{edit.issue}}</strong><p>Ваш вибір: {{label(edit.status)}} · версія {{edit.version}}</p><button class="secondary" @click="accept(edit)">{{cards.some(c=>c.id===edit.taskId)?'Прийняти стан сервера':'Прибрати намір'}}</button></div>
  <p v-if="!ready">Читаємо дошку…</p>
  <p v-else-if="!cards.length">Немає карток.</p>
  <div class="board-columns">
   <section v-for="column in columns" :key="column.id" class="board-column"><h3>{{column.title}} · {{display.filter(c=>c.status===column.id).length}}</h3>
    <article v-for="card in display.filter(c=>c.status===column.id)" :key="card.id" class="board-card"><strong>{{card.title}}</strong><p>Версія: {{card.status_version}} <span v-if="card.waiting" class="pending">Очікує</span></p><label>Статус<select :value="card.status" :disabled="busy||hasPending(card.id)" @change="move(card,$event.target.value)"><option v-for="c in columns" :key="c.id" :value="c.id">{{c.title}}</option></select></label></article>
   </section>
  </div>
 </section>
</template>
<style scoped>
.board-workspace{max-width:1250px}.board-heading,.board-controls{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.board-columns{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:18px}.board-column{background:#1c344b;border:1px solid #4c647e;border-radius:10px;padding:12px;min-height:180px}.board-column h3{margin:0 0 10px}.board-card{display:block!important;margin:8px 0!important}.pending,.offline{color:#ffe29a;background:#624723;border-radius:8px;padding:4px 8px}.online{color:#b0ffe2;background:#174b45;border-radius:8px;padding:4px 8px}@media(max-width:700px){.board-columns{grid-template-columns:1fr}}
</style>
