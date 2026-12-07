const express = require("express");
const router = express.Router();
const db = require("../config/database");

const {
    authMiddleware,
    adminMiddleware
} = require("../middleware/authMiddleware");

// Kiểm tra số nguyên dương
function positiveInt(value) {
    if (typeof value !== "number" && typeof value !== "string") {
        return null;
    }

    const n = Number(value);

    return Number.isSafeInteger(n) &&
        n > 0 &&
        n <= 2147483647 ? n : null;
}

// Hàm trả về thông báo lỗi
function fail(res, code, message) {
    return res.status(code).json({
        status: "error",
        message
    });
}

// ========================================
// 1. TẠO ĐƠN HÀNG MỚI
// POST /api/orders
// ========================================

router.post("/", authMiddleware, async (req, res) => {

    const body = req.body || {};

    const userId = positiveInt(req.user.id);

    const receiverName = String(
        body.receiver_name ?? body.receiverName ?? ""
    ).trim();

    const phone = String(
        body.phone ?? ""
    ).replace(/\s/g, "");

    const address = String(
        body.address ?? ""
    ).trim();

    const rawItems =
        body.items ??
        body.cartItems ??
        body.products;

    // Kiểm tra tài khoản
    if (!userId) {
        return fail(res, 401, "Tài khoản không hợp lệ.");
    }

    // Kiểm tra thông tin nhận hàng
    if (
        !receiverName ||
        receiverName.length > 100 ||
        !/^0\d{9}$/.test(phone) ||
        !address
    ) {
        return fail(
            res,
            400,
            "Thông tin nhận hàng không hợp lệ."
        );
    }

    // Kiểm tra giỏ hàng
    if (
        !Array.isArray(rawItems) ||
        rawItems.length === 0 ||
        rawItems.length > 200
    ) {
        return fail(
            res,
            400,
            "Giỏ hàng trống hoặc không hợp lệ."
        );
    }

    // Gom số lượng sản phẩm trùng nhau
    const quantities = new Map();

    for (const item of rawItems) {

        const id = positiveInt(
            item?.product_id ?? item?.id
        );

        const qty = positiveInt(
            item?.quantity ?? item?.qty ?? item?.soLuong
        );

        if (
            !id ||
            !qty ||
            (quantities.get(id) || 0) + qty > 2147483647
        ) {
            return fail(
                res,
                400,
                "ID hoặc số lượng sản phẩm không hợp lệ."
            );
        }

        quantities.set(
            id,
            (quantities.get(id) || 0) + qty
        );
    }

    let conn;
    let inTransaction = false;

    try {

        // Lấy kết nối từ Connection Pool
        conn = await db.promise().getConnection();

        // Bắt đầu Transaction
        await conn.beginTransaction();

        inTransaction = true;

        // Kiểm tra tài khoản tồn tại
        const [users] = await conn.query(
            "SELECT id FROM users WHERE id = ?",
            [userId]
        );

        if (!users.length) {

            await conn.rollback();

            inTransaction = false;

            return fail(
                res,
                401,
                "Tài khoản không còn tồn tại."
            );
        }

        // Lấy danh sách ID sản phẩm
        const ids = [...quantities.keys()];

        // LẤY TÊN VÀ GIÁ THẬT TỪ MYSQL
        const [products] = await conn.query(
            `SELECT id, name, price
             FROM products
             WHERE id IN (?)`,
            [ids]
        );

        // Kiểm tra sản phẩm tồn tại
        if (products.length !== ids.length) {

            await conn.rollback();

            inTransaction = false;

            return fail(
                res,
                404,
                "Có sản phẩm không còn tồn tại. Vui lòng cập nhật giỏ hàng."
            );
        }

        const productMap = new Map(
            products.map(p => [Number(p.id), p])
        );

        const items = [];

        let totalCents = 0;

        // Tính tổng tiền dựa trên giá trong MySQL
        for (const [id, quantity] of quantities) {

            const product = productMap.get(id);

            const cents = Math.round(
                Number(product.price) * 100
            );

            const lineCents = cents * quantity;

            // Kiểm tra giá và giới hạn tổng tiền
            if (
                !Number.isSafeInteger(cents) ||
                cents <= 0 ||
                !Number.isSafeInteger(lineCents) ||
                totalCents + lineCents > 999999999999
            ) {

                await conn.rollback();

                inTransaction = false;

                return fail(
                    res,
                    400,
                    "Giá hoặc tổng tiền đơn hàng không hợp lệ."
                );
            }

            totalCents += lineCents;

            items.push({
                product_id: id,
                product_name: product.name,
                quantity: quantity,
                unit_price: cents / 100
            });
        }

        const totalAmount = (
            totalCents / 100
        ).toFixed(2);

        // Lưu đơn hàng vào bảng orders
        const [result] = await conn.query(
            `INSERT INTO orders
            (
                user_id,
                receiver_name,
                phone,
                address,
                total_amount
            )
            VALUES (?, ?, ?, ?, ?)`,
            [
                userId,
                receiverName,
                phone,
                address,
                totalAmount
            ]
        );

        // Lấy ID đơn hàng vừa tạo
        const orderId = result.insertId;

        // Chuẩn bị dữ liệu chi tiết đơn hàng
        const values = items.map(item => [
            orderId,
            item.product_id,
            item.product_name,
            item.quantity,
            item.unit_price
        ]);

        // Lưu chi tiết sản phẩm
        await conn.query(
            `INSERT INTO order_items
            (
                order_id,
                product_id,
                product_name,
                quantity,
                unit_price
            )
            VALUES ?`,
            [values]
        );

        // Hoàn tất Transaction
        await conn.commit();

        inTransaction = false;

        // Trả kết quả về Frontend
        return res.status(201).json({

            status: "success",

            message: "Đặt hàng thành công!",

            orderId,

            order: {
                id: orderId,
                user_id: userId,
                receiver_name: receiverName,
                phone,
                address,
                total_amount: Number(totalAmount),
                status: "pending",
                items
            }
        });

    } catch (err) {

        // Hủy giao dịch nếu xảy ra lỗi
        if (conn && inTransaction) {

            try {
                await conn.rollback();
            } catch (rollbackErr) {
                console.error(
                    "Lỗi rollback:",
                    rollbackErr.message
                );
            }
        }

        console.error(
            "Lỗi tạo đơn hàng:",
            err.message
        );

        return fail(
            res,
            500,
            "Không thể lưu đơn hàng. Vui lòng thử lại."
        );

    } finally {

        // Trả kết nối về Pool
        if (conn) {
            conn.release();
        }
    }
});

