import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  X,
  LogOut,
  Building2,
  LayoutDashboard,
  Bell,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Search,
  Megaphone,
} from "lucide-react";
import {
  CLIENT_URL,
  request,
  getSession,
  setSession,
  clearSession,
  canAny,
} from "./api.js";
import { NoAccess, ConfirmDialog } from "./ui.jsx";
import Dashboard from "./dashboard.jsx";
import PropertiesPage from "./properties.jsx";
import AdministratorsPage from "./administrators.jsx";
import BannerPage from "./banner.jsx";
import "./style.css";

const NAV = [
  {
    id: "dashboard",
    label: "Tổng quan",
    short: "Tổng quan",
    icon: LayoutDashboard,
    access: ["dashboard:view"],
  },
  {
    id: "properties",
    label: "Quản lý tin đăng",
    short: "Tin đăng",
    icon: Building2,
    access: ["properties:view"],
  },
  {
    id: "banner",
    label: "Quảng cáo & liên kết",
    short: "Quảng cáo",
    icon: Megaphone,
    access: ["settings:view"],
  },
  {
    id: "administrators",
    label: "Quản trị & Phân quyền",
    short: "Quản trị",
    icon: ShieldCheck,
    access: ["administrators:view", "roles:view", "activity_logs:view"],
  },
];

const canOpen = (item) => canAny(item.access);

