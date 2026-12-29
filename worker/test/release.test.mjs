import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const base=process.env.TASKFLOW_TEST_URL||'http://127.0.0.1:8787';
const suffix=randomUUID().slice(0,12), password='Lab-'+randomUUID()+'-only!';
let passed=0,tokenA,tokenB,project,task,deleted;
async function call(path,method='GET',body,token){
 const headers={};if(token)headers.Authorization='Bearer '+token;if(body!==undefined)headers['Content-Type']='application/json';
 const response=await fetch(base+'/api'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});
 const payload=await response.json();assert.equal(response.headers.get('cache-control'),'no-store');
 return {code:response.status,payload};
}
function expect(r,code,title,check=()=>{}){assert.equal(r.code,code,title);check(r.payload);passed++;console.log('PASS',passed,title,'HTTP',r.code);}
async function reg(tag){const r=await call('/auth/register','POST',{email:'p12-'+tag+'-'+suffix+'@example.test',password});expect(r,201,'register '+tag,x=>assert.ok(x.token));return r.payload.token;}
async function get(id){return call('/tasks/'+id,'GET',undefined,tokenA);}
async function patch(id,status,version,token=tokenA){return call('/tasks/'+id+'/status','PATCH',{status,version},token);}
const form=(title,status='todo',description='lab')=>({title,description,status,priority:'medium',project_id:project});
try{
 expect(await call('/health'),200,'health JSON',x=>assert.equal(x.ok,true));
 tokenA=await reg('a');tokenB=await reg('b');
 let r=await call('/projects','POST',{name:'P12 control '+suffix},tokenA);expect(r,201,'project A');project=r.payload.id;
 r=await call('/tasks','POST',form('P12 control '+suffix),tokenA);expect(r,201,'new card version 0',x=>assert.equal(x.status_version,0));task=r.payload.id;
 console.log('CONTROL_ID',task);
 expect(await patch(task,'in_progress',0),200,'status first update');
 expect(await get(task),200,'read in_progress v1',x=>{assert.equal(x.status,'in_progress');assert.equal(x.status_version,1)});
 expect(await patch(task,'in_progress',0),200,'same target replay old version');
 expect(await get(task),200,'replay no version bump',x=>assert.equal(x.status_version,1));
 expect(await patch(task,'todo',1),200,'second client update');
 expect(await get(task),200,'read todo v2',x=>{assert.equal(x.status,'todo');assert.equal(x.status_version,2)});
 expect(await patch(task,'done',1),409,'stale different target conflict');
 expect(await get(task),200,'server kept todo v2',x=>{assert.equal(x.status,'todo');assert.equal(x.status_version,2)});
 expect(await patch(task,'done',2),200,'retry with current version');
 expect(await get(task),200,'read done v3',x=>{assert.equal(x.status,'done');assert.equal(x.status_version,3)});
 expect(await call('/tasks/'+task,'PUT',form('P12 control '+suffix,'done','updated description'),tokenA),200,'edit description only');
 expect(await get(task),200,'description edit keeps version',x=>assert.equal(x.status_version,3));
 expect(await call('/tasks/'+task,'PUT',form('P12 control '+suffix,'todo'),tokenA),200,'status via CRUD form');
 expect(await get(task),200,'trigger increments CRUD status version',x=>assert.equal(x.status_version,4));
 expect(await call('/tasks','GET',undefined,tokenB),200,'other account empty',x=>assert.deepEqual(x,[]));
 expect(await patch(task,'done',4,tokenB),404,'wrong owner');
 expect(await patch(task,'done',4,null),401,'no token');
 expect(await patch(task,'bad',4),400,'invalid status');
 expect(await patch(task,'done',-1),400,'invalid version');
 r=await call('/tasks','POST',form('P12 deletion test '+suffix),tokenA);expect(r,201,'create temporary deleted card');deleted=r.payload.id;
 expect(await call('/tasks/'+deleted,'DELETE',undefined,tokenA),200,'delete temporary card');
 expect(await patch(deleted,'done',0),404,'deleted card patch');
 console.log('RESULT',passed+' assertions passed');
}finally{
 if(tokenA){if(task)await call('/tasks/'+task,'DELETE',undefined,tokenA);if(deleted)await call('/tasks/'+deleted,'DELETE',undefined,tokenA);if(project)await call('/projects/'+project,'DELETE',undefined,tokenA);await call('/auth/logout','POST',undefined,tokenA);}
 if(tokenB)await call('/auth/logout','POST',undefined,tokenB);
}
