import { defineStore } from 'pinia';
import { api,session } from '../services/secureApi.js';
export const useAuthStore=defineStore('auth',{
 state:()=>({user:null,ready:false,notice:''}),
 getters:{authenticated:s=>!!s.user},
 actions:{
  reset(notice=''){session.clear();this.user=null;this.notice=notice;},
  async restore(){
   try{if(session.get())this.user=await api('/auth/me');}
   catch(e){if(e.status===401)this.reset(e.message);else throw e;}
   finally{this.ready=true;}
  },
  async authenticate(mode,email,password){
   const {token,user}=await api('/auth/'+mode,'POST',{email,password});
   session.set(token);this.user=user;this.notice='';
  },
  async logout(){
   try{await api('/auth/logout','POST');}catch(e){if(e.status!==401)throw e;}
   this.reset();
  },
 }
});