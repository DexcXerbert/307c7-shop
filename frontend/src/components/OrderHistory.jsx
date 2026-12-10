import {QRDemo,ReturnRequest} from "./ShopFeatures";
import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router';
import {getMyOrders,cancelOrderAPI} from '../services/api';
import {deliveryLabel,imagePath,money,orderCode,productCode,statusLabels} from '../utils/orderDisplay';
import './OrderHistory.css';
const steps=['pending','confirmed','shipping','completed'];
const icons=['bi-receipt','bi-box-seam','bi-truck','bi-check-circle'];
export function OrderProgress({status}) {
    if(status==='cancelled') return <div className="order-progress-cancel"><i className="bi bi-x-circle me-2"/>Đơn hàng đã hủy</div>;
    const current=steps.indexOf(status);
    return <div className="order-progress" aria-label={`Trạng thái: ${statusLabels[status]||status}`}>
        {steps.map((step,i)=><div key={step} className={`order-progress-step ${i<=current?'done':''}`}>
            <span className="order-progress-icon"><i className={`bi ${icons[i]}`}/></span><small>{statusLabels[step]}</small>
        </div>)}
    </div>;
}
export function OrderProducts({items=[]}) {
    return <div className="order-products">
        {items.length===0 && <p className="text-muted mb-0">Chưa có dữ liệu chi tiết.</p>}
        {items.map((item,index)=><div className="order-product" key={item.id??`${item.product_id}-${index}`}>
            {imagePath(item.image)?<img src={imagePath(item.image)} alt="" loading="lazy"/>:<span className="order-product-placeholder"><i className="bi bi-box"/></span>}
            <div className="flex-grow-1 min-w-0"><div className="fw-semibold">{item.product_name || item.name || 'Sản phẩm'}</div>
                <small className="text-muted">Mã SP: {item.product_code || productCode(item.product_id)} · SL: {item.quantity}</small>
                <div className="small text-muted">Đơn giá: {money(item.unit_price)}</div>
            </div><strong className="text-danger text-nowrap">{money(Number(item.unit_price)*Number(item.quantity))}</strong>
        </div>)}
    </div>;
}
export default function OrderHistory({token}) {
    const [orders,setOrders]=useState([]);const [filter,setFilter]=useState('all');
    const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [message,setMessage]=useState('');
    const [busy,setBusy]=useState(null);const [confirm,setConfirm]=useState(null);const active=useRef(true);const seq=useRef(0);
    const refresh=useCallback(async (silent=false)=>{
        if(!token) return;
        const request=++seq.current;
        if(!silent) setLoading(true);
        try {const data=await getMyOrders(token);if(active.current&&request===seq.current){setOrders(Array.isArray(data?.orders)?data.orders:[]);setError('');}}
        catch(err){if(active.current&&request===seq.current)setError(err.message||'Không thể tải đơn hàng.');}
        finally{if(active.current&&request===seq.current)setLoading(false);}
    },[token]);
    useEffect(()=>{active.current=true;refresh();const timer=setInterval(()=>refresh(true),15000);return()=>{active.current=false;seq.current++;clearInterval(timer);};},[refresh]);
    async function cancel(id){if(busy!==null)return;setBusy(id);setError('');setMessage('');try{await cancelOrderAPI(id,token);if(active.current){setMessage('Đã hủy đơn hàng.');setConfirm(null);await refresh();}}catch(err){if(active.current){await refresh();setError(err.message||'Không thể hủy đơn.');setConfirm(null);}}finally{if(active.current)setBusy(null);}}
    if(!token) return <div className="cart-empty"><h4>Đăng nhập để xem đơn mua</h4><p>Đơn hàng được lưu riêng theo tài khoản.</p><Link className="btn btn-danger" to="/dang-nhap" state={{from:'/gio-hang?tab=orders'}}>Đăng nhập</Link></div>;
    const displayed=orders.filter(o=>filter==='all'||o.status===filter);
    return <section aria-label="Đơn mua">
        <div className="order-tabs"><button className={`btn ${filter==='all'?'btn-danger':'btn-outline-secondary'}`} onClick={()=>setFilter('all')}>Tất cả ({orders.length})</button>{Object.entries(statusLabels).map(([status,label])=><button key={status} className={`btn ${filter===status?'btn-danger':'btn-outline-secondary'}`} onClick={()=>setFilter(status)}>{label} ({orders.filter(o=>o.status===status).length})</button>)}</div>
        <div className="d-flex flex-wrap align-items-center justify-content-between my-3 gap-2"><small className="text-muted">Tự cập nhật mỗi 15 giây · Tiến độ dựa trên trạng thái Admin</small><button type="button" className="btn btn-sm btn-outline-secondary" onClick={()=>refresh()} disabled={loading||busy!==null}><i className="bi bi-arrow-clockwise me-1"/>Làm mới</button></div>
        {error&&<div className="alert alert-danger" role="alert">{error}</div>}{message&&<div className="alert alert-success" role="status">{message}</div>}
        {loading&&<div className="text-center py-4">Đang tải đơn hàng...</div>}
        {!loading&&!error&&displayed.length===0&&<div className="cart-empty"><i className="bi bi-bag-x"/><h4>Chưa có đơn hàng ở mục này</h4><Link to="/san-pham" className="btn btn-danger mt-2">Mua sắm ngay</Link></div>}
        {displayed.map(order=><article key={order.id} className="order-history-card">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3"><div><strong>{order.order_code||orderCode(order.id)}</strong><small className="d-block text-muted">{order.created_at?new Date(order.created_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):''}</small></div><span className={`order-status ${order.status}`}>{statusLabels[order.status]||order.status}</span></div>
            <OrderProgress status={order.status}/>
            <OrderProducts items={order.order_items||[]}/>
            {!['cancelled','completed'].includes(order.status)&&<div className="order-eta"><i className="bi bi-truck me-2"/><span>Dự kiến giao: <strong>{deliveryLabel(order.delivery_estimate)}</strong> <small>(mô phỏng)</small></span></div>}
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mt-3"><div className="text-muted small">{order.payment_method==="QR_DEMO"?`QR mô phỏng (${order.payment_status==="paid_demo"?"đã thanh toán":order.payment_status==="refunded_demo"?"đã hoàn mô phỏng":"chưa thanh toán"})`:"COD"} · {order.status==='cancelled'?'Đã hủy':'Tổng đơn'} <strong className="fs-5 text-danger ms-2">{money(order.total_amount)}</strong></div>
                {order.status==='pending'&&<button className="btn btn-outline-danger" type="button" disabled={busy!==null} onClick={()=>setConfirm(order.id)}>Hủy đơn</button>}
                {order.status==='confirmed'&&<small className="text-muted">Đã xác nhận, không thể tự hủy.</small>}
            </div>
            {Number(order.discount_amount)>0&&<small className="text-success">Đã giảm {money(order.discount_amount)} ({order.voucher_code})</small>}
            {order.status==='pending'&&order.payment_method==='QR_DEMO'&&order.payment_status==='unpaid'&&<QRDemo order={order} token={token} onDone={refresh}/>}
            {order.status==='completed'&&<ReturnRequest order={order} token={token} onDone={refresh}/>}
            {confirm===order.id&&order.status==='pending'&&<div className="alert alert-warning mt-3 mb-0"><p className="mb-2">Bạn có chắc muốn hủy đơn {order.order_code||orderCode(order.id)}? Không thể khôi phục.</p><button className="btn btn-danger btn-sm me-2" disabled={busy!==null} onClick={()=>cancel(order.id)}>{busy===order.id?'Đang hủy...':'Xác nhận hủy'}</button><button className="btn btn-outline-secondary btn-sm" disabled={busy!==null} onClick={()=>setConfirm(null)}>Giữ đơn</button></div>}
        </article>)}
    </section>;
}
