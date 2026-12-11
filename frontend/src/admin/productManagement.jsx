import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";

const INITIAL_FORM = {
    name: "",
    category_id: "",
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
    const [categories, setCategories] = useState([]);
    const [imageMode, setImageMode] = useState("url");
    const [imageFile, setImageFile] = useState(null);
    const [preview, setPreview] = useState("");

    useEffect(() => {
        if (!imageFile) { setPreview(""); return; }
        const url = URL.createObjectURL(imageFile);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [imageFile]);

    function resetImage() {
        setImageMode("url");
        setImageFile(null);
    }

    function handleFile(e) {
        const file = e.target.files?.[0];
        setError("");
        setImageFile(null);
        if (!file) return;
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 2 * 1024 * 1024) {
            e.target.value = "";
            setError("Chọn ảnh JPG, PNG hoặc WEBP, tối đa 2 MB.");
            return;
        }
        setImageFile(file);
    }

    function readImage(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error("Không thể đọc ảnh."));
            reader.readAsDataURL(file);
        });
    }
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
        fetch("/api/products/categories")
            .then(async res => {
                const data = await res.json();
                if (!res.ok || !Array.isArray(data.data)) throw new Error("Không thể tải danh mục.");
                setCategories(data.data);
            })
            .catch(err => setError(err.message));
    }, []);

    function handleChange(e) {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    }

    function handleEditSelect(product) {
        setError("");
        setMessage("");
        setEditingId(product.id);
        resetImage();
        setForm({
            name: product.name || "",
            category_id: product.category_id ?? "",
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
        resetImage();
        setError("");
    }

    async function handleSubmit(e) {
        e.preventDefault();
        if (submitting) return;
        setError("");
        setMessage("");

        if (!form.name.trim()) {
            setError("Vui lòng nhập tên sản phẩm.");
            return;
        }
        if (!Number.isFinite(Number(form.price)) || Number(form.price) <= 0 || form.price === "") {
            setError("Vui lòng nhập giá sản phẩm hợp lệ.");
            return;
        }
        if (!Number.isInteger(Number(form.stock)) || Number(form.stock) < 0 || form.stock === "") {
            setError("Vui lòng nhập số lượng tồn kho hợp lệ.");
            return;
        }

        if (imageMode === "url" && !form.image.trim()) {
            setError("Vui lòng nhập đường dẫn ảnh hoặc chọn tải ảnh lên.");
            return;
        }
        if (imageMode === "file" && !imageFile) {
            setError("Vui lòng chọn một ảnh từ máy tính.");
            return;
        }

        const payload = {
            name: form.name.trim(),
            category_id: form.category_id === "" ? null : Number(form.category_id),
            description: form.description.trim(),
            price: Number(form.price),
            stock: Number(form.stock),
            image: imageMode === "url" ? form.image.trim() : ""
        };

        const isEditing = editingId !== null;
        const url = isEditing ? `/api/products/${editingId}` : "/api/products";
        const method = isEditing ? "PUT" : "POST";

        try {
            setSubmitting(true);
            if (imageMode === "file") payload.image_data = await readImage(imageFile);
            const res = await fetch(url, {
                method,
                headers: {
                    "Content-Type": imageMode === "file" ? "application/vnd.307c7.product+json" : "application/json",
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
            resetImage();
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
                            <select name="category_id" className="form-select" value={form.category_id} onChange={handleChange}>
                                <option value="">Chưa phân loại</option>
                                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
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

                        <div className="col-12">
                            <div className="border rounded p-3">
                                <label className="form-label fw-semibold">Hình ảnh sản phẩm *</label>
                                <p className="text-muted small mb-2">Chỉ chọn một trong hai cách. Khi sửa sản phẩm, có thể giữ nguyên ảnh cũ.</p>
                                <div className="d-flex flex-wrap gap-3 mb-3">
                                    <label className="form-check-label">
                                        <input type="radio" name="imageMode" className="form-check-input me-2" checked={imageMode === "url"} disabled={submitting} onChange={() => {setImageMode("url"); setImageFile(null);}} />
                                        Nhập đường dẫn ảnh
                                    </label>
                                    <label className="form-check-label">
                                        <input type="radio" name="imageMode" className="form-check-input me-2" checked={imageMode === "file"} disabled={submitting} onChange={() => setImageMode("file")} />
                                        Tải ảnh từ máy tính
                                    </label>
                                </div>
                                {imageMode === "url" ? (
                                    <input type="text" name="image" className="form-control" placeholder="/anhlaptop/laptop2.png hoặc https://..." value={form.image} onChange={handleChange} maxLength={255} disabled={submitting} required />
                                ) : (
                                    <>
                                        <input type="file" className="form-control" accept="image/jpeg,image/png,image/webp" onChange={handleFile} disabled={submitting} required />
                                        <small className="text-muted">JPG, PNG, WEBP · tối đa 2 MB</small>
                                    </>
                                )}
                                {(imageMode === "file" ? preview : form.image.trim()) && (
                                    <div className="mt-3">
                                        <small className="d-block text-muted mb-2">Xem trước ảnh</small>
                                        <img src={imageMode === "file" ? preview : resolveImageSrc(form.image)} alt="Ảnh xem trước" className="border rounded" style={{width:180,height:135,objectFit:"contain"}} />
                                    </div>
                                )}
                            </div>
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
                                        <td>{product.category_name || product.category || "-"}</td>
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