import React from "react";
import ReactDOM from "react-dom/client";
import { CartProvider } from "./context/CartContext";
import { AuthProvider } from "./context/AuthContext";

// Bootstrap
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

// CSS chung
import "./index.css";

// React Router
import { BrowserRouter } from "react-router";

// Component chính
import App from "./App.jsx";

// Khởi chạy React
ReactDOM.createRoot(
    document.getElementById("root")
).render(

    <React.StrictMode>

        <BrowserRouter>

            <CartProvider>

                <AuthProvider>

                    <App />

                </AuthProvider>

            </CartProvider>

        </BrowserRouter>

    </React.StrictMode>

);