const express = require("express");
const router = express.Router();
const db = require("../config/database");
const { estimateDelivery, productCode, decorateOrder } = require("../utils/delivery");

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
            `SELECT id, name, price, image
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
                product_code: productCode(id),
                image: product.image,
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

        // Lấy ngày tạo từ MySQL để ngày dự kiến không thay đổi khi tải lại.
        const [[saved]] = await conn.query("SELECT * FROM orders WHERE id = ?", [orderId]);
        // Hoàn tất Transaction
        await conn.commit();

        inTransaction = false;

        // Trả kết quả về Frontend
        return res.status(201).json({

            status: "success",

            message: "Đặt hàng thành công!",

            orderId,

            order: {
                ...decorateOrder(saved),
                total_amount: Number(totalAmount),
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

// Chỉ lấy chi tiết thuộc các đơn đã được lọc quyền ở truy vấn trước.
async function enrichOrders(orders) {
    if (!orders.length) return [];
    const [items] = await db.promise().query(
        `SELECT oi.*, p.image FROM order_items oi
         LEFT JOIN products p ON p.id = oi.product_id
         WHERE oi.order_id IN (?) ORDER BY oi.id ASC`,
        [orders.map(o => o.id)]
    );
    const grouped = new Map();
    for (const item of items) {
        const key = Number(item.order_id);
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push({...item, product_code:productCode(item.product_id)});
    }
    return orders.map(o => ({...decorateOrder(o), order_items:grouped.get(Number(o.id)) || []}));
}

// Dự kiến giao hàng trước khi đặt. Không lưu địa chỉ ở API này.
router.post('/estimate', (req,res) => {
    const address = req.body?.address;
    if (typeof address !== 'string' || !address.trim() || address.length > 1000) return fail(res,400,'Vui lòng nhập địa chỉ hợp lệ.');
    return res.json({status:'success',delivery_estimate:estimateDelivery(address)});
});

// Khách chỉ hủy đơn của chính mình khi còn pending. UPDATE nguyên tử chống race với admin.
router.put('/:id/cancel', authMiddleware, async (req,res) => {
    const id = positiveInt(req.params.id);
    if (!id) return fail(res,400,'Mã đơn không hợp lệ.');
    try {
        const [result] = await db.promise().query(
            "UPDATE orders SET status='cancelled' WHERE id=? AND user_id=? AND status='pending'", [id,req.user.id]);
        if (!result.affectedRows) {
            const [rows] = await db.promise().query('SELECT status FROM orders WHERE id=? AND user_id=?',[id,req.user.id]);
            return rows.length ? fail(res,409,'Chỉ hủy được đơn đang chờ xác nhận.') : fail(res,404,'Không tìm thấy đơn hàng.');
        }
        return res.json({status:'success',message:'Đã hủy đơn hàng.',orderId:id});
    } catch(err) { console.error('Lỗi hủy đơn:',err.message); return fail(res,500,'Không thể hủy đơn hàng.'); }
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
                orders: await enrichOrders(orders)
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

            return res.json({status:'success', orders: await enrichOrders(orders)});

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

            const previous = {
                pending: ['pending'], confirmed: ['pending','confirmed'],
                shipping: ['confirmed','shipping'], completed: ['shipping','completed'],
                cancelled: ['pending','confirmed','cancelled']
            }[status];
            const [result] = await db.promise().query(
                `UPDATE orders SET status = ? WHERE id = ? AND status IN (?)`,
                [status, orderId, previous]
            );
            if (!result.affectedRows) {
                const [rows] = await db.promise().query('SELECT status FROM orders WHERE id=?',[orderId]);
                return rows.length ? fail(res,409,'Trạng thái đã thay đổi hoặc không thể chuyển sang trạng thái này.') : fail(res,404,'Không tìm thấy đơn hàng.');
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