const express = require("express");
const router = express.Router();
const db = require("../config/database");

// Đảm bảo bảng đơn hàng và chi tiết đơn hàng tồn tại đúng cấu trúc cột
db.query(
    `
    CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT DEFAULT NULL,
        receiver_name VARCHAR(100) NOT NULL,
        phone VARCHAR(15) NOT NULL,
        address TEXT NOT NULL,
        total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        status ENUM('pending', 'confirmed', 'shipping', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    `,
    (err) => {
        if (err) {
            console.error("Lỗi tạo bảng orders:", err.message);
        }
    }
);

db.query(
    `
    CREATE TABLE IF NOT EXISTS order_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id INT NOT NULL,
        product_id INT DEFAULT NULL,
        product_name VARCHAR(200) NOT NULL,
        quantity INT NOT NULL DEFAULT 1,
        unit_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    )
    `,
    (err) => {
        if (err) {
            console.error("Lỗi tạo bảng order_items:", err.message);
        }
    }
);

const toPositiveIntOrNull = (val) => {
    const num = Number(val);
    return Number.isInteger(num) && num > 0 ? num : null;
};

// POST /api/orders - Tạo đơn hàng mới
router.post("/", (req, res) => {
    const body = req.body || {};

    const sources = [
        body,
        body.customer,
        body.receiver,
        body.shippingInfo,
        body.shippingAddress,
        body.orderInfo,
        body.user,
    ].filter((obj) => obj && typeof obj === "object");

    const pickField = (keys) => {
        for (const src of sources) {
            for (const key of keys) {
                const val = src[key];
                if (typeof val === "string" && val.trim() !== "") {
                    return val.trim();
                }
            }
        }
        return "";
    };

    const receiverName = pickField([
        "receiverName",
        "receiver_name",
        "fullName",
        "full_name",
        "name",
        "hoTen",
    ]);
    const phone = pickField([
        "phone",
        "phoneNumber",
        "phone_number",
        "sdt",
        "tel",
    ]);
    const address = pickField([
        "address",
        "shippingAddress",
        "shipping_address",
        "diaChi",
    ]);

    const rawUserId =
        req.user?.id ??
        body.userId ??
        body.user_id ??
        body.customer?.id ??
        body.user?.id ??
        null;
    const candidateUserId = toPositiveIntOrNull(rawUserId);

    const items = Array.isArray(body.items)
        ? body.items
        : Array.isArray(body.cartItems)
            ? body.cartItems
            : Array.isArray(body.products)
                ? body.products
                : [];

    if (!receiverName || !phone || !address) {
        return res.status(400).json({
            status: "error",
            message:
                "Vui lòng nhập đầy đủ họ tên, số điện thoại và địa chỉ nhận hàng.",
            receivedKeys: Object.keys(body),
        });
    }

    const normalizedItems = items.map((item) => {
        const productId = toPositiveIntOrNull(item.product_id ?? item.id);
        const productName =
            String(
                item.product_name ?? item.name ?? item.title ?? "Sản phẩm"
            ).trim() || "Sản phẩm";
        const quantity = Math.max(
            1,
            Math.floor(Number(item.quantity ?? item.qty ?? item.soLuong) || 1)
        );
        const unitPrice = Math.max(
            0,
            Number(item.unit_price ?? item.price) || 0
        );

        return {
            productId,
            productName,
            quantity,
            unitPrice,
            raw: item,
        };
    });

    const calculatedTotal = normalizedItems.reduce(
        (sum, item) => sum + item.unitPrice * item.quantity,
        0
    );

    const totalAmount =
        Number(
            body.totalAmount ??
                body.total_amount ??
                body.totalPrice ??
                body.total_price ??
                body.total
        ) || calculatedTotal;

    const createOrderWithUserId = (validUserId) => {
        const insertOrderSql = `
            INSERT INTO orders (user_id, receiver_name, phone, address, total_amount)
            VALUES (?, ?, ?, ?, ?)
        `;

        db.query(
            insertOrderSql,
            [validUserId, receiverName, phone, address, totalAmount],
            (err, result) => {
                if (err) {
                    console.error("Lỗi lưu đơn hàng:", err);
                    return res.status(500).json({
                        status: "error",
                        message: "Không thể lưu đơn hàng vào cơ sở dữ liệu.",
                        sqlError: err.sqlMessage || err.message,
                    });
                }

                const orderId = result.insertId;

                if (normalizedItems.length === 0) {
                    return res.status(201).json({
                        status: "success",
                        message: "Đặt hàng thành công!",
                        orderId,
                        order: {
                            id: orderId,
                            user_id: validUserId,
                            receiver_name: receiverName,
                            phone,
                            address,
                            total_amount: totalAmount,
                            items: [],
                        },
                    });
                }

                const candidateProductIds = [
                    ...new Set(
                        normalizedItems
                            .map((i) => i.productId)
                            .filter((id) => id !== null)
                    ),
                ];

                const insertItemsForOrder = (validProductIdSet) => {
                    const itemValues = normalizedItems.map((item) => [
                        orderId,
                        item.productId && validProductIdSet.has(item.productId)
                            ? item.productId
                            : null,
                        item.productName,
                        item.quantity,
                        item.unitPrice,
                    ]);

                    const insertItemsSql = `
                        INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price)
                        VALUES ?
                    `;

                    db.query(insertItemsSql, [itemValues], (itemErr) => {
                        if (itemErr) {
                            console.error(
                                "Lỗi lưu chi tiết đơn hàng:",
                                itemErr
                            );
                            return res.status(500).json({
                                status: "error",
                                message:
                                    "Đơn hàng đã tạo nhưng lưu chi tiết sản phẩm bị lỗi.",
                                sqlError: itemErr.sqlMessage || itemErr.message,
                            });
                        }

                        return res.status(201).json({
                            status: "success",
                            message: "Đặt hàng thành công!",
                            orderId,
                            order: {
                                id: orderId,
                                user_id: validUserId,
                                receiver_name: receiverName,
                                phone,
                                address,
                                total_amount: totalAmount,
                                items,
                            },
                        });
                    });
                };

                if (candidateProductIds.length === 0) {
                    return insertItemsForOrder(new Set());
                }

                db.query(
                    "SELECT id FROM products WHERE id IN (?)",
                    [candidateProductIds],
                    (prodErr, prodRows) => {
                        if (prodErr) {
                            console.error("Lỗi kiểm tra sản phẩm:", prodErr);
                            return insertItemsForOrder(new Set());
                        }
                        const validIds = new Set(
                            (prodRows || []).map((r) => Number(r.id))
                        );
                        return insertItemsForOrder(validIds);
                    }
                );
            }
        );
    };

    if (!candidateUserId) {
        return createOrderWithUserId(null);
    }

    db.query(
        "SELECT id FROM users WHERE id = ? LIMIT 1",
        [candidateUserId],
        (userErr, userRows) => {
            if (userErr) {
                console.error("Lỗi kiểm tra người dùng:", userErr);
                return createOrderWithUserId(null);
            }
            const validUserId =
                userRows && userRows.length > 0 ? candidateUserId : null;
            return createOrderWithUserId(validUserId);
        }
    );
});

