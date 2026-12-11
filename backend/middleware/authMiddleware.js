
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

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch (error) {
        return res.status(401).json({status:"error",message:"Token không hợp lệ hoặc đã hết hạn!"});
    }
    try {
        const [[user]] = await db.promise().query("SELECT id, email, role, session_version FROM users WHERE id=?", [decoded.id]);
        if (!user || Number(decoded.version || 0) !== Number(user.session_version)) {
            return res.status(401).json({status:"error",message:"Phiên đăng nhập hết hiệu lực. Vui lòng đăng nhập lại."});
        }
        req.user = {...decoded, id:user.id, role:user.role, email:user.email};
        next();
    } catch (error) {
        console.error("Auth database error:", error.code || error.name);
        return res.status(503).json({status:"error",message:"Không thể kiểm tra phiên đăng nhập. Quản trị viên cần kiểm tra MySQL và migration."});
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
