const {test,before,after} = require('node:test');
const assert = require('node:assert/strict');
const {required} = require('../utils/schema');
const rows = Object.entries(required).flatMap(([table_name, cols]) => cols.map(column_name => ({table_name,column_name})));
let mode='ok', server, base;
// Không đọc .env thật và không kết nối database production.
const dbPath = require.resolve('../config/database');
require.cache[dbPath] = {id:dbPath, filename:dbPath, loaded:true, exports:{promise:()=>({query:async(sql)=>{
    assert.match(sql,/INFORMATION_SCHEMA\.COLUMNS/);
    if(mode==='down') throw Object.assign(Error('test disconnected'),{code:'ECONNREFUSED'});
    return [mode==='missing'?rows.filter(r=>r.table_name!=='reviews'):rows];
}})}};
const app = require('../server');
before(async()=>{server=app.listen(0,'127.0.0.1'); await new Promise(r=>server.once('listening',r));base=`http://127.0.0.1:${server.address().port}`;});
after(async()=>{await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));});
test('health confirms release, readiness returns 200 before API catch-all',async()=>{
    const health=await fetch(base+'/api/health');assert.equal((await health.json()).release,'307c7-final-20261211');
    const r=await fetch(base+'/api/readiness?utm_source=test');assert.equal(r.status,200);assert.equal((await r.json()).ready,true);assert.equal(r.headers.get('cache-control'),'no-store');
});
test('readiness returns 503 when schema missing or database disconnected',async()=>{
    for(const m of ['missing','down']){mode=m;const r=await fetch(base+'/api/readiness');assert.equal(r.status,503);assert.equal((await r.json()).ready,false);}mode='ok';
});
test('unknown API still returns JSON 404',async()=>{const r=await fetch(base+'/api/not-real');assert.equal(r.status,404);assert.equal((await r.json()).message,'API không tồn tại');});
