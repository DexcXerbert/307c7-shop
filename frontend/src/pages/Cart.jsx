import { Link, useSearchParams } from "react-router";

import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import OrderHistory from "../components/OrderHistory";
import {productCode} from "../utils/orderDisplay";


// Định dạng tiền Việt Nam
function formatPrice(price) {

    return Number(price).toLocaleString("vi-VN") + "đ";

}


function Cart() {
    const [params,setParams] = useSearchParams();
    const {token,user} = useAuth();
    const tab = params.get("tab") === "orders" ? "orders" : "cart";

    const {

        cart,

        increaseQuantity,

        decreaseQuantity,

        removeFromCart,

        clearCart,

        cartTotal

    } = useCart();


    return (

        <div className="container py-5">

            {/* TIÊU ĐỀ */}

            <h2 className="fw-bold mb-4">

                <i className="bi bi-cart3 me-2"></i>

                Giỏ hàng của bạn

            </h2>


            <div className="cart-view-switch" aria-label="Giỏ hàng và đơn mua">
                <button type="button" className={`btn ${tab==='cart'?'btn-danger':'btn-outline-secondary'}`} onClick={()=>setParams({})}><i className="bi bi-cart3 me-2"/>Giỏ hàng</button>
                <button type="button" className={`btn ${tab==='orders'?'btn-danger':'btn-outline-secondary'}`} onClick={()=>setParams({tab:'orders'})}><i className="bi bi-bag-check me-2"/>Đơn mua</button>
            </div>
            {tab==='orders' ? <OrderHistory key={token||'guest'} token={user?token:null}/> : (
            /* KIỂM TRA GIỎ HÀNG RỖNG */

            cart.length === 0 ? (

                <div className="cart-empty">

                    <i className="bi bi-cart-x"></i>

                    <h4>Giỏ hàng đang trống</h4>

                    <p>
                        Hãy khám phá và chọn sản phẩm yêu thích.
                    </p>

                    <Link
                        to="/san-pham"
                        className="btn btn-danger"
                    >

                        Tiếp tục mua sắm

                    </Link>

                </div>

            ) : (

                <div className="row g-4">


                    {/* CỘT SẢN PHẨM */}

                    <div className="col-lg-8">

                        <div className="cart-list">

                            {cart.map((item) => (

                                <div
                                    className="cart-item"
                                    key={item.id}
                                >

                                    {/* ẢNH */}

                                    <img
                                        src={item.image}
                                        alt={item.name}
                                    />


                                    {/* THÔNG TIN */}

                                    <div className="cart-info">

                                        <h6>
                                            {item.name}
                                        </h6>
                                        <small className="text-muted">Mã SP: {productCode(item.id)}</small>

                                        <p>
                                            {formatPrice(item.price)}
                                        </p>


                                        {/* SỐ LƯỢNG */}

                                        <div className="quantity-control">

                                            <button

                                                onClick={() =>
                                                    decreaseQuantity(item.id)
                                                }

                                                disabled={item.quantity <= 1}

                                            >

                                                -

                                            </button>


                                            <span>
                                                {item.quantity}
                                            </span>


                                            <button

                                                onClick={() =>
                                                    increaseQuantity(item.id)
                                                }

                                            >

                                                +

                                            </button>

                                        </div>

                                    </div>


                                    {/* TỔNG TIỀN SẢN PHẨM */}

                                    <div className="cart-item-total">

                                        <strong>
                                            {formatPrice(
                                                item.price * item.quantity
                                            )}
                                        </strong>

                                        <button

                                            className="btn-remove"

                                            onClick={() =>
                                                removeFromCart(item.id)
                                            }

                                        >

                                            <i className="bi bi-trash"></i>

                                            Xóa

                                        </button>

                                    </div>

                                </div>

                            ))}

                        </div>


                        {/* NÚT XÓA TOÀN BỘ */}

                        <button

                            className="btn btn-outline-danger mt-3"

                            onClick={clearCart}

                        >

                            <i className="bi bi-trash me-2"></i>

                            Xóa toàn bộ giỏ hàng

                        </button>

                    </div>


                    {/* CỘT TỔNG TIỀN */}

                    <div className="col-lg-4">

                        <div className="cart-summary">

                            <h5>Tổng đơn hàng</h5>

                            <div className="summary-row">

                                <span>Tạm tính</span>

                                <strong>
                                    {formatPrice(cartTotal)}
                                </strong>

                            </div>


                            <div className="summary-row">

                                <span>Phí vận chuyển</span>

                                <strong>Miễn phí*</strong>

                            </div>


                            <hr />


                            <div className="summary-row total">

                                <span>Tổng cộng</span>

                                <strong>
                                    {formatPrice(cartTotal)}
                                </strong>

                            </div>


                            <Link

                                to="/dat-hang"

                                className="btn btn-danger w-100 mt-3"

                            >

                                Tiến hành đặt hàng

                            </Link>


                            <Link

                                to="/san-pham"

                                className="btn btn-outline-secondary w-100 mt-2"

                            >

                                Tiếp tục mua sắm

                            </Link>

                            <p className="small text-muted mt-3 mb-0">
                                * Phí vận chuyển đang được mô phỏng
                                là miễn phí trong bài tập lớn.
                            </p>

                        </div>

                    </div>

                </div>

            ))}

        </div>

    );

}

export default Cart;