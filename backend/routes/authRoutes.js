const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const { rateLimit } = require("express-rate-limit");

const db = require("../config/database");
const sendVerificationEmail = require("../config/mailer");

const router = express.Router();


// ==========================================
// 1. CẤU HÌNH BẢO MẬT
// ==========================================

const OTP_EXPIRY_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_SECONDS = 60;


// ==========================================
// 2. CÁC HÀM HỖ TRỢ
// ==========================================

// Trả về thông báo lỗi
function fail(res, code, message) {

    return res.status(code).json({
        status: "error",
        message
    });
}


// Chuẩn hóa email
function normalizeEmail(email) {

    return typeof email === "string"
        ? email.trim().toLowerCase()
        : "";
}


// Kiểm tra định dạng email
function isValidEmail(email) {

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    return (
        email.length <= 100 &&
        emailRegex.test(email)
    );
}


// Kiểm tra mật khẩu mạnh
function isStrongPassword(password) {

    if (typeof password !== "string") {
        return false;
    }

    const length = [...password].length;

    return (

        // Từ 15 đến 64 ký tự
        length >= 15 &&
        length <= 64 &&

        // Không vượt giới hạn của bcrypt
        Buffer.byteLength(password, "utf8") <= 72 &&

        // Có ít nhất một chữ hoa
        /\p{Lu}/u.test(password) &&

        // Có ít nhất một chữ thường
        /\p{Ll}/u.test(password) &&

        // Có ít nhất một chữ số
        /[0-9]/.test(password) &&

        // Có ít nhất một ký tự đặc biệt
        /[^\p{L}\p{N}\s]/u.test(password) &&

        // Không chứa ký tự điều khiển
        !/\p{Cc}/u.test(password)
    );
}


// Tạo OTP ngẫu nhiên gồm 6 chữ số
function generateOTP() {

    return String(
        crypto.randomInt(0, 1000000)
    ).padStart(6, "0");
}


// Tạo mã phiên đăng ký
function generateRegistrationId() {

    return crypto
        .randomBytes(32)
        .toString("hex");
}


// Băm mã phiên đăng ký
function hashRegistrationId(registrationId) {

    return crypto
        .createHash("sha256")
        .update(registrationId)
        .digest("hex");
}


// Bảo vệ OTP bằng HMAC SHA-256
function hashOTP(registrationHash, otp) {

    if (!process.env.OTP_SECRET) {

        throw new Error(
            "Chưa cấu hình OTP_SECRET."
        );
    }

    return crypto
        .createHmac(
            "sha256",
            process.env.OTP_SECRET
        )
        .update(registrationHash + ":" + otp)
        .digest("hex");
}


// So sánh hai giá trị băm OTP
function compareOTP(hash1, hash2) {

    const buffer1 = Buffer.from(hash1, "hex");
    const buffer2 = Buffer.from(hash2, "hex");

    if (buffer1.length !== buffer2.length) {
        return false;
    }

    return crypto.timingSafeEqual(
        buffer1,
        buffer2
    );
}


// ==========================================
// 3. TRANSACTION MYSQL
// ==========================================

async function transaction(callback) {

    const conn = await db.promise().getConnection();

    try {

        await conn.beginTransaction();

        const result = await callback(conn);

        await conn.commit();

        return result;

    } catch (error) {

        try {

            await conn.rollback();

        } catch (rollbackError) {

            console.error(
                "Lỗi rollback:",
                rollbackError.message
            );
        }

        throw error;

    } finally {

        conn.release();
    }
}


// ==========================================
// 4. GIỚI HẠN SỐ LƯỢNG YÊU CẦU
// ==========================================

// Giới hạn đăng ký toàn hệ thống
const registerLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 60,

    keyGenerator: () => "register-global",

    message: {
        status: "error",
        message:
            "Quá nhiều yêu cầu đăng ký. Vui lòng thử lại sau."
    }
});


