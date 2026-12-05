
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/database");

const router = express.Router();

// ==================================
// 1. API ĐĂNG KÝ
// ==================================

router.post("/register", async (req, res) => {

    try {
        const { full_name, email, phone, password } = req.body;

        // Kiểm tra dữ liệu đầu vào
        if (!full_name || !email || !password) {
            return res.status(400).json({
                status: "error",
                message: "Vui lòng nhập đầy đủ thông tin!"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                status: "error",
                message: "Mật khẩu phải có ít nhất 8 ký tự!"
            });
        }

        // Kiểm tra email đã tồn tại
        db.query(
            "SELECT id FROM users WHERE email = ?",
            [email],
            async (err, results) => {

                if (err) {
                    return res.status(500).json({
                        status: "error",
                        message: "Lỗi kiểm tra tài khoản!"
                    });
                }

                if (results.length > 0) {
                    return res.status(409).json({
                        status: "error",
                        message: "Email đã được sử dụng!"
                    });
                }

                // Mã hóa mật khẩu
                const passwordHash = await bcrypt.hash(password, 10);

                // Lưu tài khoản vào MySQL
                db.query(
                    `INSERT INTO users
                    (full_name, email, phone, password_hash)
                    VALUES (?, ?, ?, ?)`,
                    [full_name, email, phone || null, passwordHash],
                    (err, result) => {

                        if (err) {
                            return res.status(500).json({
                                status: "error",
                                message: "Không thể tạo tài khoản!"
                            });
                        }

                        res.status(201).json({
                            status: "success",
                            message: "Đăng ký thành công!",
                            userId: result.insertId
                        });

                    }
                );

            }
        );

    } catch (error) {
        res.status(500).json({
            status: "error",
            message: "Lỗi máy chủ!"
        });
    }

});


// ==================================
// 2. API ĐĂNG NHẬP
// ==================================

router.post("/login", (req, res) => {

    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            status: "error",
            message: "Vui lòng nhập email và mật khẩu!"
        });
    }

    // Tìm tài khoản theo email
    db.query(
        "SELECT * FROM users WHERE email = ?",
        [email],
        async (err, results) => {

            if (err) {
                return res.status(500).json({
                    status: "error",
                    message: "Lỗi truy vấn database!"
                });
            }

            if (results.length === 0) {
                return res.status(401).json({
                    status: "error",
                    message: "Email hoặc mật khẩu không chính xác!"
                });
            }

            const user = results[0];

            // So sánh mật khẩu
            const isMatch = await bcrypt.compare(
                password,
                user.password_hash
            );

            if (!isMatch) {
                return res.status(401).json({
                    status: "error",
                    message: "Email hoặc mật khẩu không chính xác!"
                });
            }

            // Tạo JWT
            const token = jwt.sign(
                {
                    id: user.id,
                    email: user.email,
                    role: user.role
                },
                process.env.JWT_SECRET,
                { expiresIn: "1d" }
            );

            res.json({
                status: "success",
                message: "Đăng nhập thành công!",
                token: token,
                user: {
                    id: user.id,
                    full_name: user.full_name,
                    email: user.email,
                    phone: user.phone,
                    role: user.role
                }
            });

        }
    );

});

module.exports = router;