// Trên điện thoại bảng hiển thị thành thẻ: gắn tên cột vào từng ô (data-label)
// để CSS hiện nhãn bên cạnh giá trị.
function useTableLabels() {
  useEffect(() => {
    let frame = 0;
    const label = () => {
      frame = 0;
      document.querySelectorAll(".data-table").forEach((table) => {
        const heads = [...table.querySelectorAll("thead th")].map((th) =>
          th.innerText.trim(),
        );
        table.querySelectorAll("tbody tr").forEach((row) => {
          [...row.children].forEach((cell, i) => {
            const text = cell.colSpan > 1 ? "" : heads[i] || "";
            if (cell.dataset.label !== text) cell.dataset.label = text;
          });
        });
      });
    };
    const observer = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(label);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    label();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
}

function Admin() {
  const [session, setSessionState] = useState(() => getSession());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [view, setView] = useState("dashboard");
  const [activities, setActivities] = useState(null);
  const [showNotif, setShowNotif] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [searchTarget, setSearchTarget] = useState("properties");
  const [globalSearch, setGlobalSearch] = useState(null);
  const onActivities = useCallback((value) => setActivities(value), []);
  useTableLabels();

  const token = session.token;
  const profile = session.profile;
  const available = NAV.filter(canOpen);
  const current = NAV.find((item) => item.id === view);
  const allowed = current ? canOpen(current) : false;
  const searchOptions = available.filter((item) =>
    ["properties", "administrators"].includes(item.id),
  );
  const effectiveTarget = searchOptions.some((item) => item.id === searchTarget)
    ? searchTarget
    : searchOptions[0]?.id || "";

  function navigate(id) {
    setView(id);
    setShowNotif(false);
  }

  function logout() {
    setConfirmLogout(false);
    clearSession();
    setSessionState({ token: "", profile: null, permissions: [] });
    setEmail("");
    setPassword("");
    setError("");
    setActivities(null);
    setView("dashboard");
    setShowNotif(false);
    setGlobalSearch(null);
  }

  async function login(e) {
    e.preventDefault();
    setError("");
    try {
      const r = await request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setSession({
        token: r.token,
        admin: r.admin,
        permissions: r.permissions,
      });
      setSessionState(getSession());
      setPassword("");
      setView("dashboard");
      setGlobalSearch(null);
    } catch (e) {
      setError(e.message);
    }
  }

  function submitSearch(e) {
    e.preventDefault();
    const value = searchInput.trim();
    if (!value || !effectiveTarget) return;
    setView(effectiveTarget);
    setGlobalSearch({ target: effectiveTarget, value, id: Date.now() });
    setShowNotif(false);
  }

  if (!token)
    return (
      <main className="login-wrap">
        <form className="login-card" onSubmit={login}>
          <img
            className="logo-img login-logo"
            src={import.meta.env.BASE_URL + "logo.png"}
            alt="MsSa"
          />
          <h1>Đăng nhập quản trị</h1>
          <p>Chỉ dành cho quản trị viên của website.</p>
          <label>
            Email
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
            />
          </label>
          <label>
            Mật khẩu
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <div className="notice">{error}</div>}
          <button className="btn primary full">Đăng nhập</button>
          <a href={CLIENT_URL}>← Về trang chủ</a>
        </form>
      </main>
    );

  const displayName =
    profile?.name || profile?.email || session.profile?.email || "Admin";

  return (
    <div className="admin-shell">
      <aside className="dash-sidebar">
        <div className="side-brand">
          <img
            className="logo-img"
            src={import.meta.env.BASE_URL + "logo.png"}
            alt="MsSa"
          />
          <small>ADMIN CONSOLE</small>
        </div>
        <nav className="side-nav">
          {available.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={view === item.id ? "active" : ""}
                onClick={() => navigate(item.id)}
              >
                <Icon size={18} /> <span>{item.label}</span>
                <em className="nav-short">{item.short}</em>
                <ChevronRight size={15} className="nav-arrow" />
              </button>
            );
          })}
        </nav>
        <div className="side-foot">
          <a href={CLIENT_URL} target="_blank" rel="noreferrer">
            <ExternalLink size={15} /> <span>Xem website</span>
            <em className="nav-short">Website</em>
          </a>
          <button type="button" className="side-logout" onClick={() => setConfirmLogout(true)}>
            <LogOut size={15} /> <span>Đăng xuất</span>
          </button>
        </div>
      </aside>
      <div className="dash-main">
        <header className="dash-topbar">
          <img
            className="logo-img topbar-logo"
            src={import.meta.env.BASE_URL + "logo.png"}
            alt="MsSa"
          />
          <div className="topbar-crumb">
            <span>Admin</span>
            <ChevronRight size={14} />
            <b>{current?.label || "Tổng quan"}</b>
          </div>
          {searchOptions.length > 0 && (
            <form className="topbar-search" onSubmit={submitSearch}>
              <Search size={16} />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm nhanh..."
                aria-label="Tìm kiếm trong trang quản trị"
              />
              <select
                value={effectiveTarget}
                onChange={(e) => setSearchTarget(e.target.value)}
                aria-label="Chọn khu vực tìm kiếm"
              >
                {searchOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              <button type="submit">Tìm</button>
            </form>
          )}
          <div className="topbar-right">
            <div className="notif-wrap">
              <button
                type="button"
                className="icon-btn"
                title="Thông báo"
                onClick={() => setShowNotif((v) => !v)}
              >
                <Bell size={18} />
                {activities?.created?.length ? <i className="notif-dot" /> : null}
              </button>
              {showNotif && (
                <div className="notif-panel">
                  <div className="notif-head">
                    <strong>Tin đăng mới</strong>
                    <button
                      type="button"
                      onClick={() => setShowNotif(false)}
                      title="Đóng"
                    >
                      <X size={15} />
                    </button>
                  </div>
                  {activities?.created?.length ? (
                    activities.created.slice(0, 4).map((a) => (
                      <div className="notif-row" key={a.id}>
                        <span className="activity-dot" />
                        <div>
                          <strong>{a.title}</strong>
                          <small>{a.subtitle}</small>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="mini-empty">Chưa có hoạt động</div>
                  )}
                </div>
              )}
            </div>
            <div className="topbar-profile">
              <span className="profile-avatar">
                {displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className="profile-email">
                <b>{displayName}</b>
                {profile?.roleName && <small>{profile.roleName}</small>}
              </span>
            </div>
            <button
              type="button"
              className="btn outline small topbar-logout"
              onClick={() => setConfirmLogout(true)}
              title="Đăng xuất"
            >
              <LogOut size={15} /> <span>Đăng xuất</span>
            </button>
          </div>
        </header>
        <div className="dash-content">
          {!allowed ? (
            <NoAccess />
          ) : view === "dashboard" ? (
            <Dashboard onActivities={onActivities} />
          ) : view === "properties" ? (
            <PropertiesPage
              searchRequest={
                globalSearch?.target === "properties" ? globalSearch : null
              }
            />
          ) : view === "banner" ? (
            <BannerPage />
          ) : (
            <AdministratorsPage
              searchRequest={
                globalSearch?.target === "administrators" ? globalSearch : null
              }
            />
          )}
        </div>
      </div>
      {confirmLogout && (
        <ConfirmDialog
          title="Đăng xuất"
          message="Bạn có chắc chắn muốn đăng xuất khỏi trang quản trị không?"
          confirmLabel="Đăng xuất"
          tone="danger"
          onConfirm={logout}
          onCancel={() => setConfirmLogout(false)}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<Admin />);
