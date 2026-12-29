import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { Buffer } from 'node:buffer';
import { HttpError, body, json } from './http.js';
const derive=promisify(scrypt);
const hashToken=token=>createHash('sha256').update(token).digest('hex');
const now=()=>Math.floor(Date.now()/1000);
const TTL=28800, WINDOW=900, LIMIT=5;
async function key(password,salt) { return derive(password,Buffer.from(salt,'hex'),32,{N:16384,r:8,p:5,maxmem:64*1024*1024}); }
function credentials(data) {
 const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
 const password=data.password;
 if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||typeof password!=='string'||password.length<12||password.length>128)
   throw new HttpError(400,'Invalid email or password');
 return {email,password};
}
async function startSession(db,user) {
 const token=randomBytes(32).toString('hex');
 await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now()).run();
 await db.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)').bind(hashToken(token),user.id,now()+TTL).run();
 return {token,user:{id:user.id,email:user.email}};
}
export async function currentUser(request,db) {
 const token=request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 if(!token)throw new HttpError(401,'Unauthorized');
 const tokenHash=hashToken(token);
 const row=await db.prepare('SELECT u.id,u.email,s.expires_at FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.token_hash=?').bind(tokenHash).first();
 if(!row)throw new HttpError(401,'Unauthorized');
 if(row.expires_at<=now())throw new HttpError(401,'Session expired');
 return {id:row.id,email:row.email,tokenHash};
}
async function rateCheck(db,emailKey) {
 const row=await db.prepare('SELECT failures,window_start FROM login_attempts WHERE email_key=?').bind(emailKey).first();
 if(row&&row.window_start+WINDOW>now()&&row.failures>=LIMIT) throw new HttpError(429,'Too many login attempts',{'Retry-After':String(Math.max(1,row.window_start+WINDOW-now()))});
}
async function rateFail(db,emailKey) {
 const time=now();
 await db.prepare(`INSERT INTO login_attempts(email_key,failures,window_start) VALUES(?,1,?)
  ON CONFLICT(email_key) DO UPDATE SET
  failures=CASE WHEN window_start+?<=? THEN 1 ELSE failures+1 END,
  window_start=CASE WHEN window_start+?<=? THEN ? ELSE window_start END`).bind(emailKey,time,WINDOW,time,WINDOW,time,time).run();
}
export async function authRoute(request,db,path) {
 const method=request.method;
 if(path==='/api/auth/register'&&method==='POST') {
  const {email,password}=credentials(await body(request));
  const salt=randomBytes(16).toString('hex'), passwordHash=(await key(password,salt)).toString('hex');
  const user={id:crypto.randomUUID(),email};
  const r=await db.prepare('INSERT INTO users(id,email,password_hash,salt) VALUES(?,?,?,?) ON CONFLICT(email) DO NOTHING').bind(user.id,email,passwordHash,salt).run();
  if(!r.meta.changes)throw new HttpError(409,'Email already registered');
  return json(await startSession(db,user),201);
 }
 if(path==='/api/auth/login'&&method==='POST') {
  const {email,password}=credentials(await body(request)); const emailKey=hashToken(email);
  await rateCheck(db,emailKey);
  const user=await db.prepare('SELECT * FROM users WHERE email=?').bind(email).first();
  const actual=await key(password,user?.salt??'00'.repeat(16));
  const expected=Buffer.from(user?.password_hash??'00'.repeat(32),'hex');
  if(!timingSafeEqual(actual,expected)||!user) { await rateFail(db,emailKey);throw new HttpError(401,'Invalid credentials'); }
  await db.prepare('DELETE FROM login_attempts WHERE email_key=?').bind(emailKey).run();
  return json(await startSession(db,user));
 }
 if(path==='/api/auth/me'&&method==='GET') {
  const {id,email}=await currentUser(request,db); return json({id,email});
 }
 if(path==='/api/auth/logout'&&method==='POST') {
  const {tokenHash}=await currentUser(request,db); await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(tokenHash).run(); return json({ok:true});
 }
 throw new HttpError(404,'Not found');
}