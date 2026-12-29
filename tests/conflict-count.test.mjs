import test from 'node:test';
import assert from 'node:assert/strict';
import {isStatusConflict} from '../src/services/statusConflict.js';

test('only numerical 409 is a conflict in new records',()=>{
 assert.equal(isStatusConflict({issueStatus:409,issue:'Conflict'}),true);
 assert.equal(isStatusConflict({issueStatus:404,issue:'Статус змінився в іншій вкладці.'}),false);
 assert.equal(isStatusConflict({issueStatus:200}),false);
 assert.equal(isStatusConflict({issueStatus:'409'}),false);
});
test('legacy exact conflict message still counts',()=>{
 assert.equal(isStatusConflict({issue:'Статус змінився в іншій вкладці.'}),true);
 assert.equal(isStatusConflict({issue:'Завдання більше недоступне.'}),false);
});
test('offline pending records are not conflicts',()=>{
 const pending=[{taskId:'a',issue:null},{taskId:'b',issue:null}];
 assert.equal(pending.length,2);
 assert.equal(pending.filter(isStatusConflict).length,0);
});
test('count decreases only as conflict decisions are removed',()=>{
 let pending=[{taskId:'a',issueStatus:409},{taskId:'b',issueStatus:409},{taskId:'c',issueStatus:404}];
 assert.equal(pending.filter(isStatusConflict).length,2);
 pending=pending.filter(e=>e.taskId!=='a');
 assert.equal(pending.filter(isStatusConflict).length,1);
 pending=pending.filter(e=>e.taskId!=='b');
 assert.equal(pending.length,1);
 assert.equal(pending.filter(isStatusConflict).length,0);
});