import { openDB } from 'idb';
let dbPromise;
function database(){
 return dbPromise??=openDB('taskflow-board-v12',1,{
  upgrade(db){
   db.createObjectStore('snapshots',{keyPath:'owner'});
   const outbox=db.createObjectStore('outbox',{keyPath:['owner','taskId']});
   outbox.createIndex('owner','owner');
  }
 });
}
export async function readBoard(owner){
 const db=await database(),tx=db.transaction(['snapshots','outbox'],'readonly');
 const [snapshot,pending]=await Promise.all([tx.objectStore('snapshots').get(owner),tx.objectStore('outbox').index('owner').getAll(owner)]);
 await tx.done;
 return {cards:snapshot?.cards??[],pending};
}
export async function enqueue(owner,card,status){
 const db=await database(),tx=db.transaction('outbox','readwrite');
 const edit={owner,taskId:card.id,opId:crypto.randomUUID(),version:card.status_version,title:card.title,status,issue:null};
 // add rejects a second unacknowledged intention for the same owner/card.
 await tx.store.add(edit);await tx.done;
 return edit;
}
export async function settle(owner,decisions,cards){
 const db=await database(),tx=db.transaction(['snapshots','outbox'],'readwrite');
 const outbox=tx.objectStore('outbox');
 for(const {edit,issue,issueStatus} of decisions){
  const current=await outbox.get([owner,edit.taskId]);
  if(current?.opId!==edit.opId)continue;
  if(issue)await outbox.put({...current,issue,issueStatus});
  else await outbox.delete([owner,edit.taskId]);
 }
 await tx.objectStore('snapshots').put({owner,cards});
 await tx.done;
}
export async function discard(owner,edit){
 const db=await database(),tx=db.transaction('outbox','readwrite');
 const current=await tx.store.get([owner,edit.taskId]);
 if(current?.opId===edit.opId)await tx.store.delete([owner,edit.taskId]);
 await tx.done;
}
