import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  ImagePlus,
  RotateCcw,
  Save,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { request, authHeaders, can, CLIENT_URL } from "./api.js";
import { Toast } from "./ui.jsx";

const THEMES = [
  { value: "green", label: "Xanh lá", color: "#0d694e" },
  { value: "dark", label: "Xanh đậm", color: "#16302a" },
  { value: "orange", label: "Cam", color: "#c2410c" },
  { value: "blue", label: "Xanh dương", color: "#1d4ed8" },
];
const QUICK_LINKS = [
  { label: "Tất cả bất động sản", value: "/nha-dat" },
  { label: "Nhà đất bán", value: "/nha-dat?transaction=sale" },
  { label: "Nhà cho thuê", value: "/nha-dat?transaction=rent" },
];

// Ô sửa link nút Facebook nổi (ở trên nút Zalo, góc phải trang khách).
function SocialCard({ editable, onToast }) {
  const [facebook, setFacebook] = useState(null);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let cancelled = false;
    request("/api/admin/settings/social", { headers: authHeaders() })
      .then((r) => {
        if (cancelled) return;
        setFacebook(r.social.facebook || "");
        setSaved(r.social.facebook || "");
      })
      .catch((e) => !cancelled && onToast({ type: "error", message: e.message }));
    return () => {
      cancelled = true;
    };
  }, [onToast]);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await request("/api/admin/settings/social", {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({ facebook }),
      });
      setFacebook(r.social.facebook);
      setSaved(r.social.facebook);
      onToast({
        type: "success",
        message: r.social.facebook
          ? "Đã lưu link Facebook. Nút đã hiện trên trang khách."
          : "Đã xóa link, nút Facebook đã ẩn.",
      });
    } catch (err) {
      onToast({ type: "error", message: err.message });
    } finally {
      setBusy(false);
    }
  }

  if (facebook === null) return null;
  const dirty = facebook.trim() !== saved;
  return (
    <form className="dash-card social-card" onSubmit={save}>
      <div className="social-head">
        <span className="social-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22">
            <path
              fill="currentColor"
              d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3z"
            />
          </svg>
        </span>
        <div>
          <h2>Nút Facebook</h2>
          <p>
            Nút tròn xanh nằm trên nút Zalo ở góc phải trang khách. Dán link bất
            kỳ (trang Facebook, nhóm, Messenger, website…). Để trống để ẩn nút.
          </p>
        </div>
      </div>
      <div className="social-row">
        <input
          type="url"
          value={facebook}
          onChange={(e) => setFacebook(e.target.value)}
          placeholder="https://..."
          maxLength={500}
          disabled={!editable}
          aria-label="Link Facebook"
        />
        {saved && (
          <a className="btn outline" href={saved} target="_blank" rel="noreferrer">
            <ExternalLink size={16} /> Mở thử
          </a>
        )}
        {editable && (
          <button className="btn primary" disabled={busy || !dirty}>
            <Save size={16} /> {busy ? "Đang lưu..." : dirty ? "Lưu link" : "Đã lưu"}
          </button>
        )}
      </div>
    </form>
  );
}

