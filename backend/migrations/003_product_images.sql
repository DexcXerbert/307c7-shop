-- Chạy trên database đang được website sử dụng (SELECT DATABASE()).
-- Không xóa hoặc sửa dữ liệu sản phẩm cũ.
CREATE TABLE IF NOT EXISTS product_images (
    id CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    mime_type VARCHAR(32) NOT NULL,
    image_data MEDIUMBLOB NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
