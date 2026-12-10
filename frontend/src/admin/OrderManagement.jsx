import { useCallback, useEffect, useState } from "react";
import {deliveryLabel,productCode} from "../utils/orderDisplay";
import { useAuth } from "../context/AuthContext";

const STATUS_OPTIONS = [
    { value: "pending", label: "Chờ xác nhận" },
    { value: "confirmed", label: "Đã xác nhận" },
    { value: "shipping", label: "Đang giao" },
    { value: "completed", label: "Hoàn thành" },
    { value: "cancelled", label: "Đã hủy" }
];

const transitions = {pending:["pending","confirmed","cancelled"],confirmed:["confirmed","shipping","cancelled"],shipping:["shipping","completed"],completed:["completed"],cancelled:["cancelled"]};

const LIST_ENDPOINTS = ["/api/orders/admin/all"];
function getStatusEndpoints(orderId) { return [`/api/orders/admin/${orderId}/status`]; }

function formatPrice(price) {
    return (Number(price) || 0).toLocaleString("vi-VN") + "đ";
}

function formatDate(dateStr) {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleString("vi-VN");
}

function getStatusLabel(status) {
    const found = STATUS_OPTIONS.find((s) => s.value === status);
    return found ? found.label : status || "Chờ xác nhận";
}

function OrderManagement() {
    const { token } = useAuth();

    const [orders, setOrders] = useState([]);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [updatingId, setUpdatingId] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const loadOrders = useCallback(async () => {
        if (!token) {
            setLoading(false);
            return;
        }

        setLoading(true);
        setError("");
        try {
            let data = null;
            let lastError = "Không thể tải danh sách đơn hàng.";

            for (const url of LIST_ENDPOINTS) {
                const res = await fetch(url, {
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    }
                });

                const json = await res.json().catch(() => ({}));
                if (res.ok) {
                    data = json;
                    break;
                }

                lastError = json.message || `${lastError} (${res.status})`;
                if (res.status !== 404) {
                    throw new Error(lastError);
                }
            }

            if (!data) {
                throw new Error(lastError);
            }

            const list = Array.isArray(data)
                ? data
                : data.orders || data.data || [];
            setOrders(list);

            if (selectedOrder) {
                const currentId = selectedOrder.id ?? selectedOrder.order_id;
                const refreshed = list.find(
                    (o) => (o.id ?? o.order_id) === currentId
                );
                if (refreshed) setSelectedOrder(refreshed);
            }
        } catch (err) {
            setError(err.message || "Lỗi tải danh sách đơn hàng.");
        } finally {
            setLoading(false);
        }
    }, [token, selectedOrder]);

    useEffect(() => {
        loadOrders();
    }, [token]);

    async function handleStatusChange(orderId, newStatus) {
        setError("");
        setMessage("");
        setUpdatingId(orderId);
        try {
            let updated = false;
            let lastError = "Cập nhật trạng thái đơn hàng thất bại.";

            for (const url of getStatusEndpoints(orderId)) {
                const res = await fetch(url, {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ status: newStatus })
                });

                const json = await res.json().catch(() => ({}));
                if (res.ok) {
                    updated = true;
                    break;
                }

                lastError = json.message || `${lastError} (${res.status})`;
                if (res.status !== 404) {
                    throw new Error(lastError);
                }
            }

            if (!updated) {
                throw new Error(lastError);
            }

            setMessage(
                `Đã cập nhật đơn #${orderId} sang "${getStatusLabel(newStatus)}".`
            );
            await loadOrders();
        } catch (err) {
            await loadOrders();
            setError(err.message || "Lỗi cập nhật trạng thái.");
        } finally {
            setUpdatingId(null);
        }
    }

    const detailItems =
        selectedOrder?.order_items ||
        selectedOrder?.items ||
        selectedOrder?.details ||
        [];

    return (
        <div className="container py-4">
            <h2 className="fw-bold mb-4">Quản lý đơn hàng</h2>

            {error && <div className="alert alert-danger">{error}</div>}
            {message && <div className="alert alert-success">{message}</div>}

            <div className="card border-0 shadow-sm rounded-4 p-3 table-responsive mb-4">
                {loading ? (
                    <div className="text-center py-4">Đang tải danh sách đơn hàng...</div>
                ) : (
                    <table className="table align-middle mb-0">
                        <thead>
                            <tr>
                                <th>Mã đơn</th>
                                <th>Người nhận</th>
                                <th>SĐT</th>
                                <th>Địa chỉ</th>
                                <th>Tổng tiền</th>
                                <th>Ngày đặt</th>
                                <th>Trạng thái</th>
                                <th className="text-end">Chi tiết</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="text-center py-4 text-muted">
                                        Chưa có đơn hàng nào.
                                    </td>
                                </tr>
                            ) : (
                                orders.map((order) => {
                                    const id = order.id ?? order.order_id;
                                    const currentStatus = order.status || "pending";
                                    return (
                                        <tr key={id}>
                                            <td className="fw-bold">{order.order_code || `#${id}`}</td>
                                            <td>{order.receiver_name || order.fullName || "-"}</td>
                                            <td>{order.phone || "-"}</td>
                                            <td>{order.address || "-"}</td>
                                            <td className="text-danger fw-bold">
                                                {formatPrice(order.total_amount ?? order.totalAmount)}
                                                <small className="d-block text-muted">{order.payment_method==="QR_DEMO"?`QR demo · ${order.payment_status==="paid_demo"?"đã thanh toán":order.payment_status==="refunded_demo"?"đã hoàn mô phỏng":"chưa thanh toán"}`:"COD"}</small>
                                                {Number(order.discount_amount)>0&&<small className="d-block text-success">Giảm {formatPrice(order.discount_amount)}</small>}
                                                {order.return_request&&<small className="d-block text-warning">Có yêu cầu đổi trả</small>}
                                            </td>
                                            <td>
                                                {formatDate(order.created_at || order.createdAt)}
                                                {!['cancelled','completed'].includes(currentStatus)&&<small className="d-block text-muted">Dự kiến: {deliveryLabel(order.delivery_estimate)}</small>}
                                            </td>
                                            <td>
                                                <select
                                                    className="form-select form-select-sm w-auto"
                                                    value={currentStatus}
                                                    disabled={updatingId === id || ["cancelled","completed"].includes(currentStatus)}
                                                    onChange={(e) =>
                                                        handleStatusChange(id, e.target.value)
                                                    }
                                                >
                                                    {STATUS_OPTIONS.filter(opt=>(transitions[currentStatus]||[]).includes(opt.value)&&!(opt.value==="confirmed"&&order.payment_method==="QR_DEMO"&&order.payment_status!=="paid_demo")).map((opt) => (
                                                        <option key={opt.value} value={opt.value}>
                                                            {opt.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className="text-end">
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-dark"
                                                    onClick={() => setSelectedOrder(order)}
                                                >
                                                    Xem sản phẩm
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            {selectedOrder && (
                <div className="card border-0 shadow-sm rounded-4 p-4">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                        <h5 className="fw-bold mb-0">
                            Chi tiết đơn hàng #{selectedOrder.id ?? selectedOrder.order_id}
                        </h5>
                        <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => setSelectedOrder(null)}
                        >
                            Đóng
                        </button>
                    </div>

                    <p className="mb-2">
                        <strong>Người nhận:</strong>{" "}
                        {selectedOrder.receiver_name || selectedOrder.fullName || "-"} |{" "}
                        <strong>SĐT:</strong> {selectedOrder.phone || "-"} |{" "}
                        <strong>Địa chỉ:</strong> {selectedOrder.address || "-"}
                    </p>

                    <div className="table-responsive">
                        <table className="table table-bordered align-middle mb-0">
                            <thead>
                                <tr>
                                    <th>Sản phẩm</th>
                                    <th>Số lượng</th>
                                    <th>Đơn giá</th>
                                    <th>Thành tiền</th>
                                </tr>
                            </thead>
                            <tbody>
                                {detailItems.length === 0 ? (
                                    <tr>
                                        <td colSpan="4" className="text-center text-muted py-3">
                                            Không có dữ liệu chi tiết sản phẩm trong đơn này.
                                        </td>
                                    </tr>
                                ) : (
                                    detailItems.map((item, idx) => {
                                        const qty = Number(item.quantity ?? 1);
                                        const unitPrice = Number(
                                            item.unit_price ?? item.price ?? 0
                                        );
                                        return (
                                            <tr key={item.id ?? item.product_id ?? idx}>
                                                <td>
                                                    {item.product_name ||
                                                        item.name ||
                                                        `Sản phẩm #${item.product_id}`}
                                                    <small className="d-block text-muted">Mã SP: {item.product_code || productCode(item.product_id)}</small>
                                                </td>
                                                <td>{qty}</td>
                                                <td>{formatPrice(unitPrice)}</td>
                                                <td className="fw-bold">
                                                    {formatPrice(unitPrice * qty)}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}

export default OrderManagement;