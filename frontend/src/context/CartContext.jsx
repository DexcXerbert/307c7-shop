import {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

// Tạo Context quản lý giỏ hàng
const CartContext = createContext(null);


// Component cung cấp dữ liệu giỏ hàng
export function CartProvider({ children }) {

    // Lấy giỏ hàng đã lưu trong trình duyệt
    const [cart, setCart] = useState(() => {

        try {

            const savedCart =
                localStorage.getItem("tech4student_cart");

            const items = savedCart ? JSON.parse(savedCart) : [];
            return Array.isArray(items) ? items.filter(item => item && Number.isInteger(Number(item.quantity)) && Number(item.quantity)>0).map(item=>({...item,quantity:Number(item.quantity)})) : [];

        } catch (error) {

            console.error("Lỗi đọc giỏ hàng:", error);

            return [];

        }

    });


    // Lưu giỏ hàng mỗi khi dữ liệu thay đổi
    useEffect(() => {

        localStorage.setItem(
            "tech4student_cart",
            JSON.stringify(cart)
        );

    }, [cart]);


    // ==================================
    // 1. THÊM SẢN PHẨM
    // ==================================

    function addToCart(product) {
        if (Number(product.stock) <= 0) return;

        setCart((currentCart) => {

            // Kiểm tra sản phẩm đã có trong giỏ chưa
            const existingProduct = currentCart.find(
                (item) => item.id === product.id
            );

            // Nếu đã có thì tăng số lượng
            if (existingProduct) {

                return currentCart.map((item) =>

                    item.id === product.id

                        ? {
                            ...item,
                            quantity: Math.min(item.quantity + 1, Number(product.stock ?? Infinity))
                        }

                        : item

                );

            }

            // Nếu chưa có thì thêm mới
            return [

                ...currentCart,

                {
                    ...product,
                    quantity: 1
                }

            ];

        });

    }


    // ==================================
    // 2. TĂNG SỐ LƯỢNG
    // ==================================

    function increaseQuantity(productId) {

        setCart((currentCart) =>

            currentCart.map((item) =>

                item.id === productId

                    ? {
                        ...item,
                        quantity: Math.min(item.quantity + 1, Math.max(item.quantity, Number(item.stock ?? Infinity)))
                    }

                    : item

            )

        );

    }


    // ==================================
    // 3. GIẢM SỐ LƯỢNG
    // ==================================

    function decreaseQuantity(productId) {

        setCart((currentCart) =>

            currentCart.map((item) =>

                item.id === productId && item.quantity > 1

                    ? {
                        ...item,
                        quantity: item.quantity - 1
                    }

                    : item

            )

        );

    }


    // ==================================
    // 4. XÓA SẢN PHẨM
    // ==================================

    function removeFromCart(productId) {

        setCart((currentCart) =>

            currentCart.filter(
                (item) => item.id !== productId
            )

        );

    }


    // ==================================
    // 5. XÓA TOÀN BỘ GIỎ HÀNG
    // ==================================

    function clearCart() {

        setCart([]);

    }


    // ==================================
    // 6. TÍNH TỔNG SỐ LƯỢNG
    // ==================================

    const cartCount = cart.reduce(

        (total, item) => total + item.quantity,

        0

    );


    // ==================================
    // 7. TÍNH TỔNG TIỀN
    // ==================================

    const cartTotal = cart.reduce(

        (total, item) =>

            total + item.price * item.quantity,

        0

    );


    // Chia sẻ dữ liệu cho các Component
    return (

        <CartContext.Provider

            value={{

                cart,

                addToCart,

                increaseQuantity,

                decreaseQuantity,

                removeFromCart,

                clearCart,

                cartCount,

                cartTotal

            }}

        >

            {children}

        </CartContext.Provider>

    );

}


// Hook lấy dữ liệu giỏ hàng
export function useCart() {

    const context = useContext(CartContext);

    if (!context) {

        throw new Error(
            "useCart phải được sử dụng bên trong CartProvider"
        );

    }

    return context;

}