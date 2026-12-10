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
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Đảm bảo bảng orders và order_items tồn tại đúng cấu trúc db_307c7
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
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_orders_user
            FOREIGN KEY (user_id) REFERENCES users(id)
            ON DELETE SET NULL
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
        CONSTRAINT fk_order_items_order
            FOREIGN KEY (order_id) REFERENCES orders(id)
            ON DELETE CASCADE,
        CONSTRAINT fk_order_items_product
            FOREIGN KEY (product_id) REFERENCES products(id)
            ON DELETE SET NULL
    )
    `,
    (err) => {
        if (err) {
            console.error("Lỗi tạo bảng order_items:", err.message);
        }
    }
);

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
app.get(/.*/, (req, res) => {
    res.sendFile(
        path.join(frontendPath, "index.html")
    );
});

// ==================================
// 6. KHỞI CHẠY SERVER
// ==================================
app.listen(PORT, "0.0.0.0", () => {
    console.log("--------------------------------");
    console.log("307C7 BACKEND");
    console.log(`Server running on port ${PORT}`);
    console.log("--------------------------------");
});