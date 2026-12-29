const KEY='taskflow-auth-token';
export const session={get:()=>sessionStorage.getItem(KEY),set:token=>sessionStorage.setItem(KEY,token),clear:()=>sessionStorage.removeItem(KEY)};
const messages={
 'Invalid credentials':'Неправильний email або пароль.',
 'Email already registered':'Цю електронну адресу вже зареєстровано.',
 'Invalid email or password':'Некоректний email або пароль (12–128 символів).',
 'Unauthorized':'Сесію завершено. Увійдіть повторно.',
 'Session expired':'Строк дії сесії завершено. Увійдіть повторно.',
 'Too many login attempts':'Забагато спроб входу. Повторіть через 15 хвилин.',
 'Project is not empty':'Проєкт не порожній. Спочатку видаліть його завдання.',
 'Project not found':'Проєкт не знайдено.',
 'Not found':'Запис не знайдено.',
 'Invalid text':'Перевірте введені дані.',
 'Invalid value':'Недопустиме значення.',
};
export async function api(path,method='GET',data,token=session.get()) {
 const headers={};
 if(token)headers.Authorization='Bearer '+token;
 if(data!==undefined)headers['Content-Type']='application/json';
 const response=await fetch('/api'+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data),cache:'no-store'});
 const result=response.status===204?null:await response.json();
 if(!response.ok){
  const error=new Error(messages[result?.error]||result?.error||'HTTP '+response.status);
  error.status=response.status;
  // Failed credentials are not expired sessions. Only protected requests trigger logout.
  if(response.status===401 && token===session.get() && path!=='/auth/login' && path!=='/auth/register'){
   window.dispatchEvent(new CustomEvent('taskflow:unauthorized',{detail:error.message}));
  }
  throw error;
 }
 return result;
}