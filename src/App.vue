<script setup>
import {onMounted,onUnmounted,ref,watch} from 'vue';
import {useAuthStore} from './store/auth.js';
import AuthPage from './pages/AuthPage.vue';
import SecureWorkspace from './pages/SecureWorkspace.vue';
import KanbanPage from './pages/KanbanPage.vue';
const auth=useAuthStore(),error=ref(''),view=ref('board'),checking=ref(false);
const unauthorized=e=>auth.reset(e.detail||'Сесію завершено. Увійдіть повторно.');
watch(()=>auth.user?.id,()=>{view.value='board';});
async function restore(){checking.value=true;error.value='';try{await auth.restore();}catch(e){error.value='Не вдалося перевірити сесію. Відновіть зв’язок.';}finally{checking.value=false;}}
async function logout(){error.value='';try{await auth.logout();}catch(e){error.value='Не вдалося завершити сесію. Відновіть зв’язок і повторіть.';}}
onMounted(()=>{window.addEventListener('taskflow:unauthorized',unauthorized);void restore();});
onUnmounted(()=>window.removeEventListener('taskflow:unauthorized',unauthorized));
</script>
<template>
 <f7-app name="TaskFlow" theme="auto"><f7-view main><f7-page><f7-navbar title="TaskFlow"/>
 <main class="secure-shell">
  <section v-if="checking||!auth.ready" class="auth-panel">Перевірка сесії…</section>
  <section v-else-if="error&&!auth.authenticated" class="auth-panel"><p class="error">{{error}}</p><button class="primary" @click="restore">Повторити</button></section>
  <template v-else-if="auth.authenticated">
   <header class="workspace nav-workspace"><strong>{{auth.user.email}}</strong><div class="nav-actions"><button class="secondary" @click="view='board'">Дошка</button><button class="secondary" @click="view='crud'">Завдання і проєкти</button><button class="secondary" @click="logout">Вийти</button></div><p v-if="error" class="error">{{error}}</p></header>
   <KanbanPage v-if="view==='board'" :owner="auth.user.id" :key="auth.user.id"/>
   <SecureWorkspace v-else :key="auth.user.id"/>
  </template>
  <AuthPage v-else/>
 </main>
 </f7-page></f7-view></f7-app>
</template>
<style>
.secure-shell{padding:24px 16px 40px;min-height:100%;background:#f4f6fb;color:#f5f7fa;font-family:inherit;box-sizing:border-box}
.secure-shell .auth-panel,.secure-shell .workspace{background:#15263b;padding:24px;border-radius:16px;box-sizing:border-box;margin:0 auto;max-width:1050px}
.secure-shell .auth-panel{max-width:460px}
.secure-shell h2{margin:0 0 14px;font-size:22px}
.secure-shell label{display:block;margin:12px 0 0}
.secure-shell input,.secure-shell textarea,.secure-shell select{display:block;box-sizing:border-box;width:100%;padding:10px;border:1px solid #68819a;border-radius:6px;background:#142438;color:#fff;margin-top:5px;min-height:40px}
.secure-shell textarea{min-height:65px;resize:vertical}
.secure-shell fieldset{border:0;padding:0;margin:0;min-width:0}
.secure-shell button{font:inherit;border:1px solid transparent;border-radius:6px;min-height:40px;padding:8px 16px;cursor:pointer}
.secure-shell .primary{background:#087da6;color:white;width:100%;margin-top:14px;font-weight:600}
.secure-shell .secondary{background:#263f58;color:#f2f6ff;border-color:#54748e}
.secure-shell .danger{background:#422e39;color:#ffbec1;border-color:#a56b71}
.secure-shell .auth-panel>.secondary{width:100%;margin-top:10px}
.secure-shell button:disabled{opacity:.5;cursor:default}
.secure-shell .workspace-head,.secure-shell article{display:flex;justify-content:space-between;align-items:center;gap:16px}
.secure-shell .field-row{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.secure-shell .buttons button{margin-top:14px}
.secure-shell article{background:#0f1c2b;border:1px solid #4c647e;border-radius:10px;margin-top:16px;padding:14px;overflow-wrap:anywhere}
.secure-shell article p{margin:6px 0}
.secure-shell .row-actions{display:flex;gap:8px;flex-wrap:wrap}
.secure-shell .error,.secure-shell .notice{border-radius:6px;padding:12px;margin:12px 0}
.secure-shell .error{background:#4c2635;color:#ffd2d9}
.secure-shell .notice{background:#174b45;color:#bcffdf}
@media(max-width:550px){.secure-shell .field-row{grid-template-columns:1fr}.secure-shell article{display:block}.secure-shell .row-actions{margin-top:8px}}
</style><style>
.secure-shell .nav-workspace{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:14px;padding:14px 20px;max-width:1250px}.nav-actions{display:flex;gap:8px;flex-wrap:wrap}.secure-shell .board-workspace{max-width:1250px}
</style>