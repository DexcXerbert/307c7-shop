
const express = require("express");
const router = express.Router();

const db = require("../config/database");
const { authMiddleware, adminMiddleware } = require("../middleware/authMiddleware");

// Tất cả API trong file này đều yêu cầu quyền Admin
router.use(authMiddleware, adminMiddleware);


// ==================================
// 1. THỐNG KÊ TỔNG QUAN
// ==================================
router.get("/dashboard", async (req, res) => {
    try {
        const [users] = await db.promise().query(
            "SELECT COUNT(*) AS total FROM users"
        );

        const [products] = await db.promise().query(
            "SELECT COUNT(*) AS total FROM products"
        );

        const [orders] = await db.promise().query(
            "SELECT COUNT(*) AS total FROM orders"
        );

        const [revenue] = await db.promise().query(
            "SELECT SUM(o.total_amount) AS total FROM orders o WHERE o.status = 'completed' AND NOT EXISTS (SELECT 1 FROM return_requests r WHERE r.order_id=o.id AND r.status='received')"
        );

        res.json({
            total_users: users[0].total,
            total_products: products[0].total,
            total_orders: orders[0].total,
            total_revenue: revenue[0].total || 0
        });

    } catch (error) {
        res.status(500).json({
            message: "Lỗi khi lấy dữ liệu thống kê"
        });
    }
});


// ==================================
// 2. QUẢN LÝ NGƯỜI DÙNG
// ==================================

// Xem danh sách người dùng
router.get("/users", async (req, res) => {
    try {
        const [users] = await db.promise().query(
            `SELECT id, full_name, email, phone, role, created_at
             FROM users
             ORDER BY created_at DESC`
        );

        res.json(users);

    } catch (error) {
        res.status(500).json({
            message: "Lỗi khi lấy danh sách người dùng"
        });
    }
});


// Cập nhật quyền người dùng
router.put("/users/:id/role", async (req, res) => {
    try {
        const { role } = req.body;

        if (!["user", "admin"].includes(role)) {
            return res.status(400).json({
                message: "Quyền người dùng không hợp lệ"
            });
        }

        // Không cho Admin tự hạ quyền tài khoản của mình
        if (Number(req.params.id) === Number(req.user.id)) {
            return res.status(400).json({
                message: "Không thể tự thay đổi quyền tài khoản của mình"
            });
        }

        const [result] = await db.promise().query(
            "UPDATE users SET role = ? WHERE id = ?",
            [role, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Không tìm thấy người dùng"
            });
        }

        res.json({
            message: "Cập nhật quyền thành công"
        });

    } catch (error) {
        res.status(500).json({
            message: "Lỗi khi cập nhật quyền"
        });
    }
});


// ==================================
// 3. XÓA NGƯỜI DÙNG
// ==================================
router.delete("/users/:id", async (req, res) => {
    try {
        // Không cho Admin tự xóa tài khoản của mình
        if (Number(req.params.id) === Number(req.user.id)) {
            return res.status(400).json({
                message: "Không thể tự xóa tài khoản của mình"
            });
        }

        const [result] = await db.promise().query(
            "DELETE FROM users WHERE id = ?",
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Không tìm thấy người dùng"
            });
        }

        res.json({
            message: "Xóa người dùng thành công"
        });

    } catch (error) {
        res.status(500).json({
            message: "Không thể xóa người dùng"
        });
    }
});

module.exports = router;
