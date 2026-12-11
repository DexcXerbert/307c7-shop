const {test}=require('node:test');
const assert=require('node:assert/strict');
const {required,checkSchema}=require('../utils/schema');
const rows=Object.entries(required).flatMap(([table_name,cols])=>cols.map(column_name=>({table_name,column_name})));
test('all 15 tables and required columns present',async()=>{assert.equal(Object.keys(required).length,15);assert.deepEqual(await checkSchema({query:async()=>[rows]}),{ready:true,missing:[]});});
test('missing reviews table and session_version detected',async()=>{const r=await checkSchema({query:async()=>[rows.filter(x=>x.table_name!=='reviews'&&x.column_name!=='session_version')]});assert.equal(r.ready,false);assert.ok(r.missing.includes('users.session_version'));assert.ok(r.missing.includes('reviews.rating'));});
test('schema query failure is not misreported as ready',async()=>{await assert.rejects(checkSchema({query:async()=>{throw Error('database disconnected');}}));});
