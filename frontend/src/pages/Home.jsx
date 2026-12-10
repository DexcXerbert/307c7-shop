import {getProducts} from "../services/api";
import {QuestionBoard} from "../components/ShopFeatures";
import { Link } from "react-router";
import { useEffect, useMemo, useState } from "react";
import { products as fallbackProducts } from "../data/products";
import "../App.css";

// ==================================
// 1. DỮ LIỆU SẢN PHẨM NỔI BẬT & SLIDE QUẢNG CÁO
// ==================================

const featuredProducts = [
    {
        id: 1,
        name: "Lenovo LOQ 15IRH11E",
        brand: "Lenovo",
        category: "Gaming",
        price: 26290000,
        oldPrice: 30990000,
        image: "/anhlaptop/laptop2.png",
        specs: "Core 5 | RAM 8GB | SSD 512GB",
        badge: "Bán chạy"
    },
    {
        id: 2,
        name: "ASUS ExpertBook P1",
        brand: "ASUS",
        category: "Văn phòng",
        price: 23390000,
        oldPrice: 27590000,
        image: "/anhlaptop/laptop3.png",
        specs: "Core 5 | RAM 16GB | SSD 512GB",
        badge: "Ưu đãi"
    },
    {
        id: 3,
        name: "Dell 15 DC15250",
        brand: "Dell",
        category: "Văn phòng",
        price: 16990000,
        oldPrice: 23490000,
        image: "/anhlaptop/laptop4.png",
        specs: "Core i5 | RAM 8GB | SSD 512GB",
        badge: "Giá tốt"
    },
    {
        id: 15,
        name: "Acer Nitro 5 Gaming",
        brand: "Acer",
        category: "Gaming",
        price: 19990000,
        oldPrice: 26990000,
        image: "/anhlaptop/laptop15.png",
        specs: "Core i5 | RAM 8GB | RTX 3050",
        badge: "Gaming"
    }
];

const heroSlides = [
    {
        id: 1,
        tag: "Flash Sale Sinh Viên",
        name: "Lenovo LOQ 15IRH11E",
        price: 26290000,
        image: "/anhlaptop/laptop2.png",
        to: "/san-pham?flash=1"
    },
    {
        id: 2,
        tag: "Mỏng nhẹ học tập",
        name: "Asus Zenbook 14 OLED",
        price: 24990000,
        image: "/anhlaptop/laptop12.png",
        to: "/san-pham?cat=Laptop&brand=asus"
    },
    {
        id: 3,
        tag: "Hiệu năng nổi bật",
        name: "Lenovo Legion 5",
        price: 49990000,
        image: "/anhlaptop/laptop1.png",
        to: "/san-pham?brand=lenovo"
    },
    {
        id: 4,
        tag: "Phụ kiện giá tốt",
        name: "Bàn phím cơ Gaming RGB",
        price: 890000,
        image: "/anhlaptop/banphim.png",
        to: "/san-pham?brand=phukien"
    }
];

const FAQ_ACCORDIONS = [
    {
        id: "faq-1",
        question: "Sinh viên mua laptop tại 307C7 có những ưu đãi gì?",
        answer:
            "307C7 hỗ trợ mức giá sinh viên, tư vấn cấu hình đúng nhu cầu học tập/lập trình/đồ họa và tặng kèm phụ kiện theo từng chương trình khuyến mãi."
    },
    {
        id: "faq-2",
        question: "Tôi có thể thanh toán khi mua laptop hoặc phụ kiện qua những hình thức nào?",
        answer:
            "Bạn có thể thanh toán chuyển khoản ngân hàng, tiền mặt khi nhận hàng (COD) hoặc liên hệ tư vấn để được hỗ trợ đặt hàng nhanh chóng."
    },
    {
        id: "faq-3",
        question: "Chính sách bảo hành và đổi trả sản phẩm tại 307C7 ra sao?",
        answer:
            "Các sản phẩm chính hãng áp dụng bảo hành theo tiêu chuẩn hãng, hỗ trợ kiểm tra máy kỹ trước khi bàn giao và tư vấn kỹ thuật xuyên suốt quá trình sử dụng."
    }
];



// ==================================
// 2. HÀM HỖ TRỢ ĐỊNH DẠNG & CHUẨN HÓA DỮ LIỆU
// ==================================

function formatPrice(price) {
    return Number(price || 0).toLocaleString("vi-VN") + "đ";
}

