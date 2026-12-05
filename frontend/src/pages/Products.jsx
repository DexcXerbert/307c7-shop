import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import ProductCard from "../components/ProductCard";
import { getProducts } from "../services/api";
import { products as fallbackProducts } from "../data/products";

const KNOWN_BRANDS = [
    "lenovo",
    "asus",
    "dell",
    "hp",
    "acer",
    "msi",
    "apple",
    "gigabyte",
    "logitech",
    "corsair",
    "razer",
    "hyperx",
    "sony",
    "jbl"
];

function inferBrand(product, matchedStatic) {
    const rawBrand = String(product.brand || matchedStatic?.brand || "")
        .trim()
        .toLowerCase();
    if (rawBrand) return rawBrand;

    const lowerName = String(product.name || "").toLowerCase();
    const found = KNOWN_BRANDS.find((b) => lowerName.includes(b));
    if (found) return found;

    if (lowerName.includes("macbook") || lowerName.includes("airpods")) {
        return "apple";
    }
    return "";
}

function matchCategoryFilter(product, selectedCat) {
    const catLower = String(selectedCat || "").toLowerCase().trim();
    if (!catLower || ["flash-sale", "flashsale", "flash_sale", "sale"].includes(catLower)) {
        return true;
    }

    const name = String(product.name || "").toLowerCase();
    const categoryName = String(
        product.category_name || product.category || ""
    )
        .toLowerCase()
        .trim();
    const catId = String(product.category_id ?? "").trim();

    if (catId && catId === catLower) return true;
    if (categoryName === catLower) return true;

    if (catLower === "laptop") {
        return (
            ["laptop", "gaming", "ultrabook", "legion", "cu"].includes(categoryName) ||
            ["1", "13", "14", "15", "16"].includes(catId) ||
            name.includes("laptop") ||
            name.includes("macbook") ||
            name.includes("thinkpad") ||
            name.includes("zenbook") ||
            name.includes("vivobook") ||
            name.includes("nitro") ||
            name.includes("cyborg") ||
            name.includes("legion") ||
            name.includes("ideapad") ||
            name.includes("aspire") ||
            name.includes("pavilion") ||
            name.includes("inspiron") ||
            name.includes("latitude") ||
            name.includes("xps") ||
            name.includes("creator") ||
            name.includes("zephyrus") ||
            name.includes("tuf")
        );
    }

    if (catLower === "chuột") {
        return (
            categoryName.includes("chuột") ||
            categoryName.includes("mouse") ||
            name.includes("chuột") ||
            name.includes("mouse")
        );
    }

    if (catLower === "bàn phím") {
        return (
            categoryName.includes("bàn phím") ||
            categoryName.includes("keyboard") ||
            name.includes("bàn phím") ||
            name.includes("keyboard")
        );
    }

    if (catLower === "tai nghe") {
        return (
            categoryName.includes("tai nghe") ||
            categoryName.includes("headphone") ||
            categoryName.includes("headset") ||
            name.includes("tai nghe") ||
            name.includes("headphone") ||
            name.includes("headset")
        );
    }

    return categoryName.includes(catLower);
}