export default function BannerPage() {
  const editable = can("settings:edit");
  const [banner, setBanner] = useState(null);
  const [saved, setSaved] = useState(null);
  const [defaults, setDefaults] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState(null);
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    let cancelled = false;
    request("/api/admin/settings/home-banner", { headers: authHeaders() })
      .then((r) => {
        if (cancelled) return;
        setBanner(r.banner);
        setSaved(r.banner);
        setDefaults(r.defaults);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const set = (field) => (e) =>
    setBanner((v) => ({
      ...v,
      [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
    }));
  const dirty = banner && saved && JSON.stringify(banner) !== JSON.stringify(saved);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await request("/api/admin/settings/home-banner", {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify(banner),
      });
      setBanner(r.banner);
      setSaved(r.banner);
      setToast({ type: "success", message: "Đã lưu banner. Trang chủ đã cập nhật." });
    } catch (err) {
      setToast({ type: "error", message: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function upload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setToast({ type: "error", message: "Ảnh vượt quá 5MB" });
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const r = await request("/api/admin/upload", {
        method: "POST",
        headers: authHeaders(),
        body: fd,
      });
      setBanner((v) => ({ ...v, image: r.url }));
    } catch (err) {
      setToast({ type: "error", message: err.message });
    } finally {
      setUploading(false);
    }
  }

  if (error) return <div className="notice">{error}</div>;
  if (!banner) return <div className="table-state">Đang tải...</div>;

  const theme = THEMES.find((t) => t.value === banner.theme) || THEMES[0];

  return (
    <div className="module-page">
      <div className="module-head">
        <div>
          <div className="breadcrumb">
            <span>Admin</span> / <b>Quảng cáo & liên kết</b>
          </div>
          <h1>Quảng cáo & liên kết</h1>
          <p>
            Banner nổi bật ở cuối trang chủ và nút Facebook ở góc phải trang
            khách.
          </p>
        </div>
        <a className="btn outline" href={CLIENT_URL} target="_blank" rel="noreferrer">
          <ExternalLink size={16} /> Xem trang chủ
        </a>
      </div>

      <SocialCard editable={editable} onToast={setToast} />

      <h2 className="section-title">Banner quảng cáo trang chủ</h2>
      <div className="banner-layout">
        <form className="dash-card banner-form" onSubmit={save}>
          <label className="switch-row">
            <input
              type="checkbox"
              checked={banner.enabled}
              onChange={set("enabled")}
              disabled={!editable}
            />
            <span>
              <b>Hiển thị banner trên trang chủ</b>
              <small>Tắt để ẩn hẳn khối này.</small>
            </span>
          </label>

          <label>
            Dòng chữ nhỏ phía trên
            <input
              value={banner.eyebrow}
              maxLength={60}
              onChange={set("eyebrow")}
              placeholder="VD: ƯU ĐÃI THÁNG 12"
              disabled={!editable}
            />
          </label>
          <label>
            Tiêu đề *
            <input
              required
              value={banner.title}
              maxLength={120}
              onChange={set("title")}
              placeholder="VD: Mở bán căn hộ view sông Hàn"
              disabled={!editable}
            />
          </label>
          <label>
            Mô tả
            <textarea
              rows={3}
              value={banner.description}
              maxLength={300}
              onChange={set("description")}
              placeholder="VD: Chiết khấu 5% cho 10 khách hàng đầu tiên. Gọi ngay 0905 011 527."
              disabled={!editable}
            />
            <small className="field-hint">{banner.description.length}/300</small>
          </label>

          <div className="banner-row">
            <label>
              Chữ trên nút
              <input
                value={banner.buttonText}
                maxLength={40}
                onChange={set("buttonText")}
                placeholder="VD: Xem ngay"
                disabled={!editable}
              />
            </label>
            <label>
              Link của nút
              <input
                value={banner.buttonLink}
                maxLength={500}
                onChange={set("buttonLink")}
                placeholder="/nha-dat hoặc https://..."
                list="banner-links"
                disabled={!editable}
              />
              <datalist id="banner-links">
                {QUICK_LINKS.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </datalist>
            </label>
          </div>
          <small className="field-hint">
            Để trống chữ hoặc link thì banner không có nút. Link trong web bắt đầu
            bằng “/”, link ngoài bắt đầu bằng “https://”. Muốn dẫn tới một tin cụ
            thể: mở tin trên trang chủ rồi chép phần sau tên miền (VD
            /nha-dat/6750…).
          </small>

          <div className="banner-field">
            <span className="field-label">Màu nền</span>
            <div className="theme-options">
              {THEMES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  className={banner.theme === t.value ? "active" : ""}
                  onClick={() => setBanner((v) => ({ ...v, theme: t.value }))}
                  disabled={!editable}
                >
                  <i style={{ background: t.color }} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="banner-field">
            <span className="field-label">Ảnh nền (không bắt buộc)</span>
            {banner.image ? (
              <div className="banner-image-row">
                <img src={banner.image} alt="" />
                {editable && (
                  <button
                    type="button"
                    className="btn outline small"
                    onClick={() => setBanner((v) => ({ ...v, image: "" }))}
                  >
                    <Trash2 size={15} /> Bỏ ảnh
                  </button>
                )}
              </div>
            ) : null}
            {editable && (
              <label className={"upload-btn" + (uploading ? " disabled" : "")}>
                <ImagePlus size={17} />
                {uploading
                  ? "Đang tải ảnh..."
                  : banner.image
                    ? "Đổi ảnh khác"
                    : "Chọn ảnh (ngang, khoảng 1920 × 600px)"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  disabled={uploading}
                  onChange={upload}
                />
              </label>
            )}
            <small className="field-hint">
              Ảnh hiện bên phải, phía trái phủ màu nền để chữ luôn dễ đọc.
            </small>
          </div>

          {editable && (
            <div className="banner-actions">
              <button
                type="button"
                className="btn outline"
                onClick={() => setBanner({ ...defaults })}
                title="Đưa về nội dung ban đầu (chưa lưu)"
              >
                <RotateCcw size={16} /> Nội dung mặc định
              </button>
              <button className="btn primary" disabled={busy || !dirty}>
                <Save size={16} /> {busy ? "Đang lưu..." : dirty ? "Lưu banner" : "Đã lưu"}
              </button>
            </div>
          )}
        </form>

        <div className="banner-preview-wrap">
          <span className="field-label">Xem trước</span>
          {banner.enabled ? (
            <section
              className={"banner-preview" + (banner.image ? " has-image" : "")}
              style={{
                "--banner-bg": theme.color,
                ...(banner.image ? { "--banner-image": `url("${banner.image}")` } : {}),
              }}
            >
              <div>
                {banner.eyebrow && <span className="eyebrow">{banner.eyebrow}</span>}
                <h2>{banner.title || "Tiêu đề banner"}</h2>
                {banner.description && <p>{banner.description}</p>}
              </div>
              {banner.buttonText && banner.buttonLink && (
                <span className="preview-btn">
                  {banner.buttonText} <ArrowRight size={16} />
                </span>
              )}
            </section>
          ) : (
            <div className="banner-off">Banner đang tắt, trang chủ sẽ không hiện khối này.</div>
          )}
        </div>
      </div>
      <Toast toast={toast} onClose={closeToast} />
    </div>
  );
}
