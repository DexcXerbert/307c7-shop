const required = {
  "users": [
    "id",
    "full_name",
    "email",
    "phone",
    "password_hash",
    "email_verified_at",
    "role",
    "created_at",
    "session_version"
  ],
  "pending_registrations": [
    "email",
    "full_name",
    "phone",
    "password_hash",
    "registration_hash",
    "otp_hash",
    "otp_expires_at",
    "otp_attempts",
    "last_sent_at",
    "created_at"
  ],
  "categories": [
    "id",
    "name",
    "description"
  ],
  "products": [
    "id",
    "category_id",
    "brand",
    "name",
    "description",
    "price",
    "old_price",
    "discount",
    "sold",
    "stock",
    "image",
    "created_at"
  ],
  "orders": [
    "id",
    "user_id",
    "receiver_name",
    "phone",
    "address",
    "total_amount",
    "status",
    "created_at",
    "stock_reserved",
    "subtotal",
    "discount_amount",
    "voucher_code",
    "payment_method",
    "payment_status"
  ],
  "order_items": [
    "id",
    "order_id",
    "product_id",
    "product_name",
    "quantity",
    "unit_price",
    "product_code"
  ],
  "questions": [
    "id",
    "user_id",
    "author",
    "question",
    "answer",
    "answered_at",
    "created_at"
  ],
  "addresses": [
    "id",
    "user_id",
    "receiver_name",
    "phone",
    "address",
    "label"
  ],
  "favorites": [
    "user_id",
    "product_id",
    "created_at"
  ],
  "reviews": [
    "id",
    "user_id",
    "product_id",
    "rating",
    "comment",
    "created_at"
  ],
  "vouchers": [
    "code",
    "kind",
    "value",
    "min_order",
    "max_discount",
    "max_uses",
    "used_count",
    "active",
    "expires_at"
  ],
  "notifications": [
    "id",
    "user_id",
    "order_id",
    "message",
    "read_at",
    "created_at"
  ],
  "return_requests": [
    "id",
    "order_id",
    "user_id",
    "reason",
    "status",
    "admin_note",
    "created_at",
    "updated_at"
  ],
  "password_resets": [
    "user_id",
    "otp_hash",
    "expires_at",
    "attempts",
    "last_sent_at"
  ],
  "product_images": [
    "id",
    "mime_type",
    "image_data",
    "created_at"
  ]
};
async function checkSchema(db) {
 const [rows] = await db.query("SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE()");
 const present = new Set(rows.map(r=>`${r.table_name}.${r.column_name}`));
 const missing = Object.entries(required).flatMap(([t,cols])=>cols.filter(c=>!present.has(`${t}.${c}`)).map(c=>`${t}.${c}`));
 return {ready:missing.length===0,missing};
}
module.exports={required,checkSchema};
