require("dotenv").config();

// Gửi email xác thực OTP qua EmailJS
async function sendVerificationEmail(email, otp, purpose = "register") {

    const serviceId = process.env.EMAILJS_SERVICE_ID;
    const templateId = purpose === "reset" ? process.env.EMAILJS_RESET_TEMPLATE_ID : process.env.EMAILJS_TEMPLATE_ID;
    const publicKey = process.env.EMAILJS_PUBLIC_KEY;
    const privateKey = process.env.EMAILJS_PRIVATE_KEY;

    // Kiểm tra cấu hình
    if (
        !serviceId ||
        !templateId ||
        !publicKey ||
        !privateKey
    ) {
        throw new Error("Chưa cấu hình EmailJS.");
    }

    // Kiểm tra email
    if (
        typeof email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
        throw new Error("Email không hợp lệ.");
    }

    // Kiểm tra OTP
    if (!/^\d{6}$/.test(String(otp))) {
        throw new Error("OTP không hợp lệ.");
    }

    try {

        const response = await fetch(
            "https://api.emailjs.com/api/v1.0/email/send",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({

                    service_id: serviceId,

                    template_id: templateId,

                    user_id: publicKey,

                    accessToken: privateKey,

                    template_params: {
                        to_email: email,
                        otp: String(otp)
                    }
                }),

                signal: AbortSignal.timeout(15000)
            }
        );

        if (!response.ok) {

            console.error(
                "EmailJS HTTP Status:",
                response.status
            );

            throw new Error(
                `EmailJS gửi email thất bại: HTTP ${response.status}`
            );
        }

        console.log(
            "EmailJS đã tiếp nhận yêu cầu gửi OTP!"
        );

        return true;

    } catch (error) {

        console.error(
            "Lỗi gửi email:",
            error.message
        );

        throw error;
    }
}

module.exports = sendVerificationEmail;