const getOrdersHandler = (req, res) => {
    db.query("SELECT * FROM orders ORDER BY id DESC", (err, results) => {
        if (err) {
            return res.status(500).json({
                status: "error",
                message: "Không thể lấy danh sách đơn hàng.",
            });
        }
        res.json({
            status: "success",
            orders: results,
        });
    });
};

// GET /api/orders - Lấy danh sách tất cả đơn hàng
router.get("/", getOrdersHandler);

// GET /api/orders/my-orders - Lấy danh sách đơn hàng của người dùng
router.get("/my-orders", getOrdersHandler);

// GET /api/orders/admin/all - Lấy toàn bộ đơn hàng kèm chi tiết sản phẩm cho Admin
router.get("/admin/all", (req, res) => {
    db.query("SELECT * FROM orders ORDER BY id DESC", (err, orders) => {
        if (err) {
            console.error("Lỗi lấy danh sách đơn hàng admin:", err);
            return res.status(500).json({
                status: "error",
                message: "Không thể lấy danh sách đơn hàng.",
            });
        }

        if (!orders || orders.length === 0) {
            return res.json({
                status: "success",
                orders: [],
            });
        }

        const orderIds = orders.map((o) => o.id);
        db.query(
            "SELECT * FROM order_items WHERE order_id IN (?) ORDER BY id ASC",
            [orderIds],
            (itemErr, items) => {
                if (itemErr) {
                    console.error("Lỗi lấy chi tiết đơn hàng:", itemErr);
                    return res.json({
                        status: "success",
                        orders: orders.map((o) => ({ ...o, order_items: [] })),
                    });
                }

                const itemsByOrderId = new Map();
                for (const item of items || []) {
                    const list = itemsByOrderId.get(item.order_id) || [];
                    list.push(item);
                    itemsByOrderId.set(item.order_id, list);
                }

                const enrichedOrders = orders.map((o) => ({
                    ...o,
                    order_items: itemsByOrderId.get(o.id) || [],
                }));

                return res.json({
                    status: "success",
                    orders: enrichedOrders,
                });
            }
        );
    });
});

// PUT /api/orders/admin/:id/status - Cập nhật trạng thái đơn hàng
router.put("/admin/:id/status", (req, res) => {
    const orderId = Number(req.params.id);
    const { status } = req.body || {};
    const allowedStatuses = [
        "pending",
        "confirmed",
        "shipping",
        "completed",
        "cancelled",
    ];

    if (!Number.isInteger(orderId) || orderId <= 0) {
        return res.status(400).json({
            status: "error",
            message: "Mã đơn hàng không hợp lệ.",
        });
    }

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            status: "error",
            message: "Trạng thái đơn hàng không hợp lệ.",
        });
    }

    db.query(
        "UPDATE orders SET status = ? WHERE id = ?",
        [status, orderId],
        (err, result) => {
            if (err) {
                console.error("Lỗi cập nhật trạng thái đơn hàng:", err);
                return res.status(500).json({
                    status: "error",
                    message: "Không thể cập nhật trạng thái đơn hàng.",
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    status: "error",
                    message: "Không tìm thấy đơn hàng.",
                });
            }

            return res.json({
                status: "success",
                message: "Cập nhật trạng thái đơn hàng thành công!",
            });
        }
    );
});

module.exports = router;