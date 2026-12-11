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

    const currentPage = Math.min(1000000, Math.max(1, Math.floor(Number(page) || 1)));
    const parsedLimit = limit === undefined || limit === "" || limit === "all"
        ? 100
        : Math.min(200, Math.max(1, Math.floor(Number(limit) || 100)));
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

router.get("/categories", (req,res) => {
    db.query("SELECT id,name FROM categories ORDER BY id", (err,rows)=>{
        if(err) return res.status(500).json({status:"error",message:"Không thể tải danh mục."});
        res.json({status:"success",data:rows});
    });
});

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
// 3. ẢNH SẢN PHẨM VÀ DANH MỤC
// ==================================
const crypto = require("node:crypto");
const { tx, reject, route, positiveId } = require("../utils/shop");
const MAX_IMAGE = 2 * 1024 * 1024;
const IMAGE_JSON_TYPE = "application/vnd.307c7.product+json";

// Chỉ nhận payload ảnh lớn tại API thêm/sửa sản phẩm đã xác thực Admin.
// express.json() mặc định trong server.js xử lý application/json như cũ.
const imageParser = express.json({ type: IMAGE_JSON_TYPE, limit: "3mb", inflate: false });
function parseImageRequest(req, res, next) {
    imageParser(req, res, err => {
        if (!err) return next();
        return res.status(err.status === 413 ? 413 : 400).json({
            status: "error", message: err.status === 413 ? "Ảnh quá lớn (tối đa 2 MB)." : "Dữ liệu ảnh không hợp lệ."
        });
    });
}

function decodeImage(value) {
    if (typeof value !== "string") reject(400, "Dữ liệu ảnh không hợp lệ.");
    const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!match) reject(400, "Chỉ hỗ trợ JPG, PNG và WEBP.");
    const data = Buffer.from(match[2], "base64");
    if (!data.length || data.length > MAX_IMAGE || data.toString("base64") !== match[2]) {
        reject(400, "Ảnh không hợp lệ hoặc vượt quá 2 MB.");
    }
    const type = match[1];
    const jpeg = data.length >= 4 && data[0] === 255 && data[1] === 216 && data[2] === 255 && data[data.length-2] === 255 && data[data.length-1] === 217;
    const png = data.length >= 24 && data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && data.subarray(12,16).toString() === "IHDR";
    const webp = data.length >= 16 && data.subarray(0,4).toString() === "RIFF" && data.subarray(8,12).toString() === "WEBP";
    if (!(type === "jpeg" ? jpeg : type === "png" ? png : webp)) reject(400, "Nội dung ảnh không đúng định dạng.");
    return { data, mime: `image/${type}`, id: crypto.createHash("sha256").update(data).digest("hex") };
}

