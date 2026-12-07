-- ==========================================
-- DATABASE WEBSITE 307C7
-- NÂNG CẤP XÁC THỰC EMAIL VÀ BẢO MẬT
-- KHÔNG XÓA DỮ LIỆU CŨ
-- ==========================================

-- ==========================================
-- 1. TẠO VÀ SỬ DỤNG DATABASE
-- ==========================================

CREATE DATABASE IF NOT EXISTS db_307c7
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE db_307c7;

SET @dbname = DATABASE();

-- ==========================================
-- 2. TẠO CÁC BẢNG
-- ==========================================

-- 2.1. BẢNG NGƯỜI DÙNG

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(15) DEFAULT NULL,
    password_hash VARCHAR(255) NOT NULL,
    email_verified_at DATETIME DEFAULT NULL,
    role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Bổ sung cột xác thực email nếu bảng users
-- đã tồn tại từ trước

SET @sql = IF(
    (
        SELECT COUNT(*)
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = @dbname
          AND TABLE_NAME = 'users'
          AND COLUMN_NAME = 'email_verified_at'
    ) = 0,
    'ALTER TABLE users ADD COLUMN email_verified_at DATETIME DEFAULT NULL AFTER password_hash',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;


-- ==========================================
-- 2.2. BẢNG ĐĂNG KÝ CHỜ XÁC THỰC EMAIL
-- ==========================================

CREATE TABLE IF NOT EXISTS pending_registrations (
    email VARCHAR(100) PRIMARY KEY,

    full_name VARCHAR(100) NOT NULL,

    phone VARCHAR(15) DEFAULT NULL,

    password_hash VARCHAR(255) NOT NULL,

    -- Mã phiên đăng ký đã băm
    registration_hash CHAR(64) NOT NULL UNIQUE,

    -- Mã OTP được bảo vệ bằng HMAC
    otp_hash CHAR(64) NOT NULL,

    -- Thời điểm hết hạn OTP
    otp_expires_at DATETIME NOT NULL,

    -- Số lần nhập sai OTP
    otp_attempts INT NOT NULL DEFAULT 0,

    -- Thời điểm gửi OTP gần nhất
    last_sent_at DATETIME NOT NULL,

    -- Thời điểm tạo đăng ký
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_otp_expires_at (otp_expires_at)

) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 2.3. BẢNG DANH MỤC SẢN PHẨM
-- ==========================================

CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT DEFAULT NULL
) ENGINE=InnoDB;


-- ==========================================
-- 2.4. BẢNG SẢN PHẨM
-- ==========================================

CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,

    category_id INT DEFAULT NULL,

    brand VARCHAR(50) DEFAULT NULL,

    name VARCHAR(200) NOT NULL,

    description TEXT DEFAULT NULL,

    price DECIMAL(12,2) NOT NULL DEFAULT 0.00,

    old_price DECIMAL(12,2) DEFAULT NULL,

    discount VARCHAR(50) DEFAULT NULL,

    sold INT NOT NULL DEFAULT 0,

    stock INT NOT NULL DEFAULT 0,

    image VARCHAR(255) DEFAULT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_products_category
        FOREIGN KEY (category_id)
        REFERENCES categories(id)
        ON DELETE SET NULL

) ENGINE=InnoDB;


-- ==========================================
-- 3. BỔ SUNG CÁC CỘT CÒN THIẾU
-- TRONG BẢNG PRODUCTS CŨ
-- ==========================================

-- Bổ sung cột brand

