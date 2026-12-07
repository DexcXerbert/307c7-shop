import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";

import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { createOrder } from "../services/api";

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

    const [loading, setLoading] = useState(false);

    const [form, setForm] = useState({
        fullName: "",
        phone: "",
        email: "",
        address: "",
        note: ""
    });

    const [error, setError] = useState("");
    const [completedOrder, setCompletedOrder] = useState(null);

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
        if (loading) return;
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

        if (!form.fullName.trim() || form.fullName.trim().length > 100 || !form.address.trim()) {
            setError("Vui lòng nhập họ tên hợp lệ và địa chỉ nhận hàng.");
            return;
        }

        const orderData = {
            receiver_name: form.fullName.trim(),
            phone: phone,
            address: form.address.trim(),
            items: cart.map((item) => ({
                product_id: Number(item.id),
                quantity: Number(item.quantity)
            }))
        };

        try {
            setLoading(true);

            const data = await createOrder(orderData, token);

            // Backend đã lấy tên và giá chính thức từ MySQL.
            const savedOrder = data.order;
            const orderId = savedOrder.id;

            const newOrder = {
                id: "DH" + orderId,
                createdAt: savedOrder.created_at || new Date().toISOString(),
                status: "Chờ xác nhận",
                paymentMethod: "COD",
                customer: {
                    ...form,
                    fullName: savedOrder.receiver_name,
                    phone: savedOrder.phone,
                    address: savedOrder.address
                },
                items: savedOrder.items.map((item) => ({
                    productId: item.product_id,
                    name: item.product_name,
                    price: Number(item.unit_price),
                    quantity: Number(item.quantity),
                    total: Number(item.unit_price) * Number(item.quantity)
                })),
                totalAmount: Number(savedOrder.total_amount)
            };

            // ==================================
            // 3. LƯU ĐƠN HÀNG
            // ==================================

            try {
                const savedOrders = JSON.parse(
                    localStorage.getItem("tech4student_orders") || "[]"
                );

                if (!Array.isArray(savedOrders)) {
                    throw new Error("Dữ liệu đơn hàng không hợp lệ");
                }

                const updatedOrders = [newOrder, ...savedOrders];

                localStorage.setItem(
                    "tech4student_orders",
                    JSON.stringify(updatedOrders)
                );
            } catch (storageError) {
                console.error(storageError);
            }

            clearCart();
            setCompletedOrder(newOrder);
        } catch (err) {
            console.error("Lỗi đặt hàng:", err);
            setError(
                err.message || "Không thể đặt hàng. Vui lòng thử lại."
            );
        } finally {
            setLoading(false);
        }
    }

    // ==================================
    // 4. GIAO DIỆN SAU KHI ĐẶT HÀNG
    // ==================================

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
                                Thanh toán khi nhận hàng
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
                                Chờ xác nhận
                            </strong>
                        </p>
                    </div>

                    <Link
                        to="/san-pham"
                        className="btn btn-danger mt-3"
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

            <form onSubmit={handleSubmit}>
                <div className="row g-4">
                    {/* THÔNG TIN NGƯỜI NHẬN */}
                    <div className="col-lg-7">
                        <div className="checkout-card">
                            <h5 className="fw-bold mb-4">
                                Thông tin người nhận
                            </h5>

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
                                        defaultChecked
                                    />

                                    <span>
                                        <i className="bi bi-cash me-2"></i>
                                        Thanh toán khi nhận hàng (COD)
                                    </span>
                                </label>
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
                                {loading ? "Đang xử lý đơn hàng..." : "Xác nhận đặt hàng"}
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

                            <div className="checkout-total">
                                <span>Tổng dự kiến</span>

                                <strong>
                                    {formatPrice(cartTotal)}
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