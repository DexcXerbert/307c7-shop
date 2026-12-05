import { useState } from "react";
import { Link } from "react-router";
import "./SupportWidget.css";

const QUICK_QUESTIONS = [
  "Tư vấn laptop học tập & code cho sinh viên",
  "Hỗ trợ chọn laptop Gaming / đồ họa",
  "Chính sách bảo hành & ưu đãi Giáng sinh",
];

function SupportWidget() {
  const [open, setOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState(QUICK_QUESTIONS[0]);

  return (
    <div className="support-widget-wrap">
      {open && (
        <div className="support-popup" role="dialog" aria-label="Tư vấn khách hàng 307C7">
          <div className="support-popup__header">
            <div>
              <strong>Tư vấn viên 307C7</strong>
              <div className="support-popup__status">
                <span className="support-dot" /> Hỗ trợ sinh viên nhanh chóng
              </div>
            </div>
            <button
              type="button"
              className="support-popup__close"
              aria-label="Đóng khung tư vấn"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>

          <div className="support-popup__body">
            <p className="support-popup__greeting">
              Chào bạn! Bạn đang cần hỗ trợ chọn thiết bị nào cho mùa Giáng sinh này?
            </p>

            <div className="support-topics">
              {QUICK_QUESTIONS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  className={`support-topic-btn ${
                    selectedTopic === topic ? "is-active" : ""
                  }`}
                  onClick={() => setSelectedTopic(topic)}
                >
                  {topic}
                </button>
              ))}
            </div>

            <div className="support-popup__actions">
              <Link
                to="/san-pham"
                className="btn btn-danger btn-sm w-100 fw-semibold"
                onClick={() => setOpen(false)}
              >
                Xem sản phẩm phù hợp →
              </Link>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        className="support-fab-btn"
        aria-label="Tư vấn khách hàng"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="support-fab-btn__icon" aria-hidden="true">
          <i className="bi bi-headset" />
        </span>
        <span className="support-fab-btn__text">Tư vấn</span>
      </button>
    </div>
  );
}

export default SupportWidget;