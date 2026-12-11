import { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { shopAPI, resetAPI } from '../services/api';
import { money } from '../utils/orderDisplay';

export const returnLabels = {
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt – chờ nhận hàng trả',
  rejected: 'Từ chối',
  received: 'Đã nhận hàng trả',
};

const emptyAddress = { label: 'Nhà', receiver_name: '', phone: '', address: '' };
const emptyVoucher = { code: '', kind: 'fixed', value: '', min_order: 0, max_discount: '', max_uses: 100 };

function Alert({ error, message }) {
  return (
    <>
      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="alert alert-success" role="status">
          {message}
        </div>
      )}
    </>
  );
}

function useFeedback() {
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const running = useRef(false);
  const run = useCallback(async (fn) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await fn();
    } catch (e) {
      setError(e.message || 'Đã có lỗi xảy ra.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  return { error, message, busy, run, setError, setMessage };
}

export function QuestionBoard({ adminMode = false }) {
  const { token, user } = useAuth();
  const [questions, setQuestions] = useState([]);
  const [question, setQuestion] = useState('');
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const fb = useFeedback();

  const questionLoading = useRef(false);
  const load = useCallback(async () => {
    if (questionLoading.current) return;
    questionLoading.current = true;
    try {
      const d = await shopAPI('/questions');
      setQuestions(d.questions || []);
      fb.setError('');
    } catch (e) {
      fb.setError(e.message);
    } finally {
      questionLoading.current = false;
      setLoading(false);
    }
  }, [fb.setError]);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <div className="qa-panel-card">
      <h2 className="qa-main-title">{adminMode ? 'Quản lý Hỏi và đáp' : 'Hỏi và đáp'}</h2>
      <Alert {...fb} />
      {!adminMode && (
        <form
          className="qa-ask-box"
          onSubmit={(e) => {
            e.preventDefault();
            fb.run(async () => {
              await shopAPI('/questions', token, 'POST', { question });
              setQuestion('');
              await load();
              fb.setMessage('Đã gửi câu hỏi. Chờ Admin phản hồi.');
            });
          }}
        >
          <div className="qa-ask-content">
            <h3 className="qa-ask-heading">Hãy đặt câu hỏi cho chúng tôi</h3>
            <p className="qa-ask-sub">
              Câu hỏi và phản hồi được công khai. Không nhập thông tin cá nhân hoặc mật khẩu.
            </p>
            {token ? (
              <>
                <p className="small">{user?.full_name || 'Khách hàng'}</p>
                <textarea
                  className="form-control mb-2"
                  maxLength={1000}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Nhập câu hỏi"
                  required
                />
                <button disabled={fb.busy || !question.trim()} className="btn btn-danger">
                  Gửi câu hỏi
                </button>
              </>
            ) : (
              <Link to="/dang-nhap" className="btn btn-outline-danger">
                Đăng nhập để đặt câu hỏi
              </Link>
            )}
          </div>
        </form>
      )}
      {loading ? (
        <p>Đang tải...</p>
      ) : questions.length === 0 ? (
        <p className="text-muted mt-3">Chưa có câu hỏi.</p>
      ) : (
        questions.map((q) => (
          <article key={q.id} className="qa-thread-card mt-3">
            <strong>{q.author}</strong>{' '}
            <small className="text-muted">{new Date(q.created_at).toLocaleString('vi-VN')}</small>
            <p className="mt-2" style={{ whiteSpace: 'pre-wrap' }}>
              {q.question}
            </p>
            {q.answer ? (
              <div className="bg-white rounded border p-3">
                <strong className="text-danger">Quản trị viên · QTV</strong>
                <p className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>
                  {q.answer}
                </p>
              </div>
            ) : (
              <small className="text-muted">Đang chờ quản trị viên phản hồi.</small>
            )}
            {adminMode && (
              <form
                className="mt-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  fb.run(async () => {
                    await shopAPI(`/admin/questions/${q.id}`, token, 'PUT', {
                      answer: drafts[q.id] ?? q.answer ?? '',
                    });
                    await load();
                    fb.setMessage('Đã lưu phản hồi.');
                  });
                }}
              >
                <textarea
                  className="form-control"
                  maxLength={2000}
                  required
                  value={drafts[q.id] ?? q.answer ?? ''}
                  onChange={(e) => setDrafts((x) => ({ ...x, [q.id]: e.target.value }))}
                  placeholder="Nhập phản hồi chính thức"
                />
                <button className="btn btn-danger btn-sm mt-2" disabled={fb.busy}>
                  Lưu phản hồi
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm mt-2 ms-2"
                  disabled={fb.busy}
                  onClick={() => {
                    if (window.confirm('Xóa câu hỏi này?')) {
                      fb.run(async () => {
                        await shopAPI(`/admin/questions/${q.id}`, token, 'DELETE');
                        await load();
                      });
                    }
                  }}
                >
                  Xóa
                </button>
              </form>
            )}
          </article>
        ))
      )}
    </div>
  );
}