// ========================================
// 2. LẤY TOÀN BỘ ĐƠN HÀNG
// GET /api/orders
// ========================================

router.get(
    "/",
    authMiddleware,
    adminMiddleware,
    async (req, res) => {

        try {

            const [orders] = await db.promise().query(
                "SELECT * FROM orders ORDER BY id DESC"
            );

            return res.json({
                status: "success",
                orders
            });

        } catch (err) {

            console.error(
                "Lỗi lấy đơn hàng:",
                err.message
            );

            return fail(
                res,
                500,
                "Không thể lấy danh sách đơn hàng."
            );
        }
    }
);

// ========================================
// 3. LẤY ĐƠN HÀNG CỦA NGƯỜI DÙNG
// GET /api/orders/my-orders
// ========================================

router.get(
    "/my-orders",
    authMiddleware,
    async (req, res) => {

        try {

            const [orders] = await db.promise().query(
                `SELECT *
                 FROM orders
                 WHERE user_id = ?
                 ORDER BY id DESC`,
                [req.user.id]
            );

            return res.json({
                status: "success",
                orders
            });

        } catch (err) {

            console.error(
                "Lỗi lấy đơn hàng cá nhân:",
                err.message
            );

            return fail(
                res,
                500,
                "Không thể lấy đơn hàng."
            );
        }
    }
);

// ========================================
// 4. ADMIN XEM ĐƠN HÀNG VÀ CHI TIẾT
// GET /api/orders/admin/all
// ========================================

router.get(
    "/admin/all",
    authMiddleware,
    adminMiddleware,
    async (req, res) => {

        try {

            // Lấy danh sách đơn hàng
            const [orders] = await db.promise().query(
                "SELECT * FROM orders ORDER BY id DESC"
            );

            if (!orders.length) {

                return res.json({
                    status: "success",
                    orders: []
                });
            }

            // Lấy chi tiết sản phẩm của các đơn hàng
            const [items] = await db.promise().query(
                `SELECT *
                 FROM order_items
                 WHERE order_id IN (?)
                 ORDER BY id ASC`,
                [orders.map(order => order.id)]
            );

            // Nhóm sản phẩm theo mã đơn hàng
            const itemsByOrderId = new Map();

            for (const item of items) {

                const list =
                    itemsByOrderId.get(item.order_id) || [];

                list.push(item);

                itemsByOrderId.set(
                    item.order_id,
                    list
                );
            }

            // Trả đơn hàng kèm chi tiết sản phẩm
            return res.json({

                status: "success",

                orders: orders.map(order => ({

                    ...order,

                    order_items:
                        itemsByOrderId.get(order.id) || []
                }))
            });

        } catch (err) {

            console.error(
                "Lỗi lấy chi tiết đơn hàng:",
                err.message
            );

            return fail(
                res,
                500,
                "Không thể lấy chi tiết đơn hàng."
            );
        }
    }
);

// ========================================
// 5. ADMIN CẬP NHẬT TRẠNG THÁI
// PUT /api/orders/admin/:id/status
// ========================================

router.put(
    "/admin/:id/status",
    authMiddleware,
    adminMiddleware,
    async (req, res) => {

        const orderId = positiveInt(req.params.id);

        const { status } = req.body || {};

        const allowedStatuses = [
            "pending",
            "confirmed",
            "shipping",
            "completed",
            "cancelled"
        ];

        // Kiểm tra mã đơn hàng
        if (!orderId) {

            return fail(
                res,
                400,
                "Mã đơn hàng không hợp lệ."
            );
        }

        // Kiểm tra trạng thái
        if (!allowedStatuses.includes(status)) {

            return fail(
                res,
                400,
                "Trạng thái đơn hàng không hợp lệ."
            );
        }

        try {

            const [result] = await db.promise().query(
                `UPDATE orders
                 SET status = ?
                 WHERE id = ?`,
                [status, orderId]
            );

            if (!result.affectedRows) {

                return fail(
                    res,
                    404,
                    "Không tìm thấy đơn hàng."
                );
            }

            return res.json({
                status: "success",
                message: "Cập nhật trạng thái đơn hàng thành công!"
            });

        } catch (err) {

            console.error(
                "Lỗi cập nhật trạng thái đơn hàng:",
                err.message
            );

            return fail(
                res,
                500,
                "Không thể cập nhật trạng thái đơn hàng."
            );
        }
    }
);

module.exports = router;