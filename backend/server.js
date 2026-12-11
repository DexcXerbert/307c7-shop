// ==================================
// 1. IMPORT EXPRESS & CONFIG
// ==================================
const express = require("express");
const path = require("path");
require("dotenv").config();
const db = require("./config/database");

// Nếu đã cài cors thì mở 2 dòng dưới:
// const cors = require("cors");

// ==================================
// 2. KHỞI TẠO ỨNG DỤNG & PORT
// ==================================
const app = express();
const PORT = process.env.PORT || 3000;

// ==================================
// 3. MIDDLEWARE
// ==================================
// app.use(cors());
app.disable("x-powered-by");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Khởi tạo schema bằng db_307c7.sql và migrations; không chạy DDL đồng thời khi server khởi động.

// ==================================
// 4. ĐĂNG KÝ CÁC ROUTES
// ==================================
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");

app.use("/api/products", productRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/shop", require("./routes/shopRoutes"));
app.use("/api/reset", require("./routes/resetRoutes"));
app.use("/api/support", require("./routes/supportRoutes"));

// ==================================
// 5. API KIỂM TRA & THÔNG TIN
// ==================================
app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "success",
        message: "307C7 Backend đang hoạt động!",
        technology: "Node.js + Express",
        release: "307c7-final-20261211",
        port: PORT,
    });
});

app.get("/api/info", (req, res) => {
    res.json({
        project: "307C7",
        description: "Website bán đồ điện tử dành cho sinh viên",
        leader: "Vinh",
        frontend: "React + Vite",
        backend: "Node.js + Express",
        database: "MySQL",
    });
});

app.get("/api/database", (req, res) => {
    db.query("SELECT DATABASE() AS database_name", (err, results) => {
        if (err) {
            return res.status(500).json({
                status: "error",
                message: "Không thể kết nối Database!",
            });
        }
        res.json({
            status: "success",
            message: "Kết nối MySQL thành công!",
            database: results[0].database_name,
        });
    });
});

// Kiểm tra schema thật; /health chỉ chứng minh Node đang chạy.
const {checkSchema} = require("./utils/schema");
app.get("/api/readiness", async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
        const result = await checkSchema(db.promise());
        if (!result.ready) {
            console.warn("Schema missing:", result.missing.join(", "));
            return res.status(503).json({status:"error",ready:false,message:"Database chưa đủ cấu trúc. Chạy migration 005 trên đúng schema DB_NAME."});
        }
        return res.json({status:"success",ready:true,message:"Đã tìm thấy đầy đủ các bảng và cột cần thiết."});
    } catch (err) {
        console.error("Schema check:",err.code || err.name);
        return res.status(503).json({status:"error",ready:false,message:"Không kiểm tra được database. Xem Deploy Logs."});
    }
});

const frontendPath = path.join(
    __dirname, "../frontend/dist"
);

app.use(express.static(frontendPath));

// API không tồn tại
app.use("/api", (req, res) => {
    res.status(404).json({
        message: "API không tồn tại"
    });
});

// Hỗ trợ React Router khi deploy
app.get(/.*/, (req, res, next) => {
    res.sendFile(
        path.join(frontendPath, "index.html"),
        err => { if (err) next(err); }
    );
});

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status === 413 ? 413 : err.status === 400 ? 400 : err.status === 404 ? 404 : 500;
    if (status === 500) console.error("Request error:", err.code || err.name);
    res.status(status).json({status:"error",message:status===413?"Dữ liệu quá lớn.":status===400?"Dữ liệu không hợp lệ.":status===404?"Không tìm thấy tài nguyên.":"Lỗi máy chủ."});
});

// ==================================
// 6. KHỞI CHẠY SERVER
// ==================================
if (require.main === module) app.listen(PORT, "0.0.0.0", () => {
    console.log("--------------------------------");
    console.log("307C7 BACKEND");
    console.log(`Server running on port ${PORT}`);
    console.log("--------------------------------");
});

module.exports = app;
