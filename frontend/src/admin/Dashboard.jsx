import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../context/AuthContext";

function formatPrice(price) {
    return (Number(price) || 0).toLocaleString("vi-VN") + "đ";
}

function Dashboard() {
    const { token } = useAuth();

    const [stats, setStats] = useState({
        total_users: 0,
        total_products: 0,
        total_orders: 0,
        total_revenue: 0
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!token) {
            setLoading(false);
            return;
        }

        let isMounted = true;

        async function fetchDashboard() {
            setLoading(true);
            setError("");
            try {
                const res = await fetch("/api/admin/dashboard", {
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    }
                });

                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    throw new Error(data.message || "Không thể tải dữ liệu Dashboard.");
                }

                if (isMounted) {
                    setStats({
                        total_users: Number(data.total_users ?? 0),
                        total_products: Number(data.total_products ?? 0),
                        total_orders: Number(data.total_orders ?? 0),
                        total_revenue: Number(data.total_revenue ?? 0)
                    });
                }
            } catch (err) {
                if (isMounted) {
                    setError(err.message || "Lỗi kết nối API Dashboard.");
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        }

        fetchDashboard();
        return () => {
            isMounted = false;
        };
    }, [token]);

    return (
        <div className="container py-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                <div>
                    <h2 className="fw-bold mb-1">Dashboard Quản trị 307C7</h2>
                    <p className="text-muted mb-0">Thống kê tổng quan dữ liệu từ MySQL</p>
                </div>

                <div className="d-flex flex-wrap gap-2">
                    <Link to="/admin/mo-rong" className="btn btn-outline-danger btn-sm">Hỏi đáp · Voucher · Đổi trả</Link>
                    <Link to="/admin/san-pham" className="btn btn-outline-danger btn-sm fw-semibold">
                        Quản lý sản phẩm
                    </Link>
                    <Link to="/admin/don-hang" className="btn btn-danger btn-sm fw-semibold">
                        Quản lý đơn hàng
                    </Link>
                </div>
            </div>

            {error && <div className="alert alert-danger">{error}</div>}

            {loading ? (
                <div className="text-center py-5">Đang tải thống kê...</div>
            ) : (
                <div className="row g-4">
                    <div className="col-sm-6 col-lg-3">
                        <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                            <span className="text-muted small">Tổng người dùng</span>
                            <strong className="fs-2 fw-bold mt-2">{stats.total_users}</strong>
                        </div>
                    </div>

                    <div className="col-sm-6 col-lg-3">
                        <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                            <span className="text-muted small">Tổng sản phẩm</span>
                            <strong className="fs-2 fw-bold mt-2">{stats.total_products}</strong>
                        </div>
                    </div>

                    <div className="col-sm-6 col-lg-3">
                        <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                            <span className="text-muted small">Tổng đơn hàng</span>
                            <strong className="fs-2 fw-bold mt-2">{stats.total_orders}</strong>
                        </div>
                    </div>

                    <div className="col-sm-6 col-lg-3">
                        <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                            <span className="text-muted small">Tổng doanh thu</span>
                            <strong className="fs-3 fw-bold text-danger mt-2">
                                {formatPrice(stats.total_revenue)}
                            </strong>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Dashboard;