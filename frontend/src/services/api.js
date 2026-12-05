const RAW_API_URL = import.meta.env.VITE_API_URL || "/api";
const API_URL = RAW_API_URL.replace(/\/+$/, "");

// Hàm gửi yêu cầu đến Backend và xử lý phản hồi an toàn
async function request(endpoint, options = {}) {
    const normalizedEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    const url = `${API_URL}${normalizedEndpoint}`;

    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {}),
    };

    // Nếu không có token thì không gửi header Authorization rỗng
    if (headers.Authorization === "Bearer undefined" || headers.Authorization === "Bearer null" || headers.Authorization === "Bearer ") {
        delete headers.Authorization;
    }

    const response = await fetch(url, {
        ...options,
        headers,
    });

    const rawText = await response.text();
    let data = null;

    if (rawText) {
        try {
            data = JSON.parse(rawText);
        } catch {
            const trimmed = rawText.trim().toLowerCase();
            if (trimmed.startsWith("<!doctype") || trimmed.startsWith("<html")) {
                throw new Error(
                    `Endpoint ${url} trả về trang HTML thay vì JSON (HTTP ${response.status}). Hãy kiểm tra route Backend hoặc cấu hình proxy / VITE_API_URL.`
                );
            }
            throw new Error(
                `Phản hồi từ ${url} không phải JSON hợp lệ (HTTP ${response.status}).`
            );
        }
    }

    if (!response.ok) {
        throw new Error(
            data?.message || data?.error || `Có lỗi xảy ra (HTTP ${response.status})`
        );
    }

    return data;
}

// ==================================
// 1. SẢN PHẨM
// ==================================

export function getProducts() {
    return request("/products");
}

export function getProductById(id) {
    return request(`/products/${id}`);
}

// ==================================
// 2. ĐĂNG KÝ
// ==================================

export function registerAPI(userData) {
    return request("/auth/register", {
        method: "POST",
        body: JSON.stringify(userData),
    });
}

// ==================================
// 3. ĐĂNG NHẬP
// ==================================

export function loginAPI(email, password) {
    return request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
    });
}

// ==================================
// 4. ĐƠN HÀNG
// ==================================

// Tạo đơn hàng mới
export async function createOrder(orderData, token) {
    const headers = {
        "Content-Type": "application/json",
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return request("/orders", {
        method: "POST",
        headers,
        body: JSON.stringify(orderData),
    });
}

// Lấy danh sách đơn hàng của người dùng
export async function getMyOrders(token) {
    const headers = {};

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return request("/orders/my-orders", {
        method: "GET",
        headers,
    });
}