function normalizeCategory(item) {
    const rawCat = String(item.category_name || item.category || item.brand || "").toLowerCase();
    if (rawCat.includes("gaming") || rawCat.includes("legion") || item.badge === "Gaming") return "Gaming";
    if (rawCat.includes("văn phòng") || rawCat.includes("van phong") || rawCat.includes("office")) {
        return "Văn phòng";
    }
    return "Văn phòng";
}

function getCardSpecs(product) {
    if (typeof product.specs === "string" && product.specs.trim()) {
        return product.specs.trim();
    }
    if (product.specs && typeof product.specs === "object") {
        const parts = [];
        if (product.specs.cpu) parts.push(product.specs.cpu);
        if (product.specs.ram) parts.push(`RAM ${product.specs.ram}`);
        if (product.specs.storage) parts.push(`SSD ${product.specs.storage}`);
        if (parts.length > 0) return parts.join(" | ");
    }
    if (typeof product.description === "string" && product.description.trim()) {
        return product.description
            .split("|")
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 3)
            .join(" | ");
    }
    return "Thiết bị chính hãng cho sinh viên";
}

// ==================================
// 3. BANNER WEBSITE (SLIDESHOW ẢNH TỰ CHẠY)
// ==================================

function HeroBanner() {
    const [activeSlide, setActiveSlide] = useState(0);
    const [isPaused, setIsPaused] = useState(false);

    useEffect(() => {
        if (isPaused) return;
        const timer = setInterval(() => {
            setActiveSlide((prev) => (prev + 1) % heroSlides.length);
        }, 3500);
        return () => clearInterval(timer);
    }, [isPaused]);

    const current = heroSlides[activeSlide];

    return (
        <section className="hero-section">
            <div className="container">
                <div className="hero-content hero-animate-in">
                    {/* PHẦN CHỮ BÊN TRÁI */}
                    <div className="hero-text">
                        <span className="hero-label">
                            CỬA HÀNG CÔNG NGHỆ DÀNH CHO SINH VIÊN
                        </span>

                        <h1>
                            Công nghệ tốt
                            <br />
                            <span>Giá tốt cho sinh viên</span>
                        </h1>

                        <p>
                            Laptop, thiết bị học tập và phụ kiện
                            công nghệ với mức giá phù hợp cho sinh viên.
                        </p>

                        <div className="hero-actions">
                            <Link
                                to="/san-pham"
                                className="btn-shop"
                            >
                                Khám phá sản phẩm
                                <i className="bi bi-arrow-right"></i>
                            </Link>

                            <Link
                                to="/san-pham?flash=1"
                                className="btn-flash-hero"
                            >
                                <i className="bi bi-lightning-charge-fill"></i>
                                Flash Sale
                            </Link>
                        </div>
                    </div>

                    {/* SLIDESHOW ẢNH QUẢNG CÁO BÊN PHẢI */}
                    <div
                        className="hero-slideshow"
                        onMouseEnter={() => setIsPaused(true)}
                        onMouseLeave={() => setIsPaused(false)}
                    >
                        <Link
                            to={current.to}
                            className="hero-slide-box"
                        >
                            <div className="hero-slide-top">
                                <span className="hero-slide-tag">
                                    {current.tag}
                                </span>
                                <span className="hero-slide-code">
                                    307C7
                                </span>
                            </div>

                            <div className="hero-slide-stage">
                                {heroSlides.map((slide, idx) => (
                                    <img
                                        key={slide.id}
                                        src={slide.image}
                                        alt={slide.name}
                                        className={`hero-slide-img ${
                                            idx === activeSlide ? "is-active" : ""
                                        }`}
                                        onError={(event) => {
                                            event.currentTarget.style.display = "none";
                                        }}
                                    />
                                ))}
                            </div>

                            <div className="hero-slide-bottom">
                                <strong className="hero-slide-name">
                                    {current.name}
                                </strong>
                                <span className="hero-slide-price">
                                    {formatPrice(current.price)}
                                </span>
                            </div>
                        </Link>

                        <div
                            className="hero-slide-dots"
                            role="tablist"
                            aria-label="Chọn sản phẩm quảng cáo"
                        >
                            {heroSlides.map((slide, idx) => (
                                <button
                                    key={slide.id}
                                    type="button"
                                    className={`hero-dot ${
                                        idx === activeSlide ? "is-active" : ""
                                    }`}
                                    aria-label={`Slide ${idx + 1}: ${slide.name}`}
                                    aria-selected={idx === activeSlide}
                                    onClick={() => setActiveSlide(idx)}
                                />
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

// ==================================
// 4. DANH MỤC SẢN PHẨM
// ==================================

function CategorySection({
    activeCategory,
    onCategoryChange
}) {
    const categories = [
        {
            name: "Tất cả",
            icon: "bi-grid"
        },
        {
            name: "Gaming",
            icon: "bi-controller"
        },
        {
            name: "Văn phòng",
            icon: "bi-briefcase"
        }
    ];

    return (
        <section className="container category-section" id="danh-muc">
            <h2 className="section-title">
                Danh mục sản phẩm
            </h2>

            <div className="category-list">
                {categories.map((category) => (
                    <button
                        key={category.name}
                        type="button"
                        className={
                            activeCategory === category.name
                                ? "category-button active"
                                : "category-button"
                        }
                        onClick={() =>
                            onCategoryChange(category.name)
                        }
                    >
                        <i className={`bi ${category.icon}`}></i>
                        {category.name}
                    </button>
                ))}
            </div>
        </section>
    );
}

// ==================================
// 5. THẺ SẢN PHẨM (BẤM VÀO MỞ CHI TIẾT)
// ==================================

function ProductCard({ product }) {
    const [imgError, setImgError] = useState(false);

    const rawImage = product.image || product.img || "";
    const imagePath = rawImage
        ? rawImage.startsWith("/") || rawImage.startsWith("http")
            ? rawImage
            : `/${rawImage}`
        : "/anhlaptop/laptop1.png";

    const oldPriceValue = product.oldPrice ?? product.old_price;
    const badgeText = product.badge || product.discount || "Nổi bật";
    const specsText = getCardSpecs(product);

    return (
        <Link
            to={`/san-pham/${product.id}`}
            state={{ product }}
            className="product-card d-block text-decoration-none text-reset h-100"
        >
            <div className="product-image">
                <span className="product-badge">
                    {badgeText}
                </span>

                {imgError && (
                    <span className="image-fallback">
                        Hình ảnh sản phẩm
                    </span>
                )}

                {!imgError && (
                    <img
                        src={imagePath}
                        alt={product.name}
                        onError={() => setImgError(true)}
                    />
                )}
            </div>

            <div className="product-info">
                <span className="product-brand">
                    {product.brand}
                </span>

                <h3>
                    {product.name}
                </h3>

                <p className="product-specs">
                    {specsText}
                </p>

                <small className={Number(product.stock)<=0?"text-danger":"text-muted"}>{Number(product.stock)<=0?"Hết hàng":`Còn ${product.stock} sản phẩm`}</small>
                <div className="product-price">
                    <strong>
                        {formatPrice(product.price)}
                    </strong>

                    {oldPriceValue && (
                        <del>
                            {formatPrice(oldPriceValue)}
                        </del>
                    )}
                </div>
            </div>
        </Link>
    );
}

// ==================================
// 6. SẢN PHẨM NỔI BẬT & CHỮ CHẠY
// ==================================

function FeaturedProductSection({ products }) {
    return (
        <section className="container product-section" id="san-pham-noi-bat">
            {/* DẢI CHỮ CHẠY NỔI BẬT */}
            <div className="featured-marquee-bar" aria-label="Thông báo nổi bật">
                <div className="featured-marquee-track">
                    <span>✦ SẢN PHẨM NỔI BẬT MÙA GIÁNG SINH 307C7</span>
                    <span>• ƯU ĐÃI ĐẶC QUYỀN DÀNH CHO SINH VIÊN</span>
                    <span>• LAPTOP HỌC TẬP - GAMING - PHỤ KIỆN GIÁ TỐT</span>
                    <span>✦ SẢN PHẨM NỔI BẬT MÙA GIÁNG SINH 307C7</span>
                    <span>• ƯU ĐÃI ĐẶC QUYỀN DÀNH CHO SINH VIÊN</span>
                    <span>• LAPTOP HỌC TẬP - GAMING - PHỤ KIỆN GIÁ TỐT</span>
                </div>
            </div>

            <div className="section-heading">
                <div>
                    <h2 className="section-title">
                        Sản phẩm nổi bật
                    </h2>

                    <p>
                        Những thiết bị công nghệ dành cho sinh viên
                    </p>
                </div>
            </div>

            <div className="row g-4">
                {products.length > 0 ? (
                    products.map((product) => (
                        <div
                            className="col-md-6 col-lg-3"
                            key={product.id}
                        >
                            <ProductCard product={product} />
                        </div>
                    ))
                ) : (
                    <div className="col-12 text-center py-5">
                        <h5>
                            Không tìm thấy sản phẩm nổi bật phù hợp
                        </h5>
                    </div>
                )}
            </div>
        </section>
    );
}

// ==================================
// 7. TOÀN BỘ SẢN PHẨM TRÊN TRANG CHỦ
// ==================================

function AllProductsSection({ products, activeCategory }) {
    const [showAll, setShowAll] = useState(false);

    useEffect(() => {
        setShowAll(false);
    }, [activeCategory]);

    const visibleProducts = showAll ? products : products.slice(0, 8);

    return (
        <section className="container product-section all-products-section" id="toan-bo-san-pham">
            <div className="section-heading all-products-heading">
                <div>
                    <h2 className="section-title">
                        Toàn bộ sản phẩm
                    </h2>
                    <p>
                        {activeCategory === "Tất cả"
                            ? `Đang hiển thị ${visibleProducts.length} / ${products.length} sản phẩm tại 307C7`
                            : `Danh mục ${activeCategory}: ${products.length} sản phẩm`}
                    </p>
                </div>

                <Link to="/san-pham" className="all-products-more-link">
                    Xem trang sản phẩm đầy đủ →
                </Link>
            </div>

            <div className="row g-4">
                {visibleProducts.length > 0 ? (
                    visibleProducts.map((product) => (
                        <div
                            className="col-md-6 col-lg-3"
                            key={`all-${product.id}`}
                        >
                            <ProductCard product={product} />
                        </div>
                    ))
                ) : (
                    <div className="col-12 text-center py-5">
                        <h5>
                            Chưa có sản phẩm nào trong danh mục này
                        </h5>
                    </div>
                )}
            </div>

            {products.length > 8 && (
                <div className="text-center mt-4">
                    <button
                        type="button"
                        className="toggle-all-products-btn"
                        onClick={() => setShowAll((prev) => !prev)}
                    >
                        {showAll
                            ? "Thu gọn danh sách"
                            : `Xem thêm tất cả (${products.length} sản phẩm)`}
                    </button>
                </div>
            )}
        </section>
    );
}

// ==================================
// 8. HỎI VÀ ĐÁP (FAQ + ĐẶT CÂU HỎI & PHẢN HỒI QTV)
// ==================================

function QaSection(){return <section className="container qa-section" id="hoi-dap"><div className="faq-list-wrap mb-4">{FAQ_ACCORDIONS.map(f=><details key={f.id} className="faq-item-card p-3 mb-2"><summary className="fw-bold">{f.question}</summary><p className="mt-2 mb-0">{f.answer}</p></details>)}</div><QuestionBoard/></section>;}

// ==================================
// 9. COMPONENT CHÍNH
// ==================================

function Home() {
    const [activeCategory, setActiveCategory] = useState("Tất cả");

    const [allCombinedProducts,setCatalog]=useState([]);
    const [catalogError,setCatalogError]=useState('');
    const [catalogLoading,setCatalogLoading]=useState(true);
    useEffect(()=>{let active=true;getProducts().then(d=>{if(active){setCatalog(Array.isArray(d?.data)?d.data:[]);setCatalogError('');}}).catch(e=>{if(active)setCatalogError(e.message);}).finally(()=>{if(active)setCatalogLoading(false);});return()=>{active=false;};},[]);
    const filteredFeatured = useMemo(()=>allCombinedProducts.filter(p=>activeCategory==='Tất cả'||normalizeCategory(p)===activeCategory).slice(0,8),[allCombinedProducts,activeCategory]);

    const filteredAllProducts = useMemo(() => {
        return allCombinedProducts.filter((product) => {
            return (
                activeCategory === "Tất cả" ||
                normalizeCategory(product) === activeCategory
            );
        });
    }, [allCombinedProducts, activeCategory]);

    return (
        <>
            <HeroBanner />

            <CategorySection
                activeCategory={activeCategory}
                onCategoryChange={setActiveCategory}
            />

            {catalogLoading&&<div className="container py-3">Đang tải danh mục...</div>}
            {catalogError&&<div className="container alert alert-warning">{catalogError}</div>}
            <FeaturedProductSection
                products={filteredFeatured}
            />

            <AllProductsSection
                products={filteredAllProducts}
                activeCategory={activeCategory}
            />

            <QaSection />
        </>
    );
}

export default Home;