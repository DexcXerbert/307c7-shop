import { createContext, useContext, useState } from "react";

const AuthContext = createContext();

function safeParseUser(raw) {
    if (!raw || raw === "undefined" || raw === "null") return null;
    try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return null;
        return parsed.user || parsed.data?.user || parsed;
    } catch {
        return null;
    }
}

function normalizeAuthPayload(userOrPayload, accessToken) {
    // Trường hợp gọi login(responseData) với 1 tham số
    if (accessToken === undefined && userOrPayload && typeof userOrPayload === "object") {
        const root = userOrPayload.data && typeof userOrPayload.data === "object"
            ? userOrPayload.data
            : userOrPayload;

        const extractedToken =
            root.token ||
            root.accessToken ||
            root.access_token ||
            userOrPayload.token ||
            "";

        let extractedUser =
            root.user ||
            userOrPayload.user ||
            null;

        if (!extractedUser) {
            const { token, accessToken: aToken, access_token, ...rest } = root;
            if (Object.keys(rest).length > 0 && (rest.email || rest.fullName || rest.full_name || rest.id)) {
                extractedUser = rest;
            }
        }

        return { user: extractedUser, token: extractedToken };
    }

    // Trường hợp gọi login(userData, accessToken)
    const normalizedUser =
        userOrPayload && typeof userOrPayload === "object"
            ? (userOrPayload.user || userOrPayload.data?.user || userOrPayload)
            : null;

    return {
        user: normalizedUser,
        token: accessToken || ""
    };
}

// Quản lý trạng thái đăng nhập
export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => {
        return safeParseUser(localStorage.getItem("307c7_user"));
    });

    const [token, setToken] = useState(() => {
        const saved = localStorage.getItem("307c7_token");
        return saved && saved !== "undefined" && saved !== "null" ? saved : "";
    });

    // Lưu thông tin sau khi đăng nhập
    function login(userData, accessToken) {
        const { user: cleanUser, token: cleanToken } = normalizeAuthPayload(
            userData,
            accessToken
        );

        setUser(cleanUser);
        setToken(cleanToken);

        if (cleanUser) {
            localStorage.setItem("307c7_user", JSON.stringify(cleanUser));
        } else {
            localStorage.removeItem("307c7_user");
        }

        if (cleanToken) {
            localStorage.setItem("307c7_token", cleanToken);
        } else {
            localStorage.removeItem("307c7_token");
        }
    }

    // Đăng xuất
    function logout() {
        setUser(null);
        setToken("");

        localStorage.removeItem("307c7_user");
        localStorage.removeItem("307c7_token");
    }

    return (
        <AuthContext.Provider
            value={{ user, token, login, logout }}
        >
            {children}
        </AuthContext.Provider>
    );
}

// Hook sử dụng thông tin đăng nhập
export function useAuth() {
    return useContext(AuthContext);
}