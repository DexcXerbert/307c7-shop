import { Link } from "react-router";

function Footer() {

    return (

        <footer className="main-footer">

            <div className="container">

                <div className="row g-4">

                    {/* CỘT 1: THƯƠNG HIỆU */}

                    <div className="col-md-4">

                        <h4 className="footer-brand">
                            <i className="bi bi-laptop"></i>
                            307C7                        </h4>

                        <p>
                            Cửa hàng công nghệ dành cho sinh viên.
                            Cung cấp laptop, thiết bị học tập
                            và phụ kiện với mức giá phù hợp.
                        </p>

                    </div>


                    {/* CỘT 2: LIÊN KẾT */}

                    <div className="col-md-4">

                        <h5>Liên kết nhanh</h5>

                        <div className="footer-links">

                            <Link to="/">
                                Trang chủ
                            </Link>

                            <Link to="/san-pham">
                                Sản phẩm
                            </Link>

                            <Link to="/gio-hang">
                                Giỏ hàng
                            </Link>

                            <Link to="/dang-nhap">
                                Đăng nhập
                            </Link>

                        </div>

                    </div>


                    {/* CỘT 3: THÔNG TIN */}

                    <div className="col-md-4">

                        <h5>Thông tin cửa hàng</h5>

                        <p>
                            <i className="bi bi-geo-alt"></i>
                            Hà Nội, Việt Nam
                        </p>

                        <p>
                            <i className="bi bi-mortarboard"></i>
                            Đại học Thăng Long
                        </p>

                        <p>
                            <i className="bi bi-laptop"></i>
                            Đồ án Công nghệ Phần mềm
                        </p>

                    </div>

                </div>


                {/* BẢN QUYỀN */}

                <div className="footer-bottom">

                    © 2026 307C7.
                    Sản phẩm bài tập lớn của sinh viên nhóm 6.

                </div>

            </div>

        </footer>

    );

}

export default Footer;