export function AccountPage() {
  const { token, login } = useAuth();
  const location = useLocation();
  const [profile, setProfile] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [address, setAddress] = useState(emptyAddress);
  const [editId, setEditId] = useState(null);
  const [favorites, setFavorites] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [tab, setTab] = useState(
    new URLSearchParams(location.search).get('tab') === 'notifications' ? 'notifications' : 'profile'
  );

  useEffect(() => {
    if (new URLSearchParams(location.search).get('tab') === 'notifications') {
      setTab('notifications');
    }
  }, [location.search]);

  const fb = useFeedback();

  const load = useCallback(async () => {
    const results = await Promise.allSettled(
      ['/profile', '/addresses', '/favorites', '/notifications'].map(path => shopAPI(path, token))
    );
    const [p,a,f,n]=results;
    if(p.status==='fulfilled') setProfile(p.value.user);
    if(a.status==='fulfilled') setAddresses(a.value.addresses || []);
    if(f.status==='fulfilled') setFavorites(f.value.products || []);
    if(n.status==='fulfilled') setNotifications(n.value.notifications || []);
    const errors=results.filter(r=>r.status==='rejected').map(r=>r.reason.message);
    if(errors.length) fb.setError(errors.join(' | '));
  }, [token]);

  useEffect(() => {
    if (token) {
      fb.run(load);
    } else {
      setProfile(null);
      setAddresses([]);
      setFavorites([]);
      setNotifications([]);
    }
  }, [token, load, fb.run]);

  if (!token) {
    return (
      <div className="container py-5">
        <Link to="/dang-nhap" state={{ from: '/tai-khoan' }}>
          Đăng nhập để quản lý tài khoản
        </Link>
      </div>
    );
  }

  return (
    <main className="container py-4">
      <h2>Tài khoản của tôi</h2>
      <div className="d-flex flex-wrap gap-2 my-3">
        {[
          ['profile', 'Hồ sơ'],
          ['addresses', 'Sổ địa chỉ'],
          ['favorites', 'Yêu thích'],
          ['notifications', 'Thông báo'],
        ].map(([v, l]) => (
          <button
            key={v}
            className={`btn ${v === tab ? 'btn-danger' : 'btn-outline-secondary'}`}
            onClick={() => setTab(v)}
          >
            {l}
            {v === 'notifications' && ` (${notifications.filter((n) => !n.read_at).length})`}
          </button>
        ))}
      </div>
      <Alert {...fb} />
      {fb.error && <button type="button" className="btn btn-outline-secondary mb-3" disabled={fb.busy} onClick={()=>fb.run(load)}>Tải lại dữ liệu tài khoản</button>}

      {tab === 'profile' && profile && (
        <form
          className="card p-4"
          onSubmit={(e) => {
            e.preventDefault();
            fb.run(async () => {
              const d = await shopAPI('/profile', token, 'PUT', {
                full_name: profile.full_name,
                phone: profile.phone,
              });
              setProfile(d.user);
              login(d.user, token);
              fb.setMessage('Đã cập nhật hồ sơ.');
            });
          }}
        >
          <label>Email (không thay đổi tại đây)</label>
          <input className="form-control mb-2" value={profile.email} readOnly />
          <p className="small">
            {profile.email_verified_at ? 'Email đã xác thực' : 'Email cũ chưa xác thực'}
          </p>
          <label>Họ tên</label>
          <input
            className="form-control mb-2"
            required
            maxLength={100}
            value={profile.full_name}
            onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
          />
          <label>Số điện thoại</label>
          <input
            className="form-control mb-3"
            required
            value={profile.phone || ''}
            onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
          />
          <button className="btn btn-danger" disabled={fb.busy}>
            Lưu hồ sơ
          </button>
          <Link to="/quen-mat-khau" state={{ from: '/tai-khoan' }} className="mt-3">
            Đặt lại mật khẩu qua email
          </Link>
        </form>
      )}

      {tab === 'addresses' && (
        <>
          <form
            className="card p-3 mb-3"
            onSubmit={(e) => {
              e.preventDefault();
              fb.run(async () => {
                await shopAPI(
                  editId ? `/addresses/${editId}` : '/addresses',
                  token,
                  editId ? 'PUT' : 'POST',
                  address
                );
                setAddress(emptyAddress);
                setEditId(null);
                await load();
                fb.setMessage('Đã lưu địa chỉ.');
              });
            }}
          >
            <h5>{editId ? 'Sửa địa chỉ' : 'Thêm địa chỉ'}</h5>
            {Object.entries({
              label: 'Nhãn',
              receiver_name: 'Người nhận',
              phone: 'Số điện thoại',
              address: 'Địa chỉ đầy đủ',
            }).map(([key, label]) => (
              <label key={key} className="mb-2">
                {label}
                <input
                  className="form-control"
                  required
                  value={address[key]}
                  onChange={(e) => setAddress({ ...address, [key]: e.target.value })}
                />
              </label>
            ))}
            <button className="btn btn-danger" disabled={fb.busy}>
              Lưu địa chỉ
            </button>
            {editId && (
              <button
                type="button"
                className="btn btn-link"
                onClick={() => {
                  setEditId(null);
                  setAddress(emptyAddress);
                }}
              >
                Bỏ sửa
              </button>
            )}
          </form>
          {addresses.map((a) => (
            <div className="card p-3 mb-2" key={a.id}>
              <strong>
                {a.label} · {a.receiver_name}
              </strong>
              <p>
                {a.phone} · {a.address}
              </p>
              <div>
                <button
                  className="btn btn-sm btn-outline-secondary me-2"
                  onClick={() => {
                    setEditId(a.id);
                    setAddress(a);
                  }}
                >
                  Sửa
                </button>
                <button
                  className="btn btn-sm btn-outline-danger"
                  disabled={fb.busy}
                  onClick={() => {
                    if (window.confirm('Xóa địa chỉ?')) {
                      fb.run(async () => {
                        await shopAPI(`/addresses/${a.id}`, token, 'DELETE');
                        await load();
                      });
                    }
                  }}
                >
                  Xóa
                </button>
              </div>
            </div>
          ))}
        </>
      )}

      {tab === 'favorites' && (
        <>
          {favorites.length === 0 && <p>Chưa có sản phẩm yêu thích.</p>}
          {favorites.map((p) => (
            <div className="card p-3 mb-2 d-flex flex-row align-items-center gap-3" key={p.id}>
              <img src={p.image} alt={p.name || ''} width="75" />
              <Link to={`/san-pham/${p.id}`} state={{ product: p }} className="flex-grow-1">
                {p.name} · {money(p.price)}
              </Link>
              <button
                className="btn btn-outline-danger btn-sm"
                disabled={fb.busy}
                onClick={() =>
                  fb.run(async () => {
                    await shopAPI(`/favorites/${p.id}`, token, 'DELETE');
                    await load();
                  })
                }
              >
                Bỏ yêu thích
              </button>
            </div>
          ))}
        </>
      )}

      {tab === 'notifications' && (
        <>
          <div className="d-flex gap-2 mb-3">
            <button
              className="btn btn-outline-secondary"
              onClick={() => fb.run(load)}
              disabled={fb.busy}
            >
              Làm mới
            </button>
            <button
              className="btn btn-danger"
              disabled={fb.busy}
              onClick={() =>
                fb.run(async () => {
                  await shopAPI('/notifications/read', token, 'PUT');
                  await load();
                })
              }
            >
              Đánh dấu tất cả đã đọc
            </button>
          </div>
          {notifications.length === 0 && <p>Chưa có thông báo.</p>}
          {notifications.map((n) => (
            <div key={n.id} className={`card p-3 mb-2 ${n.read_at ? '' : 'border-danger'}`}>
              <Link to="/gio-hang?tab=orders">{n.message}</Link>
              <small>{new Date(n.created_at).toLocaleString('vi-VN')}</small>
            </div>
          ))}
        </>
      )}
    </main>
  );
}