async function saveImage(conn, body, oldImage) {
    const url = typeof body.image === "string" ? body.image.trim() : "";
    const uploaded = body.image_data;
    if (uploaded != null && uploaded !== "") {
        if (url) reject(400, "Chỉ chọn đường dẫn ảnh hoặc tải ảnh lên, không dùng cả hai.");
        const img = decodeImage(uploaded);
        await conn.query(`INSERT INTO product_images (id,mime_type,image_data) VALUES (?,?,?)
            ON DUPLICATE KEY UPDATE id=id`, [img.id,img.mime,img.data]);
        return `/api/products/images/${img.id}`;
    }
    const image = url || (body.image === undefined ? oldImage : "");
    if (!image || image.length > 255 || /[\s\\<>]/.test(image)) reject(400, "Vui lòng nhập đường dẫn ảnh hợp lệ hoặc tải ảnh lên.");
    if (!/^https?:\/\//i.test(image) && (!/^\/?[A-Za-z0-9_][^:]*$/.test(image) || image.startsWith("//"))) reject(400, "Đường dẫn ảnh không hợp lệ.");
    if (/^https?:\/\//i.test(image)) {
        try { const parsed = new URL(image); if (!parsed.hostname || parsed.username || parsed.password) throw new Error(); }
        catch { reject(400, "URL ảnh không hợp lệ."); }
    }
    if (image.startsWith("/api/products/images/")) {
        const id = image.split("/").pop();
        if (!/^[a-f0-9]{64}$/.test(id)) reject(400,"Mã ảnh không hợp lệ.");
        const [[found]] = await conn.query("SELECT id FROM product_images WHERE id=?",[id]);
        if (!found) reject(400,"Ảnh tải lên không tồn tại.");
    }
    return image;
}

// Đọc ảnh công khai; không trả dữ liệu ảnh trong JSON danh sách sản phẩm.
router.get("/images/:imageId", route(async (req,res) => {
    const id = req.params.imageId;
    if (!/^[a-f0-9]{64}$/.test(id)) reject(404,"Không tìm thấy ảnh.");
    const [[img]] = await db.promise().query("SELECT mime_type,image_data FROM product_images WHERE id=?",[id]);
    if (!img || !["image/jpeg","image/png","image/webp"].includes(img.mime_type)) reject(404,"Không tìm thấy ảnh.");
    res.set({"Content-Type":img.mime_type,"X-Content-Type-Options":"nosniff","Cache-Control":"public, max-age=31536000, immutable"});
    res.send(img.image_data);
}));

// ==================================
// 4. THÊM / SỬA SẢN PHẨM
// ==================================
async function saveProduct(req,res) {
    const body = req.body || {};
    const editing = req.method === "PUT";
    const id = editing ? positiveId(req.params.id) : null;
    if (editing && !id) reject(400,"Mã sản phẩm không hợp lệ.");
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const price = Number(body.price);
    const stock = Number(body.stock ?? 0);
    if (!name || name.length > 200 || body.price == null || body.price === "" || !Number.isFinite(price) || price <= 0 || price > 9999999999.99 || !Number.isInteger(stock) || stock < 0 || stock > 2147483647) reject(400,"Thông tin sản phẩm không hợp lệ.");
    const productId = await tx(async conn => {
        let old = {};
        if (editing) {
            const [[row]] = await conn.query("SELECT * FROM products WHERE id=? FOR UPDATE",[id]);
            if (!row) reject(404,"Không tìm thấy sản phẩm.");
            old = row;
        }
        // Giữ nguyên các thuộc tính không được gửi từ form Admin.
        const val = (key,fallback=null) => body[key] === undefined ? (old[key] ?? fallback) : body[key];
        let categoryId = val("category_id");
        if (body.category_id !== undefined && categoryId !== null && categoryId !== "") {
            categoryId = positiveId(categoryId);
            if (!categoryId) reject(400,"Danh mục không hợp lệ.");
            const [[cat]] = await conn.query("SELECT id FROM categories WHERE id=?",[categoryId]);
            if (!cat) reject(400,"Danh mục không tồn tại.");
        }
        // Tương thích form cũ gửi category (tên danh mục).
        if (body.category_id === undefined && typeof body.category === "string" && body.category.trim()) {
            const [[cat]] = await conn.query("SELECT id FROM categories WHERE LOWER(name)=LOWER(?) LIMIT 1",[body.category.trim()]);
            if (cat) categoryId=cat.id;
        }
        const image = await saveImage(conn,body,old.image);
        const values = [categoryId || null,val("brand") || null,name,val("description") || null,price,val("old_price"),val("discount") || null,val("sold",0),stock,image];
        if (editing) {
            await conn.query(`UPDATE products SET category_id=?,brand=?,name=?,description=?,price=?,old_price=?,discount=?,sold=?,stock=?,image=? WHERE id=?`,[...values,id]);
            return id;
        }
        const [result] = await conn.query(`INSERT INTO products (category_id,brand,name,description,price,old_price,discount,sold,stock,image) VALUES (?,?,?,?,?,?,?,?,?,?)`,values);
        return result.insertId;
    });
    res.status(editing?200:201).json({status:"success",message:editing?"Cập nhật sản phẩm thành công!":"Thêm sản phẩm thành công!",productId});
}
router.post("/",authMiddleware,adminMiddleware,parseImageRequest,route(saveProduct));
router.put("/:id",authMiddleware,adminMiddleware,parseImageRequest,route(saveProduct));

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