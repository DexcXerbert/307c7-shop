import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";

const INITIAL_FORM = {
    name: "",
    category: "",
    description: "",
    price: "",
    stock: "",
    image: ""
};

function formatPrice(price) {
    return (Number(price) || 0).toLocaleString("vi-VN") + "đ";
}

function resolveImageSrc(img) {
    if (!img) return "/anhlaptop/laptop1.png";
    const trimmed = String(img).trim();
    if (trimmed.startsWith("/") || trimmed.startsWith("http")) return trimmed;
    return `/${trimmed}`;
}

function ProductManagement() {
    const { token } = useAuth();

    const [products, setProducts] = useState([]);
    const [form, setForm] = useState(INITIAL_FORM);
    const [editingId, setEditingId] = useState(null);

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    async function loadProducts() {
        setLoading(true);
        setError("");
        try {
            const res = await fetch("/api/products");
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || "Không thể tải danh sách sản phẩm.");
            }
            const list = Array.isArray(data) ? data : data.products || data.data || [];
            setProducts(list);
        } catch (err) {
            setError(err.message || "Lỗi tải danh sách sản phẩm.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadProducts();
    }, []);

    function handleChange(e) {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    }

    function handleEditSelect(product) {
        setError("");
        setMessage("");
        setEditingId(product.id);
        setForm({
            name: product.name || "",
            category: product.category || "",
            description: product.description || product.specs || "",
            price: product.price ?? "",
            stock: product.stock ?? product.quantity ?? "",
            image: product.image || ""
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function handleCancelEdit() {
        setEditingId(null);
        setForm(INITIAL_FORM);
        setError("");
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setMessage("");

        if (!form.name.trim()) {
            setError("Vui lòng nhập tên sản phẩm.");
            return;
        }
        if (Number(form.price) < 0 || form.price === "") {
            setError("Vui lòng nhập giá sản phẩm hợp lệ.");
            return;
        }
        if (Number(form.stock) < 0 || form.stock === "") {
            setError("Vui lòng nhập số lượng tồn kho hợp lệ.");
            return;
        }

        const payload = {
            name: form.name.trim(),
            category: form.category.trim(),
            description: form.description.trim(),
            price: Number(form.price),
            stock: Number(form.stock),
            image: form.image.trim()
        };

        const isEditing = editingId !== null;
        const url = isEditing ? `/api/products/${editingId}` : "/api/products";
        const method = isEditing ? "PUT" : "POST";

        try {
            setSubmitting(true);
            const res = await fetch(url, {
                method,
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(
                    data.message ||
                        (isEditing ? "Cập nhật sản phẩm thất bại." : "Thêm sản phẩm thất bại.")
                );
            }

            setMessage(
                isEditing ? "Đã cập nhật sản phẩm thành công!" : "Đã thêm sản phẩm mới!"
            );
            setEditingId(null);
            setForm(INITIAL_FORM);
            await loadProducts();
        } catch (err) {
            setError(err.message || "Lỗi lưu sản phẩm.");
        } finally {
            setSubmitting(false);
        }
    }

    async function handleDelete(product) {
        const confirmed = window.confirm(
            `Bạn có chắc chắn muốn xóa sản phẩm "${product.name}" không?`
        );
        if (!confirmed) return;

        setError("");
        setMessage("");
        try {
            const res = await fetch(`/api/products/${product.id}`, {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || "Xóa sản phẩm thất bại.");
            }

            if (editingId === product.id) {
                handleCancelEdit();
            }
            setMessage(`Đã xóa sản phẩm "${product.name}".`);
            await loadProducts();
        } catch (err) {
            setError(err.message || "Lỗi xóa sản phẩm.");
        }
    }

    return (
        <div className="container py-4">
            <h2 className="fw-bold mb-4">Quản lý sản phẩm</h2>

            {error && <div className="alert alert-danger">{error}</div>}
            {message && <div className="alert alert-success">{message}</div>}

            {/* FORM THÊM / SỬA SẢN PHẨM */}
            <div className="card border-0 shadow-sm rounded-4 p-4 mb-4">
                <h5 className="fw-bold mb-3">
                    {editingId !== null ? `Sửa sản phẩm #${editingId}` : "Thêm sản phẩm mới"}
                </h5>

                <form onSubmit={handleSubmit}>
                    <div className="row g-3">
                        <div className="col-md-6">
                            <label className="form-label">Tên sản phẩm *</label>
                            <input
                                type="text"
                                name="name"
                                className="form-control"
                                placeholder="Ví dụ: Lenovo LOQ 15IRH11E"
                                value={form.name}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="col-md-6">
                            <label className="form-label">Danh mục</label>
                            <input
                                type="text"
                                name="category"
                                className="form-control"
                                placeholder="Ví dụ: Gaming hoặc Văn phòng"
                                value={form.category}
                                onChange={handleChange}
                            />
                        </div>

                        <div className="col-md-4">
                            <label className="form-label">Giá (VNĐ) *</label>
                            <input
                                type="number"
                                name="price"
                                className="form-control"
                                min="0"
                                value={form.price}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="col-md-4">
                            <label className="form-label">Số lượng tồn kho *</label>
                            <input
                                type="number"
                                name="stock"
                                className="form-control"
                                min="0"
                                value={form.stock}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="col-md-4">
                            <label className="form-label">Đường dẫn hình ảnh (image)</label>
                            <input
                                type="text"
                                name="image"
                                className="form-control"
                                placeholder="/anhlaptop/laptop2.png"
                                value={form.image}
                                onChange={handleChange}
                            />
                        </div>

                        <div className="col-12">
                            <label className="form-label">Mô tả</label>
                            <textarea
                                name="description"
                                className="form-control"
                                rows="2"
                                placeholder="Cấu hình chi tiết / mô tả sản phẩm..."
                                value={form.description}
                                onChange={handleChange}
                            />
                        </div>
                    </div>

                    <div className="d-flex gap-2 mt-3">
                        <button
                            type="submit"
                            className="btn btn-danger fw-bold"
                            disabled={submitting}
                        >
                            {submitting
                                ? "Đang lưu..."
                                : editingId !== null
                                ? "Lưu cập nhật"
                                : "Thêm sản phẩm"}
                        </button>

                        {editingId !== null && (
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={handleCancelEdit}
                            >
                                Hủy sửa
                            </button>
                        )}
                    </div>
                </form>
            </div>

            {/* BẢNG DANH SÁCH SẢN PHẨM */}
            <div className="card border-0 shadow-sm rounded-4 p-3 table-responsive">
                {loading ? (
                    <div className="text-center py-4">Đang tải danh sách sản phẩm...</div>
                ) : (
                    <table className="table align-middle mb-0">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Ảnh</th>
                                <th>Tên sản phẩm</th>
                                <th>Danh mục</th>
                                <th>Giá</th>
                                <th>Tồn kho</th>
                                <th className="text-end">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {products.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="text-center py-4 text-muted">
                                        Chưa có sản phẩm nào.
                                    </td>
                                </tr>
                            ) : (
                                products.map((product) => (
                                    <tr key={product.id}>
                                        <td>{product.id}</td>
                                        <td>
                                            <img
                                                src={resolveImageSrc(product.image)}
                                                alt={product.name}
                                                style={{
                                                    width: 48,
                                                    height: 36,
                                                    objectFit: "cover",
                                                    borderRadius: 6
                                                }}
                                            />
                                        </td>
                                        <td className="fw-semibold">{product.name}</td>
                                        <td>{product.category || "-"}</td>
                                        <td className="text-danger fw-bold">
                                            {formatPrice(product.price)}
                                        </td>
                                        <td>{product.stock ?? product.quantity ?? 0}</td>
                                        <td className="text-end">
                                            <div className="d-inline-flex gap-2">
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-primary"
                                                    onClick={() => handleEditSelect(product)}
                                                >
                                                    Sửa
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-danger"
                                                    onClick={() => handleDelete(product)}
                                                >
                                                    Xóa
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}

export default ProductManagement;