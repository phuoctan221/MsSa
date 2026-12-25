import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  useNavigate,
  useParams,
  useSearchParams,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import {
  Search,
  MapPin,
  House,
  ArrowRight,
  Menu,
  X,
  Phone,
  Mail,
  MessageCircle,
  SlidersHorizontal,
  CheckCircle,
  Building2,
  Maximize2,
  ShieldCheck,
  BedDouble,
  Bath,
} from "lucide-react";
import "./style.css";
import { PROVINCES } from "./provinces.js";
// Bỏ dấu "/" thừa ở cuối để tránh gọi nhầm "//api/..." (server trả 404).
const API = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(
  /\/+$/,
  "",
);
const placeholder =
  "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1000&q=80";
const types = [
  "Nhà",
  "Nhà mặt tiền",
  "Nhà trong hẻm",
  "Biệt thự",
  "Căn hộ chung cư",
  "Phòng trọ",
  "Văn phòng",
  "Kho xưởng",
  "Mặt bằng",
  "Đất thổ cư",
  "Đất nền dự án",
  "Đất nông nghiệp",
  "Khác",
];
const provinces = PROVINCES;
async function request(path, options = {}) {
  const r = await fetch(API + path, {
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    },
  });
  let data;
  try {
    data = await r.json();
  } catch {
    throw Error("Không kết nối được máy chủ");
  }
  if (!r.ok) throw Error(data.error || "Có lỗi xảy ra");
  return data;
}
const money = (n, transaction) => {
  if (!Number.isFinite(Number(n))) return "Liên hệ";
  const v = Number(n);
  return (
    (v >= 1e9
      ? (v / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 2 }) + " tỷ"
      : v >= 1e6
        ? (v / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) +
          " triệu"
        : v.toLocaleString("vi-VN") + " đ") +
    (transaction === "rent" ? " / tháng" : "")
  );
};
// Liên hệ chung của website, dùng cho mọi tin đăng (có thể đổi trong client/.env).
const SITE_CONTACT = {
  name: import.meta.env.VITE_CONTACT_NAME || "MsSa",
  phone: import.meta.env.VITE_CONTACT_PHONE || "0905 011 527",
  zalo:
    import.meta.env.VITE_CONTACT_ZALO ??
    import.meta.env.VITE_CONTACT_PHONE ??
    "0905 011 527",
  email: import.meta.env.VITE_CONTACT_EMAIL || "",

};
const telHref = (value) => "tel:" + String(value).replace(/[^\d+]/g, "");
// Link YouTube → link nhúng; link khác trả về rỗng (hiển thị dạng liên kết).
const youtubeEmbed = (url) => {
  const m = String(url).match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/,
  );
  return m ? `https://www.youtube.com/embed/${m[1]}` : "";
};
const fmtDate = (value) =>
  value ? new Date(value).toLocaleDateString("vi-VN") : "—";
