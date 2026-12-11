-- Chọn đúng database DB_NAME trong MySQL Workbench TRƯỚC khi chạy.
-- Sao lưu trước. Không DROP, TRUNCATE, UPDATE dữ liệu nghiệp vụ hay nạp lại sản phẩm/voucher.
SELECT DATABASE() AS current_database;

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
