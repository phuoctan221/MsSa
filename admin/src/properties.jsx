import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Eye,
  Pencil,
  Trash2,
  RefreshCw,
  Star,
  UploadCloud,
  X,
  ExternalLink,
  FileClock,
  Building2,
  Sparkles,
} from "lucide-react";
import { CLIENT_URL, request, authHeaders, money, moneyWords } from "./api.js";
import { useAddressData, findPlace } from "./address.js";
import {
  Toast,
  Modal,
  ConfirmDialog,
  StatusBadge,
  Pagination,
} from "./ui.jsx";

const TYPES = [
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
const PROPERTY_STATUSES = ["draft", "published", "hidden"];
const STATUS_LABELS = {
  draft: "Bản nháp",
  published: "Đang hiển thị",
  hidden: "Đã ẩn",
};
const TRANSACTION_LABELS = { sale: "Cần bán", rent: "Cho thuê" };
const DIRECTIONS = [
  "Đông",
  "Tây",
  "Nam",
  "Bắc",
  "Đông Nam",
  "Đông Bắc",
  "Tây Nam",
  "Tây Bắc",
];
const AI_FIELD_LABELS = {
  title: "Tiêu đề",
  description: "Mô tả",
  transaction: "Loại giao dịch",
  type: "Loại BĐS",
  price: "Giá",
  area: "Diện tích",
  province: "Tỉnh/TP",
  district: "Quận/huyện",
  ward: "Phường/xã",
  street: "Đường",
  address: "Địa chỉ",
  direction: "Hướng",
  bedrooms: "Phòng ngủ",
  bathrooms: "WC",
  legalStatus: "Pháp lý",
};
const blankProperty = {
  title: "",
  description: "",
  transaction: "sale",
  type: "Nhà",
  price: "",
  area: "",
  province: "Đà Nẵng",
  district: "",
  ward: "",
  street: "",
  address: "",
  direction: "",
  bedrooms: 0,
  bathrooms: 0,
  legalStatus: "",
  images: [],
  videos: [],
  featured: false,
  status: "draft",
};
const fmtDate = (value) =>
  value
    ? new Date(value).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

function toForm(item) {
  return {
    ...blankProperty,
    ...item,
    price: item.price ?? "",
    area: item.area ?? "",
    bedrooms: item.bedrooms ?? 0,
    bathrooms: item.bathrooms ?? 0,
    images: Array.isArray(item.images) ? item.images : [],
    videos: Array.isArray(item.videos) ? item.videos : [],
    status: PROPERTY_STATUSES.includes(item.status) ? item.status : "draft",
  };
}

function toPayload(form) {
  return {
    title: String(form.title || "").trim(),
    description: form.description || "",
    transaction: form.transaction,
    type: form.type,
    price: Number(form.price),
    area: Number(form.area),
    province: form.province,
    district: form.district || "",
    ward: form.ward || "",
    street: form.street || "",
    address: form.address,
    direction: form.direction || "",
    bedrooms: Number(form.bedrooms || 0),
    bathrooms: Number(form.bathrooms || 0),
    legalStatus: form.legalStatus || "",
    images: form.images,
    videos: form.videos,
    featured: Boolean(form.featured),
    status: form.status,
  };
}

export default function Properties({ searchRequest }) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [transaction, setTransaction] = useState("");
  const [type, setType] = useState("");
  const [province, setProvince] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [featured, setFeatured] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailTab, setDetailTab] = useState("overview");
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState("");
  const [uploadEnabled, setUploadEnabled] = useState(null);
  const [aiText, setAiText] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiFilled, setAiFilled] = useState([]);
  const addressData = useAddressData();
  const editingOpen = Boolean(editing);
  const provinceEntry = editing ? findPlace(addressData, editing.province) : null;
  const districtList = provinceEntry?.[1] || [];
  const districtEntry = editing ? findPlace(districtList, editing.district) : null;
  const wardList = districtEntry?.[1] || [];

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      sortBy,
      sortOrder,
    });
    if (search) params.set("q", search);
    if (status) params.set("status", status);
    if (transaction) params.set("transaction", transaction);
    if (type) params.set("type", type);
    if (province) params.set("province", province);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (featured) params.set("featured", featured);
    try {
      const data = await request(`/api/admin/properties?${params}`, {
        headers: authHeaders(),
      });
      setItems(data.items);
      setMeta(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    limit,
    sortBy,
    sortOrder,
    search,
    status,
    transaction,
    type,
    province,
    minPrice,
    maxPrice,
    featured,
  ]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!searchRequest) return;
    setQuery(searchRequest.value);
    setSearch(searchRequest.value);
    setPage(1);
  }, [searchRequest]);

  useEffect(() => {
    if (!detail || detailTab !== "history") return undefined;
    let cancelled = false;
    setHistoryLoading(true);
    request(`/api/admin/properties/${detail._id}/history`, {
      headers: authHeaders(),
    })
      .then((data) => !cancelled && setHistory(data))
      .catch((e) => !cancelled && setToast({ type: "error", message: e.message }))
      .finally(() => !cancelled && setHistoryLoading(false));
    return () => {
      cancelled = true;
    };
  }, [detail, detailTab]);

  useEffect(() => {
    if (!editingOpen || uploadEnabled !== null) return;
    request("/api/admin/upload/status", { headers: authHeaders() })
      .then((data) => setUploadEnabled(Boolean(data.enabled)))
      .catch(() => {});
  }, [editingOpen, uploadEnabled]);

  // Đổi tỉnh thì xóa quận/phường không thuộc tỉnh mới; đổi quận thì xóa phường.
  function changeProvince(value) {
    setEditing((v) => {
      const province = findPlace(addressData, value);
      const keepDistrict = province && findPlace(province[1], v.district);
      return {
        ...v,
        province: value,
        district: keepDistrict || !province ? v.district : "",
        ward: keepDistrict || !province ? v.ward : "",
      };
    });
  }
  function changeDistrict(value) {
    setEditing((v) => {
      const district = findPlace(districtList, value);
      const keepWard = district && findPlace(district[1], v.ward);
      return {
        ...v,
        district: value,
        ward: keepWard || !district ? v.ward : "",
      };
    });
  }

  function toggleSort(field) {
    if (sortBy === field) setSortOrder((v) => (v === "asc" ? "desc" : "asc"));
    else {
      setSortBy(field);
      setSortOrder("asc");
    }
    setPage(1);
  }

  function resetFilters() {
    setQuery("");
    setSearch("");
    setStatus("");
    setTransaction("");
    setType("");
    setProvince("");
    setMinPrice("");
    setMaxPrice("");
    setFeatured("");
    setPage(1);
  }

  async function aiFill() {
    setAiBusy(true);
    setAiFilled([]);
    try {
      const result = await request("/api/admin/properties/ai-fill", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ text: aiText }),
      });
      const isEmpty = (v) => v === "" || v == null || v === 0;
      const filled = [];
      // Đổi tên tỉnh/quận/phường AI trả về thành đúng tên trong danh sách địa chỉ.
      const provinceHit = findPlace(addressData, result.province);
      if (provinceHit) result.province = provinceHit[0];
      const districtHit = findPlace(provinceHit?.[1] || [], result.district);
      if (districtHit) {
        result.district = districtHit[0];
        const wardHit = findPlace(districtHit[1], result.ward);
        if (wardHit) result.ward = wardHit[0];
      }
      setEditing((form) => {
        const next = { ...form };
        for (const [key, value] of Object.entries(result)) {
          // Giao dịch/loại/tỉnh luôn có giá trị mặc định nên cho AI ghi đè;
          // các ô còn lại chỉ điền khi đang trống.
          const always = ["transaction", "type", "province"].includes(key);
          if (always || isEmpty(form[key])) {
            next[key] = value;
            filled.push(AI_FIELD_LABELS[key] || key);
          }
        }
        return next;
      });
      setAiFilled(filled);
      setToast({
        message: Object.keys(result).length
          ? "AI đã điền form, vui lòng kiểm tra lại trước khi lưu"
          : "AI không tìm thấy thông tin nào để điền",
      });
    } catch (err) {
      setToast({ type: "error", message: err.message });
    } finally {
      setAiBusy(false);
    }
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const isEdit = Boolean(editing._id);
    try {
      const result = await request(
        "/api/admin/properties" + (isEdit ? "/" + editing._id : ""),
        {
          method: isEdit ? "PUT" : "POST",
          headers: authHeaders(),
          body: JSON.stringify(toPayload(editing)),
        },
      );
      setEditing(null);
      setToast({
        message: isEdit
          ? `Đã cập nhật "${result.title}"`
          : `Đã tạo tin "${result.title}"`,
      });
      await load();
    } catch (err) {
      setToast({ type: "error", message: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function upload(e) {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    if (!files.length) return;
    const room = 20 - (editing?.images?.length || 0);
    if (room <= 0) {
      setToast({ type: "error", message: "Mỗi tin tối đa 20 ảnh" });
      return;
    }
    const batch = files.slice(0, room);
    const failed = [];
    for (const [index, file] of batch.entries()) {
      setUploading(`Đang tải ảnh ${index + 1}/${batch.length}...`);
      try {
        if (file.size > 5 * 1024 * 1024) throw new Error("vượt quá 5MB");
        const fd = new FormData();
        fd.append("image", file);
        const result = await request("/api/admin/upload", {
          method: "POST",
          headers: authHeaders(),
          body: fd,
        });
        setEditing((v) => (v ? { ...v, images: [...v.images, result.url] } : v));
      } catch (err) {
        failed.push(`${file.name}: ${err.message}`);
        if (/Cloudinary/.test(err.message)) {
          setUploadEnabled(false);
          break;
        }
      }
    }
    setUploading("");
    if (failed.length)
      setToast({ type: "error", message: failed.join(" · ") });
    else if (files.length > batch.length)
      setToast({ type: "error", message: `Chỉ tải ${batch.length} ảnh vì mỗi tin tối đa 20 ảnh` });
  }

  function addUrl(key, value) {
    const url = String(value || "").trim();
    try {
      new URL(url);
      setEditing((v) => ({ ...v, [key]: [...v[key], url] }));
      return true;
    } catch {
      setToast({ type: "error", message: "URL không hợp lệ" });
      return false;
    }
  }

  async function openDetail(item) {
    try {
      const data = await request(`/api/admin/properties/${item._id}`, {
        headers: authHeaders(),
      });
      setDetail(data);
      setDetailTab("overview");
      setHistory([]);
    } catch (e) {
      setToast({ type: "error", message: e.message });
    }
  }

  function changeStatus(item, nextStatus) {
    if (!nextStatus || item.status === nextStatus) return;
    setConfirm({
      title: "Đổi trạng thái tin đăng",
      message: `Chuyển tin "${item.title}" sang "${STATUS_LABELS[nextStatus]}"?`,
      confirmLabel: "Xác nhận",
      tone: nextStatus === "hidden" ? "danger" : "primary",
      onConfirm: async () => {
        try {
          const result = await request(
            `/api/admin/properties/${item._id}/status`,
            {
              method: "PATCH",
              headers: authHeaders(),
              body: JSON.stringify({ status: nextStatus }),
            },
          );
          setConfirm(null);
          setToast({
            message: `${result.title}: ${STATUS_LABELS[result.status]}`,
          });
          await load();
        } catch (e) {
          setConfirm(null);
          setToast({ type: "error", message: e.message });
        }
      },
    });
  }

  async function toggleFeature(item) {
    try {
      const result = await request(`/api/admin/properties/${item._id}/feature`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ featured: !item.featured }),
      });
      setToast({
        message: result.featured
          ? `Đã đánh dấu nổi bật: ${result.title}`
          : `Đã bỏ nổi bật: ${result.title}`,
      });
      await load();
    } catch (e) {
      setToast({ type: "error", message: e.message });
    }
  }

  function remove(item) {
    setConfirm({
      title: "Xóa tin đăng",
      message: `Xóa vĩnh viễn tin "${item.title}"? Hành động này không thể hoàn tác.`,
      confirmLabel: "Xóa vĩnh viễn",
      tone: "danger",
      onConfirm: async () => {
        try {
          await request(`/api/admin/properties/${item._id}`, {
            method: "DELETE",
            headers: authHeaders(),
          });
          setConfirm(null);
          setDetail(null);
          setToast({ message: `Đã xóa tin "${item.title}"` });
          await load();
        } catch (e) {
          setConfirm(null);
          setToast({ type: "error", message: e.message });
        }
      },
    });
  }

  const SortTh = ({ field, label }) => (
    <th>
      <button
        type="button"
        className="sort-btn"
        onClick={() => toggleSort(field)}
      >
        {label}
        {sortBy === field && <span>{sortOrder === "asc" ? " ↑" : " ↓"}</span>}
      </button>
    </th>
  );

  return (
    <div className="module-page">
      <div className="module-head">
        <div>
          <div className="breadcrumb">
            <span>Admin</span> / <b>Quản lý tin đăng</b>
          </div>
          <h1>Quản lý bất động sản</h1>
          <p>Đăng tin, cập nhật, ẩn/hiện và đánh dấu tin nổi bật.</p>
        </div>
        <button
          type="button"
          className="btn primary"
          onClick={() => setEditing({ ...blankProperty, images: [], videos: [] })}
        >
          <Plus size={17} /> Thêm bất động sản
        </button>
      </div>

      <div className="filter-bar">
        <form
          className="search-form"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(query.trim());
            setPage(1);
          }}
        >
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tiêu đề, địa chỉ, ID..."
            aria-label="Tìm tin đăng"
          />
          <button type="submit">Tìm</button>
        </form>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label="Lọc theo trạng thái"
        >
          <option value="">Tất cả trạng thái</option>
          {PROPERTY_STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </select>
        <select
          value={transaction}
          onChange={(e) => {
            setTransaction(e.target.value);
            setPage(1);
          }}
          aria-label="Lọc theo loại giao dịch"
        >
          <option value="">Mua / Thuê</option>
          <option value="sale">Cần bán</option>
          <option value="rent">Cho thuê</option>
        </select>
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setPage(1);
          }}
          aria-label="Lọc theo loại BĐS"
        >
          <option value="">Tất cả loại BĐS</option>
          {TYPES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <input
          value={province}
          onChange={(e) => {
            setProvince(e.target.value);
            setPage(1);
          }}
          placeholder="Tỉnh / thành phố"
          aria-label="Lọc theo khu vực"
        />
        <input
          type="number"
          min="0"
          value={minPrice}
          onChange={(e) => {
            setMinPrice(e.target.value);
            setPage(1);
          }}
          placeholder="Giá từ"
          aria-label="Giá thấp nhất"
        />
        <input
          type="number"
          min="0"
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(e.target.value);
            setPage(1);
          }}
          placeholder="Giá đến"
          aria-label="Giá cao nhất"
        />
        <select
          value={featured}
          onChange={(e) => {
            setFeatured(e.target.value);
            setPage(1);
          }}
          aria-label="Lọc tin nổi bật"
        >
          <option value="">Tất cả tin</option>
          <option value="true">Chỉ tin nổi bật</option>
        </select>
        <button
          type="button"
          className="btn outline small"
          onClick={load}
          title="Làm mới"
        >
          <RefreshCw size={15} /> Làm mới
        </button>
        <button type="button" className="link-btn" onClick={resetFilters}>
          Xóa lọc
        </button>
      </div>

      <div className="dash-card table-card">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <SortTh field="title" label="Tin đăng" />
                <th>Loại</th>
                <SortTh field="price" label="Giá / Diện tích" />
                <th>Khu vực</th>
                <SortTh field="status" label="Trạng thái" />
                <SortTh field="createdAt" label="Ngày tạo" />
                <th className="actions-col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="table-state">
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="7" className="table-state error">
                    {error}{" "}
                    <button type="button" className="link-btn" onClick={load}>
                      Thử lại
                    </button>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan="7" className="table-state">
                    Không có tin đăng phù hợp.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <div className="property-cell">
                        {item.images?.[0] ? (
                          <img
                            className="property-thumb"
                            src={item.images[0]}
                            alt=""
                          />
                        ) : (
                          <span className="property-thumb placeholder">
                            <Building2 size={16} />
                          </span>
                        )}
                        <div>
                          <strong>{item.title}</strong>
                          <small>ID: {item._id.slice(-8)}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">
                        {item.type || "—"}
                      </span>
                      <small className="cell-sub">
                        {TRANSACTION_LABELS[item.transaction] || item.transaction}
                      </small>
                    </td>
                    <td>
                      <strong>{money(item.price, item.transaction)}</strong>
                      <small className="cell-sub">{item.area || 0} m²</small>
                    </td>
                    <td>
                      {[item.district, item.province].filter(Boolean).join(", ") || "—"}
                    </td>
                    <td>
                      <StatusBadge value={item.status} map={STATUS_LABELS} />
                    </td>
                    <td>{fmtDate(item.createdAt)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          title="Xem chi tiết"
                          onClick={() => openDetail(item)}
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          title="Sửa"
                          onClick={() => setEditing(toForm(item))}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          title={item.featured ? "Bỏ nổi bật" : "Đánh dấu nổi bật"}
                          className={item.featured ? "starred" : ""}
                          onClick={() => toggleFeature(item)}
                        >
                          <Star size={16} />
                        </button>
                        <select
                          className="row-status"
                          value=""
                          onChange={(e) => changeStatus(item, e.target.value)}
                          aria-label={`Đổi trạng thái ${item.title}`}
                        >
                          <option value="">Trạng thái</option>
                          {PROPERTY_STATUSES.map((value) => (
                            <option key={value} value={value}>
                              {STATUS_LABELS[value]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="danger"
                          title="Xóa"
                          onClick={() => remove(item)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={page}
          pages={meta.pages}
          total={meta.total}
          limit={limit}
          onPage={setPage}
          onLimit={(value) => {
            setLimit(value);
            setPage(1);
          }}
        />
      </div>

      {editing && (
        <Modal
          wide
          title={editing._id ? "Cập nhật tin đăng" : "Thêm bất động sản"}
          subtitle="Thông tin, hình ảnh và trạng thái hiển thị"
          onClose={() => setEditing(null)}
          footer={
            <>
              <button
                type="button"
                className="btn outline"
                onClick={() => setEditing(null)}
              >
                Hủy
              </button>
              <button
                type="submit"
                form="property-form"
                className="btn primary"
                disabled={busy}
              >
                {busy ? "Đang lưu..." : "Lưu bất động sản"}
              </button>
            </>
          }
        >
          <form id="property-form" className="editor" onSubmit={save}>
            {!editing._id && (
              <div className="ai-fill">
                <label>
                  <b>
                    <Sparkles size={16} /> Điền tự động bằng AI
                  </b>
                  <textarea
                    rows="5"
                    maxLength="8000"
                    value={aiText}
                    onChange={(e) => setAiText(e.target.value)}
                    placeholder="Dán đoạn mô tả bất động sản vào đây, ví dụ: Bán nhà 3 tầng đường Nguyễn Văn Linh, Hải Châu, Đà Nẵng, 80m2, 4 phòng ngủ, giá 6,5 tỷ, sổ hồng riêng..."
                  />
                </label>
                <div className="ai-fill-actions">
                  <small className="field-hint">
                    {aiFilled.length
                      ? "Đã điền: " + aiFilled.join(", ") + ". Hãy kiểm tra lại."
                      : "AI chỉ điền thông tin có trong văn bản và các ô còn trống."}
                  </small>
                  <button
                    type="button"
                    className="btn outline small"
                    disabled={aiBusy || aiText.trim().length < 20}
                    onClick={aiFill}
                  >
                    {aiBusy ? "Đang phân tích..." : "Phân tích & điền form"}
                  </button>
                </div>
              </div>
            )}
            <div className="form-grid">
              <label className="wide">
                Tiêu đề *
                <input
                  required
                  minLength="5"
                  maxLength="160"
                  value={editing.title}
                  onChange={(e) =>
                    setEditing({ ...editing, title: e.target.value })
                  }
                  placeholder="Bán nhà 3 tầng tại Hải Châu..."
                />
              </label>
              <label>
                Loại giao dịch
                <select
                  value={editing.transaction}
                  onChange={(e) =>
                    setEditing({ ...editing, transaction: e.target.value })
                  }
                >
                  <option value="sale">Cần bán</option>
                  <option value="rent">Cho thuê</option>
                </select>
              </label>
              <label>
                Loại BĐS
                <select
                  value={editing.type}
                  onChange={(e) =>
                    setEditing({ ...editing, type: e.target.value })
                  }
                >
                  {TYPES.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>
                  Giá (VNĐ) *
                  {moneyWords(editing.price) && (
                    <b className="price-hint">
                      {" = "}
                      {moneyWords(editing.price)}
                      {editing.transaction === "rent" ? " / tháng" : ""}
                    </b>
                  )}
                </span>
                <input
                  required
                  type="number"
                  min="0"
                  value={editing.price}
                  onChange={(e) =>
                    setEditing({ ...editing, price: e.target.value })
                  }
                />
              </label>
              <label>
                Diện tích (m²) *
                <input
                  required
                  type="number"
                  min="1"
                  value={editing.area}
                  onChange={(e) =>
                    setEditing({ ...editing, area: e.target.value })
                  }
                />
              </label>
              <label>
                Tỉnh / Thành phố *
                <input
                  required
                  list="province-options"
                  autoComplete="off"
                  placeholder="Gõ hoặc chọn tỉnh / thành"
                  value={editing.province}
                  onChange={(e) => changeProvince(e.target.value)}
                />
                <datalist id="province-options">
                  {addressData.map(([name]) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>
              <label>
                Quận / Huyện
                <input
                  list="district-options"
                  autoComplete="off"
                  placeholder={
                    districtList.length
                      ? "Gõ hoặc chọn quận / huyện"
                      : "Chọn tỉnh trước, hoặc tự gõ"
                  }
                  value={editing.district}
                  onChange={(e) => changeDistrict(e.target.value)}
                />
                <datalist id="district-options">
                  {districtList.map(([name]) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>
              <label>
                Phường / Xã
                <input
                  list="ward-options"
                  autoComplete="off"
                  placeholder={
                    wardList.length
                      ? "Gõ hoặc chọn phường / xã"
                      : "Chọn quận trước, hoặc tự gõ"
                  }
                  value={editing.ward}
                  onChange={(e) =>
                    setEditing({ ...editing, ward: e.target.value })
                  }
                />
                <datalist id="ward-options">
                  {wardList.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>
              <label>
                Đường / Phố
                <input
                  value={editing.street}
                  onChange={(e) =>
                    setEditing({ ...editing, street: e.target.value })
                  }
                />
              </label>
              <label className="wide">
                Địa chỉ chi tiết (không bắt buộc)
                <input
                  maxLength="250"
                  placeholder="Số nhà, hẻm, tên tòa nhà..."
                  value={editing.address}
                  onChange={(e) =>
                    setEditing({ ...editing, address: e.target.value })
                  }
                />
              </label>
              <label>
                Hướng
                <select
                  value={editing.direction}
                  onChange={(e) =>
                    setEditing({ ...editing, direction: e.target.value })
                  }
                >
                  <option value="">Không xác định</option>
                  {DIRECTIONS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Phòng ngủ
                <input
                  type="number"
                  min="0"
                  value={editing.bedrooms}
                  onChange={(e) =>
                    setEditing({ ...editing, bedrooms: e.target.value })
                  }
                />
              </label>
              <label>
                Phòng tắm
                <input
                  type="number"
                  min="0"
                  value={editing.bathrooms}
                  onChange={(e) =>
                    setEditing({ ...editing, bathrooms: e.target.value })
                  }
                />
              </label>
              <label>
                Pháp lý
                <input
                  maxLength="120"
                  value={editing.legalStatus}
                  onChange={(e) =>
                    setEditing({ ...editing, legalStatus: e.target.value })
                  }
                />
              </label>
              <label>
                Trạng thái tin
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value })
                  }
                >
                  {PROPERTY_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {STATUS_LABELS[value]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={editing.featured}
                  onChange={(e) =>
                    setEditing({ ...editing, featured: e.target.checked })
                  }
                />{" "}
                Tin nổi bật
              </label>
              <label className="wide">
                Mô tả
                <textarea
                  rows="5"
                  maxLength="10000"
                  value={editing.description}
                  onChange={(e) =>
                    setEditing({ ...editing, description: e.target.value })
                  }
                />
              </label>
              <div className="wide image-editor">
                <b>Hình ảnh bất động sản</b>
                <p>
                  Chọn một hoặc nhiều ảnh JPG, PNG, WebP (mỗi ảnh tối đa 5MB,
                  tối đa 20 ảnh/tin), hoặc dán URL ảnh.
                </p>
                {uploadEnabled === false && (
                  <div className="upload-warning">
                    Chưa bật tải ảnh: cần điền 3 biến CLOUDINARY_CLOUD_NAME,
                    CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET trong file
                    server/.env rồi khởi động lại server. Tạm thời bạn có thể
                    dán URL ảnh bên dưới.
                  </div>
                )}
                <label
                  className={
                    "upload-btn" + (uploadEnabled === false ? " disabled" : "")
                  }
                >
                  <UploadCloud size={19} />
                  {uploading || "Chọn ảnh để tải lên (chọn được nhiều ảnh)"}
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    disabled={Boolean(uploading) || uploadEnabled === false}
                    onChange={upload}
                    hidden
                  />
                </label>
                <div className="image-list">
                  {editing.images.map((src, i) => (
                    <div key={src + i}>
                      <img src={src} alt={"Ảnh " + (i + 1)} />
                      <button
                        type="button"
                        title="Xóa ảnh"
                        onClick={() =>
                          setEditing((v) => ({
                            ...v,
                            images: v.images.filter((_, n) => n !== i),
                          }))
                        }
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ))}
                </div>
                <input
                  placeholder="Dán URL ảnh và nhấn Enter"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (addUrl("images", e.target.value)) e.target.value = "";
                    }
                  }}
                />
              </div>
              <div className="wide image-editor">
                <b>Video (URL)</b>
                <div className="url-list">
                  {editing.videos.map((src, i) => (
                    <div key={src + i} className="url-row">
                      <a href={src} target="_blank" rel="noreferrer">
                        {src}
                      </a>
                      <button
                        type="button"
                        title="Xóa video"
                        onClick={() =>
                          setEditing((v) => ({
                            ...v,
                            videos: v.videos.filter((_, n) => n !== i),
                          }))
                        }
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ))}
                </div>
                <input
                  placeholder="Dán URL video và nhấn Enter"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (addUrl("videos", e.target.value)) e.target.value = "";
                    }
                  }}
                />
              </div>
            </div>
          </form>
        </Modal>
      )}

      {detail && (
        <Modal
          wide
          title="Chi tiết tin đăng"
          subtitle={`ID: ${detail._id}`}
          onClose={() => setDetail(null)}
          footer={
            <>
              {detail.status === "published" && (
                <a
                  className="btn outline"
                  href={`${CLIENT_URL}/nha-dat/${detail._id}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink size={16} /> Xem trên website
                </a>
              )}
              <button
                type="button"
                className="btn outline"
                onClick={() => {
                  setEditing(toForm(detail));
                  setDetail(null);
                }}
              >
                <Pencil size={16} /> Sửa tin
              </button>
              <button
                type="button"
                className="btn outline"
                onClick={() => setDetail(null)}
              >
                Đóng
              </button>
            </>
          }
        >
          <div className="detail-profile">
            <div>
              <h3>{detail.title}</h3>
              <div className="detail-badges">
                <StatusBadge value={detail.status} map={STATUS_LABELS} />
                {detail.featured && (
                  <span className="badge badge-featured">Nổi bật</span>
                )}
              </div>
            </div>
            <div className="detail-stats">
              <div>
                <b>{money(detail.price, detail.transaction)}</b>
                <span>Giá</span>
              </div>
              <div>
                <b>{detail.area || 0} m²</b>
                <span>Diện tích</span>
              </div>
            </div>
          </div>
          <div className="detail-tabs">
            <button
              type="button"
              className={detailTab === "overview" ? "active" : ""}
              onClick={() => setDetailTab("overview")}
            >
              Tổng quan
            </button>
            <button
              type="button"
              className={detailTab === "history" ? "active" : ""}
              onClick={() => setDetailTab("history")}
            >
              <FileClock size={15} /> Lịch sử
            </button>
          </div>
          {detailTab === "overview" ? (
            <>
              <div className="detail-grid">
                <div><span>Loại BĐS</span><b>{detail.type || "—"}</b></div>
                <div>
                  <span>Giao dịch</span>
                  <b>{TRANSACTION_LABELS[detail.transaction] || "—"}</b>
                </div>
                <div><span>Phòng ngủ / tắm</span><b>{detail.bedrooms || 0} / {detail.bathrooms || 0}</b></div>
                <div><span>Pháp lý</span><b>{detail.legalStatus || "—"}</b></div>
                <div>
                  <span>Địa chỉ</span>
                  <b>
                    {[detail.street, detail.ward, detail.district, detail.province]
                      .filter(Boolean)
                      .join(", ") || detail.address}
                  </b>
                </div>
                <div><span>Ngày tạo</span><b>{fmtDate(detail.createdAt)}</b></div>
                <div><span>Cập nhật cuối</span><b>{fmtDate(detail.updatedAt)}</b></div>
                <div><span>Người đăng</span><b>{detail.createdBy?.name || detail.createdBy?.email || "—"}</b></div>
              </div>
              <div className="detail-section">
                <b>Mô tả</b>
                <p className="detail-description">
                  {detail.description || "Chưa có mô tả."}
                </p>
              </div>
              <div className="detail-section">
                <b>Hình ảnh ({detail.images?.length || 0})</b>
                {detail.images?.length ? (
                  <div className="image-list">
                    {detail.images.map((src, i) => (
                      <img
                        key={src + i}
                        src={src}
                        alt={"Ảnh " + (i + 1)}
                        className="property-thumb"
                      />
                    ))}
                  </div>
                ) : (
                  <p className="cell-sub">Chưa có hình ảnh.</p>
                )}
              </div>
              <div className="detail-section">
                <b>Video ({detail.videos?.length || 0})</b>
                {detail.videos?.length ? (
                  <div className="url-list">
                    {detail.videos.map((src, i) => (
                      <a key={src + i} href={src} target="_blank" rel="noreferrer">
                        {src}
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="cell-sub">Chưa có video.</p>
                )}
              </div>
            </>
          ) : historyLoading ? (
            <div className="table-state">Đang tải lịch sử...</div>
          ) : history.length === 0 ? (
            <div className="table-state">Chưa có lịch sử thay đổi.</div>
          ) : (
            <div className="table-scroll">
              <table className="data-table compact">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Trạng thái</th>
                    <th>Ghi chú</th>
                    <th>Người thực hiện</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((entry) => (
                    <tr key={entry._id}>
                      <td>{fmtDate(entry.changedAt)}</td>
                      <td>
                        <StatusBadge value={entry.status} map={STATUS_LABELS} />
                      </td>
                      <td>{entry.note || "—"}</td>
                      <td>{entry.changedBy?.name || entry.changedBy?.email || "Hệ thống"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          tone={confirm.tone}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
