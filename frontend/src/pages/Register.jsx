import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import {
    registerAPI,
    verifyEmailAPI,
    resendOTPAPI
} from "../services/api";

function Register() {

    const navigate = useNavigate();
    const location = useLocation();

    const timeoutRef = useRef(null);

    const requestRef = useRef(false);

    const redirectTo = location.state?.from || "/";


    // ==========================================
    // 1. KHAI BÁO STATE
    // ==========================================

    const [form, setForm] = useState({

        fullName: "",

        email: "",

        phone: "",

        password: "",

        confirmPassword: ""

    });

    const [message, setMessage] = useState("");

    const [error, setError] = useState("");

    const [loading, setLoading] = useState(false);

    const [showPassword, setShowPassword] = useState(false);

    const [
        showConfirmPassword,
        setShowConfirmPassword
    ] = useState(false);

    // Bước xác thực email
    const [registrationId, setRegistrationId] = useState("");

    const [otp, setOtp] = useState("");

    // Thời điểm được gửi lại OTP
    const [resendUntil, setResendUntil] = useState(0);

    // Thời điểm OTP hết hạn
    const [expiresAt, setExpiresAt] = useState(0);

    // Thời gian hiện tại
    const [now, setNow] = useState(Date.now());

    const [verified, setVerified] = useState(false);


    // ==========================================
    // 2. TÍNH THỜI GIAN ĐẾM NGƯỢC
    // ==========================================

    const resendSeconds = Math.max(
        0,
        Math.ceil((resendUntil - now) / 1000)
    );

    const expirySeconds = Math.max(
        0,
        Math.ceil((expiresAt - now) / 1000)
    );

    useEffect(() => {

        if (!resendUntil && !expiresAt) {
            return;
        }

        const timer = setInterval(() => {

            setNow(Date.now());

        }, 1000);

        return () => clearInterval(timer);

    }, [resendUntil, expiresAt]);


    // Dọn dẹp timeout khi rời khỏi trang
    useEffect(() => {

        return () => {

            if (timeoutRef.current) {

                clearTimeout(timeoutRef.current);

            }
        };

    }, []);


    // Định dạng thời gian phút:giây
    function formatTime(seconds) {

        const minutes = Math.floor(seconds / 60);

        const remainingSeconds = seconds % 60;

        return (
            String(minutes).padStart(2, "0") +
            ":" +
            String(remainingSeconds).padStart(2, "0")
        );
    }


    // ==========================================
    // 3. KIỂM TRA RÀNG BUỘC MẬT KHẨU
    // ==========================================

    const passwordLength = [...form.password].length;

    const passwordBytes = new TextEncoder()
        .encode(form.password).length;

    const passwordRules = [

        {
            label: "Từ 15 đến 64 ký tự",
            valid:
                passwordLength >= 15 &&
                passwordLength <= 64
        },

        {
            label: "Không vượt quá 72 byte",
            valid:
                passwordLength > 0 &&
                passwordBytes <= 72
        },

        {
            label: "Có ít nhất một chữ cái viết hoa",
            valid: /\p{Lu}/u.test(form.password)
        },

        {
            label: "Có ít nhất một chữ cái viết thường",
            valid: /\p{Ll}/u.test(form.password)
        },

        {
            label: "Có ít nhất một chữ số (0-9)",
            valid: /[0-9]/.test(form.password)
        },

        {
            label: "Có ít nhất một ký tự đặc biệt",
            valid: /[^\p{L}\p{N}\s]/u.test(form.password)
        },

        {
            label: "Không chứa ký tự điều khiển",
            valid:
                passwordLength > 0 &&
                !/\p{Cc}/u.test(form.password)
        }

    ];


    // Kiểm tra mật khẩu nhập lại
    const passwordsMatch =

        form.password !== "" &&

        form.password === form.confirmPassword;


    // Đếm số điều kiện mật khẩu đã đáp ứng
    const validRuleCount = passwordRules.filter(
        rule => rule.valid
    ).length;


    // Kiểm tra toàn bộ điều kiện
    const isPasswordValid = passwordRules.every(
        rule => rule.valid
    );


    // ==========================================
    // 4. THANH ĐÁNH GIÁ MẬT KHẨU
    // ==========================================

    const strengthPercent =

        (validRuleCount / passwordRules.length) * 100;


    let strengthLabel = "Chưa nhập mật khẩu";

    let strengthColor = "bg-secondary";


    if (form.password.length > 0) {

        if (validRuleCount <= 3) {

            strengthLabel = "Yếu";

            strengthColor = "bg-danger";

        } else if (validRuleCount <= 5) {

            strengthLabel = "Trung bình";

            strengthColor = "bg-warning";

        } else if (!isPasswordValid) {

            strengthLabel = "Khá";

            strengthColor = "bg-info";

        } else {

            strengthLabel = "Đủ yêu cầu";

            strengthColor = "bg-success";

        }
    }


    // ==========================================
    // 5. XỬ LÝ THAY ĐỔI FORM
    // ==========================================

    function handleChange(event) {

        const { name, value } = event.target;

        setForm(currentForm => ({

            ...currentForm,

            [name]: value

        }));

        setError("");
        setMessage("");
    }


    // ==========================================
    // 6. KIỂM TRA THÔNG TIN ĐĂNG KÝ
    // ==========================================

    function validateForm() {

        const cleanPhone = form.phone.replace(/\s/g, "");

        const cleanEmail = form.email.trim().toLowerCase();


        // Kiểm tra họ tên
        if (
            !form.fullName.trim() ||
            form.fullName.trim().length > 100
        ) {

            setError("Vui lòng nhập họ và tên hợp lệ.");

            return null;
        }


        // Kiểm tra email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (
            !emailRegex.test(cleanEmail) ||
            cleanEmail.length > 100
        ) {

            setError("Địa chỉ email không hợp lệ.");

            return null;
        }


        // Kiểm tra số điện thoại
        if (!/^0\d{9}$/.test(cleanPhone)) {

            setError(
                "Số điện thoại phải có 10 chữ số và bắt đầu bằng số 0."
            );

            return null;
        }


        // Kiểm tra mật khẩu
        if (!isPasswordValid) {

            setError(
                "Mật khẩu chưa đáp ứng đầy đủ các yêu cầu bảo mật."
            );

            return null;
        }


        // Kiểm tra nhập lại mật khẩu
        if (!passwordsMatch) {

            setError("Mật khẩu nhập lại không khớp.");

            return null;
        }


        return {

            full_name: form.fullName.trim(),

            email: cleanEmail,

            phone: cleanPhone,

            password: form.password

        };
    }


    // ==========================================
    // 7. CẬP NHẬT PHIÊN OTP
    // ==========================================

    function updateOTPSession(data) {

        if (
            typeof data?.registrationId !== "string" ||
            !/^[a-f0-9]{64}$/.test(data.registrationId)
        ) {

            throw new Error(
                "Backend chưa trả về mã phiên xác thực hợp lệ."
            );
        }

        const currentTime = Date.now();

        const expiresIn = Number(data.expiresIn) || 600;

        const resendAfter = Number(data.resendAfter) || 60;

        setRegistrationId(data.registrationId);

        setOtp("");

        setNow(currentTime);

        setExpiresAt(
            currentTime + expiresIn * 1000
        );

        setResendUntil(
            currentTime + resendAfter * 1000
        );

        setMessage(
            data.message ||
            "Mã OTP đã được gửi đến email của bạn."
        );
    }


    // ==========================================
    // 8. ĐĂNG KÝ VÀ YÊU CẦU GỬI OTP
    // ==========================================

    async function handleRegister() {

        if (requestRef.current || verified) {
            return;
        }

        setError("");

        setMessage("");

        const userData = validateForm();

        if (!userData) {
            return;
        }

        try {

            requestRef.current = true;

            setLoading(true);


            // Gửi thông tin đăng ký đến Backend
            const data = await registerAPI(userData);


            // Chuyển sang giao diện xác thực OTP
            updateOTPSession(data);

        } catch (err) {

            setError(
                err.message ||
                "Không thể đăng ký tài khoản."
            );

        } finally {

            requestRef.current = false;

            setLoading(false);
        }
    }


    // ==========================================
    // 9. XÁC THỰC EMAIL BẰNG OTP
    // ==========================================

    async function handleVerifyOTP() {

        if (requestRef.current || verified) {
            return;
        }

        setError("");

        setMessage("");


        // Kiểm tra phiên đăng ký
        if (!registrationId) {

            setError(
                "Phiên đăng ký không tồn tại."
            );

            return;
        }


        // Kiểm tra thời hạn OTP
        if (Date.now() >= expiresAt) {

            setError(
                "Mã OTP đã hết hạn. Vui lòng gửi lại mã mới."
            );

            return;
        }


        // Kiểm tra OTP đủ 6 chữ số
        if (!/^\d{6}$/.test(otp)) {

            setError(
                "Mã OTP phải gồm đúng 6 chữ số."
            );

            return;
        }

        try {

            requestRef.current = true;

            setLoading(true);


            // Gọi API xác thực OTP
            const data = await verifyEmailAPI(

                registrationId,

                otp
            );


            // Tài khoản đã được tạo thành công
            setVerified(true);

            setMessage(

                data.message ||

                "Xác thực email thành công!"

            );


            // Xóa mật khẩu khỏi state
            setForm(current => ({

                ...current,

                password: "",

                confirmPassword: ""

            }));


            // Chuyển đến trang đăng nhập
            timeoutRef.current = setTimeout(() => {

                navigate("/dang-nhap", {

                    state: {

                        from: redirectTo,

                        message:
                            "Đăng ký và xác thực email thành công!"

                    },

                    replace: true

                });

            }, 1500);

        } catch (err) {

            setError(
                err.message ||
                "Mã OTP không chính xác."
            );

        } finally {

            requestRef.current = false;

            setLoading(false);
        }
    }


    // ==========================================
    // 10. GỬI LẠI OTP
    // ==========================================

    async function handleResendOTP() {

        if (
            requestRef.current ||
            verified ||
            Date.now() < resendUntil
        ) {

            return;
        }

        setError("");

        setMessage("");

        const userData = validateForm();

        if (!userData) {
            return;
        }

        try {

            requestRef.current = true;

            setLoading(true);


            // Gửi yêu cầu tạo OTP mới
            const data = await resendOTPAPI(userData);


            // Cập nhật registrationId mới
            // OTP cũ sẽ không còn hiệu lực
            updateOTPSession(data);

        } catch (err) {

            setError(

                err.message ||

                "Không thể gửi lại mã OTP."

            );

        } finally {

            requestRef.current = false;

            setLoading(false);
        }
    }


    // ==========================================
    // 11. QUAY LẠI SỬA THÔNG TIN
    // ==========================================

    function handleEditInformation() {

        if (requestRef.current || verified) {
            return;
        }

        setRegistrationId("");

        setOtp("");

        setExpiresAt(0);

        setResendUntil(0);

        setError("");

        setMessage("");
    }


    // ==========================================
    // 12. XỬ LÝ SUBMIT FORM
    // ==========================================

    async function handleSubmit(event) {

        event.preventDefault();

        if (registrationId) {

            await handleVerifyOTP();

        } else {

            await handleRegister();

        }
    }


    // ==========================================
    // 13. GIAO DIỆN ĐĂNG KÝ
    // ==========================================

    return (

        <div className="auth-page">

            <div className="auth-card">

                <div className="auth-heading">

                    <i className="bi bi-laptop"></i>

                    <h2>307C7</h2>

                    <p>

                        {registrationId

                            ? "Xác thực địa chỉ email"

                            : "Tạo tài khoản mua sắm của bạn"}

                    </p>

                </div>


                <form onSubmit={handleSubmit}>

                    {!registrationId ? (

                        <>

                            {/* ===================== */}
                            {/* HỌ VÀ TÊN             */}
                            {/* ===================== */}

                            <div className="mb-3">

                                <label
                                    htmlFor="fullName"
                                    className="form-label"
                                >
                                    Họ và tên
                                </label>

                                <input

                                    id="fullName"

                                    type="text"

                                    name="fullName"

                                    className="form-control"

                                    placeholder="Nhập họ và tên"

                                    value={form.fullName}

                                    onChange={handleChange}

                                    maxLength={100}

                                    autoComplete="name"

                                    disabled={loading}

                                    required

                                />

                            </div>


                            {/* ===================== */}
                            {/* EMAIL                 */}
                            {/* ===================== */}

                            <div className="mb-3">

                                <label
                                    htmlFor="email"
                                    className="form-label"
                                >
                                    Email
                                </label>

                                <input

                                    id="email"

                                    type="email"

                                    name="email"

                                    className="form-control"

                                    placeholder="example@gmail.com"

                                    value={form.email}

                                    onChange={handleChange}

                                    autoComplete="email"

                                    maxLength={100}

                                    disabled={loading}

                                    required

                                />

                                <small className="text-muted">

                                    Mã OTP sẽ được gửi đến email này.

                                </small>

                            </div>


                            {/* ===================== */}
                            {/* SỐ ĐIỆN THOẠI         */}
                            {/* ===================== */}

                            <div className="mb-3">

                                <label
                                    htmlFor="phone"
                                    className="form-label"
                                >
                                    Số điện thoại
                                </label>

                                <input

                                    id="phone"

                                    type="tel"

                                    name="phone"

                                    className="form-control"

                                    placeholder="0987654321"

                                    value={form.phone}

                                    onChange={handleChange}

                                    maxLength={10}

                                    autoComplete="tel"

                                    disabled={loading}

                                    required

                                />

                            </div>


                            {/* ===================== */}
                            {/* MẬT KHẨU              */}
                            {/* ===================== */}

                            <div className="mb-3">

                                <label
                                    htmlFor="password"
                                    className="form-label"
                                >
                                    Mật khẩu
                                </label>

                                <div className="input-group">

                                    <input

                                        id="password"

                                        type={
                                            showPassword
                                                ? "text"
                                                : "password"
                                        }

                                        name="password"

                                        className="form-control"

                                        placeholder="Từ 15 đến 64 ký tự"

                                        value={form.password}

                                        onChange={handleChange}

                                        autoComplete="new-password"

                                        disabled={loading}

                                        required

                                    />

                                    <button

                                        type="button"

                                        className="btn btn-outline-secondary"

                                        aria-label={
                                            showPassword
                                                ? "Ẩn mật khẩu"
                                                : "Hiện mật khẩu"
                                        }

                                        onClick={() =>

                                            setShowPassword(
                                                !showPassword
                                            )

                                        }

                                    >

                                        <i className={

                                            showPassword

                                                ? "bi bi-eye-slash"

                                                : "bi bi-eye"

                                        }></i>

                                    </button>

                                </div>


                                {/* ĐỘ DÀI MẬT KHẨU */}

                                <div className="d-flex justify-content-between mt-2">

                                    <small className="text-muted">

                                        Độ dài: {passwordLength}/64 ký tự

                                    </small>

                                    <small className={

                                        passwordBytes > 72

                                            ? "text-danger"

                                            : "text-muted"

                                    }>

                                        {passwordBytes}/72 byte

                                    </small>

                                </div>


                                {/* THANH ĐÁNH GIÁ MẬT KHẨU */}

                                <div

                                    className="progress mt-2"

                                    style={{ height: "7px" }}

                                >

                                    <div

                                        className={
                                            `progress-bar ${strengthColor}`
                                        }

                                        style={{

                                            width:
                                                `${strengthPercent}%`

                                        }}

                                    ></div>

                                </div>

                                <small className="d-block mt-1">

                                    Mật khẩu:{" "}

                                    <strong>

                                        {strengthLabel}

                                    </strong>

                                </small>

                            </div>


                            {/* ===================== */}
                            {/* ĐIỀU KIỆN MẬT KHẨU    */}
                            {/* ===================== */}

                            <div className="bg-light border rounded p-3 mb-3">

                                <div className="fw-bold mb-2">

                                    <i className="bi bi-shield-lock me-2"></i>

                                    Yêu cầu mật khẩu

                                </div>

                                {passwordRules.map((rule, index) => (

                                    <div

                                        key={index}

                                        className={

                                            rule.valid

                                                ? "text-success small mb-2"

                                                : "text-muted small mb-2"

                                        }

                                    >

                                        <i className={

                                            rule.valid

                                                ? "bi bi-check-circle-fill me-2"

                                                : "bi bi-circle me-2"

                                        }></i>

                                        {rule.label}

                                    </div>

                                ))}

                                <small className="fw-semibold">

                                    Đã đáp ứng {validRuleCount}/
                                    {passwordRules.length} điều kiện

                                </small>

                            </div>


                            {/* ===================== */}
                            {/* NHẬP LẠI MẬT KHẨU     */}
                            {/* ===================== */}

                            <div className="mb-3">

                                <label
                                    htmlFor="confirmPassword"
                                    className="form-label"
                                >
                                    Nhập lại mật khẩu
                                </label>

                                <div className="input-group">

                                    <input

                                        id="confirmPassword"

                                        type={

                                            showConfirmPassword

                                                ? "text"

                                                : "password"

                                        }

                                        name="confirmPassword"

                                        className={

                                            `form-control ${

                                                form.confirmPassword

                                                    ? passwordsMatch

                                                        ? "is-valid"

                                                        : "is-invalid"

                                                    : ""

                                            }`

                                        }

                                        placeholder="Nhập lại mật khẩu"

                                        value={form.confirmPassword}

                                        onChange={handleChange}

                                        autoComplete="new-password"

                                        disabled={loading}

                                        required

                                    />

                                    <button

                                        type="button"

                                        className="btn btn-outline-secondary"

                                        aria-label={

                                            showConfirmPassword

                                                ? "Ẩn mật khẩu nhập lại"

                                                : "Hiện mật khẩu nhập lại"

                                        }

                                        onClick={() =>

                                            setShowConfirmPassword(

                                                !showConfirmPassword

                                            )

                                        }

                                    >

                                        <i className={

                                            showConfirmPassword

                                                ? "bi bi-eye-slash"

                                                : "bi bi-eye"

                                        }></i>

                                    </button>

                                </div>


                                {form.confirmPassword && (

                                    <small className={

                                        passwordsMatch

                                            ? "text-success"

                                            : "text-danger"

                                    }>

                                        {passwordsMatch

                                            ? "Mật khẩu nhập lại chính xác."

                                            : "Mật khẩu nhập lại không khớp."}

                                    </small>

                                )}

                            </div>

                        </>

                    ) : (

                        <>

                            {/* ===================== */}
                            {/* GIAO DIỆN XÁC THỰC    */}
                            {/* ===================== */}

                            <div className="text-center mb-4">

                                <i className={

                                    verified

                                        ? "bi bi-check-circle-fill text-success"

                                        : "bi bi-envelope-check text-danger"

                                }

                                    style={{ fontSize: "60px" }}

                                ></i>

                                <h5 className="fw-bold mt-3">

                                    {verified

                                        ? "Xác thực thành công!"

                                        : "Kiểm tra hộp thư của bạn"}

                                </h5>

                                <p className="text-muted mb-2">

                                    Mã xác thực được gửi đến:

                                </p>

                                <strong>

                                    {form.email}

                                </strong>

                                {!verified && (

                                    <p className="small text-muted mt-2">

                                        Nếu không nhận được email,
                                        hãy kiểm tra thư mục Spam
                                        hoặc Thư rác.

                                    </p>

                                )}

                            </div>


                            {/* ===================== */}
                            {/* NHẬP OTP              */}
                            {/* ===================== */}

                            {!verified && (

                                <>

                                    <div className="mb-3">

                                        <label
                                            htmlFor="otp"
                                            className="form-label fw-semibold"
                                        >

                                            Mã xác thực OTP

                                        </label>

                                        <input

                                            id="otp"

                                            type="text"

                                            inputMode="numeric"

                                            autoComplete="one-time-code"

                                            className="form-control text-center fw-bold"

                                            style={{

                                                fontSize: "28px",

                                                letterSpacing: "10px"

                                            }}

                                            placeholder="000000"

                                            maxLength={6}

                                            value={otp}

                                            onChange={event => {

                                                setOtp(

                                                    event.target.value

                                                        .replace(/\D/g, "")

                                                        .slice(0, 6)

                                                );

                                                setError("");

                                            }}

                                            disabled={

                                                loading ||

                                                expirySeconds === 0

                                            }

                                            required

                                        />

                                    </div>


                                    {/* THỜI HẠN OTP */}

                                    <div className="text-center mb-3">

                                        {expirySeconds > 0 ? (

                                            <p className="text-muted">

                                                Mã OTP hết hạn sau:{" "}

                                                <strong className="text-danger">

                                                    {formatTime(expirySeconds)}

                                                </strong>

                                            </p>

                                        ) : (

                                            <p className="text-danger fw-semibold">

                                                Mã OTP đã hết hạn!

                                            </p>

                                        )}

                                    </div>


                                    {/* GỬI LẠI OTP */}

                                    <div className="text-center mb-3">

                                        <button

                                            type="button"

                                            className="btn btn-outline-danger w-100"

                                            disabled={

                                                loading ||

                                                resendSeconds > 0

                                            }

                                            onClick={handleResendOTP}

                                        >

                                            <i className="bi bi-arrow-clockwise me-2"></i>

                                            {resendSeconds > 0

                                                ? `Gửi lại OTP sau ${resendSeconds}s`

                                                : "Gửi lại mã OTP"}

                                        </button>

                                    </div>


                                    {/* SỬA THÔNG TIN ĐĂNG KÝ */}

                                    <div className="text-center mb-3">

                                        <button

                                            type="button"

                                            className="btn btn-link text-secondary"

                                            onClick={handleEditInformation}

                                            disabled={loading}

                                        >

                                            <i className="bi bi-arrow-left me-2"></i>

                                            Quay lại sửa thông tin

                                        </button>

                                    </div>

                                </>

                            )}

                        </>

                    )}


                    {/* ===================== */}
                    {/* THÔNG BÁO LỖI         */}
                    {/* ===================== */}

                    {error && (

                        <div
                            className="alert alert-danger"
                            role="alert"
                        >

                            <i className="bi bi-exclamation-circle me-2"></i>

                            {error}

                        </div>

                    )}


                    {/* ===================== */}
                    {/* THÔNG BÁO THÀNH CÔNG  */}
                    {/* ===================== */}

                    {message && (

                        <div
                            className="alert alert-success"
                            role="status"
                        >

                            <i className="bi bi-check-circle me-2"></i>

                            {message}

                        </div>

                    )}


                    {/* ===================== */}
                    {/* NÚT SUBMIT            */}
                    {/* ===================== */}

                    <button

                        type="submit"

                        className="btn btn-danger w-100 fw-bold"

                        disabled={

                            loading ||

                            verified ||

                            (

                                !registrationId &&

                                (

                                    !isPasswordValid ||

                                    !passwordsMatch

                                )

                            ) ||

                            (

                                Boolean(registrationId) &&

                                (

                                    expirySeconds === 0 ||

                                    otp.length !== 6

                                )

                            )

                        }

                    >

                        {verified ? (

                            "Đang chuyển đến trang đăng nhập..."

                        ) : loading ? (

                            <>

                                <span

                                    className="spinner-border spinner-border-sm me-2"

                                ></span>

                                Đang xử lý...

                            </>

                        ) : registrationId ? (

                            "Xác thực email"

                        ) : (

                            "Đăng ký tài khoản"

                        )}

                    </button>

                </form>


                {/* ===================== */}
                {/* CHUYỂN SANG ĐĂNG NHẬP */}
                {/* ===================== */}

                <div className="auth-bottom">

                    Đã có tài khoản?{" "}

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