export function NotificationLink() {
  const { token } = useAuth();
  const [count, setCount] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    setCount(0);setUnavailable(false);
    if (!token) return;
    const controller = new AbortController();
    let busy = false;
    const load = async () => {
      if (busy || controller.signal.aborted) return;
      busy = true;
      try {
        const d = await shopAPI('/notifications', token, 'GET', undefined, controller.signal);
        if (!controller.signal.aborted) {setCount(d.unread || 0);setUnavailable(false);}
      } catch {
        if (!controller.signal.aborted) setUnavailable(true);
      } finally {busy=false;}
    };
    load();
    const timer = setInterval(load, 15000);
    return () => {controller.abort();clearInterval(timer);};
  }, [token]);
  return token ? (
    <Link to="/tai-khoan?tab=notifications" title={unavailable ? 'Chưa tải được thông báo. Mở trang tài khoản để kiểm tra.' : 'Thông báo'} aria-label={unavailable ? 'Thông báo chưa tải được' : 'Thông báo'}>
      <i className="bi bi-bell" />
      {unavailable ? ' !' : count > 0 ? ` ${count}` : ''}
    </Link>
  ) : null;
}

export function ProductExtras({ id }) {
  const { token } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [fav, setFav] = useState(null);
  const [eligible, setEligible] = useState(null);
  const [reviewError, setReviewError] = useState('');
  const [favError, setFavError] = useState('');
  const [eligibilityError, setEligibilityError] = useState('');
  const [revision, setRevision] = useState(0);
  const fb = useFeedback();

  // Ba yêu cầu độc lập, tránh lỗi yêu thích làm mất đánh giá công khai.
  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    setStats(null); setReviews([]); setReviewError('');
    shopAPI(`/reviews/${id}`, undefined, 'GET', undefined, signal)
      .then(d => { if (!signal.aborted) {setReviews(d.reviews || []);setStats(d.stats || {});} })
      .catch(e => {if (!signal.aborted) setReviewError(e.message);});
    return () => controller.abort();
  }, [id, revision]);

  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    setFav(null);setEligible(null);setFavError('');setEligibilityError('');
    if (!token) return () => controller.abort();
    shopAPI('/favorites', token, 'GET', undefined, signal)
      .then(d => {if (!signal.aborted) setFav((d.products || []).some(p => String(p.id) === String(id)));})
      .catch(e => {if (!signal.aborted) setFavError(e.message);});
    shopAPI(`/reviews/${id}/eligibility`, token, 'GET', undefined, signal)
      .then(d => {if (!signal.aborted) setEligible(d.eligible === true);})
      .catch(e => {if (!signal.aborted) setEligibilityError(e.message);});
    return () => controller.abort();
  }, [id, token, revision]);

  function retry() { setRevision(v => v + 1); }
  return (
    <section className="card p-4 mt-4">
      <h4>Đánh giá sản phẩm</h4>
      {reviewError ? <div className="alert alert-warning">Không tải được đánh giá: {reviewError}</div> : stats === null ? <p>Đang tải đánh giá...</p> : <p><span className="text-warning">★</span>{' '}{Number(stats.count) > 0 ? Number(stats.average).toFixed(1) : 'Chưa có điểm'} · {stats.count || 0} đánh giá</p>}
      <Alert {...fb} />
      {(reviewError || favError || eligibilityError) && <button type="button" className="btn btn-outline-secondary align-self-start mb-3" onClick={retry} disabled={fb.busy}>Thử tải lại</button>}
      {token ? <>
        {favError && <div className="alert alert-warning">Không tải được yêu thích: {favError}</div>}
        <button type="button" className="btn btn-outline-danger align-self-start mb-3" disabled={fb.busy || fav === null}
          onClick={() => fb.run(async () => {await shopAPI(`/favorites/${id}`, token, fav ? 'DELETE' : 'PUT');setFav(!fav);})}>
          {fav === null ? 'Yêu thích (chưa tải được trạng thái)' : fav ? '♥ Bỏ yêu thích' : '♡ Thêm yêu thích'}
        </button>
        {eligibilityError ? <div className="alert alert-warning">Không kiểm tra được quyền đánh giá: {eligibilityError}</div> : eligible === null ? <p className="text-muted">Đang kiểm tra quyền đánh giá...</p> : eligible === false ? <p className="text-muted">Bạn chỉ có thể đánh giá sau khi đơn chứa sản phẩm này đã hoàn thành và chưa hoàn trả.</p> :
          <form onSubmit={e => {e.preventDefault();fb.run(async () => {await shopAPI(`/reviews/${id}`, token, 'POST', {rating, comment});setComment('');retry();fb.setMessage('Đã lưu đánh giá.');});}}>
            <label htmlFor="review-rating">Chấm sao</label>
            <select id="review-rating" className="form-select mb-2" value={rating} onChange={e => setRating(Number(e.target.value))}>
              {[5,4,3,2,1].map(n => <option key={n} value={n}>{'★'.repeat(n)} ({n}/5)</option>)}
            </select>
            <textarea className="form-control mb-2" maxLength={1000} value={comment} onChange={e => setComment(e.target.value)} placeholder="Nhận xét" />
            <button className="btn btn-danger" disabled={fb.busy}>Gửi / cập nhật đánh giá</button>
          </form>}
      </> : <Link to="/dang-nhap" state={{from:`/san-pham/${id}`}}>Đăng nhập để yêu thích hoặc đánh giá</Link>}
      <hr />
      {reviews.map(r => <div className="border-bottom py-2" key={r.id}><strong>{r.full_name}</strong> <span className="text-warning">{'★'.repeat(Math.max(0,Math.min(5,Number(r.rating)||0)))}</span><p className="mb-0">{r.comment}</p></div>)}
    </section>
  );
}

