import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { loginAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";

function Login() {
    const navigate = useNavigate();
    const location = useLocation();

    // Lấy hàm lưu thông tin đăng nhập từ AuthContext
    const { login } = useAuth();

    // Trang trước đó (ví dụ "/dat-hang"), mặc định về "/"
    const redirectTo = location.state?.from || "/";

    // Lưu thông tin đăng nhập
    const [form, setForm] = useState({
        email: "",
        password: ""
    });

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    // Nhận dữ liệu từ input
    function handleChange(event) {
        const { name, value } = event.target;

        setForm((currentForm) => ({
            ...currentForm,
            [name]: value
        }));
    }

    // Xử lý đăng nhập
    async function handleSubmit(event) {
        event.preventDefault();

        setError("");
        setMessage("");

        // Kiểm tra email
        if (!form.email.trim()) {
            setError("Vui lòng nhập email.");
            return;
        }

        // Kiểm tra mật khẩu
        if (!form.password) {
            setError("Vui lòng nhập mật khẩu.");
            return;
        }

        try {
            setLoading(true);

            // Gửi email và mật khẩu đến Backend
            const data = await loginAPI(
                form.email.trim(),
                form.password
            );

            // Lưu token và thông tin người dùng
            login(data.user, data.token);

            setMessage("Đăng nhập thành công!");

            // Chuyển về trang trước đó (hoặc trang chủ)
            navigate(redirectTo, { replace: true });

        } catch (err) {
            setError(err.message || "Đăng nhập thất bại.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="auth-page">

            <div className="auth-card">

                {/* LOGO */}
                <div className="auth-heading">
                    <i className="bi bi-laptop"></i>
                    <h2>307C7</h2>
                    <p>Chào mừng bạn quay trở lại!</p>
                </div>

                <form onSubmit={handleSubmit}>

                    {/* EMAIL */}
                    <div className="mb-3">
                        <label className="form-label">
                            Email
                        </label>

                        <input
                            type="email"
                            name="email"
                            className="form-control"
                            placeholder="Nhập email"
                            value={form.email}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    {/* MẬT KHẨU */}
                    <div className="mb-3">
                        <label className="form-label">
                            Mật khẩu
                        </label>

                        <input
                            type="password"
                            name="password"
                            className="form-control"
                            placeholder="Nhập mật khẩu"
                            value={form.password}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    {/* THÔNG BÁO LỖI */}
                    {error && (
                        <div className="alert alert-danger">
                            {error}
                        </div>
                    )}

                    {/* THÔNG BÁO THÀNH CÔNG */}
                    {message && (
                        <div className="alert alert-success">
                            {message}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="btn btn-danger w-100 fw-bold"
                        disabled={loading}
                    >
                        {loading ? "Đang đăng nhập..." : "Đăng nhập"}
                    </button>

                </form>

                <div className="text-center mt-3"><Link to="/quen-mat-khau">Quên mật khẩu?</Link></div>
                <div className="auth-bottom">
                    Chưa có tài khoản?

                    <Link
                        to="/dang-ky"
                        state={{ from: redirectTo }}
                    >
                        Đăng ký ngay
                    </Link>
                </div>

            </div>

        </div>
    );
}

export default Login;