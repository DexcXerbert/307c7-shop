import {NotificationLink} from "./ShopFeatures";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import "../styles/Header.css";
import { useCart } from "../context/CartContext"; // Lấy hook giỏ hàng để đọc số lượng sản phẩm
import { useAuth } from "../context/AuthContext";

function getDisplayName(user) {
  if (!user) return "Đăng nhập";
  const fullName = String(
    user.fullName || user.full_name || user.name || ""
  ).trim();
  if (fullName) return fullName;
  if (user.email) return user.email.split("@")[0];
  return "Tài khoản";
}

function isAdminUser(user) {
  if (!user) return false;
  const role = String(user.role || user.vai_tro || "").toLowerCase();
  return role === "admin" || user.is_admin === true || user.isAdmin === true;
}

function Header() {
  const [keyword, setKeyword] = useState("");
  const navigate = useNavigate();

  // Lấy tổng số lượng sản phẩm trong giỏ hàng từ CartContext
  const { cartCount } = useCart();

  // Lấy thông tin đăng nhập từ AuthContext
  const { user, token, logout } = useAuth();
  const isLoggedIn = Boolean(token && user);

  function handleSearch(event) {
    event.preventDefault();
    const value = keyword.trim();
    navigate(value ? `/san-pham?search=${encodeURIComponent(value)}` : "/san-pham");
  }

  function handleLogout() {
    logout();
    navigate("/", { replace: true });
  }

  return (
    <>
      <header className="ts-header">
        <div className="container ts-header__inner">
          <Link to="/" className="ts-header__brand" aria-label="307C7 - Trang chủ">
            <span className="ts-header__brand-icon"><i className="bi bi-laptop-fill" /></span>
            <span>307C7</span>
          </Link>

          <form className="ts-header__search" onSubmit={handleSearch} role="search">
            <input
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="Tìm laptop, phụ kiện..."
              aria-label="Tìm kiếm sản phẩm"
            />
            <button type="submit" aria-label="Tìm kiếm">
              <i className="bi bi-search" />
            </button>
          </form>

          <nav className="ts-header__actions" aria-label="Điều hướng chính">
            <Link to="/san-pham"><i className="bi bi-grid me-1" />Sản phẩm</Link>

            {/* Link giỏ hàng có gắn badge hiển thị số lượng khi cartCount > 0 */}
            <Link to="/gio-hang" className="cart-link">
              <i className="bi bi-cart3" />
              Giỏ hàng
              {cartCount > 0 && (
                <span className="cart-count">
                  {cartCount}
                </span>
              )}
            </Link>

            <Link to="/gio-hang?tab=orders" title="Đơn mua"><i className="bi bi-bag-check me-1"/>Đơn mua</Link>

            {isLoggedIn ? (
              <>
                {isAdminUser(user) && (
                  <Link to="/admin" title="Trang quản trị">
                    <i className="bi bi-shield-lock me-1" />Admin
                  </Link>
                )}

                <Link to="/tai-khoan"
                  className="ts-header__user-name"
                  title={user.email || getDisplayName(user)}
                >
                  <i className="bi bi-person-check me-1" />
                  {getDisplayName(user)}
                </Link>
                <NotificationLink/>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="ts-header__logout-btn"
                  title="Đăng xuất"
                >
                  <i className="bi bi-box-arrow-right me-1" />
                  Đăng xuất
                </button>
              </>
            ) : (
              <Link to="/dang-nhap"><i className="bi bi-person me-1" />Đăng nhập</Link>
            )}
          </nav>
        </div>
      </header>

      <nav className="ts-category-nav" aria-label="Danh mục nhanh">
        <div className="container ts-category-nav__inner">
          <Link to="/san-pham?cat=sale"><i className="bi bi-lightning-charge-fill" /> Flash Sale</Link>
          <Link to="/san-pham?cat=ultrabook">Laptop văn phòng</Link>
          <Link to="/san-pham?cat=gaming">Laptop Gaming</Link>
          <Link to="/san-pham?cat=cu">Laptop cũ</Link>
          <Link to="/san-pham?cat=phukien">Phụ kiện</Link>
        </div>
      </nav>
    </>
  );
}

export default Header;