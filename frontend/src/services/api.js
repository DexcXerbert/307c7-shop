// Railway phục vụ React và Express cùng domain. Chỉ dùng URL riêng trong dev.
const RAW_API_URL = import.meta.env.PROD ? "/api" : (import.meta.env.VITE_API_URL || "/api");
const API_URL = RAW_API_URL.trim().replace(/\/+$/, "");

function apiError(message, endpoint, method, status = 0, data = null) {
    const error = new Error(`${message} [${method} /api${endpoint}${status ? ` · HTTP ${status}` : ''}]`);
    error.status = status;
    error.data = data;
    error.endpoint = endpoint;
    return error;
}

async function request(endpoint, options = {}) {
    const normalized = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const method = (options.method || 'GET').toUpperCase();
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (['Bearer undefined', 'Bearer null', 'Bearer '].includes(headers.Authorization)) delete headers.Authorization;
    const controller = new AbortController();
    const external = options.signal;
    const abort = () => controller.abort();
    if (external?.aborted) abort();
    else external?.addEventListener('abort', abort, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 35000);
    try {
        let response, rawText;
        try {
            response = await fetch(`${API_URL}${normalized}`, {
                ...options, headers, signal: controller.signal,
                ...(method === 'GET' ? { cache: 'no-store' } : {})
            });
            rawText = await response.text();
        } catch (cause) {
            if (external?.aborted) throw cause;
            const msg = timedOut ? 'Máy chủ phản hồi quá chậm.' : 'Không thể kết nối API. Kiểm tra Network, URL và Deploy Logs.';
            const error = apiError(msg, normalized, method, response?.status || 0);
            console.warn('307C7 API transport:', method, normalized, cause?.name || 'Error');
            throw error;
        }
        let data = null;
        if (rawText) {
            try { data = JSON.parse(rawText); }
            catch {
                const msg = /^\s*<(?:!doctype|html)/i.test(rawText)
                    ? 'Máy chủ trả HTML thay vì JSON. Kiểm tra deploy hoặc proxy.'
                    : 'Phản hồi API không phải JSON hợp lệ.';
                throw apiError(msg, normalized, method, response.status);
            }
        }
        if (!response.ok) {
            const msg = typeof data?.message === 'string' ? data.message : typeof data?.error === 'string' ? data.error : 'Yêu cầu thất bại.';
            throw apiError(msg, normalized, method, response.status, data);
        }
        if (data === null) throw apiError('API không trả dữ liệu JSON.', normalized, method, response.status);
        return data;
    } finally {
        clearTimeout(timer);
        external?.removeEventListener('abort', abort);
    }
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
export function shopAPI(path,token,method='GET',body,signal){return request('/shop'+path,{method,signal,headers:token?{Authorization:`Bearer ${token}`}:{},...(body===undefined?{}:{body:JSON.stringify(body)})});}
export function resetAPI(path,body){return request('/reset'+path,{method:'POST',body:JSON.stringify(body)});}
