<script setup>
import { ref } from 'vue';
import { useAuthStore } from '../store/auth.js';
const auth=useAuthStore(), mode=ref('login'),email=ref(''),password=ref(''),error=ref(''),busy=ref(false);
async function submit(){error.value='';busy.value=true;try{await auth.authenticate(mode.value,email.value,password.value);}catch(e){error.value=e.message;}finally{busy.value=false;password.value='';}}
function toggle(){mode.value=mode.value==='login'?'register':'login';error.value='';}
</script>
<template>
 <section class="auth-panel">
  <h2>{{mode==='login'?'Вхід':'Реєстрація'}}</h2>
  <p v-if="auth.notice" class="notice" role="status">{{auth.notice}}</p>
  <form @submit.prevent="submit">
   <label>Email<input v-model="email" type="email" autocomplete="email" required maxlength="254"></label>
   <label>Пароль<input v-model="password" type="password" :autocomplete="mode==='login'?'current-password':'new-password'" required minlength="12" maxlength="128"></label>
   <small>Пароль — від 12 до 128 символів.</small>
   <p v-if="error" class="error" role="alert">{{error}}</p>
   <button class="primary" :disabled="busy" type="submit">{{busy?'Зачекайте…':mode==='login'?'Увійти':'Створити акаунт'}}</button>
  </form>
  <button class="secondary" :disabled="busy" @click="toggle">{{mode==='login'?'Реєстрація':'Вже маю акаунт'}}</button>
 </section>
</template>