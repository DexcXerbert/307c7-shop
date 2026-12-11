import {QRDemo} from "../components/ShopFeatures";
import {shopAPI} from "../services/api";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { createOrder, estimateDeliveryAPI, cancelOrderAPI } from "../services/api";
import {OrderProducts,OrderProgress} from "../components/OrderHistory";
import {deliveryLabel,productCode} from "../utils/orderDisplay";

function formatPrice(price) {
    return (Number(price) || 0).toLocaleString("vi-VN") + "đ";
}

function getItemImage(item) {
    const raw = item?.image || item?.img || "";
    if (!raw) return "/anhlaptop/laptop1.png";
    return raw.startsWith("/") || raw.startsWith("http") ? raw : `/${raw}`;
}

function Checkout() {
    const { cart, cartTotal, clearCart } = useCart();
    const { user, token } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const [loading, setLoading] = useState(false);
    const [addresses,setAddresses]=useState([]),[vouchers,setVouchers]=useState([]),[voucherCode,setVoucherCode]=useState(''),[quote,setQuote]=useState(null),[quoteError,setQuoteError]=useState(''),[payment,setPayment]=useState('COD');
    const [extrasError,setExtrasError]=useState('');
    const [extrasRevision,setExtrasRevision]=useState(0);
    useEffect(()=>{
        setAddresses([]);setVouchers([]);setExtrasError('');
        if(!token)return;
        const controller=new AbortController(), signal=controller.signal;
        Promise.allSettled([shopAPI('/addresses',token,'GET',undefined,signal),shopAPI('/vouchers',token,'GET',undefined,signal)]).then(([a,v])=>{
            if(signal.aborted)return;
            if(a.status==='fulfilled')setAddresses(a.value.addresses||[]);
            if(v.status==='fulfilled')setVouchers(v.value.vouchers||[]);
            setExtrasError([a,v].filter(r=>r.status==='rejected').map(r=>r.reason.message).join(' | '));
        });
        return()=>controller.abort();
    },[token,extrasRevision]);
    const quoteSeq = useRef(0);
    const [quoteBusy,setQuoteBusy] = useState(false);
    useEffect(()=>{quoteSeq.current++;setQuote(null);setQuoteBusy(false);setQuoteError('');},[voucherCode,cart,token]);
    async function applyVoucher(){
        const seq=++quoteSeq.current;setQuoteBusy(true);setQuoteError('');setQuote(null);
        try {const d=await shopAPI('/voucher-quote',token,'POST',{code:voucherCode,items:cart.map(i=>({product_id:Number(i.id),quantity:Number(i.quantity)}))});if(seq===quoteSeq.current)setQuote(d);}
        catch(e){if(seq===quoteSeq.current)setQuoteError(e.message);}
        finally{if(seq===quoteSeq.current)setQuoteBusy(false);}
    }

    const submitting = useRef(false);
    const [eta,setEta] = useState(null);
    const [etaError,setEtaError] = useState(false);

    const [form, setForm] = useState({
        fullName: "",
        phone: "",
        email: "",
        address: "",
        note: ""
    });

    const [error, setError] = useState("");
    const [completedOrder, setCompletedOrder] = useState(null);
    const [cancelling,setCancelling] = useState(false);
    const [cancelError,setCancelError] = useState("");

    useEffect(() => {
        if (!user) return;
        setForm((current) => ({
            ...current,
            fullName: current.fullName || user.fullName || user.full_name || user.name || "",
            phone: current.phone || user.phone || "",
            email: current.email || user.email || "",
            address: current.address || user.address || ""
        }));
    }, [user]);

    useEffect(()=>{
        const address=form.address.trim();
        setEta(null);setEtaError(false);
        if(!address) return;
        const controller=new AbortController();
        const timer=setTimeout(async()=>{try{const data=await estimateDeliveryAPI(address,controller.signal);if(!controller.signal.aborted)setEta(data.delivery_estimate);}catch{if(!controller.signal.aborted)setEtaError(true);}},400);
        return()=>{clearTimeout(timer);controller.abort();};
    },[form.address]);

    const isLoggedIn = Boolean(token && user);
    const showAuthPrompt =
        !isLoggedIn &&
        (error === "Bạn cần đăng nhập trước khi đặt hàng." || error.includes("đăng nhập"));

    // ==================================
    // 1. XỬ LÝ THAY ĐỔI FORM
    // ==================================

    function handleChange(event) {
        const { name, value } = event.target;
        setForm((currentForm) => ({
            ...currentForm,
            [name]: value
        }));
    }

    // ==================================
    // 2. XỬ LÝ ĐẶT HÀNG
    // ==================================

    async function handleSubmit(event) {
        event.preventDefault();
        if (submitting.current) return;
        setError("");

        if (!token || !user) {
            setError("Bạn cần đăng nhập trước khi đặt hàng.");
            return;
        }

        if (cart.length === 0) {
            setError("Giỏ hàng đang trống!");
            return;
        }

        const phone = form.phone.replace(/\s/g, "");

        if (!/^0\d{9}$/.test(phone)) {
            setError(
                "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0."
            );
            return;
        }

        if (!form.fullName.trim() || form.fullName.trim().length > 100 || !form.address.trim() || form.address.trim().length > 1000) {
            setError("Vui lòng nhập họ tên hợp lệ và địa chỉ nhận hàng.");
            return;
        }

        if (voucherCode.trim() && (!quote || quote.code !== voucherCode.trim().toUpperCase() || quoteBusy)) {
            setError("Vui lòng áp dụng voucher hợp lệ trước khi đặt hàng hoặc xóa mã giảm giá.");
            return;
        }

        const orderData = {
            receiver_name: form.fullName.trim(),
            phone: phone,
            address: form.address.trim(),
            voucher_code: voucherCode.trim(),
            payment_method: payment,
            items: cart.map((item) => ({
                product_id: Number(item.id),
                quantity: Number(item.quantity)
            }))
        };

        try {
            submitting.current = true;
            setLoading(true);

            const data = await createOrder(orderData, token);

            // MySQL là nguồn dữ liệu chính; không lưu địa chỉ / đơn mua vào localStorage.
            const savedOrder = data.order;
            const newOrder = {
                id: savedOrder.order_code || `DH${savedOrder.id}`,
                numericId: savedOrder.id,
                status: savedOrder.status,
                customer: {fullName:savedOrder.receiver_name, phone:savedOrder.phone, address:savedOrder.address},
                items: savedOrder.items || [],
                delivery: savedOrder.delivery_estimate,
                totalAmount: Number(savedOrder.total_amount), payment_method:savedOrder.payment_method, payment_status:savedOrder.payment_status, discount_amount:savedOrder.discount_amount
            };

            clearCart();
            setCompletedOrder(newOrder);
        } catch (err) {
            console.error("Lỗi đặt hàng:", err);
            setError(
                err.message || "Không thể đặt hàng. Vui lòng thử lại."
            );
        } finally {
            submitting.current = false;
            setLoading(false);
        }
    }

    // ==================================
    // 4. GIAO DIỆN SAU KHI ĐẶT HÀNG
    // ==================================

    async function cancelCompletedOrder() {
        if(cancelling || !completedOrder || !window.confirm(`Hủy đơn ${completedOrder.id}?`)) return;
        setCancelling(true);setCancelError('');
        try { await cancelOrderAPI(completedOrder.numericId,token);navigate('/gio-hang?tab=orders',{replace:true}); }
        catch(err){setCancelError(err.message||'Không thể hủy đơn. Hãy mở Đơn mua để cập nhật trạng thái.');}
        finally {setCancelling(false);}
    }

    if (completedOrder) {
        return (
            <div className="container py-5">
                <div className="order-success">
                    <i className="bi bi-check-circle-fill"></i>

                    <h2>Đặt hàng thành công!</h2>

                    <p>
                        Cảm ơn bạn đã mua sắm tại 307C7.
                    </p>

                    <div className="order-success-info">
                        <p>
                            Mã đơn hàng:
                            <strong>
                                {completedOrder.id}
                            </strong>
                        </p>

                        <p>
                            Người nhận:
                            <strong>
                                {completedOrder.customer.fullName}
                            </strong>
                        </p>

                        <p>
                            Số điện thoại:
                            <strong>
                                {completedOrder.customer.phone}
                            </strong>
                        </p>

                        <p>
                            Phương thức thanh toán:
                            <strong>
                                {completedOrder.payment_method==="QR_DEMO"? (completedOrder.payment_status==="paid_demo"?"QR mô phỏng – đã thanh toán":"QR mô phỏng – chưa thanh toán"):"Thanh toán khi nhận hàng"}
                            </strong>
                        </p>

                        <p>
                            Tổng tiền:
                            <strong className="text-danger">
                                {formatPrice(completedOrder.totalAmount)}
                            </strong>
                        </p>

                        <p>
                            Trạng thái:
                            <strong>
                                {completedOrder.status==="cancelled"?"Đã hủy":"Chờ xác nhận"}
                            </strong>
                        </p>
                    </div>

                    <div className="order-history-card mt-3 text-start">
                        <h5 className="fw-bold">Sản phẩm đã đặt</h5>
                        <OrderProgress status={completedOrder.status}/>
                        <OrderProducts items={completedOrder.items}/>
                        <div className="order-eta"><i className="bi bi-truck me-2"/>Dự kiến giao: {deliveryLabel(completedOrder.delivery)} (mô phỏng)</div>
                    </div>
                    {Number(completedOrder.discount_amount)>0&&<p>Voucher đã giảm: {formatPrice(completedOrder.discount_amount)}</p>}
                    {completedOrder.status==="pending"&&completedOrder.payment_method==="QR_DEMO"&&completedOrder.payment_status==="unpaid"&&<QRDemo order={{id:completedOrder.numericId,total_amount:completedOrder.totalAmount}} token={token} onDone={()=>setCompletedOrder(o=>({...o,payment_status:"paid_demo"}))}/>}
                    {cancelError&&<div className="alert alert-warning mt-3">{cancelError}</div>}
                    <Link to="/gio-hang?tab=orders" className="btn btn-danger mt-3 me-2">Theo dõi đơn mua</Link>
                    {completedOrder.status==='pending'&&<button type="button" className="btn btn-outline-danger mt-3 me-2" onClick={cancelCompletedOrder} disabled={cancelling}>{cancelling?'Đang hủy...':'Hủy đơn'}</button>}
                    <Link
                        to="/san-pham"
                        className="btn btn-outline-danger mt-3"
                    >
                        Tiếp tục mua sắm
                    </Link>
                </div>
            </div>
        );
    }

    // ==================================
    // 5. KIỂM TRA GIỎ HÀNG RỖNG
    // ==================================

    if (cart.length === 0) {
        return (
            <div className="container py-5 text-center">
                <i className="bi bi-cart-x fs-1 text-danger"></i>

                <h3 className="mt-3">
                    Giỏ hàng đang trống
                </h3>

                <Link
                    to="/san-pham"
                    className="btn btn-danger mt-3"
                >
                    Quay lại mua sắm
                </Link>
            </div>
        );
    }

    // ==================================
    // 6. GIAO DIỆN ĐẶT HÀNG
    // ==================================

    return (
        <div className="container py-5">
            <h2 className="fw-bold mb-4">
                Thông tin đặt hàng
            </h2>

            {extrasError && <div className="alert alert-warning">Không tải được một số dữ liệu địa chỉ/voucher: {extrasError} <button type="button" className="btn btn-sm btn-outline-secondary" onClick={()=>setExtrasRevision(v=>v+1)}>Tải lại</button></div>}
            <form onSubmit={handleSubmit}>
                <div className="row g-4">
                    {/* THÔNG TIN NGƯỜI NHẬN */}
                    <div className="col-lg-7">
                        <div className="checkout-card">
                            <h5 className="fw-bold mb-4">
                                Thông tin người nhận
                            </h5>
                            {token&&<div className="mb-3"><label>Chọn địa chỉ đã lưu</label><select className="form-select" defaultValue="" onChange={e=>{const a=addresses.find(x=>String(x.id)===e.target.value);if(a)setForm(f=>({...f,fullName:a.receiver_name,phone:a.phone,address:a.address}));}}><option value="">Nhập địa chỉ mới</option>{addresses.map(a=><option value={a.id} key={a.id}>{a.label} – {a.address}</option>)}</select><Link to="/tai-khoan">Quản lý sổ địa chỉ</Link></div>}

                            {/* HỌ TÊN */}
                            <div className="mb-3">
                                <label className="form-label">
                                    Họ và tên người nhận *
                                </label>

                                <input
                                    type="text"
                                    name="fullName"
                                    className="form-control"
                                    placeholder="Nhập họ và tên"
                                    value={form.fullName}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            {/* SỐ ĐIỆN THOẠI */}
                            <div className="mb-3">
                                <label className="form-label">
                                    Số điện thoại *
                                </label>

                                <input
                                    type="tel"
                                    name="phone"
                                    className="form-control"
                                    placeholder="Ví dụ: 0987654321"
                                    value={form.phone}
                                    onChange={handleChange}
                                    maxLength={10}
                                    required
                                />
                            </div>

                            {/* EMAIL */}
                            <div className="mb-3">
                                <label className="form-label">
                                    Email
                                </label>

                                <input
                                    type="email"
                                    name="email"
                                    className="form-control"
                                    placeholder="name@example.com"
                                    value={form.email}
                                    onChange={handleChange}
                                />
                            </div>

                            {/* ĐỊA CHỈ */}
                            <div className="mb-3">
                                <label className="form-label">
                                    Địa chỉ nhận hàng *
                                </label>

                                <textarea
                                    name="address"
                                    className="form-control"
                                    rows="3"
                                    placeholder="Nhập địa chỉ nhận hàng"
                                    value={form.address}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            {/* GHI CHÚ */}
                            <div className="mb-3">
                                <label className="form-label">
                                    Ghi chú
                                </label>

                                <textarea
                                    name="note"
                                    className="form-control"
                                    rows="2"
                                    placeholder="Ghi chú cho người bán..."
                                    value={form.note}
                                    onChange={handleChange}
                                />
                            </div>

                            {/* PHƯƠNG THỨC THANH TOÁN */}
                            <div className="payment-box">
                                <h6 className="fw-bold">
                                    Phương thức thanh toán
                                </h6>

                                <label className="payment-option">
                                    <input
                                        type="radio"
                                        name="payment"
                                        value="COD"
                                        checked={payment==="COD"}
                                        onChange={()=>setPayment("COD")}
                                    />

                                    <span>
                                        <i className="bi bi-cash me-2"></i>
                                        Thanh toán khi nhận hàng (COD)
                                    </span>
                                </label>
                                <label className="payment-option"><input type="radio" name="payment" value="QR_DEMO" checked={payment==="QR_DEMO"} onChange={()=>setPayment("QR_DEMO")}/><span>Thanh toán QR mô phỏng (không chuyển tiền thật)</span></label>
                                {payment === "QR_DEMO" && <div className="border rounded bg-white p-3 mt-3 text-center">
                                    <img src="/anhqrdemo.jpg" width="200" height="200" className="img-fluid rounded" alt="QR minh họa"/>
                                    <p className="mt-2 mb-1">Tổng dự kiến: <strong className="text-danger">{formatPrice(quote?.total ?? cartTotal)}</strong></p>
                                    <small className="text-muted">Đặt hàng để nhận mã đơn và tổng tiền chính thức. Không chuyển tiền thật.</small>
                                </div>}
                            </div>

                            {/* THÔNG BÁO LỖI + NÚT CHUYỂN ĐĂNG NHẬP / ĐĂNG KÝ */}
                            {error && (
                                <div className="alert alert-danger d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3">
                                    <span>{error}</span>

                                    {showAuthPrompt && (
                                        <div className="d-flex gap-2">
                                            <Link
                                                to="/dang-nhap"
                                                state={{ from: location.pathname }}
                                                className="btn btn-sm btn-danger fw-semibold"
                                            >
                                                Đăng nhập
                                            </Link>
                                            <Link
                                                to="/dang-ky"
                                                state={{ from: location.pathname }}
                                                className="btn btn-sm btn-outline-danger fw-semibold"
                                            >
                                                Đăng ký
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="btn btn-danger w-100 mt-4 py-2 fw-bold"
                                disabled={loading}
                            >
                                {loading ? "Đang xử lý đơn hàng..." : payment === "QR_DEMO" ? "Đặt hàng và tiếp tục thanh toán QR" : "Xác nhận đặt hàng"}
                            </button>
                        </div>
                    </div>

                    {/* TÓM TẮT ĐƠN HÀNG */}
                    <div className="col-lg-5">
                        <div className="checkout-card">
                            <h5 className="fw-bold mb-4">
                                Đơn hàng của bạn
                            </h5>

                            {cart.map((item) => (
                                <div
                                    className="checkout-item"
                                    key={item.id}
                                >
                                    <img
                                        src={getItemImage(item)}
                                        alt={item.name}
                                    />

                                    <div className="flex-grow-1">
                                        <h6>{item.name}</h6>
                                        <small className="d-block text-muted">Mã SP: {productCode(item.id)}</small>

                                        <span>
                                            Số lượng: {item.quantity}
                                        </span>
                                    </div>

                                    <strong>
                                        {formatPrice(
                                            item.price * item.quantity
                                        )}
                                    </strong>
                                </div>
                            ))}

                            <hr />

                            <div className="order-eta mb-3"><i className="bi bi-truck me-2"/><span>{eta ? <>Dự kiến giao: <strong>{deliveryLabel(eta)}</strong> ({eta.min_days}–{eta.max_days} ngày)</> : etaError ? 'Chưa tải được thời gian dự kiến.' : form.address.trim() ? 'Đang tính thời gian giao...' : 'Nhập địa chỉ để xem thời gian giao dự kiến.'}<small className="d-block">Giao hàng mô phỏng, không phải cam kết vận chuyển.</small></span></div>
                            <div className="border rounded p-3 mb-3"><label>Mã giảm giá</label><div className="input-group"><input className="form-control" maxLength={32} value={voucherCode} onChange={e=>setVoucherCode(e.target.value.toUpperCase())} placeholder="Nhập voucher"/><button className="btn btn-outline-danger" type="button" disabled={!token||!voucherCode.trim()||quoteBusy||loading} onClick={applyVoucher}>{quoteBusy?"Đang kiểm tra...":"Áp dụng"}</button></div>{vouchers.length>0&&<select className="form-select mt-2" value={vouchers.some(v=>v.code===voucherCode)?voucherCode:''} onChange={e=>setVoucherCode(e.target.value)}><option value="">Chọn voucher có sẵn</option>{vouchers.map(v=><option key={v.code}>{v.code}</option>)}</select>}{quoteError&&<small className="text-danger">{quoteError}</small>}{quote&&<p className="text-success mb-0">Dự kiến giảm {formatPrice(quote.discount)}</p>}</div>
                            <div className="checkout-total">
                                <span>Tổng dự kiến</span>

                                <strong>
                                    {formatPrice(quote&&quote.code===voucherCode.trim().toUpperCase()?quote.total:cartTotal)}
                                </strong>
                            </div>

                            <p className="text-muted small mt-3">
                                Đây là đơn hàng mô phỏng phục vụ
                                bài tập lớn của nhóm.
                            </p>
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
}

export default Checkout;