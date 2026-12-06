import React, { useEffect } from "react";
import { X, ChevronLeft, ChevronRight, AlertTriangle, CheckCircle2 } from "lucide-react";

export function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [toast, onClose]);
  if (!toast) return null;
  const Icon = toast.type === "error" ? AlertTriangle : CheckCircle2;
  return (
    <div className={`toast ${toast.type || "success"}`} role="status">
      <Icon size={18} />
      <span>{toast.message}</span>
      <button type="button" onClick={onClose} title="Đóng">
        <X size={15} />
      </button>
    </div>
  );
}

export function Modal({ title, subtitle, onClose, children, footer, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className={`modal-card${wide ? " wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <small>{subtitle}</small>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} title="Đóng">
            <X size={17} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel, tone, onConfirm, onCancel }) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn outline" onClick={onCancel}>
            Hủy
          </button>
          <button
            type="button"
            className={`btn ${tone === "danger" ? "danger" : "primary"}`}
            onClick={onConfirm}
          >
            {confirmLabel || "Xác nhận"}
          </button>
        </>
      }
    >
      <p className="confirm-message">{message}</p>
    </Modal>
  );
}

export function StatusBadge({ value, map }) {
  const labels = map || {
    active: "Hoạt động",
    inactive: "Không hoạt động",
    suspended: "Tạm ngưng",
    banned: "Bị cấm",
  };
  return (
    <span className={`badge badge-${value}`}>
      {labels[value] || value}
    </span>
  );
}

export function Pagination({ page, pages, total, limit, onPage, onLimit }) {
  return (
    <div className="pagination">
      <span>
        Tổng <b>{(total || 0).toLocaleString("vi-VN")}</b> kết quả · Trang {page}/{Math.max(1, pages || 1)}
      </span>
      <div className="pagination-right">
        <label>
          Hiện
          <select
            value={limit}
            onChange={(e) => onLimit(Number(e.target.value))}
          >
            {[10, 20, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="icon-btn"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          title="Trang trước"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          className="icon-btn"
          disabled={page >= (pages || 1)}
          onClick={() => onPage(page + 1)}
          title="Trang sau"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

export function Avatar({ name, src, size = 34 }) {
  return src ? (
    <img className="user-avatar" src={src} alt="" style={{ width: size, height: size }} />
  ) : (
    <span
      className="user-avatar fallback"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {(name || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

export function StateView({ loading, error, empty, onRetry, children }) {
  if (loading) return <div className="table-state">Đang tải dữ liệu...</div>;
  if (error) return <div className="table-state error">{error}</div>;
  if (empty) return <div className="table-state">Không có dữ liệu phù hợp.</div>;
  return children;
}

export function SortHeader({ field, label, sortBy, sortOrder, onSort }) {
  return (
    <th>
      <button type="button" className="sort-btn" onClick={() => onSort(field)}>
        {label}
        {sortBy === field && <span>{sortOrder === "asc" ? " ↑" : " ↓"}</span>}
      </button>
    </th>
  );
}

export function MediaGallery({ images = [], videos = [] }) {
  if (!images.length && !videos.length)
    return <div className="mini-empty">Chưa có ảnh hoặc video</div>;
  return (
    <div className="media-gallery">
      {images.map((src, index) => (
        <a key={`image-${index}`} href={src} target="_blank" rel="noreferrer">
          <img src={src} alt={`Hình ảnh ${index + 1}`} />
        </a>
      ))}
      {videos.map((src, index) =>
        /\.(mp4|webm|ogg)(\?|$)/i.test(src) ? (
          <video key={`video-${index}`} src={src} controls />
        ) : (
          <a
            key={`video-${index}`}
            className="video-link"
            href={src}
            target="_blank"
            rel="noreferrer"
          >
            Video {index + 1}
          </a>
        ),
      )}
    </div>
  );
}

export function HistoryTimeline({ items = [], loading, render }) {
  if (loading) return <div className="table-state">Đang tải lịch sử...</div>;
  if (!items.length) return <div className="mini-empty">Chưa có lịch sử</div>;
  return (
    <ol className="timeline">
      {items.map((item, index) => {
        const row = render ? render(item) : {};
        return (
          <li key={item._id || index}>
            <span className="timeline-dot" />
            <div>
              <strong>{row.title || item.status || item.action}</strong>
              {row.subtitle && <small>{row.subtitle}</small>}
              <time>
                {row.time
                  ? new Date(row.time).toLocaleString("vi-VN", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "—"}
              </time>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function NoAccess() {
  return (
    <div className="no-access">
      <AlertTriangle size={20} />
      <div>
        <strong>Không có quyền truy cập</strong>
        <span>Tài khoản của bạn không được cấp quyền xem module này.</span>
      </div>
    </div>
  );
}