// Giới hạn xác thực OTP toàn hệ thống
const verifyLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 200,

    keyGenerator: () => "verify-global",

    message: {
        status: "error",
        message:
            "Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau."
    }
});


// Giới hạn đăng nhập toàn hệ thống
const loginGlobalLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 200,

    keyGenerator: () => "login-global",

    message: {
        status: "error",
        message:
            "Quá nhiều yêu cầu đăng nhập. Vui lòng thử lại sau."
    }
});


// Giới hạn đăng nhập sai theo từng email
const loginLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    skipSuccessfulRequests: true,

    keyGenerator: (req) => {

        return normalizeEmail(
            req.body?.email
        ) || "invalid-email";
    },

    message: {
        status: "error",
        message:
            "Bạn đã đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút."
    }
});


// ==========================================
// 5. API ĐĂNG KÝ VÀ GỬI OTP
// POST /api/auth/register
// ==========================================

router.post(
    "/register",
    registerLimiter,
    async (req, res) => {

        try {

            const body = req.body || {};

            const full_name =
                typeof body.full_name === "string"
                    ? body.full_name.trim()
                    : "";

            const email = normalizeEmail(body.email);

            const phone =
                typeof body.phone === "string"
                    ? body.phone.replace(/\s/g, "")
                    : "";

            const password = body.password;


            // ==================================
            // KIỂM TRA HỌ TÊN
            // ==================================

            if (
                !full_name ||
                full_name.length > 100
            ) {

                return fail(
                    res,
                    400,
                    "Họ tên không hợp lệ!"
                );
            }


            // ==================================
            // KIỂM TRA EMAIL
            // ==================================

            if (!isValidEmail(email)) {

                return fail(
                    res,
                    400,
                    "Địa chỉ email không hợp lệ!"
                );
            }


            // ==================================
            // KIỂM TRA SỐ ĐIỆN THOẠI
            // ==================================

            if (!/^0\d{9}$/.test(phone)) {

                return fail(
                    res,
                    400,
                    "Số điện thoại phải có 10 chữ số và bắt đầu bằng số 0!"
                );
            }


            // ==================================
            // KIỂM TRA MẬT KHẨU
            // ==================================

            if (!isStrongPassword(password)) {

                return fail(
                    res,
                    400,
                    "Mật khẩu phải từ 15 đến 64 ký tự, tối đa 72 byte, có chữ hoa, chữ thường, chữ số và ký tự đặc biệt!"
                );
            }


            // ==================================
            // KIỂM TRA CẤU HÌNH EMAIL
            // ==================================

            if (
                !process.env.RESEND_API_KEY ||
                !process.env.EMAIL_FROM ||
                !process.env.OTP_SECRET
            ) {

                console.error(
                    "Thiếu cấu hình gửi email OTP."
                );

                return fail(
                    res,
                    503,
                    "Hệ thống xác thực email chưa sẵn sàng."
                );
            }


            // ==================================
            // TẠO MÃ OTP VÀ PHIÊN ĐĂNG KÝ
            // ==================================

            const otp = generateOTP();

            const registrationId =
                generateRegistrationId();

            const registrationHash =
                hashRegistrationId(registrationId);

            const otpHash =
                hashOTP(registrationHash, otp);


            // Băm mật khẩu bằng bcrypt
            const passwordHash =
                await bcrypt.hash(password, 10);


            // ==================================
            // LƯU ĐĂNG KÝ TẠM THỜI
            // ==================================

            const result = await transaction(
                async (conn) => {

                    // Kiểm tra tài khoản đã tồn tại
                    const [users] = await conn.query(

                        `SELECT id
                         FROM users
                         WHERE email = ?
                         LIMIT 1`,

                        [email]
                    );

                    if (users.length > 0) {

                        return {
                            code: 409,
                            message:
                                "Email đã được sử dụng!"
                        };
                    }


                    // Kiểm tra lần gửi OTP gần nhất
                    const [pendingRows] =
                        await conn.query(

                            `SELECT *,
                                TIMESTAMPDIFF(
                                    SECOND,
                                    last_sent_at,
                                    NOW()
                                ) AS elapsed

                             FROM pending_registrations

                             WHERE email = ?

                             FOR UPDATE`,

                            [email]
                        );


                    // Chỉ cho gửi lại sau 60 giây
                    if (
                        pendingRows.length > 0 &&
                        Number(
                            pendingRows[0].elapsed
                        ) < OTP_RESEND_SECONDS
                    ) {

                        return {
                            code: 429,

                            message:
                                "Vui lòng đợi 60 giây trước khi gửi lại OTP!"
                        };
                    }


                    // Lưu thông tin đăng ký tạm thời
                    await conn.query(

                        `INSERT INTO pending_registrations
                        (
                            email,
                            full_name,
                            phone,
                            password_hash,
                            registration_hash,
                            otp_hash,
                            otp_expires_at,
                            otp_attempts,
                            last_sent_at
                        )

                        VALUES
                        (
                            ?, ?, ?, ?, ?, ?,
                            DATE_ADD(
                                NOW(),
                                INTERVAL 10 MINUTE
                            ),
                            0,
                            NOW()
                        )

                        ON DUPLICATE KEY UPDATE

                            full_name = VALUES(full_name),

                            phone = VALUES(phone),

                            password_hash =
                                VALUES(password_hash),

                            registration_hash =
                                VALUES(registration_hash),

                            otp_hash = VALUES(otp_hash),

                            otp_expires_at =
                                VALUES(otp_expires_at),

                            otp_attempts = 0,

                            last_sent_at = NOW()`,

                        [
                            email,
                            full_name,
                            phone,
                            passwordHash,
                            registrationHash,
                            otpHash
                        ]
                    );


                    return {
                        code: 200
                    };
                }
            );


            // Kiểm tra kết quả lưu đăng ký
            if (result.code !== 200) {

                return fail(
                    res,
                    result.code,
                    result.message
                );
            }


            // ==================================
            // GỬI OTP VỀ EMAIL
            // ==================================

            try {

                await sendVerificationEmail(
                    email,
                    otp
                );

            } catch (mailError) {

                console.error(
                    "Lỗi gửi OTP:",
                    mailError.message
                );

                return fail(
                    res,
                    503,
                    "Không thể gửi email xác thực. Vui lòng thử lại sau 60 giây!"
                );
            }


            // ==================================
            // TRẢ KẾT QUẢ VỀ FRONTEND
            // ==================================

            return res.status(202).json({

                status: "success",

                message:
                    "Mã OTP đã được gửi đến email của bạn!",

                registrationId: registrationId,

                expiresIn:
                    OTP_EXPIRY_MINUTES * 60,

                resendAfter:
                    OTP_RESEND_SECONDS
            });

        } catch (error) {

            console.error(
                "Lỗi đăng ký:",
                error.message
            );

            if (error.code === "ER_DUP_ENTRY") {

                return fail(
                    res,
                    409,
                    "Email đã được sử dụng hoặc đang được đăng ký!"
                );
            }

            return fail(
                res,
                500,
                "Lỗi máy chủ khi đăng ký tài khoản!"
            );
        }
    }
);


