import { useState } from "react";
import { Link } from "react-router";
import "../styles/ProductCard.css";
import { useCart } from "../context/CartContext";

function formatPrice(value) {
  const numericPrice = Number(value) || 0;
  return numericPrice.toLocaleString("vi-VN") + "đ";
}

function getBrandLabel(brand) {
  if (!brand) return "";
  if (brand === "phukien") return "PHỤ KIỆN";
  return String(brand).toUpperCase();
}

// Hỗ trợ cả specs dạng object, specs dạng chuỗi, và description từ MySQL
function getShortSpecs(product) {
  if (product?.specs && typeof product.specs === "object") {
    const parts = [];
    if (product.specs.cpu) parts.push(product.specs.cpu);
    if (product.specs.ram) parts.push(`RAM ${product.specs.ram}`);
    if (product.specs.storage) parts.push(`SSD ${product.specs.storage}`);
    if (parts.length > 0) return parts.join(" · ");
  }

  if (typeof product?.specs === "string" && product.specs.trim()) {
    return product.specs.trim();
  }

  if (typeof product?.description === "string" && product.description.trim()) {
    const mainParts = product.description
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);
    if (mainParts.length > 0) return mainParts.join(" · ");
  }

  return "Sản phẩm công nghệ";
}

function ProductCard({ product }) {
  const [imageError, setImageError] = useState(false);
  const { addToCart } = useCart();

  const rawImage = product.image || product.img || "";
  const imagePath = rawImage
    ? rawImage.startsWith("/") || rawImage.startsWith("http")
      ? rawImage
      : `/${rawImage}`
    : "/anhlaptop/laptop1.png";

  const brandLabel = getBrandLabel(product.brand);
  const shortSpecs = getShortSpecs(product);
  const productUrl = `/san-pham/${product.id}`;
  const oldPriceValue = product.oldPrice ?? product.old_price;

  return (
    <article className="ts-product-card">
      <Link
        to={productUrl}
        state={{ product }}
        className="ts-product-card__image-link"
        aria-label={`Xem ${product.name}`}
      >
        <div className="ts-product-card__image-wrap">
          {product.discount && (
            <span className="ts-product-card__badge">{product.discount}</span>
          )}

          {!imageError ? (
            <img
              className="ts-product-card__image"
              src={imagePath}
              alt={product.name}
              loading="lazy"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="ts-product-card__image-fallback">
              <i className="bi bi-image" />
              <span>Chưa có hình ảnh</span>
            </div>
          )}
        </div>
      </Link>

      <div className="ts-product-card__body">
        <div className="ts-product-card__meta">
          {brandLabel && (
            <span className="ts-product-card__brand">{brandLabel}</span>
          )}

          {typeof product.sold === "number" && !Number.isNaN(product.sold) && (
            <span className="ts-product-card__sold">Đã bán {product.sold}</span>
          )}
        </div>

        <Link
          to={productUrl}
          state={{ product }}
          className="ts-product-card__name"
        >
          {product.name}
        </Link>

        <small className={Number(product.stock)<=0?"text-danger":"text-muted"}>{Number(product.stock)<=0?"Hết hàng":`Còn ${product.stock} sản phẩm`}</small>
        <p className="ts-product-card__specs">{shortSpecs}</p>

        <div className="ts-product-card__prices">
          <strong>{formatPrice(product.price)}</strong>
          {oldPriceValue && <del>{formatPrice(oldPriceValue)}</del>}
        </div>

        <Link
          to={productUrl}
          state={{ product }}
          className="ts-product-card__button"
        >
          Xem chi tiết <i className="bi bi-arrow-right" />
        </Link>

        <button
          type="button"
          className="btn btn-danger w-100 mt-2"
          disabled={Number(product.stock)<=0}
          onClick={() => addToCart(product)}
        >
          <i className="bi bi-cart-plus me-2" />
          {Number(product.stock)<=0?"Hết hàng":"Thêm vào giỏ hàng"}
        </button>
      </div>
    </article>
  );
}

export default ProductCard;