const express = require("express");
const db = require("../config/database");

const {
    authMiddleware,
    adminMiddleware
} = require("../middleware/authMiddleware");

const router = express.Router();

// ==================================
// 1. LẤY DANH SÁCH SẢN PHẨM
// ==================================

router.get("/", (req, res) => {

    const { search, category, page = 1, limit } = req.query;

    const currentPage = Math.max(1, Number(page) || 1);
    const parsedLimit = limit === undefined || limit === "" || limit === "all"
        ? 100
        : Math.min(200, Math.max(1, Number(limit) || 100));
    const offset = (currentPage - 1) * parsedLimit;

    let sql = `
        SELECT p.*, c.name AS category_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        WHERE 1 = 1
    `;

    const params = [];

    // Tìm kiếm theo tên sản phẩm
    if (search) {
        sql += " AND p.name LIKE ?";
        params.push(`%${search}%`);
    }

    // Lọc theo danh mục (hỗ trợ cả category_id lẫn tên danh mục)
    if (category) {
        if (/^\d+$/.test(String(category))) {
            sql += " AND p.category_id = ?";
            params.push(Number(category));
        } else {
            sql += " AND LOWER(c.name) = LOWER(?)";
            params.push(category);
        }
    }

    sql += " ORDER BY p.id ASC LIMIT ? OFFSET ?";
    params.push(parsedLimit, offset);

    db.query(sql, params, (err, results) => {

        if (err) {
            return res.status(500).json({
                status: "error",
                message: "Không thể lấy danh sách sản phẩm!"
            });
        }

        res.json({
            status: "success",
            page: currentPage,
            limit: parsedLimit,
            data: results
        });

    });

});


// ==================================
// 2. XEM CHI TIẾT SẢN PHẨM
// ==================================

router.get("/:id", (req, res) => {

    db.query(
        `SELECT p.*, c.name AS category_name
         FROM products p
         LEFT JOIN categories c ON p.category_id = c.id
         WHERE p.id = ?`,
        [req.params.id],
        (err, results) => {

            if (err) {
                return res.status(500).json({
                    status: "error",
                    message: "Lỗi truy vấn sản phẩm!"
                });
            }

            if (results.length === 0) {
                return res.status(404).json({
                    status: "error",
                    message: "Không tìm thấy sản phẩm!"
                });
            }

            res.json({
                status: "success",
                data: results[0]
            });

        }
    );

});


// ==================================
// 3. THÊM SẢN PHẨM
// ==================================

router.post("/", authMiddleware, adminMiddleware, (req, res) => {

    const {
        category_id,
        brand,
        name,
        description,
        price,
        old_price,
        discount,
        sold,
        stock,
        image
    } = req.body;

    if (!name || price === undefined || Number(price) < 0 ||
        !Number.isFinite(Number(price)) ||
        !Number.isInteger(Number(stock ?? 0)) ||
        Number(stock ?? 0) < 0) {

        return res.status(400).json({
            status: "error",
            message: "Thông tin sản phẩm không hợp lệ!"
        });
    }

    db.query(
        `INSERT INTO products
        (category_id, brand, name, description, price, old_price, discount, sold, stock, image)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            category_id || null,
            brand || null,
            name,
            description || null,
            price,
            old_price ?? null,
            discount || null,
            sold ?? 0,
            stock ?? 0,
            image || null
        ],
        (err, result) => {

            if (err) {
                return res.status(500).json({
                    status: "error",
                    message: "Không thể thêm sản phẩm!"
                });
            }

            res.status(201).json({
                status: "success",
                message: "Thêm sản phẩm thành công!",
                productId: result.insertId
            });

        }
    );

});


// ==================================
// 4. CẬP NHẬT SẢN PHẨM
// ==================================

router.put("/:id", authMiddleware, adminMiddleware, (req, res) => {

    const {
        category_id,
        brand,
        name,
        description,
        price,
        old_price,
        discount,
        sold,
        stock,
        image
    } = req.body;

    if (!name || price === undefined || Number(price) < 0 ||
        !Number.isFinite(Number(price)) ||
        !Number.isInteger(Number(stock ?? 0)) ||
        Number(stock ?? 0) < 0) {

        return res.status(400).json({
            status: "error",
            message: "Thông tin sản phẩm không hợp lệ!"
        });
    }

    db.query(
        `UPDATE products
         SET category_id = ?,
             brand = ?,
             name = ?,
             description = ?,
             price = ?,
             old_price = ?,
             discount = ?,
             sold = ?,
             stock = ?,
             image = ?
         WHERE id = ?`,
        [
            category_id || null,
            brand || null,
            name,
            description || null,
            price,
            old_price ?? null,
            discount || null,
            sold ?? 0,
            stock ?? 0,
            image || null,
            req.params.id
        ],
        (err, result) => {

            if (err) {
                return res.status(500).json({
                    status: "error",
                    message: "Không thể cập nhật sản phẩm!"
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    status: "error",
                    message: "Không tìm thấy sản phẩm!"
                });
            }

            res.json({
                status: "success",
                message: "Cập nhật sản phẩm thành công!"
            });

        }
    );

});


// ==================================
// 5. XÓA SẢN PHẨM
// ==================================

router.delete("/:id", authMiddleware, adminMiddleware, async (req,res)=>{
    const {tx,reject}=require('../utils/shop');
    const id=Number(req.params.id);
    if(!Number.isInteger(id)||id<=0)return res.status(400).json({message:'Mã sản phẩm không hợp lệ.'});
    try{await tx(async c=>{const [[p]]=await c.query('SELECT id FROM products WHERE id=? FOR UPDATE',[id]);if(!p)reject(404,'Không tìm thấy sản phẩm.');const [[reserved]]=await c.query('SELECT o.id FROM orders o JOIN order_items i ON i.order_id=o.id WHERE i.product_id=? AND o.stock_reserved=1 LIMIT 1',[id]);if(reserved)reject(409,'Sản phẩm có đơn đã giữ/trừ tồn kho. Hãy đặt tồn kho bằng 0 thay vì xóa.');await c.query('DELETE FROM products WHERE id=?',[id]);});return res.json({status:'success',message:'Xóa sản phẩm thành công!'});}catch(e){return res.status(e.status||500).json({status:'error',message:e.status?e.message:'Không thể xóa sản phẩm.'});}
});

module.exports = router;