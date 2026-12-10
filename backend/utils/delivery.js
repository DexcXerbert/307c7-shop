// Mô phỏng giao hàng theo ngày lịch, tính từ ngày đặt (không kết nối vận chuyển).
const normalize = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const dateVN = date => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
function estimateDelivery(address, createdAt = new Date()) {
    const local = /\bha\s*noi\b/.test(normalize(address));
    const min = local ? 1 : 3, max = local ? 2 : 5;
    const date = new Date(createdAt);
    if (!Number.isFinite(date.getTime())) return null;
    return {min_days:min,max_days:max,from:dateVN(new Date(date.getTime()+min*86400000)),to:dateVN(new Date(date.getTime()+max*86400000)),region:local?'Hà Nội':'Ngoài Hà Nội / chưa xác định',simulated:true};
}
const productCode = id => id == null ? null : `SP${String(id).padStart(6,'0')}`;
function decorateOrder(order) { return {...order, order_code:`DH${String(order.id).padStart(6,'0')}`, delivery_estimate:estimateDelivery(order.address,order.created_at)}; }
module.exports = {estimateDelivery,productCode,decorateOrder};
