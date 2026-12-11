-- Khởi tạo database MỚI. Với Railway đang chạy, dùng backend/migrations/005_upgrade_all.sql.
CREATE DATABASE IF NOT EXISTS db_307c7 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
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

-- Chạy trên đúng schema DB_NAME hiện tại. Sao lưu trước. Không DROP/TRUNCATE.
SET @schema_name = DATABASE();
SET @sql = IF(EXISTS(SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='users' AND COLUMN_NAME='session_version'), 'SELECT 1', 'ALTER TABLE users ADD COLUMN session_version INT NOT NULL DEFAULT 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @sql = IF(EXISTS(SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='orders' AND COLUMN_NAME='stock_reserved'), 'SELECT 1', 'ALTER TABLE orders ADD COLUMN stock_reserved TINYINT(1) NOT NULL DEFAULT 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @sql = IF(EXISTS(SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='orders' AND COLUMN_NAME='subtotal'), 'SELECT 1', 'ALTER TABLE orders ADD COLUMN subtotal DECIMAL(12,2) DEFAULT NULL');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @sql = IF(EXISTS(SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='orders' AND COLUMN_NAME='discount_amount'), 'SELECT 1', 'ALTER TABLE orders ADD COLUMN discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @sql = IF(EXISTS(SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='orders' AND COLUMN_NAME='voucher_code'), 'SELECT 1', 'ALTER TABLE orders ADD COLUMN voucher_code VARCHAR(32) DEFAULT NULL');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @sql = IF(EXISTS(SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='orders' AND COLUMN_NAME='payment_method'), 'SELECT 1', 'ALTER TABLE orders ADD COLUMN payment_method ENUM(''COD'',''QR_DEMO'') NOT NULL DEFAULT ''COD''');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @sql = IF(EXISTS(SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='orders' AND COLUMN_NAME='payment_status'), 'SELECT 1', 'ALTER TABLE orders ADD COLUMN payment_status ENUM(''unpaid'',''paid_demo'',''refunded_demo'') NOT NULL DEFAULT ''unpaid''');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @sql = IF(EXISTS(SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=@schema_name AND TABLE_NAME='order_items' AND COLUMN_NAME='product_code'), 'SELECT 1', 'ALTER TABLE order_items ADD COLUMN product_code VARCHAR(32) DEFAULT NULL');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
CREATE TABLE IF NOT EXISTS questions (
 id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NULL, author VARCHAR(100) NOT NULL, question VARCHAR(1000) NOT NULL, answer VARCHAR(2000) NULL, answered_at DATETIME NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS addresses (
 id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, receiver_name VARCHAR(100) NOT NULL, phone VARCHAR(15) NOT NULL, address VARCHAR(1000) NOT NULL, label VARCHAR(60) NOT NULL DEFAULT 'Nhà',
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS favorites (
 user_id INT NOT NULL, product_id INT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,product_id), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS reviews (
 id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, product_id INT NOT NULL, rating TINYINT UNSIGNED NOT NULL, comment VARCHAR(1000) NOT NULL DEFAULT '', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_review(user_id,product_id), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE, CHECK(rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS vouchers (
 code VARCHAR(32) PRIMARY KEY, kind ENUM('fixed','percent') NOT NULL, value DECIMAL(12,2) NOT NULL, min_order DECIMAL(12,2) NOT NULL DEFAULT 0, max_discount DECIMAL(12,2) DEFAULT NULL, max_uses INT NOT NULL DEFAULT 100, used_count INT NOT NULL DEFAULT 0, active TINYINT(1) NOT NULL DEFAULT 1, expires_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS notifications (
 id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, order_id INT NULL, message VARCHAR(255) NOT NULL, read_at DATETIME NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(user_id,id), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS return_requests (
 id INT AUTO_INCREMENT PRIMARY KEY, order_id INT NOT NULL UNIQUE, user_id INT NOT NULL, reason VARCHAR(1000) NOT NULL, status ENUM('pending','approved','rejected','received') NOT NULL DEFAULT 'pending', admin_note VARCHAR(1000) NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS password_resets (
 user_id INT PRIMARY KEY, otp_hash CHAR(64) NOT NULL, expires_at DATETIME NOT NULL, attempts INT NOT NULL DEFAULT 0, last_sent_at DATETIME NOT NULL, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS product_images (
    id CHAR(64)
        CHARACTER SET ascii
        COLLATE ascii_bin
        PRIMARY KEY,

    mime_type VARCHAR(32) NOT NULL,

    image_data MEDIUMBLOB NOT NULL,

    created_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP

) ENGINE=InnoDB;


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

INSERT IGNORE INTO vouchers(code,kind,value,min_order,max_discount,max_uses) VALUES ('SINHVIEN10','percent',10,1000000,200000,100),('307C750K','fixed',50000,500000,NULL,100);

-- Kết quả kiểm tra: missing_columns = 0; expected_tables = 15.
SELECT DATABASE() AS current_database;
SELECT COUNT(*) AS expected_tables FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('users','pending_registrations','categories','products','orders','order_items','questions','addresses','favorites','reviews','vouchers','notifications','return_requests','password_resets','product_images');
SELECT COUNT(*) AS missing_columns FROM (
SELECT 'users' AS table_name, 'id' AS column_name
UNION ALL SELECT 'users' AS table_name, 'full_name' AS column_name
UNION ALL SELECT 'users' AS table_name, 'email' AS column_name
UNION ALL SELECT 'users' AS table_name, 'phone' AS column_name
UNION ALL SELECT 'users' AS table_name, 'password_hash' AS column_name
UNION ALL SELECT 'users' AS table_name, 'email_verified_at' AS column_name
UNION ALL SELECT 'users' AS table_name, 'role' AS column_name
UNION ALL SELECT 'users' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'users' AS table_name, 'session_version' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'email' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'full_name' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'phone' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'password_hash' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'registration_hash' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'otp_hash' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'otp_expires_at' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'otp_attempts' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'last_sent_at' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'categories' AS table_name, 'id' AS column_name
UNION ALL SELECT 'categories' AS table_name, 'name' AS column_name
UNION ALL SELECT 'categories' AS table_name, 'description' AS column_name
UNION ALL SELECT 'products' AS table_name, 'id' AS column_name
UNION ALL SELECT 'products' AS table_name, 'category_id' AS column_name
UNION ALL SELECT 'products' AS table_name, 'brand' AS column_name
UNION ALL SELECT 'products' AS table_name, 'name' AS column_name
UNION ALL SELECT 'products' AS table_name, 'description' AS column_name
UNION ALL SELECT 'products' AS table_name, 'price' AS column_name
UNION ALL SELECT 'products' AS table_name, 'old_price' AS column_name
UNION ALL SELECT 'products' AS table_name, 'discount' AS column_name
UNION ALL SELECT 'products' AS table_name, 'sold' AS column_name
UNION ALL SELECT 'products' AS table_name, 'stock' AS column_name
UNION ALL SELECT 'products' AS table_name, 'image' AS column_name
UNION ALL SELECT 'products' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'id' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'receiver_name' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'phone' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'address' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'total_amount' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'status' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'stock_reserved' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'subtotal' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'discount_amount' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'voucher_code' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'payment_method' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'payment_status' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'id' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'order_id' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'product_id' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'product_name' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'quantity' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'unit_price' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'product_code' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'id' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'author' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'question' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'answer' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'answered_at' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'addresses' AS table_name, 'id' AS column_name
UNION ALL SELECT 'addresses' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'addresses' AS table_name, 'receiver_name' AS column_name
UNION ALL SELECT 'addresses' AS table_name, 'phone' AS column_name
UNION ALL SELECT 'addresses' AS table_name, 'address' AS column_name
UNION ALL SELECT 'addresses' AS table_name, 'label' AS column_name
UNION ALL SELECT 'favorites' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'favorites' AS table_name, 'product_id' AS column_name
UNION ALL SELECT 'favorites' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'reviews' AS table_name, 'id' AS column_name
UNION ALL SELECT 'reviews' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'reviews' AS table_name, 'product_id' AS column_name
UNION ALL SELECT 'reviews' AS table_name, 'rating' AS column_name
UNION ALL SELECT 'reviews' AS table_name, 'comment' AS column_name
UNION ALL SELECT 'reviews' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'code' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'kind' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'value' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'min_order' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'max_discount' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'max_uses' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'used_count' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'active' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'expires_at' AS column_name
UNION ALL SELECT 'notifications' AS table_name, 'id' AS column_name
UNION ALL SELECT 'notifications' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'notifications' AS table_name, 'order_id' AS column_name
UNION ALL SELECT 'notifications' AS table_name, 'message' AS column_name
UNION ALL SELECT 'notifications' AS table_name, 'read_at' AS column_name
UNION ALL SELECT 'notifications' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'id' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'order_id' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'reason' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'status' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'admin_note' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'updated_at' AS column_name
UNION ALL SELECT 'password_resets' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'password_resets' AS table_name, 'otp_hash' AS column_name
UNION ALL SELECT 'password_resets' AS table_name, 'expires_at' AS column_name
UNION ALL SELECT 'password_resets' AS table_name, 'attempts' AS column_name
UNION ALL SELECT 'password_resets' AS table_name, 'last_sent_at' AS column_name
UNION ALL SELECT 'product_images' AS table_name, 'id' AS column_name
UNION ALL SELECT 'product_images' AS table_name, 'mime_type' AS column_name
UNION ALL SELECT 'product_images' AS table_name, 'image_data' AS column_name
UNION ALL SELECT 'product_images' AS table_name, 'created_at' AS column_name
) AS required_columns LEFT JOIN INFORMATION_SCHEMA.COLUMNS actual ON actual.TABLE_SCHEMA=DATABASE() AND actual.TABLE_NAME=required_columns.table_name AND actual.COLUMN_NAME=required_columns.column_name WHERE actual.COLUMN_NAME IS NULL;
SELECT required_columns.table_name, required_columns.column_name FROM (
SELECT 'users' AS table_name, 'id' AS column_name
UNION ALL SELECT 'users' AS table_name, 'full_name' AS column_name
UNION ALL SELECT 'users' AS table_name, 'email' AS column_name
UNION ALL SELECT 'users' AS table_name, 'phone' AS column_name
UNION ALL SELECT 'users' AS table_name, 'password_hash' AS column_name
UNION ALL SELECT 'users' AS table_name, 'email_verified_at' AS column_name
UNION ALL SELECT 'users' AS table_name, 'role' AS column_name
UNION ALL SELECT 'users' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'users' AS table_name, 'session_version' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'email' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'full_name' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'phone' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'password_hash' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'registration_hash' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'otp_hash' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'otp_expires_at' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'otp_attempts' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'last_sent_at' AS column_name
UNION ALL SELECT 'pending_registrations' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'categories' AS table_name, 'id' AS column_name
UNION ALL SELECT 'categories' AS table_name, 'name' AS column_name
UNION ALL SELECT 'categories' AS table_name, 'description' AS column_name
UNION ALL SELECT 'products' AS table_name, 'id' AS column_name
UNION ALL SELECT 'products' AS table_name, 'category_id' AS column_name
UNION ALL SELECT 'products' AS table_name, 'brand' AS column_name
UNION ALL SELECT 'products' AS table_name, 'name' AS column_name
UNION ALL SELECT 'products' AS table_name, 'description' AS column_name
UNION ALL SELECT 'products' AS table_name, 'price' AS column_name
UNION ALL SELECT 'products' AS table_name, 'old_price' AS column_name
UNION ALL SELECT 'products' AS table_name, 'discount' AS column_name
UNION ALL SELECT 'products' AS table_name, 'sold' AS column_name
UNION ALL SELECT 'products' AS table_name, 'stock' AS column_name
UNION ALL SELECT 'products' AS table_name, 'image' AS column_name
UNION ALL SELECT 'products' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'id' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'receiver_name' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'phone' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'address' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'total_amount' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'status' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'stock_reserved' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'subtotal' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'discount_amount' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'voucher_code' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'payment_method' AS column_name
UNION ALL SELECT 'orders' AS table_name, 'payment_status' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'id' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'order_id' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'product_id' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'product_name' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'quantity' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'unit_price' AS column_name
UNION ALL SELECT 'order_items' AS table_name, 'product_code' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'id' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'author' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'question' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'answer' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'answered_at' AS column_name
UNION ALL SELECT 'questions' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'addresses' AS table_name, 'id' AS column_name
UNION ALL SELECT 'addresses' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'addresses' AS table_name, 'receiver_name' AS column_name
UNION ALL SELECT 'addresses' AS table_name, 'phone' AS column_name
UNION ALL SELECT 'addresses' AS table_name, 'address' AS column_name
UNION ALL SELECT 'addresses' AS table_name, 'label' AS column_name
UNION ALL SELECT 'favorites' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'favorites' AS table_name, 'product_id' AS column_name
UNION ALL SELECT 'favorites' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'reviews' AS table_name, 'id' AS column_name
UNION ALL SELECT 'reviews' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'reviews' AS table_name, 'product_id' AS column_name
UNION ALL SELECT 'reviews' AS table_name, 'rating' AS column_name
UNION ALL SELECT 'reviews' AS table_name, 'comment' AS column_name
UNION ALL SELECT 'reviews' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'code' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'kind' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'value' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'min_order' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'max_discount' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'max_uses' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'used_count' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'active' AS column_name
UNION ALL SELECT 'vouchers' AS table_name, 'expires_at' AS column_name
UNION ALL SELECT 'notifications' AS table_name, 'id' AS column_name
UNION ALL SELECT 'notifications' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'notifications' AS table_name, 'order_id' AS column_name
UNION ALL SELECT 'notifications' AS table_name, 'message' AS column_name
UNION ALL SELECT 'notifications' AS table_name, 'read_at' AS column_name
UNION ALL SELECT 'notifications' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'id' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'order_id' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'reason' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'status' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'admin_note' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'created_at' AS column_name
UNION ALL SELECT 'return_requests' AS table_name, 'updated_at' AS column_name
UNION ALL SELECT 'password_resets' AS table_name, 'user_id' AS column_name
UNION ALL SELECT 'password_resets' AS table_name, 'otp_hash' AS column_name
UNION ALL SELECT 'password_resets' AS table_name, 'expires_at' AS column_name
UNION ALL SELECT 'password_resets' AS table_name, 'attempts' AS column_name
UNION ALL SELECT 'password_resets' AS table_name, 'last_sent_at' AS column_name
UNION ALL SELECT 'product_images' AS table_name, 'id' AS column_name
UNION ALL SELECT 'product_images' AS table_name, 'mime_type' AS column_name
UNION ALL SELECT 'product_images' AS table_name, 'image_data' AS column_name
UNION ALL SELECT 'product_images' AS table_name, 'created_at' AS column_name
) AS required_columns LEFT JOIN INFORMATION_SCHEMA.COLUMNS actual ON actual.TABLE_SCHEMA=DATABASE() AND actual.TABLE_NAME=required_columns.table_name AND actual.COLUMN_NAME=required_columns.column_name WHERE actual.COLUMN_NAME IS NULL;
SELECT TABLE_NAME, ENGINE FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('users','pending_registrations','categories','products','orders','order_items','questions','addresses','favorites','reviews','vouchers','notifications','return_requests','password_resets','product_images') AND ENGINE <> 'InnoDB';
SELECT INDEX_NAME,NON_UNIQUE,COLUMN_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME='email';