// Số Zalo hợp lệ (9–11 chữ số) mới tạo được link zalo.me.
const zaloDigits = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.length >= 9 && digits.length <= 11 ? digits : "";
};
function ScrollToTop() {
  const { pathname } = useLocation();
  // Dùng thân hàm có ngoặc nhọn: trình duyệt mới cho scrollTo trả về Promise,
  // nếu return ra ngoài React sẽ coi đó là hàm dọn dẹp và làm sập cả trang.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="header">
      <div className="container nav">
        <Link className="logo" to="/" aria-label="MsSa – Trang chủ">
          <img
            className="logo-img"
            src={import.meta.env.BASE_URL + "logo.png"}
            alt="MsSa"
            width="103"
            height="56"
          />
        </Link>
        <nav
          className={open ? "navlinks opened" : "navlinks"}
          onClick={() => setOpen(false)}
        >
          <Link to="/">Trang chủ</Link>
          <Link to="/nha-dat?transaction=sale">Nhà đất bán</Link>
          <Link to="/nha-dat?transaction=rent">Cho thuê</Link>
          <a href="#lien-he">Liên hệ</a>
        </nav>
        <Link className="nav-cta" to="/nha-dat">
          Khám phá nhà đất <ArrowRight size={16} />
        </Link>
        <button
          className="mobile-menu"
          aria-label="Menu"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
// Link Facebook do admin nhập (dùng cho footer và nút nổi).
function useFacebook() {
  const [facebook, setFacebook] = useState("");
  useEffect(() => {
    let cancelled = false;
    fetch(API + "/api/settings/social")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => !cancelled && setFacebook(data.facebook || ""))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return facebook;
}
const FacebookIcon = ({ size = 20 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    <path
      fill="currentColor"
      d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3z"
    />
  </svg>
);
function Footer() {
  const zalo = zaloDigits(SITE_CONTACT.zalo);
  return (
    <footer id="lien-he" className="footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link className="logo" to="/" aria-label="MsSa – Trang chủ">
            <img
              className="logo-img footer-logo"
              src={import.meta.env.BASE_URL + "logo-light.png"}
              alt="MsSa"
              width="132"
              height="72"
            />
          </Link>
          <p>Không gian sống lý tưởng bắt đầu từ một lựa chọn đúng đắn.</p>
        </div>
        <div>
          <strong>Khám phá</strong>
          <Link to="/nha-dat?transaction=sale">Nhà đất bán</Link>
          <Link to="/nha-dat?transaction=rent">Nhà cho thuê</Link>
          <Link to="/nha-dat">Tất cả bất động sản</Link>
        </div>
        <div>
          <strong>Liên hệ</strong>
          <ul className="contact-list">
            {SITE_CONTACT.phone && (
              <li>
                <Phone size={17} />
                <a href={telHref(SITE_CONTACT.phone)}>
                  Hotline: {SITE_CONTACT.phone}
                </a>
              </li>
            )}
            {zalo && (
              <li>
                <MessageCircle size={17} />
                <a
                  href={"https://zalo.me/" + zalo}
                  target="_blank"
                  rel="noreferrer"
                >
                  Zalo: {SITE_CONTACT.zalo}
                </a>
              </li>
            )}
            {SITE_CONTACT.email && (
              <li>
                <Mail size={17} />
                <a href={"mailto:" + SITE_CONTACT.email}>{SITE_CONTACT.email}</a>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>
          © {new Date().getFullYear()} MsSa Real Estate. All rights reserved.
        </span>
        <span className="footer-credit">
          Designed by{" "}
          <a
            href="https://www.facebook.com/phuoctannn"
            target="_blank"
            rel="noreferrer"
          >
            <b>ThomasDang</b>
          </a>
        </span>
      </div>
    </footer>
  );
}
function SearchBox({ compact = false }) {
  const nav = useNavigate();
  const [q, setQ] = useState(""),
    [transaction, setTransaction] = useState("sale"),
    [type, setType] = useState(""),
    [province, setProvince] = useState("");
  function submit(e) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (transaction) params.set("transaction", transaction);
    if (type) params.set("type", type);
    if (province) params.set("province", province);
    nav("/nha-dat?" + params);
  }
  return (
    <form
      className={"search-box " + (compact ? "compact" : "")}
      onSubmit={submit}
    >
      <div className="tabs">
        <button
          type="button"
          className={transaction === "sale" ? "active" : ""}
          onClick={() => setTransaction("sale")}
        >
          Mua nhà đất
        </button>
        <button
          type="button"
          className={transaction === "rent" ? "active" : ""}
          onClick={() => setTransaction("rent")}
        >
          Thuê nhà đất
        </button>
      </div>
      <div className="search-fields">
        <label className="keyword">
          <Search size={20} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm khu vực, dự án, tên đường..."
          />
        </label>
        <select
          aria-label="Loại bất động sản"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">Loại bất động sản</option>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Tỉnh thành"
          value={province}
          onChange={(e) => setProvince(e.target.value)}
        >
          <option value="">Toàn quốc</option>
          {provinces.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <button className="btn primary" type="submit">
          <Search size={18} /> Tìm kiếm
        </button>
      </div>
    </form>
  );
}
function PropertyCard({ item }) {
  return (
    <Link to={"/nha-dat/" + item._id} className="property-card">
      <div className="card-photo">
        <img
          loading="lazy"
          src={item.images?.[0] || placeholder}
          alt={item.title}
        />
        <span className="photo-badge">
          {item.transaction === "sale" ? "Cần bán" : "Cho thuê"}
        </span>
        {item.featured && <span className="featured-badge">Nổi bật</span>}
      </div>
      <div className="card-content">
        <span className="eyebrow">{item.type}</span>
        <h3>{item.title}</h3>
        <div className="location">
          <MapPin size={15} />
          {[item.district, item.province].filter(Boolean).join(", ")}
        </div>
        <div className="card-line">
          <strong>{money(item.price, item.transaction)}</strong>
          <div className="card-specs">
            {item.bedrooms > 0 && (
              <span title={`${item.bedrooms} phòng ngủ`}>
                <BedDouble size={15} />
                {item.bedrooms}
              </span>
            )}
            {item.bathrooms > 0 && (
              <span title={`${item.bathrooms} phòng tắm`}>
                <Bath size={15} />
                {item.bathrooms}
              </span>
            )}
            <span title="Diện tích">
              <Maximize2 size={15} />
              {item.area} m²
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
function Home() {
  const [items, setItems] = useState([]),
    [error, setError] = useState("");
  useEffect(() => {
    request("/api/properties")
      .then((d) => setItems(d.items))
      .catch((e) => setError(e.message));
  }, []);
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="pill">
              <span className="green-dot" /> KHÔNG GIAN SỐNG CỦA BẠN
            </span>
            <h1>
              Tìm nơi <em>an cư.</em>
              <br />
              Chọn nơi <em>an tâm.</em>
            </h1>
            <p>
              Khám phá những bất động sản được chọn lọc kỹ lưỡng, phù hợp với
              nhu cầu và phong cách sống của bạn.
            </p>
            <div className="hero-highlights">
              <span>
                <CheckCircle size={17} /> Thông tin rõ ràng
              </span>
              <span>
                <CheckCircle size={17} /> Kết nối trực tiếp
              </span>
            </div>
          </div>
          <div className="hero-image">
            <img
              src={import.meta.env.BASE_URL + "hero.jpg"}
              alt="MsSa bên sông Hàn, Đà Nẵng"
              fetchpriority="high"
            />
            <div className="hero-float">
              <b>Khám phá tổ ấm cùng MsSa</b>
            </div>
          </div>
        </div>
        <div className="container search-overlap">
          <SearchBox />
        </div>
      </section>
      <section className="section container">
        <div className="section-heading">
          <div>
            <span className="eyebrow green">BẤT ĐỘNG SẢN NỔI BẬT</span>
            <h2>Không gian đáng khám phá</h2>
            <p>Những lựa chọn mới dành cho bạn.</p>
          </div>
          <Link className="text-link" to="/nha-dat">
            Xem tất cả <ArrowRight size={18} />
          </Link>
        </div>
        {error ? (
          <p className="notice">{error}</p>
        ) : items.length ? (
          <div className="cards">
            {items.slice(0, 6).map((item) => (
              <PropertyCard key={item._id} item={item} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <Building2 size={35} />
            <h3>Chưa có bất động sản nào</h3>
            <p>Admin có thể đăng tin đầu tiên từ trang quản trị.</p>
          </div>
        )}
      </section>
      <section className="section soft">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow green">DANH MỤC</span>
              <h2>Bạn đang tìm kiếm điều gì?</h2>
            </div>
          </div>
          <div className="categories">
            <Link to="/nha-dat?transaction=sale">
              <House />
              <h3>Nhà đất bán</h3>
              <p>Tìm nơi an cư và đầu tư</p>
              <ArrowRight />
            </Link>
            <Link to="/nha-dat?transaction=rent">
              <Building2 />
              <h3>Nhà cho thuê</h3>
              <p>Không gian phù hợp ngân sách</p>
              <ArrowRight />
            </Link>
            <Link to="/nha-dat?type=Đất nền dự án">
              <MapPin />
              <h3>Đất nền</h3>
              <p>Khám phá tiềm năng tương lai</p>
              <ArrowRight />
            </Link>
          </div>
        </div>
      </section>
      <PromoBanner />
    </>
  );
}
const PRICE_STEPS = {
  sale: [500e6, 1e9, 2e9, 3e9, 5e9, 10e9, 20e9],
  rent: [3e6, 5e6, 10e6, 20e6, 50e6, 100e6],
};
function Listings() {
  const [params, setParams] = useSearchParams(),
    [data, setData] = useState({ items: [], total: 0, pages: 0 }),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState(params.get("q") || "");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const transaction = params.get("transaction") || "";
  const priceSteps =
    transaction === "rent"
      ? PRICE_STEPS.rent
      : transaction === "sale"
        ? PRICE_STEPS.sale
        : [...PRICE_STEPS.rent.slice(0, 4), ...PRICE_STEPS.sale];
  const activeFilters = ["transaction", "type", "province", "maxPrice", "minArea"]
    .filter((key) => params.get(key)).length;
  const set = (key, value) => {
    const n = new URLSearchParams(params);
    value ? n.set(key, value) : n.delete(key);
    n.delete("page");
    setParams(n);
  };
  const query = params.toString();
  const currentPage = Number(params.get("page") || 1);
  const goPage = (value) => {
    const n = new URLSearchParams(params);
    n.set("page", value);
    setParams(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  // Đồng bộ ô tìm kiếm khi URL đổi (nút Xóa bộ lọc, tìm từ trang chủ).
  useEffect(() => {
    setKeyword(params.get("q") || "");
  }, [params]);
  // Chờ người dùng gõ xong 400ms rồi mới gọi API.
  useEffect(() => {
    const value = keyword.trim();
    if (value === (params.get("q") || "")) return undefined;
    const timer = setTimeout(() => set("q", value), 400);
    return () => clearTimeout(timer);
  }, [keyword]);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    request("/api/properties?" + query)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [query]);
  const pageNumbers = (() => {
    const total = data.pages || 0;
    const start = Math.max(1, Math.min(currentPage - 2, total - 4));
    return Array.from(
      { length: Math.min(5, total) },
      (_, i) => start + i,
    );
  })();
  return (
    <main className="container listing-page">
      <div className="page-heading">
        <span className="eyebrow green">KHÁM PHÁ</span>
        <h1>Bất động sản dành cho bạn</h1>
        <p>Tìm kiếm theo nhu cầu và khu vực yêu thích.</p>
      </div>
      <div className="listing-layout">
        <button
          type="button"
          className="filter-toggle"
          onClick={() => setFiltersOpen((v) => !v)}
          aria-expanded={filtersOpen}
        >
          <SlidersHorizontal size={18} /> Bộ lọc
          {activeFilters > 0 && <span className="filter-count">{activeFilters}</span>}
          <span className="filter-toggle-hint">{filtersOpen ? "Thu gọn" : "Mở"}</span>
        </button>
        <aside className={"filter-panel" + (filtersOpen ? " open" : "")}>
          <h3>
            <SlidersHorizontal size={19} /> Bộ lọc tìm kiếm
          </h3>
          <label>
            Loại giao dịch
            <select
              value={transaction}
              onChange={(e) => {
                const n = new URLSearchParams(params);
                e.target.value
                  ? n.set("transaction", e.target.value)
                  : n.delete("transaction");
                // Mức giá bán và giá thuê khác nhau: đổi loại thì bỏ giá đã chọn.
                n.delete("maxPrice");
                n.delete("page");
                setParams(n);
              }}
            >
              <option value="">Tất cả</option>
              <option value="sale">Cần bán</option>
              <option value="rent">Cho thuê</option>
            </select>
          </label>
          <label>
            Loại bất động sản
            <select
              value={params.get("type") || ""}
              onChange={(e) => set("type", e.target.value)}
            >
              <option value="">Tất cả</option>
              {types.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Tỉnh / Thành phố
            <select
              value={params.get("province") || ""}
              onChange={(e) => set("province", e.target.value)}
            >
              <option value="">Toàn quốc</option>
              {provinces.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Giá tối đa
            <select
              value={params.get("maxPrice") || ""}
              onChange={(e) => set("maxPrice", e.target.value)}
            >
              <option value="">Không giới hạn</option>
              {priceSteps.map((v) => (
                <option key={v} value={v}>
                  {money(v)}
                  {transaction === "rent" ? " / tháng" : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            Diện tích tối thiểu
            <select
              value={params.get("minArea") || ""}
              onChange={(e) => set("minArea", e.target.value)}
            >
              <option value="">Tất cả</option>
              {[30, 50, 70, 100, 150, 200, 300].map((v) => (
                <option key={v} value={v}>
                  {v} m²
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn outline full"
            onClick={() => {
              setParams({});
              setFiltersOpen(false);
            }}
          >
            Xóa bộ lọc
          </button>
        </aside>
        <div>
          <div className="result-head">
            <strong>
              {loading ? "Đang tải..." : `${data.total} bất động sản`}
            </strong>
            <select
              className="sort-select"
              aria-label="Sắp xếp"
              value={params.get("sort") || ""}
              onChange={(e) => set("sort", e.target.value)}
            >
              <option value="">Mới nhất</option>
              <option value="price_asc">Giá thấp → cao</option>
              <option value="price_desc">Giá cao → thấp</option>
              <option value="area_desc">Diện tích lớn nhất</option>
            </select>
            <div className="inline-search">
              <Search size={17} />
              <input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm theo từ khóa..."
              />
            </div>
          </div>
          {error ? (
            <div className="notice">{error}</div>
          ) : data.items.length ? (
            <div className="cards listing-cards">
              {data.items.map((i) => (
                <PropertyCard key={i._id} item={i} />
              ))}
            </div>
          ) : !loading ? (
            <div className="empty">
              <Search />
              <h3>Không tìm thấy bất động sản</h3>
              <p>Hãy thử thay đổi bộ lọc tìm kiếm.</p>
            </div>
          ) : null}
          {data.pages > 1 && (
            <div className="pagination">
              <button
                disabled={currentPage <= 1}
                onClick={() => goPage(currentPage - 1)}
                aria-label="Trang trước"
              >
                ‹
              </button>
              {pageNumbers.map((n) => (
                <button
                  key={n}
                  className={currentPage === n ? "active" : ""}
                  onClick={() => goPage(n)}
                >
                  {n}
                </button>
              ))}
              <button
                disabled={currentPage >= data.pages}
                onClick={() => goPage(currentPage + 1)}
                aria-label="Trang sau"
              >
                ›
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
function Detail() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams(),
    [item, setItem] = useState(null),
    [error, setError] = useState(""),
    [photo, setPhoto] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setItem(null);
    setError("");
    setPhoto(0);
    request("/api/properties/" + id)
      .then((d) => {
        if (cancelled) return;
        setItem(d);
        document.title = `${d.title} | MsSa`;
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
      document.title = "MsSa | Bất động sản";
    };
  }, [id]);
  if (error)
    return (
      <div className="container empty">
        <h3>{error}</h3>
        <p>Tin đăng có thể đã bị ẩn hoặc không còn tồn tại.</p>
        <Link className="btn outline" to="/nha-dat">
          Xem các bất động sản khác
        </Link>
      </div>
    );
  if (!item) return <div className="container empty">Đang tải...</div>;
  const photos = item.images?.length ? item.images : [placeholder];
  // Mọi tin đều liên hệ qua số chung của MsSa.
  const phone = SITE_CONTACT.phone;
  const zalo = zaloDigits(SITE_CONTACT.zalo);
  return (
    <main className="container detail">
      <Link
        className="back"
        to="/nha-dat"
        onClick={(e) => {
          // Mở từ danh sách trong web: quay lại đúng trang/bộ lọc trước đó.
          if (location.key !== "default") {
            e.preventDefault();
            navigate(-1);
          }
        }}
      >
        ← Quay lại danh sách
      </Link>
      <span className="eyebrow green">
        {item.transaction === "sale"
          ? "BẤT ĐỘNG SẢN BÁN"
          : "BẤT ĐỘNG SẢN CHO THUÊ"}
      </span>
      <h1>{item.title}</h1>
      <p className="location">
        <MapPin size={18} />
        {[item.address, item.street, item.ward, item.district, item.province]
          .filter(Boolean)
          .join(", ")}
      </p>
      <div className="detail-grid">
        <div>
          <div className="detail-photo">
            <img src={photos[photo]} alt={item.title} />
          </div>
          <div className="thumbs">
            {photos.map((src, i) => (
              <button
                key={i}
                className={i === photo ? "selected" : ""}
                onClick={() => setPhoto(i)}
              >
                <img src={src} alt={"Ảnh " + (i + 1)} />
              </button>
            ))}
          </div>
          <div className="detail-panel">
            <h2>Thông tin bất động sản</h2>
            <div className="facts">
              <div>
                <span>Loại hình</span>
                <strong>{item.type}</strong>
              </div>
              <div>
                <span>Diện tích</span>
                <strong>{item.area} m²</strong>
              </div>
              <div>
                <span>Phòng ngủ</span>
                <strong>{item.bedrooms || "—"}</strong>
              </div>
              <div>
                <span>Phòng tắm</span>
                <strong>{item.bathrooms || "—"}</strong>
              </div>
              <div>
                <span>Hướng</span>
                <strong>{item.direction || "—"}</strong>
              </div>
              <div>
                <span>Giao dịch</span>
                <strong>
                  {item.transaction === "sale" ? "Cần bán" : "Cho thuê"}
                </strong>
              </div>
              <div>
                <span>Pháp lý</span>
                <strong>{item.legalStatus?.trim() || "—"}</strong>
              </div>
              <div>
                <span>Ngày đăng</span>
                <strong>{fmtDate(item.createdAt)}</strong>
              </div>
              <div>
                <span>Mã tin</span>
                <strong>{item._id.slice(-6).toUpperCase()}</strong>
              </div>
            </div>
          </div>
          <div className="detail-panel">
            <h2>Mô tả chi tiết</h2>
            <p className="description">
              {item.description || "Chưa có mô tả."}
            </p>
          </div>
          {item.videos?.length > 0 && (
            <div className="detail-panel">
              <h2>Video</h2>
              <div className="videos">
                {item.videos.map((url, i) =>
                  youtubeEmbed(url) ? (
                    <iframe
                      key={url + i}
                      src={youtubeEmbed(url)}
                      title={`Video ${i + 1}`}
                      allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      loading="lazy"
                    />
                  ) : (
                    <a key={url + i} href={url} target="_blank" rel="noreferrer">
                      Xem video {i + 1}
                    </a>
                  ),
                )}
              </div>
            </div>
          )}
        </div>
        <aside className="contact-card">
          <span>Giá bất động sản</span>
          <div className="detail-price">
            {money(item.price, item.transaction)}
          </div>
          <div className="divider" />
          <h3>Liên hệ tư vấn</h3>
          <p>
            Liên hệ {SITE_CONTACT.name} để biết thêm thông tin về bất động sản
            này.
          </p>
          {phone ? (
            <a className="btn primary full" href={telHref(phone)}>
              <Phone size={18} /> {phone}
            </a>
          ) : null}
          {zalo && (
            <a
              className="btn outline full"
              target="_blank"
              rel="noreferrer"
              href={"https://zalo.me/" + zalo}
            >
              <MessageCircle size={18} /> Nhắn Zalo
            </a>
          )}
          {!phone && !zalo && (
            <p>Thông tin liên hệ đang được cập nhật.</p>
          )}
          <small>
            <ShieldCheck size={15} /> Vui lòng xác minh thông tin trước giao
            dịch.
          </small>
        </aside>
      </div>
    </main>
  );
}
class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error("Lỗi giao diện:", error, info?.componentStack);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="container empty">
        <h3>Đã xảy ra lỗi khi hiển thị trang</h3>
        <p>Vui lòng tải lại trang hoặc quay về trang chủ.</p>
        <a className="btn outline" href="/">
          Về trang chủ
        </a>
      </div>
    );
  }
}
// Banner quảng cáo cuối trang chủ: nội dung do admin chỉnh trong trang quản trị.
const DEFAULT_BANNER = {
  enabled: true,
  eyebrow: "MS SA REAL ESTATE",
  title: "Bạn cần tư vấn mua, bán hoặc thuê?",
  description: "Liên hệ ngay để được tư vấn miễn phí và xem nhà nhanh chóng.",
  buttonText: "Xem bất động sản",
  buttonLink: "/nha-dat",
  image: "",
  theme: "green",
};
function PromoBanner() {
  const [banner, setBanner] = useState(null);
  useEffect(() => {
    let cancelled = false;
    fetch(API + "/api/settings/home-banner")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => !cancelled && setBanner({ ...DEFAULT_BANNER, ...data }))
      .catch(() => !cancelled && setBanner(DEFAULT_BANNER));
    return () => {
      cancelled = true;
    };
  }, []);
  if (!banner) return <section className="contact-strip placeholder" />;
  if (!banner.enabled) return null;
  const link = banner.buttonLink || "";
  const external = /^https?:\/\//i.test(link);
  const button =
    banner.buttonText && link ? (
      external ? (
        <a className="btn light" href={link} target="_blank" rel="noreferrer">
          {banner.buttonText} <ArrowRight size={18} />
        </a>
      ) : (
        <Link className="btn light" to={link}>
          {banner.buttonText} <ArrowRight size={18} />
        </Link>
      )
    ) : null;
  // Có ảnh: chỉ hiện ảnh nằm ngang theo đúng tỉ lệ gốc, không phủ màu/chữ.
  if (banner.image) {
    const img = (
      <img
        className="banner-image-only"
        src={banner.image}
        alt={banner.title || "Banner"}
      />
    );
    return (
      <section className="banner-image-section">
        {link ? (
          external ? (
            <a href={link} target="_blank" rel="noreferrer">
              {img}
            </a>
          ) : (
            <Link to={link}>{img}</Link>
          )
        ) : (
          img
        )}
      </section>
    );
  }
  return (
    <section
      className={`contact-strip theme-${banner.theme || "green"}${
        banner.image ? " has-image" : ""
      }`}
      style={banner.image ? { "--banner-image": `url("${banner.image}")` } : undefined}
    >
      <div className="container">
        <div>
          {banner.eyebrow && <span className="eyebrow">{banner.eyebrow}</span>}
          <h2>{banner.title}</h2>
          {banner.description && <p>{banner.description}</p>}
        </div>
        {button}
      </div>
    </section>
  );
}

// Nút liên hệ nổi góc phải: Facebook (link do admin nhập) ở trên, Zalo ở dưới.
function FloatingContacts() {
  const facebook = useFacebook();
  const zalo = zaloDigits(SITE_CONTACT.zalo);
  if (!zalo && !facebook) return null;
  return (
    <div className="float-contacts">
      {facebook && (
        <a
          className="float-btn facebook-float"
          href={facebook}
          target="_blank"
          rel="noreferrer"
          aria-label={`Facebook của ${SITE_CONTACT.name}`}
          title="Facebook"
        >
          <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
            <path
              fill="currentColor"
              d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3z"
            />
          </svg>
        </a>
      )}
      {zalo && (
        <a
          className="float-btn zalo-float"
          href={"https://zalo.me/" + zalo}
          target="_blank"
          rel="noreferrer"
          aria-label={`Nhắn Zalo cho ${SITE_CONTACT.name}`}
          title={`Nhắn Zalo ${SITE_CONTACT.zalo}`}
        >
          <span>Zalo</span>
        </a>
      )}
    </div>
  );
}
function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Header />
      <ErrorBoundary>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/nha-dat" element={<Listings />} />
        <Route path="/nha-dat/:id" element={<Detail />} />
        <Route
          path="*"
          element={
            <div className="container empty">
              <h3>Không tìm thấy trang</h3>
              <Link className="btn outline" to="/">
                Về trang chủ
              </Link>
            </div>
          }
        />
      </Routes>
      </ErrorBoundary>
      <Footer />
      <FloatingContacts />
    </BrowserRouter>
  );
}
createRoot(document.getElementById("root")).render(<App />);