// ==========================================
// 6. API XÁC THỰC EMAIL BẰNG OTP
// POST /api/auth/verify-email
// ==========================================

router.post(
    "/verify-email",
    verifyLimiter,
    async (req, res) => {

        try {

            const {
                registrationId,
                otp
            } = req.body || {};


            // Kiểm tra mã phiên đăng ký
            if (

                typeof registrationId !== "string" ||

                !/^[a-f0-9]{64}$/.test(
                    registrationId
                )

            ) {

                return fail(
                    res,
                    400,
                    "Phiên đăng ký không hợp lệ!"
                );
            }


            // Kiểm tra định dạng OTP
            if (

                typeof otp !== "string" ||

                !/^\d{6}$/.test(otp)

            ) {

                return fail(
                    res,
                    400,
                    "Mã OTP phải gồm đúng 6 chữ số!"
                );
            }


            // Băm mã phiên đăng ký
            const registrationHash =
                hashRegistrationId(registrationId);


            // ==================================
            // KIỂM TRA OTP TRONG MYSQL
            // ==================================

            const result = await transaction(
                async (conn) => {

                    const [rows] = await conn.query(

                        `SELECT *,

                            otp_expires_at <= NOW()
                            AS expired

                         FROM pending_registrations

                         WHERE registration_hash = ?

                         FOR UPDATE`,

                        [registrationHash]
                    );


                    // Kiểm tra phiên đăng ký
                    if (rows.length === 0) {

                        return {
                            code: 400,

                            message:
                                "Phiên đăng ký không tồn tại hoặc đã được xác thực!"
                        };
                    }

                    const pending = rows[0];


                    // Kiểm tra OTP hết hạn
                    if (Number(pending.expired)) {

                        return {

                            code: 400,

                            message:
                                "Mã OTP đã hết hạn. Vui lòng gửi lại!"
                        };
                    }


                    // Kiểm tra số lần nhập sai
                    if (
                        Number(
                            pending.otp_attempts
                        ) >= OTP_MAX_ATTEMPTS
                    ) {

                        return {

                            code: 429,

                            message:
                                "Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã mới!"
                        };
                    }


                    // Băm OTP người dùng vừa nhập
                    const suppliedHash =
                        hashOTP(
                            registrationHash,
                            otp
                        );


                    // So sánh OTP
                    const validOTP = compareOTP(

                        pending.otp_hash,

                        suppliedHash
                    );


                    // Nếu OTP không chính xác
                    if (!validOTP) {

                        // Tăng số lần nhập sai
                        await conn.query(

                            `UPDATE pending_registrations

                             SET otp_attempts =
                                 otp_attempts + 1

                             WHERE registration_hash = ?`,

                            [registrationHash]
                        );

                        const remaining =
                            OTP_MAX_ATTEMPTS -
                            Number(
                                pending.otp_attempts
                            ) - 1;

                        return {

                            code:
                                remaining === 0
                                    ? 429
                                    : 400,

                            message:
                                remaining === 0

                                    ? "Bạn đã nhập sai OTP 5 lần. Vui lòng yêu cầu mã mới!"

                                    : `OTP không chính xác! Bạn còn ${remaining} lần thử.`
                        };
                    }


                    // ==================================
                    // KIỂM TRA EMAIL ĐÃ TỒN TẠI
                    // ==================================

                    const [existingUsers] =
                        await conn.query(

                            `SELECT id
                             FROM users
                             WHERE email = ?
                             LIMIT 1`,

                            [pending.email]
                        );

                    if (existingUsers.length > 0) {

                        return {

                            code: 409,

                            message:
                                "Email đã được sử dụng!"
                        };
                    }


                    // ==================================
                    // OTP ĐÚNG: TẠO TÀI KHOẢN CHÍNH THỨC
                    // ==================================

                    const [newUser] =
                        await conn.query(

                            `INSERT INTO users
                            (
                                full_name,
                                email,
                                phone,
                                password_hash,
                                email_verified_at,
                                role
                            )

                            VALUES
                            (
                                ?, ?, ?, ?,
                                NOW(),
                                'user'
                            )`,

                            [
                                pending.full_name,

                                pending.email,

                                pending.phone,

                                pending.password_hash
                            ]
                        );


                    // Xóa đăng ký tạm thời
                    // OTP không thể được sử dụng lại

                    await conn.query(

                        `DELETE FROM pending_registrations

                         WHERE registration_hash = ?`,

                        [registrationHash]
                    );


                    return {

                        code: 201,

                        userId: newUser.insertId,

                        message:
                            "Xác thực email và đăng ký thành công!"
                    };
                }
            );


            // Kiểm tra kết quả xác thực
            if (result.code !== 201) {

                return fail(

                    res,

                    result.code,

                    result.message
                );
            }


            return res.status(201).json({

                status: "success",

                message: result.message,

                userId: result.userId
            });

        } catch (error) {

            console.error(
                "Lỗi xác thực email:",
                error.message
            );


            if (error.code === "ER_DUP_ENTRY") {

                return fail(

                    res,

                    409,

                    "Email đã được sử dụng!"
                );
            }


            return fail(

                res,

                500,

                "Không thể xác thực email!"
            );
        }
    }
);


