import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { registerAPI } from "../services/api";

function Register() {
    const navigate = useNavigate();
    const location = useLocation();
    const timeoutRef = useRef(null);

    const redirectTo = location.state?.from || "/";

    // Lưu thông tin người dùng nhập vào
    const [form, setForm] = useState({
        fullName: "",
        email: "",
        phone: "",
        password: "",
        confirmPassword: ""
    });

    // Lưu thông báo
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, []);

    // Cập nhật dữ liệu khi nhập
    function handleChange(event) {
        const { name, value } = event.target;

        setForm((currentForm) => ({
            ...currentForm,
            [name]: value
        }));
    }

    // Xử lý đăng ký
    async function handleSubmit(event) {
        event.preventDefault();

        setError("");
        setMessage("");

        const cleanPhone = form.phone.replace(/\s/g, "");

        // Kiểm tra họ tên
        if (!form.fullName.trim()) {
            setError("Vui lòng nhập họ và tên.");
            return;
        }

        // Kiểm tra email
        if (!form.email.trim()) {
            setError("Vui lòng nhập email.");
            return;
        }

        // Kiểm tra số điện thoại
        if (!/^0\d{9}$/.test(cleanPhone)) {
            setError("Số điện thoại phải có 10 chữ số.");
            return;
        }

        // Kiểm tra mật khẩu
        if (form.password.length < 8) {
            setError("Mật khẩu phải có ít nhất 8 ký tự.");
            return;
        }

        // Kiểm tra nhập lại mật khẩu
        if (form.password !== form.confirmPassword) {
            setError("Mật khẩu nhập lại không khớp.");
            return;
        }

        try {
            setLoading(true);

            // Gửi thông tin đăng ký đến Backend
            const data = await registerAPI({
                full_name: form.fullName.trim(),
                email: form.email.trim(),
                phone: cleanPhone,
                password: form.password
            });

            setMessage(data.message || "Đăng ký thành công!");

            // Chuyển đến trang đăng nhập và giữ trang quay lại sau khi đăng nhập
            timeoutRef.current = setTimeout(() => {
                navigate("/dang-nhap", {
                    state: { from: redirectTo }
                });
            }, 1500);

        } catch (err) {
            setError(err.message || "Đăng ký thất bại.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="auth-page">

            <div className="auth-card">

                <div className="auth-heading">
                    <i className="bi bi-laptop"></i>
                    <h2>307C7</h2>
                    <p>Tạo tài khoản mua sắm của bạn</p>
                </div>

                <form onSubmit={handleSubmit}>

                    {/* HỌ TÊN */}
                    <div className="mb-3">
                        <label className="form-label">
                            Họ và tên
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

                    {/* EMAIL */}
                    <div className="mb-3">
                        <label className="form-label">
                            Email
                        </label>

                        <input
                            type="email"
                            name="email"
                            className="form-control"
                            placeholder="example@gmail.com"
                            value={form.email}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    {/* SỐ ĐIỆN THOẠI */}
                    <div className="mb-3">
                        <label className="form-label">
                            Số điện thoại
                        </label>

                        <input
                            type="tel"
                            name="phone"
                            className="form-control"
                            placeholder="0987654321"
                            value={form.phone}
                            onChange={handleChange}
                            maxLength={10}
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
                            placeholder="Ít nhất 8 ký tự"
                            value={form.password}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    {/* NHẬP LẠI MẬT KHẨU */}
                    <div className="mb-3">
                        <label className="form-label">
                            Nhập lại mật khẩu
                        </label>

                        <input
                            type="password"
                            name="confirmPassword"
                            className="form-control"
                            placeholder="Nhập lại mật khẩu"
                            value={form.confirmPassword}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    {/* HIỂN THỊ LỖI */}
                    {error && (
                        <div className="alert alert-danger">
                            {error}
                        </div>
                    )}

                    {/* THÔNG BÁO */}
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
                        {loading ? "Đang đăng ký..." : "Đăng ký tài khoản"}
                    </button>

                </form>

                <div className="auth-bottom">
                    Đã có tài khoản?

                    <Link
                        to="/dang-nhap"
                        state={{ from: redirectTo }}
                    >
                        Đăng nhập
                    </Link>
                </div>

            </div>

        </div>
    );
}

export default Register;