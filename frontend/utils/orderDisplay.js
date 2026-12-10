export const statusLabels = {pending:'Chờ xác nhận',confirmed:'Đã xác nhận',shipping:'Đang giao',completed:'Hoàn thành',cancelled:'Đã hủy'};
export const money = v => Number(v || 0).toLocaleString('vi-VN') + 'đ';
export const productCode = id => id == null ? 'Không còn mã SP' : `SP${String(id).padStart(6,'0')}`;
export const orderCode = id => `DH${String(id).padStart(6,'0')}`;
export const dateLabel = value => { if(!value) return 'Chưa có'; const [y,m,d]=String(value).split('-');return d&&m&&y?`${d}/${m}/${y}`:String(value); };
export const deliveryLabel = eta => eta ? `${dateLabel(eta.from)} – ${dateLabel(eta.to)}` : 'Chưa có dự kiến';
export const imagePath = image => typeof image==='string'&&image ? (image.startsWith('/')||/^https?:\/\//.test(image)?image:`/${image}`) : '';
