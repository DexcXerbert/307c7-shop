const RAW_API_URL = import.meta.env.VITE_API_URL || "/api";
const API_URL = RAW_API_URL.replace(/\/+$/, "");


// ==========================================
// 1. HÀM GỬI YÊU CẦU ĐẾN BACKEND
// ==========================================

async function request(endpoint, options = {}) {

    const normalizedEndpoint = endpoint.startsWith("/")
        ? endpoint
        : `/${endpoint}`;

    const url = `${API_URL}${normalizedEndpoint}`;

    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {}),
    };

    // Không gửi Authorization nếu token không hợp lệ
    if (
        headers.Authorization === "Bearer undefined" ||
        headers.Authorization === "Bearer null" ||
        headers.Authorization === "Bearer "
    ) {
        delete headers.Authorization;
    }

    let response;

    // Gửi yêu cầu đến Backend
    try {

        response = await fetch(url, {
            ...options,
            headers,
        });

    } catch (error) {

        console.error("Lỗi kết nối API:", error);

        throw new Error(
            "Không thể kết nối với máy chủ. Vui lòng kiểm tra kết nối mạng."
        );
    }

    const rawText = await response.text();

    let data = null;

    // Kiểm tra dữ liệu Backend trả về
    if (rawText) {

        try {

            data = JSON.parse(rawText);

        } catch {

            const trimmed =
                rawText.trim().toLowerCase();

            if (
                trimmed.startsWith("<!doctype") ||
                trimmed.startsWith("<html")
            ) {

                throw new Error(
                    `Endpoint ${url} trả về HTML thay vì JSON (HTTP ${response.status}). Hãy kiểm tra route Backend hoặc cấu hình proxy / VITE_API_URL.`
                );
            }

            throw new Error(
                `Phản hồi từ ${url} không phải JSON hợp lệ (HTTP ${response.status}).`
            );
        }
    }

    // Kiểm tra trạng thái phản hồi HTTP
    if (!response.ok) {

        const error = new Error(
            data?.message ||
            data?.error ||
            `Có lỗi xảy ra (HTTP ${response.status})`
        );

        error.status = response.status;

        error.data = data;

        throw error;
    }

    return data;
}


// ==========================================
// 2. API SẢN PHẨM
// ==========================================

// Lấy danh sách sản phẩm
export function getProducts() {

    return request("/products");
}


// Lấy chi tiết sản phẩm theo ID
export function getProductById(id) {

    return request(`/products/${id}`);
}


// ==========================================
// 3. API ĐĂNG KÝ TÀI KHOẢN
// ==========================================

// Đăng ký và yêu cầu Backend gửi OTP
export function registerAPI(userData) {

    return request("/auth/register", {

        method: "POST",

        body: JSON.stringify(userData),
    });
}


// ==========================================
// 4. API XÁC THỰC EMAIL BẰNG OTP
// ==========================================

export function verifyEmailAPI(registrationId, otp) {

    return request("/auth/verify-email", {

        method: "POST",

        body: JSON.stringify({

            registrationId: registrationId,

            otp: String(otp).trim()
        }),
    });
}


// ==========================================
// 5. API GỬI LẠI MÃ OTP
// ==========================================

// Sử dụng lại API đăng ký hiện tại.
// Backend chỉ cho gửi lại sau 60 giây.

export function resendOTPAPI(userData) {

    return request("/auth/register", {

        method: "POST",

        body: JSON.stringify(userData),
    });
}


// ==========================================
// 6. API ĐĂNG NHẬP
// ==========================================

export function loginAPI(email, password) {

    return request("/auth/login", {

        method: "POST",

        body: JSON.stringify({

            email: email.trim().toLowerCase(),

            password: password
        }),
    });
}


// ==========================================
// 7. API TẠO ĐƠN HÀNG
// ==========================================

export async function createOrder(orderData, token) {

    const headers = {
        "Content-Type": "application/json",
    };

    // Kiểm tra token đăng nhập
    if (token) {

        headers.Authorization = `Bearer ${token}`;
    }

    return request("/orders", {

        method: "POST",

        headers,

        body: JSON.stringify(orderData),
    });
}


// ==========================================
// 8. API LẤY ĐƠN HÀNG CỦA NGƯỜI DÙNG
// ==========================================

export async function getMyOrders(token) {

    const headers = {};

    // Gửi JWT để Backend xác thực người dùng
    if (token) {

        headers.Authorization = `Bearer ${token}`;
    }

    return request("/orders/my-orders", {

        method: "GET",

        headers,
    });
}
// Ước tính giao hàng (mô phỏng, không lưu địa chỉ)
export function estimateDeliveryAPI(address, signal) {
    return request('/orders/estimate',{method:'POST',body:JSON.stringify({address}),signal});
}
export function cancelOrderAPI(id,token) {
    return request(`/orders/${encodeURIComponent(id)}/cancel`,{method:'PUT',headers:{Authorization:`Bearer ${token}`}});
}
export function supportChatAPI(message,history,token) {
    return request('/support/chat',{method:'POST',headers:token?{Authorization:`Bearer ${token}`}:{},body:JSON.stringify({message,history})});
}

// API mở rộng của 307C7; giữ chung cấu hình VITE_API_URL.
export function shopAPI(path,token,method='GET',body){return request('/shop'+path,{method,headers:token?{Authorization:`Bearer ${token}`}:{},...(body===undefined?{}:{body:JSON.stringify(body)})});}
export function resetAPI(path,body){return request('/reset'+path,{method:'POST',body:JSON.stringify(body)});}
