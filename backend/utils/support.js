const normal = value => String(value||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/\s+/g,' ').trim();
const words = value => normal(value).replace(/[^a-z0-9]+/g,' ').trim();
function named(message,products){
    const q=words(message); const code=q.match(/\bsp0*(\d+)\b/);
    if(code)return products.filter(p=>Number(p.id)===Number(code[1]));
    return products.filter(p=>words(p.name)&&(` ${q} `).includes(` ${words(p.name)} `));
}
function selectProducts(message,products,history=[]){
    const q=normal(message);let exact=named(message,products);
    if(!exact.length && /\b(may nay|may do|no|cau hinh|thong so|phu hop|co the|choi duoc)\b/.test(q)){
        for(const h of [...history].reverse())if(h.role==='user'){exact=named(h.content,products);if(exact.length)break;}
    }
    if(exact.length)return {rows:exact.slice(0,4),exact:true};
    const budgetMatch=q.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:trieu\b|tr\b|m\b)/);
    const budget=budgetMatch?Number(budgetMatch[1].replace(',','.'))*1000000:Infinity;
    const gaming=/gaming|choi game|valorant|do hoa|render|rtx/.test(q);
    const accessory=/chuot|ban phim|tai nghe|phu kien/.test(q);
    let rows=products.filter(p=>Number(p.price)<=budget&&Number(p.stock)>0);
    rows=rows.filter(p=>accessory?normal(p.category)==='phukien':gaming?/gaming|legion|rtx/.test(normal(`${p.category} ${p.description}`)):normal(p.category)!=='phukien');
    const brands=q.match(/\b(?:asus|acer|dell|lenovo|hp|msi|apple|logitech|macbook|thinkpad|gigabyte)\b/g)||[];
    if(brands.length)rows=rows.filter(p=>brands.some(b=>normal(`${p.name} ${p.brand}`).includes(b)));
    // Ưu tiên mẫu máy gần tên được hỏi thay vì chọn ngẫu nhiên máy cùng hãng.
    const terms=words(q).split(' ').filter(w=>w.length>=3 && !['laptop','may','cho','sinh','vien','trieu','gaming','duoi','thong','phu','hop'].includes(w));
    const score=p=>terms.reduce((n,t)=>n+(words(p.name).split(' ').includes(t)?1:0),0);
    return {rows:rows.sort((a,b)=>score(b)-score(a)||Number(a.price)-Number(b.price)).slice(0,4),exact:false};
}
function serviceReply(message){const q=normal(message);if(/giao hang|van chuyen|bao lau|huy don|don hang/.test(q))return 'Giao hàng mô phỏng: Hà Nội 1–2 ngày, ngoài Hà Nội 3–5 ngày kể từ lúc đặt. Vào Đơn mua để theo dõi. Khách chỉ hủy khi đơn chờ xác nhận.';if(/bao hanh|doi tra|hoan hang/.test(q))return 'Bạn có thể gửi yêu cầu đổi trả từ đơn đã hoàn thành; Admin xem xét và nhận hàng trả. Chính sách bảo hành thực tế chưa được công bố.';return null;}
function catalogReply(message,selected){
    if(!selected.rows.length)return 'Chưa tìm thấy sản phẩm phù hợp trong danh mục. Hãy thử mã SP, tên model hoặc thay đổi ngân sách.';
    if(selected.exact){return selected.rows.map(p=>{const d=normal(p.description),q=normal(message);let advice='';if(/lap trinh|cntt|cong nghe thong tin|hoc tap|sinh vien/.test(q)){advice=/ram 16gb|ram 32gb/.test(d)?'\nNhận định: RAM từ 16 GB phù hợp học lập trình, web và đa nhiệm thông thường.':'\nNhận định: Kiểm tra RAM và khả năng nâng cấp nếu dùng IDE, máy ảo hoặc đa nhiệm.';if(!/rtx|gtx|radeon rx/.test(d))advice+=' Không nên kỳ vọng huấn luyện AI nặng hay đồ họa 3D chuyên sâu.';}return `${p.name}\nMã SP: SP${String(p.id).padStart(6,'0')}\nCấu hình: ${p.description||'Đang cập nhật'}\nGiá: ${Number(p.price).toLocaleString('vi-VN')}đ\nTồn kho: ${p.stock}${advice}`;}).join('\n\n');}
    return 'Các sản phẩm phù hợp theo danh mục hiện tại:\n'+selected.rows.map(p=>`• ${p.name}: ${Number(p.price).toLocaleString('vi-VN')}đ – ${p.description||'Xem chi tiết'}`).join('\n')+'\nBạn có thể cho biết ngành học hoặc nhu cầu sử dụng cụ thể.';
}
module.exports={normal,selectProducts,catalogReply,serviceReply};