export function AdminExtras() {
  const { token } = useAuth();
  const [tab, setTab] = useState('questions');
  const [vouchers, setVouchers] = useState([]);
  const [returns, setReturns] = useState([]);
  const [form, setForm] = useState(emptyVoucher);
  const [notes, setNotes] = useState({});
  const fb = useFeedback();

  const load = useCallback(async () => {
    const [v,r]=await Promise.allSettled([shopAPI('/admin/vouchers',token),shopAPI('/admin/returns',token)]);
    if(v.status==='fulfilled') setVouchers(v.value.vouchers || []);
    if(r.status==='fulfilled') setReturns(r.value.returns || []);
    const errors=[v,r].filter(x=>x.status==='rejected').map(x=>x.reason.message);
    if(errors.length) fb.setError(errors.join(' | '));
  }, [token]);

  useEffect(() => {
    if (token) fb.run(load);
  }, [token, load, fb.run]);

  return (
    <div className="container py-4">
      <h2>Quản trị mở rộng</h2>
      <div className="d-flex gap-2 flex-wrap my-3">
        {[
          ['questions', 'Hỏi đáp'],
          ['vouchers', 'Voucher'],
          ['returns', 'Đổi trả'],
        ].map(([v, l]) => (
          <button
            key={v}
            className={`btn ${v === tab ? 'btn-danger' : 'btn-outline-secondary'}`}
            onClick={() => {
              setTab(v);
              if (v !== 'questions') fb.run(load);
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <Alert {...fb} />
      {fb.error && <button type="button" className="btn btn-outline-secondary mb-3" disabled={fb.busy} onClick={()=>fb.run(load)}>Tải lại voucher và đổi trả</button>}

      {tab === 'questions' && <QuestionBoard adminMode />}

      {tab === 'vouchers' && (
        <>
          <form
            className="card p-3 mb-3"
            onSubmit={(e) => {
              e.preventDefault();
              fb.run(async () => {
                await shopAPI('/admin/vouchers', token, 'POST', form);
                setForm(emptyVoucher);
                await load();
              });
            }}
          >
            <h5>Tạo voucher</h5>
            {Object.entries({
              code: 'Mã',
              value: 'Giá trị giảm',
              min_order: 'Đơn tối thiểu (đ)',
              max_discount: 'Trần giảm (đ, tùy chọn)',
              max_uses: 'Số lượt tối đa',
            }).map(([k, l]) => (
              <label className="mb-2" key={k}>
                {l}
                <input
                  className="form-control"
                  type={k === 'code' ? 'text' : 'number'}
                  value={form[k]}
                  required={k !== 'max_discount'}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </label>
            ))}
            <select
              className="form-select mb-2"
              value={form.kind}
              onChange={(e) => setForm({ ...form, kind: e.target.value })}
            >
              <option value="fixed">Giảm số tiền (đ)</option>
              <option value="percent">Giảm phần trăm (%)</option>
            </select>
            <button className="btn btn-danger" disabled={fb.busy}>
              Tạo mã
            </button>
          </form>
          {vouchers.map((v) => (
            <div className="card p-3 mb-2" key={v.code}>
              <strong>{v.code}</strong>
              <p>
                Giảm {v.kind === 'percent' ? `${v.value}%` : money(v.value)} · {v.used_count}/
                {v.max_uses} lượt · {v.active ? 'Đang bật' : 'Đã tắt'}
              </p>
              <button
                className="btn btn-outline-danger"
                disabled={fb.busy}
                onClick={() =>
                  fb.run(async () => {
                    await shopAPI(`/admin/vouchers/${v.code}`, token, 'PUT', { active: !v.active });
                    await load();
                  })
                }
              >
                {v.active ? 'Tắt mã' : 'Bật mã'}
              </button>
            </div>
          ))}
        </>
      )}

      {tab === 'returns' && (
        <>
          {returns.length === 0 && <p>Chưa có yêu cầu đổi trả.</p>}
          {returns.map((r) => (
            <div className="card p-3 mb-3" key={r.id}>
              <strong>
                Đơn #{r.order_id} · {returnLabels[r.status]}
              </strong>
              <p>{r.reason}</p>
              <p>Giá trị đơn: {money(r.total_amount)} · Chỉ mô phỏng hoàn tiền</p>
              <textarea
                className="form-control mb-2"
                value={notes[r.id] ?? r.admin_note ?? ''}
                maxLength={1000}
                placeholder="Ghi chú Admin"
                onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
              />
              {(r.status === 'pending'
                ? ['approved', 'rejected']
                : r.status === 'approved'
                  ? ['received']
                  : []
              ).map((s) => (
                <button
                  key={s}
                  className="btn btn-outline-danger me-2"
                  disabled={fb.busy}
                  onClick={() => {
                    if (window.confirm('Xác nhận chuyển trạng thái?')) {
                      fb.run(async () => {
                        await shopAPI(`/admin/returns/${r.id}`, token, 'PUT', {
                          status: s,
                          admin_note: notes[r.id] ?? r.admin_note ?? '',
                        });
                        await load();
                      });
                    }
                  }}
                >
                  {returnLabels[s]}
                </button>
              ))}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [step, setStep] = useState(false);
  const fb = useFeedback();
  const navigate = useNavigate();

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h2>Quên mật khẩu</h2>
        <p>Chỉ dùng với email đã xác thực. Mã có hiệu lực 10 phút, tối đa 5 lần nhập sai.</p>
        <Alert {...fb} />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fb.run(async () => {
              if (!step) {
                const d = await resetAPI('/request', { email });
                setStep(true);
                fb.setMessage(d.message);
              } else {
                if (password !== confirm) throw new Error('Mật khẩu nhập lại không khớp.');
                await resetAPI('/confirm', { email, otp, password });
                navigate('/dang-nhap', { replace: true });
              }
            });
          }}
        >
          <label>Email</label>
          <input
            type="email"
            required
            className="form-control mb-2"
            value={email}
            disabled={step}
            onChange={(e) => setEmail(e.target.value)}
          />
          {step && (
            <>
              <label>Mã OTP</label>
              <input
                className="form-control mb-2"
                required
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              />
              <label>
                Mật khẩu mới (8–64 ký tự, tối đa 72 byte, hoa/thường/số/ký tự đặc biệt)
              </label>
              <input
                type="password"
                autoComplete="new-password"
                className="form-control mb-2"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <label>Nhập lại mật khẩu</label>
              <input
                type="password"
                autoComplete="new-password"
                className="form-control mb-2"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-link"
                onClick={() => {
                  setStep(false);
                  setOtp('');
                }}
                disabled={fb.busy}
              >
                Gửi lại / sửa email (sau 60 giây)
              </button>
            </>
          )}
          <button className="btn btn-danger w-100" disabled={fb.busy}>
            {step ? 'Đặt lại mật khẩu' : 'Gửi mã OTP'}
          </button>
        </form>
        <Link to="/dang-nhap">Quay lại đăng nhập</Link>
      </div>
    </div>
  );
}

export function QRDemo({ order, token, onDone }) {
  const fb = useFeedback();

  return (
    <div className="border rounded p-4 mt-3 text-center">
      <h5 className="fw-bold mb-3">
        <i className="bi bi-qr-code me-2"></i>
        Thanh toán bằng mã QR
      </h5>

      <p className="text-muted">Mã QR minh họa thanh toán đơn hàng.</p>

      <img
        src="/anhqrdemo.jpg"
        width="230"
        height="230"
        alt="QR thanh toán mô phỏng"
        className="img-fluid rounded border mb-3"
      />

      <p className="mb-2">
        Mã đơn hàng:
        <strong className="ms-2">DH{String(order.id).padStart(6, '0')}</strong>
      </p>

      <p className="mb-3">Số tiền thanh toán:</p>

      <h3 className="text-danger fw-bold mb-3">{money(order.total_amount)}</h3>

      <div className="alert alert-warning small">
        Đây là chức năng thanh toán mô phỏng phục vụ bài tập lớn. Vui lòng không chuyển tiền thật.
      </div>

      <Alert {...fb} />

      <button
        className="btn btn-danger w-100 fw-bold"
        disabled={fb.busy}
        onClick={() =>
          fb.run(async () => {
            await shopAPI(`/orders/${order.id}/pay-demo`, token, 'POST');
            await onDone();
          })
        }
      >
        {fb.busy ? 'Đang xử lý...' : 'Mô phỏng thanh toán thành công'}
      </button>
    </div>
  );
}

export function ReturnRequest({ order, token, onDone }) {
  const [reason, setReason] = useState('');
  const fb = useFeedback();

  if (order.return_request) {
    return (
      <div className="alert alert-secondary mt-3">
        Đổi trả: {returnLabels[order.return_request.status]}
        {order.return_request.admin_note && ` · ${order.return_request.admin_note}`}
      </div>
    );
  }

  return (
    <form
      className="border rounded p-3 mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        fb.run(async () => {
          await shopAPI(`/orders/${order.id}/return`, token, 'POST', { reason });
          await onDone();
        });
      }}
    >
      <label>Yêu cầu đổi trả toàn bộ đơn (mô phỏng)</label>
      <textarea
        className="form-control mb-2"
        required
        minLength={5}
        maxLength={1000}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Lý do đổi trả"
      />
      <Alert {...fb} />
      <button className="btn btn-outline-danger" disabled={fb.busy}>
        Gửi yêu cầu
      </button>
    </form>
  );
}