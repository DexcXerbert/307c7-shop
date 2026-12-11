const db = require('../config/database');
class HttpError extends Error { constructor(status,message){super(message);this.status=status;} }
const reject=(status,message)=>{throw new HttpError(status,message);};
const positiveId=v=>{if(typeof v!=="number"&&typeof v!=="string")return null;const n=Number(v);return Number.isSafeInteger(n)&&n>0&&n<=2147483647?n:null;};
const text=(v,max)=>typeof v==='string'?v.trim().slice(0,max+1):'';
const route=fn=>async(req,res)=>{
    try{await fn(req,res);}catch(e){
        if(e instanceof HttpError)return res.status(e.status).json({status:'error',message:e.message});
        console.error('Shop:',req.method,req.path,e.code||e.name);
        if(['ER_NO_SUCH_TABLE','ER_BAD_FIELD_ERROR'].includes(e.code))return res.status(503).json({status:'error',message:'Cơ sở dữ liệu chưa đủ cấu trúc cho chức năng này. Admin cần kiểm tra migration.',code:'SCHEMA_NOT_READY'});
        if(['ECONNREFUSED','ETIMEDOUT','PROTOCOL_CONNECTION_LOST','ER_CON_COUNT_ERROR','ER_ACCESS_DENIED_ERROR'].includes(e.code))return res.status(503).json({status:'error',message:'MySQL chưa sẵn sàng. Vui lòng thử lại sau.',code:'DATABASE_UNAVAILABLE'});
        return res.status(500).json({status:'error',message:'Không thể xử lý yêu cầu. Vui lòng thử lại.'});
    }
};
async function tx(fn){const c=await db.promise().getConnection();try{await c.beginTransaction();const data=await fn(c);await c.commit();return data;}catch(e){try{await c.rollback();}catch{}throw e;}finally{c.release();}}
async function notify(c,userId,orderId,message){if(userId)await c.query('INSERT INTO notifications(user_id,order_id,message) VALUES(?,?,?)',[userId,orderId,message]);}
async function voucher(c,code,subtotal,lock=false){if(!code)return {code:null,discount:0};const [[v]]=await c.query('SELECT *, (expires_at IS NULL OR expires_at>NOW()) AS valid_date FROM vouchers WHERE code=?'+(lock?' FOR UPDATE':''),[code]);if(!v||!v.active||!Number(v.valid_date)||v.used_count>=v.max_uses||subtotal<Number(v.min_order)*100)reject(400,'Voucher không hợp lệ, hết lượt hoặc chưa đủ giá trị đơn.');let discount=v.kind==='percent'?Math.floor(subtotal*Number(v.value)/100):Math.round(Number(v.value)*100);if(v.max_discount!=null)discount=Math.min(discount,Math.round(Number(v.max_discount)*100));return {code:v.code,discount:Math.max(0,Math.min(subtotal,discount))};}
async function restoreStock(c,order){if(!order.stock_reserved)return;const [items]=await c.query('SELECT product_id,SUM(quantity) AS qty FROM order_items WHERE order_id=? AND product_id IS NOT NULL GROUP BY product_id ORDER BY product_id',[order.id]);for(const i of items)await c.query('UPDATE products SET stock=stock+? WHERE id=?',[i.qty,i.product_id]);await c.query('UPDATE orders SET stock_reserved=0 WHERE id=?',[order.id]);}
async function cancelEffects(c,order){await restoreStock(c,order);if(order.voucher_code)await c.query('UPDATE vouchers SET used_count=GREATEST(0,used_count-1) WHERE code=?',[order.voucher_code]);if(order.payment_status==='paid_demo')await c.query("UPDATE orders SET payment_status='refunded_demo' WHERE id=?",[order.id]);}
module.exports={HttpError,reject,positiveId,text,route,tx,notify,voucher,restoreStock,cancelEffects};