SET @sql = IF(
    (
        SELECT COUNT(*)
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = @dbname
          AND TABLE_NAME = 'products'
          AND COLUMN_NAME = 'brand'
    ) = 0,
    'ALTER TABLE products ADD COLUMN brand VARCHAR(50) DEFAULT NULL AFTER category_id',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;


-- Bổ sung cột old_price

SET @sql = IF(
    (
        SELECT COUNT(*)
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = @dbname
          AND TABLE_NAME = 'products'
          AND COLUMN_NAME = 'old_price'
    ) = 0,
    'ALTER TABLE products ADD COLUMN old_price DECIMAL(12,2) DEFAULT NULL AFTER price',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;


-- Bổ sung cột discount

SET @sql = IF(
    (
        SELECT COUNT(*)
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = @dbname
          AND TABLE_NAME = 'products'
          AND COLUMN_NAME = 'discount'
    ) = 0,
    'ALTER TABLE products ADD COLUMN discount VARCHAR(50) DEFAULT NULL AFTER old_price',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;


-- Bổ sung cột sold

SET @sql = IF(
    (
        SELECT COUNT(*)
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = @dbname
          AND TABLE_NAME = 'products'
          AND COLUMN_NAME = 'sold'
    ) = 0,
    'ALTER TABLE products ADD COLUMN sold INT NOT NULL DEFAULT 0 AFTER discount',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;


-- ==========================================
-- 4. BẢNG ĐƠN HÀNG
-- ==========================================

CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,

    user_id INT DEFAULT NULL,

    receiver_name VARCHAR(100) NOT NULL,

    phone VARCHAR(15) NOT NULL,

    address TEXT NOT NULL,

    total_amount DECIMAL(12,2)
        NOT NULL DEFAULT 0.00,

    status ENUM(
        'pending',
        'confirmed',
        'shipping',
        'completed',
        'cancelled'
    ) NOT NULL DEFAULT 'pending',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_orders_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE SET NULL

) ENGINE=InnoDB;


-- ==========================================
-- 5. BẢNG CHI TIẾT ĐƠN HÀNG
-- ==========================================

CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,

    order_id INT NOT NULL,

    product_id INT DEFAULT NULL,

    product_name VARCHAR(200) NOT NULL,

    quantity INT NOT NULL DEFAULT 1,

    unit_price DECIMAL(12,2)
        NOT NULL DEFAULT 0.00,

    CONSTRAINT fk_order_items_order
        FOREIGN KEY (order_id)
        REFERENCES orders(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_order_items_product
        FOREIGN KEY (product_id)
        REFERENCES products(id)
        ON DELETE SET NULL

) ENGINE=InnoDB;


-- ==========================================
-- 6. THÊM DANH MỤC SẢN PHẨM
-- ==========================================

INSERT IGNORE INTO categories (
    name,
    description
)
VALUES

('gaming', 'Laptop gaming'),

('ultrabook', 'Laptop mỏng nhẹ / học tập / văn phòng'),

('legion', 'Dòng laptop Lenovo Legion'),

('cu', 'Máy cũ / trưng bày'),

('phukien', 'Phụ kiện bàn phím, chuột, tai nghe');


-- ==========================================
-- 7. THÊM 28 SẢN PHẨM
-- KHÔNG CHÈN TRÙNG KHI CHẠY LẠI
-- ==========================================

INSERT INTO products (
    id,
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
)

SELECT
    v.id,
    c.id,
    v.brand,
    v.name,
    v.description,
    v.price,
    v.old_price,
    v.discount,
    v.sold,
    v.stock,
    v.image

FROM (

    -- Sản phẩm 1

    SELECT
        1 AS id,
        'gaming' AS cat,
        'lenovo' AS brand,
        'Lenovo LOQ 15IRH11E' AS name,
        'Core 5 | RAM 8GB | SSD 512GB | RTX 3050 | 15.3" | 2.1kg' AS description,
        26290000.00 AS price,
        30990000.00 AS old_price,
        'Giảm 15%' AS discount,
        7 AS sold,
        20 AS stock,
        '/anhlaptop/laptop2.png' AS image

    -- Sản phẩm 2

    UNION ALL SELECT
        2,
        'ultrabook',
        'asus',
        'ASUS ExpertBook P1',
        'Core 5 | RAM 16GB | SSD 512GB | Intel | 15.6" | 1.6kg',
        23390000.00,
        27590000.00,
        'Giảm 15%',
        10,
        20,
        '/anhlaptop/laptop3.png'

    -- Sản phẩm 3

    UNION ALL SELECT
        3,
        'ultrabook',
        'dell',
        'Dell 15 DC15250',
        'i5-1334U | RAM 8GB | SSD 512GB | UHD | 15.6" | 1.62kg',
        16990000.00,
        23490000.00,
        'Giảm 28%',
        9,
        20,
        '/anhlaptop/laptop4.png'

    -- Sản phẩm 4

    UNION ALL SELECT
        4,
        'ultrabook',
        'asus',
        'Asus Vivobook X1404',
        'Core 5 | RAM 8GB | SSD 256GB | Intel | 14" | 1.4kg',
        15490000.00,
        21000000.00,
        'Giảm 26%',
        8,
        20,
        '/anhlaptop/laptop5.png'

    -- Sản phẩm 5

    UNION ALL SELECT
        5,
        'ultrabook',
        'hp',
        'Laptop HP 15-fd2050wm',
        'Ultra 5 | RAM 8GB | SSD 512GB | Intel | 15.6" | 1.66kg',
        16990000.00,
        23990000.00,
        'Giảm 29%',
        9,
        20,
        '/anhlaptop/laptop6.png'

    -- Sản phẩm 6

    UNION ALL SELECT
        6,
        'legion',
        'lenovo',
        'Lenovo Legion 5',
        'i7-13650HX | RAM 16GB | SSD 512GB | RTX 5060 | 15.3" | 2.1kg',
        49990000.00,
        54990000.00,
        'Giảm 9%',
        10,
        20,
        '/anhlaptop/laptop1.png'

    -- Sản phẩm 7

    UNION ALL SELECT
        7,
        'ultrabook',
        'acer',
        'Acer Aspire Lite 14',
        'i5-1235U | RAM 16GB | SSD 512GB | Iris Xe | 14" | 1.3kg',
        12990000.00,
        14990000.00,
        'Giảm 12%',
        12,
        20,
        '/anhlaptop/laptop7.png'

    -- Sản phẩm 8

    UNION ALL SELECT
        8,
        'ultrabook',
        'msi',
        'MSI Modern 15 B13M',
        'i5-1335U | RAM 16GB | SSD 512GB | Iris Xe | 15.6" | 1.7kg',
        14490000.00,
        18100000.00,
        'Giảm 20%',
        15,
        20,
        '/anhlaptop/laptop8.png'

    -- Sản phẩm 9

    UNION ALL SELECT
        9,
        'ultrabook',
        'apple',
        'MacBook Air 13 M1',
        'Apple M1 | RAM 8GB | SSD 256GB | Apple GPU | 13.3" | 1.29kg',
        18490000.00,
        22500000.00,
        'Giảm 18%',
        6,
        20,
        '/anhlaptop/laptop9.png'

    -- Sản phẩm 10

    UNION ALL SELECT
        10,
        'gaming',
        'gigabyte',
        'Gigabyte G5 MF',
        'i5-12500H | RAM 16GB | SSD 512GB | RTX 4050 | 15.6" | 2.08kg',
        21990000.00,
        24490000.00,
        'Giảm 10%',
        11,
        20,
        '/anhlaptop/laptop10.png'

    -- Sản phẩm 11

    UNION ALL SELECT
        11,
        'ultrabook',
        'hp',
        'HP Pavilion 14',
        'i5-1235U | RAM 16GB | SSD 512GB | Iris Xe | 14" | 1.41kg',
        15790000.00,
        18590000.00,
        'Giảm 15%',
        4,
        20,
        '/anhlaptop/laptop11.png'

    -- Sản phẩm 12

    UNION ALL SELECT
        12,
        'ultrabook',
        'asus',
        'Asus Zenbook 14 OLED',
        'Ultra 5 | RAM 16GB | SSD 512GB | Intel Arc | 14" | 1.2kg',
        24990000.00,
        31990000.00,
        'Giảm 22%',
        14,
        20,
        '/anhlaptop/laptop12.png'

    -- Sản phẩm 13

    UNION ALL SELECT
        13,
        'ultrabook',
        'dell',
        'Dell Inspiron 16 5630',
        'i5-1340P | RAM 16GB | SSD 512GB | Iris Xe | 16" | 1.85kg',
        22890000.00,
        27290000.00,
        'Giảm 16%',
        8,
        20,
        '/anhlaptop/laptop13.png'

    -- Sản phẩm 14

    UNION ALL SELECT
        14,
        'ultrabook',
        'lenovo',
        'Lenovo IdeaPad Slim 3',
        'Ryzen 5 | RAM 16GB | SSD 512GB | Radeon | 14" | 1.46kg',
        17490000.00,
        20390000.00,
        'Giảm 14%',
        5,
        20,
        '/anhlaptop/laptop14.png'

    -- Sản phẩm 15

    UNION ALL SELECT
        15,
        'gaming',
        'acer',
        'Acer Nitro 5 Gaming',
        'i5-12500H | RAM 8GB | SSD 512GB | RTX 3050 | 15.6" | 2.5kg',
        19990000.00,
        26990000.00,
        'Giảm 25%',
        18,
        20,
        '/anhlaptop/laptop15.png'

    -- Sản phẩm 16

    UNION ALL SELECT
        16,
        'gaming',
        'msi',
        'MSI Cyborg 15',
        'i5-12450H | RAM 16GB | SSD 512GB | RTX 3050 | 15.6" | 1.98kg',
        18290000.00,
        20590000.00,
        'Giảm 11%',
        7,
        20,
        '/anhlaptop/laptop16.png'

    -- Sản phẩm 17

    UNION ALL SELECT
        17,
        'ultrabook',
        'hp',
        'HP Envy x360 14',
        'Ultra 7 | RAM 16GB | SSD 512GB | Intel Arc | 14" | 1.39kg',
        23490000.00,
        28990000.00,
        'Giảm 19%',
        9,
        20,
        '/anhlaptop/laptop17.png'

    -- Sản phẩm 18

    UNION ALL SELECT
        18,
        'gaming',
        'asus',
        'Asus TUF Gaming F15',
        'i7-12700H | RAM 16GB | SSD 512GB | RTX 3050 | 15.6" | 2.2kg',
        21590000.00,
        24990000.00,
        'Giảm 13%',
        13,
        20,
        '/anhlaptop/laptop18.png'

    -- Sản phẩm 19

    UNION ALL SELECT
        19,
        'ultrabook',
        'dell',
        'Dell Latitude 3540',
        'i5-1335U | RAM 8GB | SSD 256GB | Iris Xe | 15.6" | 1.81kg',
        15990000.00,
        20290000.00,
        'Giảm 21%',
        16,
        20,
        '/anhlaptop/laptop19.png'

    -- Sản phẩm 20

    UNION ALL SELECT
        20,
        'ultrabook',
        'lenovo',
        'Lenovo ThinkPad E14',
        'i5-1335U | RAM 16GB | SSD 512GB | Iris Xe | 14" | 1.41kg',
        19290000.00,
        23290000.00,
        'Giảm 17%',
        10,
        20,
        '/anhlaptop/laptop20.png'

    -- Sản phẩm 21

    UNION ALL SELECT
        21,
        'cu',
        'apple',
        'MacBook Pro 14 M3',
        'Apple M3 | RAM 16GB | SSD 512GB | Apple GPU | 14.2" | 1.55kg',
        39990000.00,
        NULL,
        NULL,
        5,
        10,
        '/anhlaptop/laptop1.png'

    -- Sản phẩm 22

    UNION ALL SELECT
        22,
        'cu',
        'dell',
        'Dell XPS 13 9340',
        'Ultra 7 | RAM 16GB | SSD 512GB | Intel Arc | 13.4" | 1.19kg',
        32990000.00,
        NULL,
        NULL,
        3,
        10,
        '/anhlaptop/laptop2.png'

    -- Sản phẩm 23

    UNION ALL SELECT
        23,
        'gaming',
        'asus',
        'Asus ROG Zephyrus G14',
        'Ryzen 9 | RAM 32GB | SSD 1TB | RTX 4060 | 14" | 1.5kg',
        45990000.00,
        NULL,
        NULL,
        8,
        10,
        '/anhlaptop/laptop3.png'

    -- Sản phẩm 24

    UNION ALL SELECT
        24,
        'gaming',
        'hp',
        'HP Creator Z16',
        'i7-13700H | RAM 16GB | SSD 512GB | RTX 4050 | 16" | 2.2kg',
        28500000.00,
        NULL,
        NULL,
        4,
        10,
        '/anhlaptop/laptop4.png'

    -- Sản phẩm 25

    UNION ALL SELECT
        25,
        'cu',
        'lenovo',
        'ThinkPad X1 Carbon Gen 11',
        'i7-1355U | RAM 16GB | SSD 512GB | Iris Xe | 14" | 1.12kg',
        35200000.00,
        NULL,
        NULL,
        6,
        10,
        '/anhlaptop/laptop5.png'

    -- Sản phẩm 26

    UNION ALL SELECT
        26,
        'phukien',
        'phukien',
        'Bàn phím cơ Gaming RGB',
        'Mechanical Switch | RGB Led | Type-C | Anti-Ghosting | Layout 87 phím | 850g',
        890000.00,
        1190000.00,
        'Giảm 20%',
        25,
        30,
        '/anhlaptop/banphim.png'

    -- Sản phẩm 27

    UNION ALL SELECT
        27,
        'phukien',
        'phukien',
        'Chuột không dây Logitech Silent',
        'Optical Sensor | Pin 12 tháng | Wireless 2.4GHz | 1000 DPI | Công thái học | 90g',
        350000.00,
        500000.00,
        'Giảm 30%',
        40,
        40,
        '/anhlaptop/chuot.png'

    -- Sản phẩm 28

    UNION ALL SELECT
        28,
        'phukien',
        'phukien',
        'Tai nghe Over-Ear',
        'Driver 50mm | Mic khử tiếng ồn | Jack 3.5mm + USB | Âm thanh vòm 7.1 | 320g',
        650000.00,
        760000.00,
        'Giảm 15%',
        18,
        25,
        '/anhlaptop/tainghe.png'

) v

JOIN categories c
    ON c.name = v.cat

WHERE NOT EXISTS (
    SELECT 1
    FROM products p
    WHERE p.id = v.id
       OR p.name = v.name
);


-- ==========================================
-- 8. ĐỒNG BỘ DỮ LIỆU SẢN PHẨM CŨ
-- ==========================================

UPDATE products
SET
    image = '/anhlaptop/laptop1.png',

    brand = COALESCE(
        brand,
        'lenovo'
    ),

    old_price = COALESCE(
        old_price,
        18000000.00
    ),

    discount = COALESCE(
        discount,
        'Giảm 17%'
    ),

    sold = IF(
        sold = 0,
        5,
        sold
    )

WHERE id > 0
  AND name = 'Laptop Lenovo IdeaPad 5';


UPDATE products
SET
    image = '/anhlaptop/chuot.png',

    brand = COALESCE(
        brand,
        'phukien'
    ),

    old_price = COALESCE(
        old_price,
        450000.00
    ),

    discount = COALESCE(
        discount,
        'Giảm 22%'
    ),

    sold = IF(
        sold = 0,
        12,
        sold
    )

WHERE id > 0
  AND name = 'Chuột Logitech G102';


-- Đồng bộ đường dẫn ảnh

UPDATE products
SET image = CONCAT('/', image)

WHERE id > 0
  AND image IS NOT NULL
  AND image != ''
  AND image NOT LIKE '/%'
  AND image NOT LIKE 'http%';


-- ==========================================
-- 9. KIỂM TRA CẤU TRÚC DATABASE
-- ==========================================

SHOW TABLES;

DESCRIBE users;

DESCRIBE categories;

DESCRIBE products;

DESCRIBE orders;

DESCRIBE order_items;

DESCRIBE pending_registrations;


-- ==========================================
-- 10. KIỂM TRA DANH SÁCH NGƯỜI DÙNG
-- KHÔNG HIỂN THỊ MẬT KHẨU ĐÃ BĂM
-- ==========================================

SELECT
    id,
    full_name,
    email,
    phone,
    role,
    email_verified_at,

    CASE
        WHEN email_verified_at IS NOT NULL
        THEN 'Đã xác thực'

        ELSE 'Chưa xác thực'

    END AS verification_status,

    created_at

FROM users

ORDER BY id DESC;


-- ==========================================
-- 11. KIỂM TRA DANH MỤC
-- ==========================================

SELECT * FROM categories;


-- ==========================================
-- 12. KIỂM TRA SẢN PHẨM
-- ==========================================

SELECT
    id,
    category_id,
    brand,
    name,
    price,
    old_price,
    discount,
    sold,
    stock,
    image

FROM products

ORDER BY id ASC;


-- ==========================================
-- 13. KIỂM TRA ĐƠN HÀNG
-- ==========================================

SELECT *

FROM orders

ORDER BY id DESC;


-- ==========================================
-- 14. KIỂM TRA CHI TIẾT ĐƠN HÀNG
-- ==========================================

SELECT *

FROM order_items

ORDER BY id DESC;


-- Kiểm tra chi tiết và thành tiền sản phẩm

SELECT
    o.id AS order_id,

    o.receiver_name,

    oi.product_name,

    oi.quantity,

    oi.unit_price,

    oi.quantity * oi.unit_price AS thanh_tien,

    o.total_amount,

    o.status,

    o.created_at

FROM orders o

JOIN order_items oi
    ON o.id = oi.order_id

ORDER BY o.id DESC;


-- ==========================================
-- 15. KIỂM TRA ĐĂNG KÝ CHỜ XÁC THỰC
-- ==========================================

SELECT
    email,

    full_name,

    phone,

    otp_expires_at,

    otp_attempts,

    last_sent_at,

    created_at,

    CASE

        WHEN otp_expires_at <= NOW()
        THEN 'OTP đã hết hạn'

        WHEN otp_attempts >= 5
        THEN 'Đã vượt số lần nhập sai'

        ELSE 'Đang chờ xác thực'

    END AS verification_status

FROM pending_registrations

ORDER BY created_at DESC;


-- ==========================================
-- 16. THỐNG KÊ TÀI KHOẢN
-- ==========================================

-- Tổng số tài khoản chính thức

SELECT COUNT(*) AS total_users

FROM users;


-- Số tài khoản đã xác thực email

SELECT COUNT(*) AS verified_users

FROM users

WHERE email_verified_at IS NOT NULL;


-- Số tài khoản chưa xác thực email

SELECT COUNT(*) AS unverified_users

FROM users

WHERE email_verified_at IS NULL;


-- Số đăng ký đang chờ xác thực

SELECT COUNT(*) AS pending_users

FROM pending_registrations

WHERE otp_expires_at > NOW()
  AND otp_attempts < 5;


-- ==========================================
-- 17. THỐNG KÊ WEBSITE
-- ==========================================

SELECT COUNT(*) AS total_products
FROM products;

SELECT COUNT(*) AS total_categories
FROM categories;

SELECT COUNT(*) AS total_orders
FROM orders;

SELECT COUNT(*) AS total_order_items
FROM order_items;


-- Tổng doanh thu từ đơn hàng hoàn thành

SELECT
    COALESCE(
        SUM(total_amount),
        0
    ) AS total_revenue

FROM orders

WHERE status = 'completed';


-- ==========================================
-- 18. KIỂM TRA TÀI KHOẢN ADMIN
-- ==========================================

SELECT
    id,
    full_name,
    email,
    role

FROM users

WHERE role = 'admin';


-- Cấp quyền Admin thủ công khi cần.
-- Thay email bên dưới bằng email tài khoản
-- mà bạn đã xác nhận thuộc về quản trị viên.
-- Bỏ dấu chú thích để thực hiện.

-- UPDATE users
-- SET role = 'admin'
-- WHERE email = 'email_admin_cua_ban';


-- ==========================================
-- 19. DỌN DỮ LIỆU OTP ĐÃ HẾT HẠN
-- ==========================================

-- Kiểm tra trước khi xóa

SELECT
    email,
    otp_expires_at,
    otp_attempts

FROM pending_registrations

WHERE otp_expires_at <
    DATE_SUB(NOW(), INTERVAL 1 DAY);


-- Chỉ bỏ chú thích và chạy khi muốn
-- dọn dữ liệu đăng ký đã hết hạn hơn 1 ngày.

-- DELETE FROM pending_registrations
-- WHERE otp_expires_at <
--     DATE_SUB(NOW(), INTERVAL 1 DAY);


-- ==========================================
-- 20. KIỂM TRA DATABASE HOÀN TẤT
-- ==========================================

SELECT DATABASE() AS current_database;

SHOW TABLES;

SELECT
    'Hoan tat nang cap database 307C7'
    AS message;