// ==========================================
// 7. API ĐĂNG NHẬP
// POST /api/auth/login
// ==========================================

router.post(
    "/login",
    loginGlobalLimiter,
    loginLimiter,
    async (req, res) => {

        try {

            const body = req.body || {};

            const email =
                normalizeEmail(body.email);

            const password =
                body.password;


            // ==================================
            // KIỂM TRA DỮ LIỆU ĐĂNG NHẬP
            // ==================================

            if (

                !email ||

                typeof password !== "string" ||

                !password

            ) {

                return fail(

                    res,

                    400,

                    "Vui lòng nhập email và mật khẩu!"
                );
            }


            // Kiểm tra định dạng email
            if (!isValidEmail(email)) {

                return fail(

                    res,

                    400,

                    "Email không hợp lệ!"
                );
            }


            // Giới hạn kích thước dữ liệu đăng nhập
            if (
                Buffer.byteLength(password, "utf8")
                > 1024
            ) {

                return fail(

                    res,

                    400,

                    "Dữ liệu mật khẩu không hợp lệ!"
                );
            }


            // ==================================
            // TÌM TÀI KHOẢN TRONG MYSQL
            // ==================================

            const [users] =
                await db.promise().query(

                    `SELECT
                        id,
                        full_name,
                        email,
                        phone,
                        password_hash,
                        role,
                        email_verified_at

                     FROM users

                     WHERE email = ?

                     LIMIT 1`,

                    [email]
                );


            // Không tồn tại tài khoản chính thức
            if (users.length === 0) {

                return fail(

                    res,

                    401,

                    "Email hoặc mật khẩu không chính xác!"
                );
            }


            const user = users[0];


            // ==================================
            // SO SÁNH MẬT KHẨU
            // ==================================

            const isMatch =
                await bcrypt.compare(

                    password,

                    user.password_hash
                );


            if (!isMatch) {

                return fail(

                    res,

                    401,

                    "Email hoặc mật khẩu không chính xác!"
                );
            }


            // Các tài khoản cũ vẫn được đăng nhập.
            // Tài khoản đăng ký mới chỉ xuất hiện
            // trong users sau khi xác thực OTP.


            // ==================================
            // KIỂM TRA JWT_SECRET
            // ==================================

            if (!process.env.JWT_SECRET) {

                console.error(
                    "Chưa cấu hình JWT_SECRET."
                );

                return fail(

                    res,

                    500,

                    "Hệ thống đăng nhập chưa sẵn sàng!"
                );
            }


            // ==================================
            // TẠO JWT TOKEN
            // ==================================

            const token = jwt.sign(

                {
                    id: user.id,

                    email: user.email,

                    role: user.role
                },

                process.env.JWT_SECRET,

                {
                    expiresIn: "1d",

                    algorithm: "HS256"
                }
            );


            // ==================================
            // TRẢ THÔNG TIN VỀ FRONTEND
            // ==================================

            return res.json({

                status: "success",

                message:
                    "Đăng nhập thành công!",

                token: token,

                user: {

                    id: user.id,

                    full_name: user.full_name,

                    email: user.email,

                    phone: user.phone,

                    role: user.role,

                    email_verified:
                        Boolean(
                            user.email_verified_at
                        ),

                    email_verified_at:
                        user.email_verified_at
                }
            });

        } catch (error) {

            console.error(
                "Lỗi đăng nhập:",
                error.message
            );

            return fail(

                res,

                500,

                "Lỗi máy chủ khi đăng nhập!"
            );
        }
    }
);


// ==========================================
// 8. XUẤT ROUTER
// ==========================================

module.exports = router;