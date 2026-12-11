const test=require('node:test'),assert=require('node:assert/strict');
const dbPath=require.resolve('../config/database');
// Mock the connection pool to test deterministic business rules without real MySQL.
let state, log=[];
function reset(){state={stock:3,voucherUsed:0,order:null,items:[],notices:0,failInsert:false,questions:[],returns:[]};log=[];}
reset();
const users={1:{id:1,email:'customer@example.com',role:'user',session_version:0},2:{id:2,email:'other@example.com',role:'user',session_version:0},3:{id:3,email:'admin@example.com',role:'admin',session_version:0}};
const result=(rows)=>[rows];
async function query(sql,params=[]){let q=sql.replace(/\s+/g,' ').trim();log.push(q);
 if(q.startsWith('SELECT id, email, role, session_version FROM users'))return result(users[params[0]]?[users[params[0]]]:[]);
 if(q.startsWith('SELECT full_name FROM users'))return result(users[params[0]]?[{full_name:'Test customer'}]:[]);
 if(q.startsWith('INSERT INTO questions')){state.questions.push({id:1,author:params[1],question:params[2],answer:null});return result({insertId:1});}
 if(q.startsWith('SELECT id,author,question,answer'))return result(state.questions);
 if(q.startsWith('UPDATE questions SET answer=')){const row=state.questions.find(x=>x.id===params[1]);if(row)row.answer=params[0];return result({affectedRows:row?1:0});}
 if(q.startsWith('SELECT id FROM return_requests'))return result(state.returns.filter(r=>r.order_id===params[0]));
 if(q.startsWith('INSERT INTO return_requests')){state.returns.push({id:1,order_id:params[0],user_id:params[1],reason:params[2],status:'pending'});return result({insertId:1});}
 if(q.startsWith('SELECT * FROM return_requests WHERE id='))return result(state.returns.filter(r=>r.id===params[0]));
 if(q.startsWith('UPDATE return_requests SET status=')){state.returns.find(r=>r.id===params[2]).status=params[0];return result({affectedRows:1});}
 if(q.startsWith('SELECT id FROM users'))return result(users[params[0]]?[{id:params[0]}]:[]);
 if(q.startsWith('SELECT id, name, price, image, stock'))return result(params[0].includes(1)?[{id:1,name:'Laptop demo',price:'1000000.00',image:'/laptop.png',stock:state.stock}]:[]);
 if(q.startsWith('SELECT *, (expires_at IS NULL'))return result(params[0]==='TEST10'?[{code:'TEST10',kind:'percent',value:10,min_order:0,max_discount:50000,max_uses:1,used_count:state.voucherUsed,active:1,valid_date:1}]:[]);
 if(q.startsWith('UPDATE products SET stock=stock-')){if(state.stock<params[0])return result({affectedRows:0});state.stock-=params[0];return result({affectedRows:1});}
 if(q.startsWith('UPDATE vouchers SET used_count=used_count+1')){state.voucherUsed++;return result({affectedRows:1});}
 if(q.startsWith('INSERT INTO orders')){state.order={id:9,user_id:params[0],receiver_name:params[1],phone:params[2],address:params[3],total_amount:params[4],subtotal:params[5],discount_amount:params[6],voucher_code:params[7],payment_method:params[8],stock_reserved:1,status:'pending',payment_status:'unpaid',created_at:new Date('2026-12-10T00:00:00Z')};return result({insertId:9});}
 if(q.startsWith('INSERT INTO order_items')){if(state.failInsert)throw new Error('mock insert failure');state.items=params[0].map(x=>({product_id:x[1],quantity:x[3],unit_price:x[4]}));return result({affectedRows:1});}
 if(q.startsWith('INSERT INTO notifications')){state.notices++;return result({affectedRows:1});}
 if(q.startsWith('SELECT * FROM orders WHERE id = ?')||q.startsWith('SELECT * FROM orders WHERE id=?'))return result(state.order&&state.order.id===params[0]&&(!q.includes('user_id=?')||state.order.user_id===params[1])?[state.order]:[]);
 if(q.startsWith('SELECT * FROM orders WHERE user_id = ?'))return result(state.order&&state.order.user_id===params[0]?[state.order]:[]);
 if(q.startsWith('SELECT oi.*, p.image'))return result(state.items.map(i=>({...i,order_id:9,product_name:'Laptop demo',image:'/laptop.png',product_code:'SP000001'})));
 if(q.startsWith('SELECT id,order_id,status,reason,admin_note'))return result(state.returns);
 if(q.startsWith('SELECT product_id,SUM(quantity)'))return result(state.items.map(i=>({product_id:i.product_id,qty:i.quantity})));
 if(q.startsWith('UPDATE products SET stock=stock+')){state.stock+=params[0];return result({affectedRows:1});}
 if(q.startsWith('UPDATE orders SET stock_reserved=0')){state.order.stock_reserved=0;return result({affectedRows:1});}
 if(q.startsWith('UPDATE vouchers SET used_count=GREATEST')){state.voucherUsed=Math.max(0,state.voucherUsed-1);return result({affectedRows:1});}
 if(q.startsWith("UPDATE orders SET status='cancelled'")){state.order.status='cancelled';return result({affectedRows:1});}
 if(q.startsWith('UPDATE orders SET status=?')){state.order.status=params[0];return result({affectedRows:1});}
 if(q.startsWith("UPDATE orders SET payment_status='paid_demo'")){state.order.payment_status='paid_demo';return result({affectedRows:1});}
 if(q.startsWith("UPDATE orders SET payment_status='refunded_demo'")){state.order.payment_status='refunded_demo';return result({affectedRows:1});}
 throw new Error('Unhandled mock query: '+q);
}
const pool={query,async getConnection(){let snapshot;return {query,async beginTransaction(){snapshot=structuredClone(state);},async commit(){},async rollback(){state=snapshot;},release(){}};}};
require.cache[dbPath]={id:dbPath,filename:dbPath,loaded:true,exports:{promise:()=>pool}};
process.env.JWT_SECRET='local-test-only';const jwt=require('jsonwebtoken'),express=require('express');const app=express();app.use(express.json());app.use('/orders',require('../routes/orderRoutes'));app.use('/shop',require('../routes/shopRoutes'));
const tokens=Object.fromEntries(Object.entries(users).map(([id,u])=>[id,jwt.sign({id:u.id,role:u.role,version:0},process.env.JWT_SECRET)]));
let server,base;test.before(async()=>{server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base=`http://127.0.0.1:${server.address().port}`;});test.after(()=>server.close());
const req=async(path,method,body,user=1)=>{const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(user?{Authorization:`Bearer ${tokens[user]}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,data:await r.json()};};
const order=(qty=1,extra={})=>({receiver_name:'Test',phone:'0900000000',address:'Hà Nội',items:[{product_id:1,quantity:qty,price:0}],...extra});
test('server price, stock deduction and capped voucher',async()=>{reset();const r=await req('/orders','POST',order(2,{voucher_code:'TEST10'}));assert.equal(r.status,201);assert.equal(r.data.order.total_amount,1950000);assert.equal(state.stock,1);assert.equal(state.voucherUsed,1);assert.equal(state.notices,1);});
test('insufficient stock rejected without mutations',async()=>{reset();const r=await req('/orders','POST',order(4));assert.equal(r.status,409);assert.equal(state.stock,3);assert.equal(state.order,null);});
test('invalid voucher rejected without stock deduction',async()=>{reset();const r=await req('/orders','POST',order(1,{voucher_code:'BAD'}));assert.equal(r.status,400);assert.equal(state.stock,3);});
test('rollback on order item insert failure',async()=>{reset();state.failInsert=true;const r=await req('/orders','POST',order(1,{voucher_code:'TEST10'}));assert.equal(r.status,500);assert.equal(state.stock,3);assert.equal(state.voucherUsed,0);assert.equal(state.order,null);});
test('cancel ownership, restore inventory and voucher only once',async()=>{reset();assert.equal((await req('/orders','POST',order(2,{voucher_code:'TEST10'}))).status,201);assert.equal((await req('/orders/9/cancel','PUT',undefined,2)).status,404);assert.equal(state.stock,1);assert.equal((await req('/orders/9/cancel','PUT')).status,200);assert.equal(state.stock,3);assert.equal(state.voucherUsed,0);assert.equal((await req('/orders/9/cancel','PUT')).status,409);assert.equal(state.stock,3);});
test('QR demo payment and admin confirmation; customer cannot cancel confirmed order',async()=>{reset();assert.equal((await req('/orders','POST',order(1,{payment_method:'QR_DEMO'}))).status,201);assert.equal((await req('/orders/admin/9/status','PUT',{status:'confirmed'},3)).status,409);assert.equal((await req('/shop/orders/9/pay-demo','POST',{},2)).status,404);assert.equal((await req('/shop/orders/9/pay-demo','POST',{})).status,200);assert.equal((await req('/orders/admin/9/status','PUT',{status:'confirmed'},3)).status,200);assert.equal((await req('/orders/9/cancel','PUT')).status,409);});
test('admin routes require admin and login',async()=>{reset();assert.equal((await req('/shop/admin/questions/1','PUT',{answer:'reply'},1)).status,403);assert.equal((await req('/shop/profile','GET',undefined,null)).status,401);});

test('question persists and only admin replies',async()=>{reset();assert.equal((await req('/shop/questions','POST',{question:'Laptop nào phù hợp?'})).status,200);assert.equal((await req('/shop/admin/questions/1','PUT',{answer:'Không được'},1)).status,403);assert.equal((await req('/shop/admin/questions/1','PUT',{answer:'Laptop demo'},3)).status,200);const r=await req('/shop/questions','GET',undefined,null);assert.equal(r.data.questions[0].answer,'Laptop demo');});
test('return only after completion, restore once on receipt',async()=>{reset();assert.equal((await req('/orders','POST',order(2))).status,201);assert.equal((await req('/shop/orders/9/return','POST',{reason:'Sản phẩm lỗi'})).status,409);for(const status of ['confirmed','shipping','completed'])assert.equal((await req('/orders/admin/9/status','PUT',{status},3)).status,200);assert.equal((await req('/shop/orders/9/return','POST',{reason:'Sản phẩm lỗi'},2)).status,404);assert.equal((await req('/shop/orders/9/return','POST',{reason:'Sản phẩm lỗi'})).status,200);assert.equal((await req('/shop/admin/returns/1','PUT',{status:'approved'},3)).status,200);assert.equal(state.stock,1);assert.equal((await req('/shop/admin/returns/1','PUT',{status:'received'},3)).status,200);assert.equal(state.stock,3);assert.equal((await req('/shop/admin/returns/1','PUT',{status:'received'},3)).status,409);assert.equal(state.stock,3);});

test('order history ownership, order code, item details and delivery estimate',async()=>{reset();assert.equal((await req('/orders','POST',order())).status,201);const r=await req('/orders/my-orders','GET');assert.equal(r.status,200);assert.equal(r.data.orders[0].order_code,'DH000009');assert.equal(r.data.orders[0].order_items[0].product_code,'SP000001');assert.equal(r.data.orders[0].delivery_estimate.min_days,1);assert.equal((await req('/orders/my-orders','GET',undefined,2)).data.orders.length,0);const eta=await req('/orders/estimate','POST',{address:'Thanh Hóa'},null);assert.equal(eta.data.delivery_estimate.min_days,3);assert.equal((await req('/orders/estimate','POST',{address:''},null)).status,400);});
