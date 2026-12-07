const mysql = require('mysql2');

// Đọc thông tin kết nối MySQL từ biến môi trường
require('dotenv').config();

// Tạo Connection Pool để quản lý kết nối MySQL
const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT || 3306),

    // Cấu hình quản lý kết nối
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,

    // Cấu hình kết nối MySQL
    ssl: false
});

// Kiểm tra kết nối database
db.getConnection((err, connection) => {
    if (err) {
        console.error('Lỗi kết nối MySQL:', err.message);
        return;
    }

    console.log('Đã kết nối MySQL thành công!');

    // Trả kết nối về Pool
    connection.release();
});

// Xuất kết nối để sử dụng ở các file khác
module.exports = db;