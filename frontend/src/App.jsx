import {AccountPage,AdminExtras,ForgotPassword} from "./components/ShopFeatures";
import { useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router";
import MainLayout from "./components/MainLayout";
import { useAuth } from "./context/AuthContext";

import Home from "./pages/Home";
import Products from "./pages/Products";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import Login from "./pages/Login";
import Register from "./pages/Register";

import Dashboard from "./admin/Dashboard";
import ProductManagement from "./admin/productManagement";
import OrderManagement from "./admin/OrderManagement";

function isAdminUser(user) {
    if (!user) return false;
    const role = String(user.role || user.vai_tro || "").toLowerCase();
    return role === "admin" || user.is_admin === true || user.isAdmin === true;
}

function AdminRoute({ children }) {
    const { user, token } = useAuth();
    const location = useLocation();

    if (!token || !user) {
        return <Navigate to="/dang-nhap" state={{ from: location.pathname }} replace />;
    }

    if (!isAdminUser(user)) {
        return <Navigate to="/" replace />;
    }

    return children;
}

function App() {
    const { token } = useAuth();
    const { pathname } = useLocation();

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "instant" });
    }, [pathname]);

    return (
        <Routes>
            {/* Layout dành cho khách hàng */}
            <Route element={<MainLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/san-pham" element={<Products />} />
                <Route path="/san-pham/:id" element={<ProductDetail />} />
                <Route path="/gio-hang" element={<Cart />} />
                <Route path="/dat-hang" element={<Checkout key={token || "guest"} />} />
                <Route path="/dang-nhap" element={<Login />} />
                <Route path="/dang-ky" element={<Register />} />
                <Route path="/tai-khoan" element={<AccountPage key={token || "guest"} />} />
                <Route path="/quen-mat-khau" element={<ForgotPassword />} />
                <Route path="/admin/mo-rong" element={<AdminRoute><AdminExtras/></AdminRoute>} />

                {/* Các đường dẫn quản trị Admin (được bảo vệ) */}
                <Route
                    path="/admin"
                    element={
                        <AdminRoute>
                            <Dashboard />
                        </AdminRoute>
                    }
                />
                <Route
                    path="/admin/san-pham"
                    element={
                        <AdminRoute>
                            <ProductManagement />
                        </AdminRoute>
                    }
                />
                <Route
                    path="/admin/don-hang"
                    element={
                        <AdminRoute>
                            <OrderManagement />
                        </AdminRoute>
                    }
                />
            </Route>

            {/* Khi truy cập đường dẫn không tồn tại thì quay về trang chủ */}
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

export default App;