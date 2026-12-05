import { Outlet } from "react-router";

import Header from "./Header";
import Footer from "./Footer";
import ChristmasEffects from "./ChristmasEffects";
import SupportWidget from "./SupportWidget";

function MainLayout() {

    return (

        <>
            {/* Hiệu ứng Giáng sinh dùng chung toàn website */}
            <ChristmasEffects />

            {/* Header dùng chung */}
            <Header />

            {/* Nội dung của từng trang */}
            <main>
                <Outlet />
            </main>

            {/* Ô liên hệ / tư vấn cố định xuyên suốt các trang */}
            <SupportWidget />

            {/* Footer dùng chung */}
            <Footer />
        </>

    );

}

export default MainLayout;