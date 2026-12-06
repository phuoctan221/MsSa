export const API = import.meta.env.VITE_API_URL || "http://localhost:4000";
export const CLIENT_URL =
  import.meta.env.VITE_CLIENT_URL || "http://localhost:5174";

const TOKEN_KEY = "mssa_token";
const PROFILE_KEY = "mssa_profile";
const PERMISSIONS_KEY = "mssa_permissions";

function readJson(key, fallback) {
  try {
    const value = sessionStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export function setSession({ token, admin, permissions }) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(PROFILE_KEY, JSON.stringify(admin || null));
  sessionStorage.setItem(PERMISSIONS_KEY, JSON.stringify(permissions || []));
}

export function clearSession() {
  [TOKEN_KEY, PROFILE_KEY, PERMISSIONS_KEY].forEach((key) =>
    sessionStorage.removeItem(key),
  );
}

export function getSession() {
  const token = sessionStorage.getItem(TOKEN_KEY) || "";
  if (!token) return { token: "", profile: null, permissions: [] };
  return {
    token,
    profile: readJson(PROFILE_KEY, null),
    permissions: readJson(PERMISSIONS_KEY, []),
  };
}

export function getPermissions() {
  return readJson(PERMISSIONS_KEY, []);
}

export function can(permission) {
  const granted = getPermissions();
  return granted.includes("*") || granted.includes(permission);
}

export function canAny(permissions = []) {
  return permissions.some(can);
}

export async function request(path, options = {}) {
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
    throw Error(
      r.status === 429
        ? "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút"
        : "Không kết nối được máy chủ",
    );
  }
  // Phiên đăng nhập hết hạn (JWT 8 giờ): xóa phiên và quay về trang đăng nhập.
  if (r.status === 401 && options.headers?.Authorization) {
    clearSession();
    window.location.reload();
    throw Error("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại");
  }
  if (!r.ok) throw Error(data.error || "Có lỗi xảy ra");
  return data;
}

export function authHeaders() {
  return {
    Authorization: "Bearer " + sessionStorage.getItem(TOKEN_KEY),
  };
}

export function money(n, transaction) {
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
}

// Đọc số tiền thành chữ: 9000 → "9 nghìn đồng", 1250000000 → "1 tỷ 250 triệu đồng".
export function moneyWords(n) {
  const value = Math.floor(Number(n));
  if (!Number.isFinite(value) || value <= 0) return "";
  const parts = [];
  let rest = value;
  for (const [unit, name] of [
    [1e9, "tỷ"],
    [1e6, "triệu"],
    [1e3, "nghìn"],
  ]) {
    const count = Math.floor(rest / unit);
    if (count) parts.push(`${count.toLocaleString("vi-VN")} ${name}`);
    rest %= unit;
  }
  if (rest) parts.push(String(rest));
  return parts.join(" ") + " đồng";
}