function Products() {
    const [searchParams, setSearchParams] = useSearchParams();

    const search = searchParams.get("search") || "";
    const category = searchParams.get("cat") || "";
    const brand = searchParams.get("brand") || "";
    const flashParam = searchParams.get("flash") || searchParams.get("sale") || "";

    const [sort, setSort] = useState("default");
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    function updateFilter(key, value) {
        const newParams = new URLSearchParams(searchParams);

        if (value) {
            newParams.set(key, value);
        } else {
            newParams.delete(key);
        }

        setSearchParams(newParams);
    }

    const isFlashMode = useMemo(() => {
        const f = flashParam.toLowerCase().trim();
        const c = category.toLowerCase().trim();
        const s = search.toLowerCase().trim();

        return (
            ["1", "true", "yes", "sale", "flash", "flash-sale", "flash_sale"].includes(f) ||
            ["flash-sale", "flashsale", "flash_sale", "sale"].includes(c) ||
            ["flash sale", "flash-sale", "flashsale"].includes(s)
        );
    }, [flashParam, category, search]);

    const filteredProducts = useMemo(() => {
        const safeProducts = Array.isArray(products) ? products : [];

        let result = safeProducts.filter((product) => {
            const rawKeyword = search.toLowerCase().trim();
            const keyword = ["flash sale", "flash-sale", "flashsale"].includes(rawKeyword)
                ? ""
                : rawKeyword;

            const name = (product.name || "").toLowerCase();
            const brandName = (product.brand || "").toLowerCase();
            const categoryName = (
                product.category_name ||
                product.category ||
                ""
            ).toLowerCase();
            const description = (product.description || "").toLowerCase();

            const hasDiscountBadge =
                typeof product.discount === "string" &&
                product.discount.trim() !== "";
            const hasPriceDrop =
                Number(product.oldPrice || product.old_price || 0) >
                Number(product.price || 0);

            const matchFlash = !isFlashMode || hasDiscountBadge || hasPriceDrop;

            const matchSearch =
                !keyword ||
                name.includes(keyword) ||
                brandName.includes(keyword) ||
                categoryName.includes(keyword) ||
                description.includes(keyword);

            const matchCategory = matchCategoryFilter(product, category);

            const matchBrand =
                !brand ||
                brandName === brand.toLowerCase() ||
                (brand.toLowerCase() === "phukien" &&
                    (brandName === "phukien" ||
                        ["chuột", "bàn phím", "tai nghe"].some((k) => name.includes(k))));

            return matchFlash && matchSearch && matchCategory && matchBrand;
        });

        if (sort === "price-asc") {
            result = [...result].sort((a, b) => Number(a.price) - Number(b.price));
        }

        if (sort === "price-desc") {
            result = [...result].sort((a, b) => Number(b.price) - Number(a.price));
        }

        return result;
    }, [products, search, category, brand, isFlashMode, sort]);

    function clearFilters() {
        setSearchParams({});
        setSort("default");
    }

    useEffect(() => {
        const fetchProducts = async () => {
            try {
                setLoading(true);
                setError("");

                const data = await getProducts();

                const list = Array.isArray(data)
                    ? data
                    : Array.isArray(data?.products)
                        ? data.products
                        : Array.isArray(data?.data)
                            ? data.data
                            : [];

                if (list.length > 0) {
                    const normalized = list.map((item) => {
                        const itemName = (item.name || "").trim().toLowerCase();
                        const matchedStatic = fallbackProducts.find(
                            (p) =>
                                String(p.id) === String(item.id) ||
                                (itemName && p.name.trim().toLowerCase() === itemName)
                        );

                        const rawImage =
                            item.image || item.img || item.image_url || "";
                        const normalizedImage = rawImage
                            ? rawImage.startsWith("/") || rawImage.startsWith("http")
                                ? rawImage
                                : `/${rawImage}`
                            : matchedStatic?.image || "/anhlaptop/laptop1.png";

                        return {
                            ...matchedStatic,
                            ...item,
                            image: normalizedImage,
                            brand: inferBrand(item, matchedStatic),
                            discount:
                                item.discount !== undefined && item.discount !== null
                                    ? item.discount
                                    : matchedStatic?.discount || "",
                            oldPrice:
                                item.old_price ??
                                item.oldPrice ??
                                matchedStatic?.oldPrice ??
                                null,
                            sold:
                                item.sold !== undefined && item.sold !== null
                                    ? Number(item.sold)
                                    : matchedStatic?.sold ?? 0,
                        };
                    });

                    setProducts(normalized);
                } else {
                    setProducts(fallbackProducts);
                }
            } catch (err) {
                console.error("Lỗi lấy sản phẩm, dùng dữ liệu dự phòng:", err);
                setProducts(fallbackProducts);
                setError("");
            } finally {
                setLoading(false);
            }
        };

        fetchProducts();
    }, []);

    if (loading) {
        return <div className="container py-5">Đang tải sản phẩm...</div>;
    }

    if (error) {
        return (
            <div className="container py-5">
                Không thể tải sản phẩm: {error}
            </div>
        );
    }

    return (
        <div className="container py-5">
            <div className="mb-4">
                <h2 className="fw-bold">
                    {isFlashMode ? "Flash Sale" : "Danh sách sản phẩm"}
                </h2>
                <p className="text-muted">
                    {isFlashMode
                        ? "Toàn bộ sản phẩm đang giảm giá — dùng bộ lọc bên dưới để tìm nhanh theo danh mục, thương hiệu hoặc giá."
                        : "Tìm kiếm thiết bị công nghệ phù hợp với ngân sách sinh viên."}
                </p>
            </div>

            <div className="filter-box mb-4">
                <div className="row g-3">
                    <div className="col-md-4">
                        <label className="form-label fw-bold">Danh mục</label>
                        <select
                            className="form-select"
                            value={
                                ["flash-sale", "flashsale", "flash_sale", "sale"].includes(
                                    category.toLowerCase()
                                )
                                    ? ""
                                    : category
                            }
                            onChange={(event) =>
                                updateFilter("cat", event.target.value)
                            }
                        >
                            <option value="">Tất cả sản phẩm</option>
                            <option value="Laptop">Laptop</option>
                            <option value="Chuột">Chuột</option>
                            <option value="Bàn phím">Bàn phím</option>
                            <option value="Tai nghe">Tai nghe</option>
                        </select>
                    </div>

                    <div className="col-md-4">
                        <label className="form-label fw-bold">Thương hiệu</label>
                        <select
                            className="form-select"
                            value={brand}
                            onChange={(event) =>
                                updateFilter("brand", event.target.value)
                            }
                        >
                            <option value="">Tất cả thương hiệu</option>
                            <option value="lenovo">Lenovo</option>
                            <option value="asus">ASUS</option>
                            <option value="dell">Dell</option>
                            <option value="hp">HP</option>
                            <option value="acer">Acer</option>
                            <option value="msi">MSI</option>
                            <option value="apple">Apple</option>
                            <option value="gigabyte">Gigabyte</option>
                            <option value="phukien">Phụ kiện</option>
                        </select>
                    </div>

                    <div className="col-md-4">
                        <label className="form-label fw-bold">Sắp xếp giá</label>
                        <select
                            className="form-select"
                            value={sort}
                            onChange={(event) => setSort(event.target.value)}
                        >
                            <option value="default">Mặc định</option>
                            <option value="price-asc">Giá thấp đến cao</option>
                            <option value="price-desc">Giá cao đến thấp</option>
                        </select>
                    </div>
                </div>

                <button
                    className="btn btn-outline-secondary btn-sm mt-3"
                    onClick={clearFilters}
                >
                    Xóa bộ lọc
                </button>
            </div>

            <div className="d-flex justify-content-between mb-3">
                <h5 className="fw-bold">
                    {isFlashMode ? "Sản phẩm Flash Sale" : "Kết quả tìm kiếm"}
                </h5>
                <span className="text-muted">
                    {filteredProducts.length} sản phẩm
                </span>
            </div>

            <div className="row g-4">
                {filteredProducts.length > 0 ? (
                    filteredProducts.map((product) => (
                        <div
                            className="col-12 col-md-6 col-lg-4 col-xl-3"
                            key={product.id}
                        >
                            <ProductCard product={product} />
                        </div>
                    ))
                ) : (
                    <div className="col-12 text-center py-5">
                        <i className="bi bi-search fs-1 text-muted"></i>
                        <h5 className="mt-3">Không tìm thấy sản phẩm</h5>
                        <p className="text-muted">
                            Hãy thử thay đổi từ khóa hoặc bộ lọc.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

export default Products;