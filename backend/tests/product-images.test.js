// Test API với Express thật, MySQL mô phỏng. Không ghi vào MySQL thật.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const express = require('express');
const crypto = require('node:crypto');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2K0AAAAASUVORK5CYII=', 'base64');
const data = 'data:image/png;base64,'+png.toString('base64');
const contentType = 'application/vnd.307c7.product+json';
const base = {name:'Test',price:100,stock:2,category_id:null};
test('Ảnh sản phẩm: upload, URL, quyền, kiểm tra dữ liệu và rollback', async () => {
    const images=new Map(), products=new Map(); let failInsert=false; let seq=0;
    const reject=(status,message)=>{throw Object.assign(new Error(message),{status});};
    const conn={query:async(sql,args)=>{
        if(sql.includes('INSERT INTO product_images')){images.set(args[0],{mime_type:args[1],image_data:args[2]});return [{}];}
        if(sql.includes('SELECT mime_type,image_data'))return [[images.get(args[0])].filter(Boolean)];
        if(sql.includes('SELECT id FROM product_images'))return [[images.has(args[0])?{id:args[0]}:null].filter(Boolean)];
        if(sql.includes('INSERT INTO products')){if(failInsert)throw Error('mock insert failed'); products.set(++seq,{id:seq,image:args[9],brand:args[1],sold:args[7]});return [{insertId:seq}];}
        if(sql.includes('SELECT * FROM products WHERE id='))return [[products.get(args[0])].filter(Boolean)];
        if(sql.includes('UPDATE products SET')){products.set(args[10],{id:args[10],image:args[9],brand:args[1],sold:args[7]});return [{}];}
        throw Error(sql);
    }};
    const tx=async fn=>{const before=new Map(images);try{return await fn(conn);}catch(e){images.clear();for(const [k,v] of before)images.set(k,v);throw e;}};
    const route=fn=>async(req,res)=>{try{await fn(req,res);}catch(e){res.status(e.status||500).json({message:e.message});}};
    const mod={exports:{}};const filename=path.join(__dirname,'../routes/productRoutes.js');
    const fakeRequire=name=>({express,'node:crypto':crypto,'../config/database':{promise:()=>conn},'../middleware/authMiddleware':{authMiddleware:(req,res,next)=>req.headers.authorization?next():res.sendStatus(401),adminMiddleware:(req,res,next)=>req.headers.authorization==='Bearer admin'?next():res.sendStatus(403)},'../utils/shop':{tx,reject,route,positiveId:v=>Number.isInteger(Number(v))&&Number(v)>0?Number(v):null}})[name];
    vm.runInNewContext(fs.readFileSync(filename,'utf8'),{require:fakeRequire,module:mod,Buffer,URL,console});
    const app=express();app.use(express.json());app.use(express.urlencoded({extended:true}));app.use('/api/products',mod.exports);
    const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
    const url=`http://127.0.0.1:${server.address().port}/api/products`;
    const call=(body,{auth='Bearer admin',type=contentType,method='POST',suffix=''}={})=>fetch(url+suffix,{method,headers:{'Content-Type':type,...(auth?{Authorization:auth}:{})},body:JSON.stringify(body)});
    try{
        assert.equal((await call({...base,image_data:data},{auth:null})).status,401);
        assert.equal((await call({...base,image_data:data},{auth:'Bearer user'})).status,403);
        assert.equal((await call({...base,image_data:data,image:'/a.png'})).status,400);
        assert.equal((await call(base)).status,400);
        assert.equal((await call({...base,image_data:'data:image/png;base64,AAAA'})).status,400);
        assert.equal((await call({...base,image:'javascript:alert(1)'})).status,400);
        assert.equal((await call({...base,image_data:data})).status,201);
        const saved=products.get(1).image;assert.match(saved,/^\/api\/products\/images\/[a-f0-9]{64}$/);
        const response=await fetch(url+saved.replace('/api/products',''));assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await response.arrayBuffer()),png);
        assert.equal((await call({...base,image:'/anhlaptop/laptop1.png'},{type:'application/json'})).status,201);
        assert.equal(products.get(2).image,'/anhlaptop/laptop1.png');
        products.get(1).brand='dell';products.get(1).sold=8;
        assert.equal((await call({...base,image:saved},{type:'application/json',method:'PUT',suffix:'/1'})).status,200);assert.equal(products.get(1).brand,'dell');assert.equal(products.get(1).sold,8);
        failInsert=true;const altered=Buffer.concat([png,Buffer.from([0])]);assert.equal((await call({...base,image_data:'data:image/png;base64,'+altered.toString('base64')})).status,500);assert.equal(images.size,1);
    } finally {await new Promise(r=>server.close(r));}
});
