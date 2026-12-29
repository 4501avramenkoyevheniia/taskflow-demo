<script setup>
import { onMounted,onUnmounted,ref } from 'vue';
import { useAuthStore } from './store/auth.js';
import AuthPage from './pages/AuthPage.vue';
import SecureWorkspace from './pages/SecureWorkspace.vue';
const auth=useAuthStore(),error=ref('');
const unauthorized=e=>auth.reset(e.detail||'Сесію завершено. Увійдіть повторно.');
onMounted(async()=>{window.addEventListener('taskflow:unauthorized',unauthorized);try{await auth.restore();}catch(e){error.value=e.message;}});
onUnmounted(()=>window.removeEventListener('taskflow:unauthorized',unauthorized));
</script>
<template>
 <f7-app name="TaskFlow" theme="auto">
  <f7-view main><f7-page><f7-navbar title="TaskFlow"/>
  <main class="secure-shell">
   <p v-if="!auth.ready" class="auth-panel">Перевірка сесії…</p>
   <p v-else-if="error" class="auth-panel">{{error}}. Оновіть сторінку після відновлення мережі.</p>
   <SecureWorkspace v-else-if="auth.authenticated" :key="auth.user.id"/>
   <AuthPage v-else/>
  </main>
  </f7-page></f7-view>
 </f7-app>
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
</style>