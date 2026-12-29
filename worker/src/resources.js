import { HttpError,json,body,text } from './http.js';
const statuses=['todo','in_progress','done'], priorities=['low','medium','high'];
const fields={projects:['name','description'],tasks:['title','description','status','priority','projectId','dueDate']};
function choice(v,vals){if(!vals.includes(v))throw new HttpError(400,'Invalid value');return v;}
function dueDate(v) {
 if(v==null||v==='')return null;
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))throw new HttpError(400,'Invalid dueDate');
 const t=new Date(v+'T00:00:00Z');if(!Number.isFinite(+t)||t.toISOString().slice(0,10)!==v)throw new HttpError(400,'Invalid dueDate');
 return v;
}
async function values(db,table,data,owner) {
 if(table==='projects')return [text(data.name,100),text(data.description??'',2000,false)];
 const project=data.project_id??data.projectId??null;
 if(project!==null) {
  if(typeof project!=='string'||!project.trim()||project.length>100)throw new HttpError(400,'Invalid project');
  const row=await db.prepare('SELECT id FROM projects WHERE id=? AND owner_id=?').bind(project,owner).first();
  if(!row)throw new HttpError(404,'Project not found');
 }
 return [text(data.title,150),text(data.description??'',2000,false),choice(data.status??'todo',statuses),choice(data.priority??'medium',priorities),project,dueDate(data.dueDate)];
}
function publicRow(table,row) {
 if(table==='tasks')return {...row,project_id:row.projectId};
 return row;
}
export async function resourceRoute(request,db,path,owner) {
 const match=path.match(/^\/api\/(tasks|projects)(?:\/([^/]+))?\/?$/);
 if(!match)throw new HttpError(404,'Not found');
 const [,table,id]=match; if(id&&id.length>100)throw new HttpError(400,'Invalid id');
 const method=request.method;
 if(method==='GET'&&!id) {
  const {results}=await db.prepare(`SELECT * FROM ${table} WHERE owner_id=? ORDER BY createdAt DESC,id DESC`).bind(owner).all();
  return json(results.map(r=>publicRow(table,r)));
 }
 if(method==='GET'&&id){
  const row=await db.prepare(`SELECT * FROM ${table} WHERE id=? AND owner_id=?`).bind(id,owner).first();
  if(!row)throw new HttpError(404,'Not found');return json(publicRow(table,row));
 }
 if(method==='POST'&&!id) {
  const v=await values(db,table,await body(request),owner), now=new Date().toISOString(), col=['id',...fields[table],'owner_id','createdAt','updatedAt'];
  const sql=table==='tasks'&&v[4]!==null?
   `INSERT INTO tasks (${col.join(',')}) SELECT ${col.map(()=>'?').join(',')} WHERE EXISTS(SELECT 1 FROM projects WHERE id=? AND owner_id=?) RETURNING *`:
   `INSERT INTO ${table} (${col.join(',')}) VALUES(${col.map(()=>'?').join(',')}) RETURNING *`;
  const args=[crypto.randomUUID(),...v,owner,now,now];
  if(table==='tasks'&&v[4]!==null)args.push(v[4],owner);
  const row=await db.prepare(sql).bind(...args).first();
  if(!row)throw new HttpError(404,'Project not found');return json(publicRow(table,row),201);
 }
 if(method==='PUT'&&id) {
  const v=await values(db,table,await body(request),owner);
  const guard=table==='tasks'&&v[4]!==null?' AND EXISTS(SELECT 1 FROM projects WHERE id=? AND owner_id=?)':'';
  const args=[...v,new Date().toISOString(),id,owner];
  if(guard)args.push(v[4],owner);
  const row=await db.prepare(`UPDATE ${table} SET ${fields[table].map(f=>f+'=?').join(',')},updatedAt=? WHERE id=? AND owner_id=?${guard} RETURNING *`).bind(...args).first();
  if(!row)throw new HttpError(404,'Not found');return json(publicRow(table,row));
 }
 if(method==='DELETE'&&id) {
  const guard=table==='projects'?' AND NOT EXISTS(SELECT 1 FROM tasks WHERE projectId=projects.id)':'';
  const result=await db.prepare(`DELETE FROM ${table} WHERE id=? AND owner_id=?${guard}`).bind(id,owner).run();
  if(!result.meta.changes) {
   if(table==='projects'&&await db.prepare('SELECT id FROM projects WHERE id=? AND owner_id=?').bind(id,owner).first())throw new HttpError(409,'Project is not empty');
   throw new HttpError(404,'Not found');
  }
  return json({ok:true});
 }
 throw new HttpError(405,'Method not allowed');
}