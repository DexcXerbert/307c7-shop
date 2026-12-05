const mysql = require('mysql2');

// Đọc thông tin kết nối MySQL từ file .env
require('dotenv').config();

// Tạo kết nối database bằng các biến môi trường
const db = mysql.createConnection({
    host: process.env.DB_HOST,         // Ví dụ: localhost
    user: process.env.DB_USER,         // Ví dụ: root
    password: process.env.DB_PASSWORD, // Ví dụ: Vinh11072007!
    database: process.env.DB_NAME,     // Ví dụ: db_307c7
    port: process.env.DB_PORT,         // Ví dụ: 3306

    // Hỗ trợ MySQL 8
    allowPublicKeyRetrieval: true,
    ssl: false
});

// Kiểm tra kết nối
db.connect((err) => {
    if (err) {
        console.log('Lỗi kết nối MySQL:', err);
        return;
    }

    console.log('Đã kết nối MySQL thành công!');
});

// Xuất kết nối để sử dụng ở các file khác
module.exports = db;