
const jwt = require("jsonwebtoken");
const db = require("../config/database");

// Kiểm tra người dùng đã đăng nhập chưa
const authMiddleware = async (req, res, next) => {

    // Lấy token từ Header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            status: "error",
            message: "Bạn chưa đăng nhập!"
        });
    }

    const token = authHeader.split(" ")[1];

    try {

        // Xác thực token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Lưu thông tin người dùng vào request
        const [[user]] = await db.promise().query("SELECT id, email, role, session_version FROM users WHERE id=?", [decoded.id]);
        if (!user || Number(decoded.version || 0) !== Number(user.session_version)) return res.status(401).json({message:"Phiên đăng nhập hết hiệu lực. Vui lòng đăng nhập lại."});
        req.user = {...decoded, id:user.id, role:user.role, email:user.email};

        next();

    } catch (error) {

        return res.status(401).json({
            status: "error",
            message: "Token không hợp lệ hoặc đã hết hạn!"
        });

    }

};


// Kiểm tra người dùng có quyền Admin không
const adminMiddleware = (req, res, next) => {

    if (!req.user || req.user.role !== "admin") {
        return res.status(403).json({
            status: "error",
            message: "Bạn không có quyền thực hiện chức năng này!"
        });
    }

    next();
};

// Xuất cả hai Middleware
module.exports = {
    authMiddleware,
    adminMiddleware
};
