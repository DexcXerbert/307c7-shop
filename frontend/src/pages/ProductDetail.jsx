import {ProductExtras} from "../components/ShopFeatures";
import {useEffect,useState} from "react";
import {getProductById} from "../services/api";
import { Link, useNavigate, useParams } from "react-router";
import { useCart } from "../context/CartContext";
import "../styles/ProductDetail.css";

function formatPrice(price) {
  return (Number(price) || 0).toLocaleString("vi-VN") + "đ";
}

function parseSpecs(product) {
  const base =
    product?.specs && typeof product.specs === "object"
      ? { ...product.specs }
      : {};

  if (typeof product?.description === "string" && product.description.trim()) {
    const parts = product.description
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);

    if (!base.cpu && parts[0]) base.cpu = parts[0];
    if (!base.ram && parts[1]) base.ram = parts[1].replace(/^RAM\s+/i, "");
    if (!base.storage && parts[2]) base.storage = parts[2].replace(/^SSD\s+/i, "");
    if (!base.gpu && parts[3]) base.gpu = parts[3];
    if (!base.screen && parts[4]) base.screen = parts[4];
    if (!base.weight && parts[5]) base.weight = parts[5];
  }

  return {
    cpu: base.cpu || "Đang cập nhật",
    ram: base.ram || "Đang cập nhật",
    storage: base.storage || "Đang cập nhật",
    gpu: base.gpu || "Đang cập nhật",
    screen: base.screen || "Đang cập nhật",
    weight: base.weight || "Đang cập nhật",
  };
}

function ProductDetail() {
  const { addToCart } = useCart();
  const { id } = useParams();
  const navigate = useNavigate();

  const [product,setProduct]=useState(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  useEffect(()=>{let active=true;setProduct(null);setLoading(true);setError('');getProductById(id).then(d=>{if(active)setProduct(d?.data||d?.product||null);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[id]);
  if(loading)return <div className="container py-5">Đang tải sản phẩm...</div>;
  if(error)return <div className="container py-5 alert alert-warning">{error}</div>;

  if (!product) {
    return (
      <div className="container py-5 text-center">
        <h3>Không tìm thấy sản phẩm</h3>
        <Link to="/san-pham" className="btn btn-danger mt-2">
          Quay lại sản phẩm
        </Link>
      </div>
    );
  }

  const rawImage = product.image || product.img || "";
  const imageSrc = rawImage
    ? rawImage.startsWith("/") || rawImage.startsWith("http")
      ? rawImage
      : `/${rawImage}`
    : "/anhlaptop/laptop1.png";

  const oldPriceValue = product.oldPrice ?? product.old_price;
  const specs = parseSpecs(product);

  function handleAddAndGoToCart() {
    addToCart(product);
    navigate("/gio-hang");
  }

  return (
    <div className="container py-4 py-md-5 product-detail-page">
      {/* KHUNG QUAY LẠI CÓ TUẦN LỘC GIÁNG SINH */}
      <div className="reindeer-back-banner mb-4">
        <Link to="/san-pham" className="reindeer-back-link">
          <span className="reindeer-back-arrow" aria-hidden="true">
            ←
          </span>
          <span>Quay lại sản phẩm</span>
        </Link>

        <div className="reindeer-badge-frame" aria-hidden="true">
          <span className="reindeer-sparkle">✦</span>
          <span className="reindeer-mascot">🦌</span>
          <span className="reindeer-label">Quà Giáng Sinh 307C7</span>
        </div>
      </div>

      <div className="row g-5 mt-1">
        {/* HÌNH ẢNH */}
        <div className="col-md-5">
          <div className="detail-image-card">
            <img
              src={imageSrc}
              alt={product.name}
              className="img-fluid rounded w-100"
            />
          </div>
        </div>

        {/* THÔNG TIN */}
        <div className="col-md-7">
          {product.brand && (
            <span className="text-danger fw-bold">
              {String(product.brand).toUpperCase()}
            </span>
          )}

          <h2 className="fw-bold mt-2">{product.name}</h2>

          <h3 className="text-danger fw-bold mt-3">
            {formatPrice(product.price)}
          </h3>

          {oldPriceValue && (
            <del className="text-muted">
              {formatPrice(oldPriceValue)}
            </del>
          )}

          <hr />

          <h5 className="fw-bold">Thông số kỹ thuật</h5>

          <table className="table table-bordered">
            <tbody>
              <tr>
                <th>CPU / Cảm biến</th>
                <td>{specs.cpu}</td>
              </tr>
              <tr>
                <th>RAM / Kết nối</th>
                <td>{specs.ram}</td>
              </tr>
              <tr>
                <th>Ổ cứng / Tính năng</th>
                <td>{specs.storage}</td>
              </tr>
              <tr>
                <th>Card đồ họa</th>
                <td>{specs.gpu}</td>
              </tr>
              <tr>
                <th>Màn hình</th>
                <td>{specs.screen}</td>
              </tr>
              <tr>
                <th>Khối lượng</th>
                <td>{specs.weight}</td>
              </tr>
            </tbody>
          </table>

          <button
            type="button"
            className="btn btn-danger px-4 py-2 fw-semibold"
            onClick={handleAddAndGoToCart}
            disabled={Number(product.stock)<=0}
          >
            <i className="bi bi-cart-plus me-2" />
            {Number(product.stock)<=0?"Hết hàng":"Thêm vào giỏ hàng"}
          </button>
          <p className="mt-2 text-muted">Còn {product.stock} sản phẩm trong kho</p>
        </div>
      </div>
      <ProductExtras id={id}/>
    </div>
  );
}

export default ProductDetail;