require("dotenv").config();

// ==========================================
// GỬI EMAIL XÁC THỰC OTP - WEBSITE 307C7
// ==========================================

async function sendVerificationEmail(email, otp) {

    // Kiểm tra cấu hình dịch vụ email
    const apiKey = process.env.RESEND_API_KEY;
    const emailFrom = process.env.EMAIL_FROM;

    if (!apiKey || !emailFrom) {
        throw new Error("Chưa cấu hình dịch vụ gửi email.");
    }

    // Kiểm tra định dạng email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (typeof email !== "string" || !emailRegex.test(email)) {
        throw new Error("Địa chỉ email không hợp lệ.");
    }

    // Kiểm tra mã OTP
    if (!/^\d{6}$/.test(String(otp))) {
        throw new Error("Mã OTP không hợp lệ.");
    }

    // Nội dung email gửi đến khách hàng
    const htmlContent = `
        <div style="
            font-family: Arial, sans-serif;
            background-color: #f5f5f5;
            padding: 30px;
        ">

            <div style="
                max-width: 500px;
                margin: auto;
                background-color: #ffffff;
                border-radius: 12px;
                padding: 30px;
                border: 1px solid #dddddd;
            ">

                <h1 style="
                    color: #dc3545;
                    text-align: center;
                ">
                    307C7
                </h1>

                <p style="
                    text-align: center;
                    color: #666666;
                ">
                    Công nghệ tốt - Giá tốt cho sinh viên
                </p>

                <hr>

                <h2>Xác thực tài khoản</h2>

                <p>Xin chào!</p>

                <p>
                    Cảm ơn bạn đã đăng ký tài khoản
                    tại website 307C7.
                </p>

                <p>
                    Vui lòng sử dụng mã OTP dưới đây
                    để xác thực địa chỉ email của bạn:
                </p>

                <div style="
                    background-color: #fff0f0;
                    border: 1px solid #dc3545;
                    border-radius: 8px;
                    padding: 20px;
                    text-align: center;
                    margin: 20px 0;
                ">

                    <span style="
                        font-size: 36px;
                        font-weight: bold;
                        letter-spacing: 10px;
                        color: #dc3545;
                    ">
                        ${otp}
                    </span>

                </div>

                <p>
                    Mã OTP có hiệu lực trong
                    <strong>10 phút</strong>.
                </p>

                <p>
                    Vì lý do bảo mật, không chia sẻ
                    mã OTP với bất kỳ ai.
                </p>

                <p>
                    Nếu bạn không thực hiện đăng ký,
                    vui lòng bỏ qua email này.
                </p>

                <hr>

                <p style="
                    color: #999999;
                    text-align: center;
                    font-size: 12px;
                ">
                    Email tự động từ hệ thống 307C7.
                    Vui lòng không trả lời email này.
                </p>

            </div>

        </div>
    `;

    try {

        // Gọi API gửi email của Resend
        const response = await fetch(
            "https://api.resend.com/emails",
            {
                method: "POST",

                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    from: emailFrom,

                    to: [email],

                    subject: "307C7 - Mã xác thực tài khoản",

                    html: htmlContent,

                    text: `Mã OTP của bạn là ${otp}. Mã có hiệu lực trong 10 phút. Không chia sẻ mã này với người khác.`
                }),

                // Giới hạn thời gian chờ 15 giây
                signal: AbortSignal.timeout(15000)
            }
        );

        if (!response.ok) {
            throw new Error(
                `Resend API trả về HTTP ${response.status}`
            );
        }

        const data = await response.json();

        console.log("Đã gửi email xác thực thành công!");

        return data;

    } catch (err) {

        console.error(
            "Lỗi gửi email xác thực:",
            err.message
        );

        throw new Error(
            "Không thể gửi email xác thực. Vui lòng thử lại."
        );
    }
}

// Xuất hàm để sử dụng trong authRoutes.js
module.exports = sendVerificationEmail;