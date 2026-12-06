import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Eye,
  Pencil,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { request, authHeaders, can, canAny } from "./api.js";
import {
  Toast,
  Modal,
  ConfirmDialog,
  StatusBadge,
  Pagination,
  SortHeader,
  HistoryTimeline,
  Avatar,
} from "./ui.jsx";

const TABS = [
  {
    id: "administrators",
    label: "Quản trị viên",
    access: ["administrators:view"],
  },
  {
    id: "roles",
    label: "Vai trò & Quyền",
    access: ["roles:view", "permissions:view"],
  },
  {
    id: "activity",
    label: "Nhật ký hoạt động",
    access: ["activity_logs:view"],
  },
];
const ADMIN_STATUS_LABELS = { active: "Hoạt động", disabled: "Vô hiệu hóa" };
const RESOURCE_LABELS = {
  dashboard: "Tổng quan",
  properties: "Tin đăng",
  administrators: "Quản trị viên",
  roles: "Vai trò",
  permissions: "Quyền",
  activity_logs: "Nhật ký",
  settings: "Quảng cáo & liên kết",
};
const ACTION_LABELS = {
  view: "Xem",
  create: "Tạo",
  edit: "Sửa",
  delete: "Xóa",
  manage: "Quản lý",
};
const blankRole = { key: "", name: "", description: "", permissions: [] };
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
const groupPermissions = (permissions = []) => {
  const groups = {};
  permissions.forEach((item) => {
    const key = item.resource || "other";
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  });
  return Object.entries(groups);
};
const buildAdminPayload = (form) => ({
  name: form.name,
  email: form.email,
  role: form.role || null,
  status: form.status,
  permissions: Object.entries(form.choices || {})
    .filter(([, value]) => value === "grant")
    .map(([id]) => id),
  permissionOverrides: Object.entries(form.choices || {})
    .filter(([, value]) => value === "deny")
    .map(([id]) => ({ permission: id, enabled: false })),
});

function PermissionMatrix({ permissions, value, onChange, disabled }) {
  if (!permissions.length)
    return <div className="table-state">Chưa tải được danh mục quyền.</div>;
  return (
    <div className="perm-grid">
      {groupPermissions(permissions).map(([resource, items]) => (
        <div className="perm-group" key={resource}>
          <b>{RESOURCE_LABELS[resource] || resource}</b>
          {items.map((permission) => (
            <label className="perm-item" key={permission._id}>
              <span>
                {ACTION_LABELS[permission.action] || permission.action}
                <small>{permission.key}</small>
              </span>
              <select
                disabled={disabled}
                value={value[permission._id] || "inherit"}
                onChange={(e) =>
                  onChange({ ...value, [permission._id]: e.target.value })
                }
              >
                <option value="inherit">Theo vai trò</option>
                <option value="grant">Cấp thêm</option>
                <option value="deny">Từ chối</option>
              </select>
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function Administrators({ searchRequest }) {
  const [tab, setTab] = useState(
    () => TABS.find((item) => canAny(item.access))?.id || "administrators",
  );
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [adminForm, setAdminForm] = useState(null);
  const [roleForm, setRoleForm] = useState(null);
  const [permissionEdit, setPermissionEdit] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailTab, setDetailTab] = useState("overview");
  const [detailActivities, setDetailActivities] = useState([]);
  const [detailActivitiesLoading, setDetailActivitiesLoading] = useState(false);
  const [activityItems, setActivityItems] = useState([]);
  const [activityMeta, setActivityMeta] = useState({ total: 0, pages: 1 });
  const [activityPage, setActivityPage] = useState(1);
  const [activityAction, setActivityAction] = useState("");
  const [activityQuery, setActivityQuery] = useState("");
  const [activityLoading, setActivityLoading] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const visibleTabs = TABS.filter((item) => canAny(item.access));
  const detailId = detail?._id;

  const loadAdmins = useCallback(async () => {
    if (!can("administrators:view")) {
      setLoading(false);
      return;
    }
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
    if (roleFilter) params.set("role", roleFilter);
    try {
      const data = await request(`/api/admin/administrators?${params}`, {
        headers: authHeaders(),
      });
      setItems(data.items);
      setMeta(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [page, limit, sortBy, sortOrder, search, status, roleFilter]);

  const loadActivity = useCallback(async () => {
    if (!can("activity_logs:view")) return;
    setActivityLoading(true);
    const params = new URLSearchParams({
      page: String(activityPage),
      limit: String(limit),
    });
    if (activityAction) params.set("action", activityAction);
    if (activityQuery) params.set("admin", activityQuery.trim());
    try {
      const data = await request(`/api/admin/activity-logs?${params}`, {
        headers: authHeaders(),
      });
      setActivityItems(data.items);
      setActivityMeta(data);
    } catch (e) {
      setToast({ type: "error", message: e.message });
    } finally {
      setActivityLoading(false);
    }
  }, [activityPage, activityAction, activityQuery, limit]);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  useEffect(() => {
    if (tab === "activity") loadActivity();
  }, [tab, loadActivity]);

  useEffect(() => {
    if (!searchRequest) return;
    if (can("administrators:view")) setTab("administrators");
    setQuery(searchRequest.value);
    setSearch(searchRequest.value);
    setPage(1);
  }, [searchRequest]);

  useEffect(() => {
    if (can("roles:view"))
      request("/api/admin/roles", { headers: authHeaders() })
        .then(setRoles)
        .catch(() => {});
    if (can("permissions:view"))
      request("/api/admin/permissions", { headers: authHeaders() })
        .then(setPermissions)
        .catch(() => {});
  }, []);

  useEffect(() => {
    if (!detailId || detailTab !== "activity") return undefined;
    let cancelled = false;
    setDetailActivitiesLoading(true);
    request(`/api/admin/administrators/${detailId}/activities`, {
      headers: authHeaders(),
    })
      .then((data) => !cancelled && setDetailActivities(data))
      .catch((e) => !cancelled && setToast({ type: "error", message: e.message }))
      .finally(() => !cancelled && setDetailActivitiesLoading(false));
    return () => {
      cancelled = true;
    };
  }, [detailId, detailTab]);

  function toggleSort(field) {
    if (sortBy === field) setSortOrder((v) => (v === "asc" ? "desc" : "asc"));
    else {
      setSortBy(field);
      setSortOrder("asc");
    }
    setPage(1);
  }

  async function fetchAdmin(id) {
    const data = await request(`/api/admin/administrators/${id}`, {
      headers: authHeaders(),
    });
    return data;
  }

  async function openAdmin(item) {
    try {
      const data = await fetchAdmin(item._id);
      setDetail(data);
      setDetailTab("overview");
      setDetailActivities([]);
    } catch (e) {
      setToast({ type: "error", message: e.message });
    }
  }

  async function openAdminForm(item) {
    try {
      const data = item?._id ? await fetchAdmin(item._id) : null;
      const choices = {};
      (data?.permissions || []).forEach((permission) => {
        const id = typeof permission === "object" ? permission._id : permission;
        if (id) choices[id] = "grant";
      });
      (data?.permissionOverrides || []).forEach((entry) => {
        const id =
          typeof entry.permission === "object"
            ? entry.permission._id
            : entry.permission;
        if (id) choices[id] = entry.enabled ? "grant" : "deny";
      });
      setAdminForm({
        _id: data?._id || "",
        name: data?.name || "",
        email: data?.email || "",
        password: "",
        role:
          typeof data?.role === "object"
            ? data.role?._id || ""
            : data?.role || "",
        status: data?.status || "active",
        choices,
      });
    } catch (e) {
      setToast({ type: "error", message: e.message });
    }
  }

  async function saveAdmin(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const isEdit = Boolean(adminForm._id);
      const payload = buildAdminPayload(adminForm);
      if (!isEdit) {
        if (adminForm.password.length < 12)
          throw Error("Mật khẩu tối thiểu 12 ký tự");
        payload.password = adminForm.password;
      }
      const result = await request(
        `/api/admin/administrators${isEdit ? "/" + adminForm._id : ""}`,
        {
          method: isEdit ? "PUT" : "POST",
          headers: authHeaders(),
          body: JSON.stringify(payload),
        },
      );
      if (isEdit && adminForm.password) {
        await request(`/api/admin/administrators/${adminForm._id}/password`, {
          method: "PATCH",
          headers: authHeaders(),
          body: JSON.stringify({ password: adminForm.password }),
        });
      }
      setAdminForm(null);
      setToast({
        message: isEdit
          ? `Đã cập nhật ${result.email}`
          : `Đã tạo quản trị viên ${result.email}`,
      });
      await loadAdmins();
    } catch (e) {
      setToast({ type: "error", message: e.message });
    } finally {
      setBusy(false);
    }
  }

  function changeAdminStatus(item, nextStatus) {
    if (!nextStatus || item.status === nextStatus) return;
    setConfirm({
      title: "Đổi trạng thái quản trị viên",
      message: `Chuyển "${item.email}" sang trạng thái "${ADMIN_STATUS_LABELS[nextStatus]}"?`,
      confirmLabel: "Xác nhận",
      tone: nextStatus === "disabled" ? "danger" : "primary",
      onConfirm: async () => {
        try {
          await request(`/api/admin/administrators/${item._id}`, {
            method: "PUT",
            headers: authHeaders(),
            body: JSON.stringify({ status: nextStatus }),
          });
          setConfirm(null);
          setToast({ message: "Đã cập nhật trạng thái" });
          await loadAdmins();
        } catch (e) {
          setConfirm(null);
          setToast({ type: "error", message: e.message });
        }
      },
    });
  }

  function removeAdmin(item) {
    setConfirm({
      title: "Xóa quản trị viên",
      message: `Xóa vĩnh viễn tài khoản "${item.email}"? Hành động này không thể hoàn tác.`,
      confirmLabel: "Xóa vĩnh viễn",
      tone: "danger",
      onConfirm: async () => {
        try {
          await request(`/api/admin/administrators/${item._id}`, {
            method: "DELETE",
            headers: authHeaders(),
          });
          setConfirm(null);
          setDetail(null);
          setToast({ message: "Đã xóa quản trị viên" });
          await loadAdmins();
        } catch (e) {
          setConfirm(null);
          setToast({ type: "error", message: e.message });
        }
      },
    });
  }

  function openRoleForm(role) {
    setRoleForm({
      ...(role
        ? {
            ...role,
            permissions: (role.permissions || []).map((item) =>
              typeof item === "object" ? item._id : item,
            ),
          }
        : { ...blankRole }),
    });
  }

  async function saveRole(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const isEdit = Boolean(roleForm._id);
      const payload = {
        key: roleForm.key,
        name: roleForm.name,
        description: roleForm.description || "",
        permissions: roleForm.permissions,
      };
      if (isEdit) {
        await request(`/api/admin/roles/${roleForm._id}`, {
          method: "PUT",
          headers: authHeaders(),
          body: JSON.stringify({
            key: payload.key,
            name: payload.name,
            description: payload.description,
          }),
        });
        await request(`/api/admin/roles/${roleForm._id}/permissions`, {
          method: "PUT",
          headers: authHeaders(),
          body: JSON.stringify({ permissions: payload.permissions }),
        });
      } else {
        await request("/api/admin/roles", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify(payload),
        });
      }
      setRoleForm(null);
      setToast({ message: isEdit ? "Đã cập nhật vai trò" : "Đã tạo vai trò" });
      const data = await request("/api/admin/roles", {
        headers: authHeaders(),
      });
      setRoles(data);
      await loadAdmins();
    } catch (e) {
      setToast({ type: "error", message: e.message });
    } finally {
      setBusy(false);
    }
  }

  function removeRole(role) {
    setConfirm({
      title: "Xóa vai trò",
      message: `Xóa vai trò "${role.name}"? Vai trò hệ thống hoặc vai trò đang được dùng không thể xóa.`,
      confirmLabel: "Xóa vai trò",
      tone: "danger",
      onConfirm: async () => {
        try {
          await request(`/api/admin/roles/${role._id}`, {
            method: "DELETE",
            headers: authHeaders(),
          });
          setConfirm(null);
          setToast({ message: "Đã xóa vai trò" });
          const data = await request("/api/admin/roles", {
            headers: authHeaders(),
          });
          setRoles(data);
        } catch (e) {
          setConfirm(null);
          setToast({ type: "error", message: e.message });
        }
      },
    });
  }

  async function savePermission(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await request(`/api/admin/permissions/${permissionEdit._id}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({ description: permissionEdit.description || "" }),
      });
      setPermissionEdit(null);
      setToast({ message: "Đã cập nhật mô tả quyền" });
      const data = await request("/api/admin/permissions", {
        headers: authHeaders(),
      });
      setPermissions(data);
    } catch (e) {
      setToast({ type: "error", message: e.message });
    } finally {
      setBusy(false);
    }
  }

  const sortProps = { sortBy, sortOrder, onSort: toggleSort };

  return (
    <div className="module-page">
      <div className="module-head">
        <div>
          <div className="breadcrumb">
            <span>Admin</span> / <b>Quản trị & Phân quyền</b>
          </div>
          <h1>Quản trị & Phân quyền</h1>
          <p>
            Quản lý tài khoản quản trị viên, vai trò, quyền hạn và nhật ký hoạt
            động.
          </p>
        </div>
        {tab === "administrators" && can("administrators:create") && (
          <button
            type="button"
            className="btn primary"
            onClick={() => openAdminForm(null)}
          >
            <Plus size={17} /> Thêm quản trị viên
          </button>
        )}
      </div>

      <div className="detail-tabs module-tabs">
        {visibleTabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={tab === item.id ? "active" : ""}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "administrators" && (
        <>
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
                placeholder="Tìm theo tên hoặc email..."
                aria-label="Tìm quản trị viên"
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
              {Object.entries(ADMIN_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Lọc theo vai trò"
            >
              <option value="">Tất cả vai trò</option>
              {roles.map((role) => (
                <option key={role._id} value={role._id}>
                  {role.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn outline small"
              onClick={loadAdmins}
              title="Làm mới"
            >
              <RefreshCw size={15} /> Làm mới
            </button>
          </div>

          <div className="dash-card table-card">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <SortHeader field="name" label="Quản trị viên" {...sortProps} />
                    <SortHeader field="email" label="Email" {...sortProps} />
                    <th>Vai trò</th>
                    <SortHeader field="status" label="Trạng thái" {...sortProps} />
                    <th>Quyền riêng</th>
                    <SortHeader field="createdAt" label="Ngày tạo" {...sortProps} />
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
                        <button
                          type="button"
                          className="link-btn"
                          onClick={loadAdmins}
                        >
                          Thử lại
                        </button>
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="table-state">
                        Không có quản trị viên phù hợp.
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => (
                      <tr key={item._id}>
                        <td>
                          <div className="cell-user">
                            <Avatar name={item.name || item.email} src={item.avatar} />
                            <div>
                              <strong>{item.name || "—"}</strong>
                              <small>ID: {item._id.slice(-8)}</small>
                            </div>
                          </div>
                        </td>
                        <td>{item.email}</td>
                        <td>
                          <span className="badge badge-neutral">
                            {item.role?.name || "Chưa gán"}
                          </span>
                        </td>
                        <td>
                          <StatusBadge
                            value={item.status}
                            map={ADMIN_STATUS_LABELS}
                          />
                        </td>
                        <td>
                          {(item.permissions?.length || 0) +
                            (item.permissionOverrides?.length || 0)}{" "}
                          quyền
                        </td>
                        <td>{fmtDate(item.createdAt)}</td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              title="Xem chi tiết"
                              onClick={() => openAdmin(item)}
                            >
                              <Eye size={16} />
                            </button>
                            {can("administrators:edit") && (
                              <button
                                type="button"
                                title="Sửa"
                                onClick={() => openAdminForm(item)}
                              >
                                <Pencil size={16} />
                              </button>
                            )}
                            {can("administrators:edit") && (
                              <select
                                className="row-status"
                                value=""
                                onChange={(e) => {
                                  if (e.target.value)
                                    changeAdminStatus(item, e.target.value);
                                }}
                                aria-label={`Đổi trạng thái ${item.email}`}
                              >
                                <option value="">Trạng thái</option>
                                {Object.entries(ADMIN_STATUS_LABELS).map(
                                  ([value, label]) => (
                                    <option key={value} value={value}>
                                      {label}
                                    </option>
                                  ),
                                )}
                              </select>
                            )}
                            {can("administrators:delete") && (
                              <button
                                type="button"
                                className="danger"
                                title="Xóa"
                                onClick={() => removeAdmin(item)}
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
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
        </>
      )}

      {tab === "roles" && (
        <>
          <div className="module-head compact">
            <div>
              <h2>Vai trò &amp; Quyền</h2>
              <p>Gán quyền cho từng vai trò và chỉnh sửa mô tả quyền.</p>
            </div>
            {can("roles:create") && (
              <button
                type="button"
                className="btn primary"
                onClick={() => openRoleForm(null)}
              >
                <Plus size={16} /> Thêm vai trò
              </button>
            )}
          </div>
          <div className="dash-card table-card">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Vai trò</th>
                    <th>Khóa</th>
                    <th>Mô tả</th>
                    <th>Số quyền</th>
                    <th>Loại</th>
                    <th className="actions-col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {roles.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="table-state">
                        Chưa có vai trò nào.
                      </td>
                    </tr>
                  ) : (
                    roles.map((role) => (
                      <tr key={role._id}>
                        <td>
                          <strong>{role.name}</strong>
                        </td>
                        <td>
                          <code>{role.key}</code>
                        </td>
                        <td>{role.description || "—"}</td>
                        <td>{role.permissions?.length || 0}</td>
                        <td>
                          <span className="badge badge-neutral">
                            {role.isSystem ? "Hệ thống" : "Tùy chỉnh"}
                          </span>
                        </td>
                        <td>
                          <div className="row-actions">
                            {can("roles:edit") && (
                              <button
                                type="button"
                                title="Sửa và gán quyền"
                                onClick={() => openRoleForm(role)}
                              >
                                <Pencil size={16} />
                              </button>
                            )}
                            {can("roles:delete") && (
                              <button
                                type="button"
                                className="danger"
                                title="Xóa"
                                onClick={() => removeRole(role)}
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="module-head compact">
            <div>
              <h2>Danh mục quyền</h2>
              <p>
                {permissions.length} quyền được định nghĩa trong hệ thống.
              </p>
            </div>
          </div>
          <div className="dash-card table-card">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Quyền</th>
                    <th>Nhóm</th>
                    <th>Hành động</th>
                    <th>Mô tả</th>
                    <th className="actions-col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {permissions.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="table-state">
                        Chưa có dữ liệu quyền.
                      </td>
                    </tr>
                  ) : (
                    permissions.map((permission) => (
                      <tr key={permission._id}>
                        <td>
                          <code>{permission.key}</code>
                        </td>
                        <td>{RESOURCE_LABELS[permission.resource] || permission.resource}</td>
                        <td>{ACTION_LABELS[permission.action] || permission.action}</td>
                        <td>{permission.description || "—"}</td>
                        <td>
                          {can("permissions:edit") && (
                            <div className="row-actions">
                              <button
                                type="button"
                                title="Sửa mô tả"
                                onClick={() => setPermissionEdit({ ...permission })}
                              >
                                <Pencil size={16} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === "activity" && (
        <>
          <div className="filter-bar">
            <form
              className="search-form"
              onSubmit={(e) => {
                e.preventDefault();
                setActivityQuery(activityQuery.trim());
                setActivityPage(1);
              }}
            >
              <Search size={16} />
              <input
                value={activityQuery}
                onChange={(e) => setActivityQuery(e.target.value)}
                placeholder="Lọc theo mã quản trị viên..."
                aria-label="Lọc nhật ký theo quản trị viên"
              />
              <button type="submit">Lọc</button>
            </form>
            <select
              value={activityAction}
              onChange={(e) => {
                setActivityAction(e.target.value);
                setActivityPage(1);
              }}
              aria-label="Lọc theo hành động"
            >
              <option value="">Tất cả hành động</option>
              {Object.entries(ACTION_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
              {["password", "permissions", "status", "payment", "request_info"].map(
                (value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ),
              )}
            </select>
            <button
              type="button"
              className="btn outline small"
              onClick={loadActivity}
              title="Làm mới"
            >
              <RefreshCw size={15} /> Làm mới
            </button>
          </div>
          <div className="dash-card table-card">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Quản trị viên</th>
                    <th>Hành động</th>
                    <th>Module</th>
                    <th>Chi tiết</th>
                    <th>IP</th>
                  </tr>
                </thead>
                <tbody>
                  {activityLoading ? (
                    <tr>
                      <td colSpan="6" className="table-state">
                        Đang tải dữ liệu...
                      </td>
                    </tr>
                  ) : activityItems.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="table-state">
                        Chưa có hoạt động nào.
                      </td>
                    </tr>
                  ) : (
                    activityItems.map((item) => (
                      <tr key={item._id}>
                        <td>{fmtDate(item.createdAt)}</td>
                        <td>{item.adminEmail || "Hệ thống"}</td>
                        <td>
                          <span className="badge badge-neutral">
                            {ACTION_LABELS[item.action] || item.action}
                          </span>
                        </td>
                        <td>
                          {RESOURCE_LABELS[item.resource] || item.resource}
                        </td>
                        <td>{item.details || "—"}</td>
                        <td>{item.ip || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              page={activityPage}
              pages={activityMeta.pages}
              total={activityMeta.total}
              limit={limit}
              onPage={setActivityPage}
              onLimit={(value) => {
                setLimit(value);
                setActivityPage(1);
              }}
            />
          </div>
        </>
      )}

      {adminForm && (
        <Modal
          wide
          title={adminForm._id ? "Cập nhật quản trị viên" : "Thêm quản trị viên"}
          subtitle="Thông tin tài khoản và phân quyền"
          onClose={() => setAdminForm(null)}
          footer={
            <>
              <button
                type="button"
                className="btn outline"
                onClick={() => setAdminForm(null)}
              >
                Hủy
              </button>
              <button
                type="submit"
                form="admin-form"
                className="btn primary"
                disabled={busy}
              >
                {busy ? "Đang lưu..." : "Lưu quản trị viên"}
              </button>
            </>
          }
        >
          <form id="admin-form" className="user-form" onSubmit={saveAdmin}>
            <label>
              Họ tên
              <input
                maxLength="120"
                value={adminForm.name}
                onChange={(e) =>
                  setAdminForm({ ...adminForm, name: e.target.value })
                }
              />
            </label>
            <label>
              Email *
              <input
                required
                type="email"
                value={adminForm.email}
                onChange={(e) =>
                  setAdminForm({ ...adminForm, email: e.target.value })
                }
              />
            </label>
            <label>
              Vai trò
              <select
                value={adminForm.role}
                onChange={(e) =>
                  setAdminForm({ ...adminForm, role: e.target.value })
                }
              >
                <option value="">— Không gán —</option>
                {roles.map((role) => (
                  <option key={role._id} value={role._id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Trạng thái
              <select
                value={adminForm.status}
                onChange={(e) =>
                  setAdminForm({ ...adminForm, status: e.target.value })
                }
              >
                {Object.entries(ADMIN_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="wide">
              {adminForm._id
                ? "Mật khẩu mới (để trống nếu không đổi)"
                : "Mật khẩu *"}
              <input
                type="password"
                minLength="12"
                required={!adminForm._id}
                value={adminForm.password}
                onChange={(e) =>
                  setAdminForm({ ...adminForm, password: e.target.value })
                }
                placeholder="Tối thiểu 12 ký tự"
              />
            </label>
            <div className="wide">
              <b className="field-title">Quyền cá nhân</b>
              <p className="field-hint">
                "Theo vai trò" kế thừa từ vai trò đã chọn. "Cấp thêm" và "Từ
                chối" sẽ ghi đè quyền của vai trò.
              </p>
              <PermissionMatrix
                permissions={permissions}
                value={adminForm.choices}
                onChange={(choices) =>
                  setAdminForm({ ...adminForm, choices })
                }
              />
            </div>
          </form>
        </Modal>
      )}

      {roleForm && (
        <Modal
          wide
          title={roleForm._id ? "Cập nhật vai trò" : "Thêm vai trò"}
          subtitle="Thông tin và danh sách quyền của vai trò"
          onClose={() => setRoleForm(null)}
          footer={
            <>
              <button
                type="button"
                className="btn outline"
                onClick={() => setRoleForm(null)}
              >
                Hủy
              </button>
              <button
                type="submit"
                form="role-form"
                className="btn primary"
                disabled={busy}
              >
                {busy ? "Đang lưu..." : "Lưu vai trò"}
              </button>
            </>
          }
        >
          <form id="role-form" className="user-form" onSubmit={saveRole}>
            <label>
              Khóa vai trò *
              <input
                required
                minLength="2"
                maxLength="50"
                pattern="[a-z0-9_]+"
                value={roleForm.key}
                onChange={(e) =>
                  setRoleForm({ ...roleForm, key: e.target.value.toLowerCase() })
                }
              />
            </label>
            <label>
              Tên vai trò *
              <input
                required
                minLength="2"
                maxLength="120"
                value={roleForm.name}
                onChange={(e) =>
                  setRoleForm({ ...roleForm, name: e.target.value })
                }
              />
            </label>
            <label className="wide">
              Mô tả
              <input
                maxLength="500"
                value={roleForm.description || ""}
                onChange={(e) =>
                  setRoleForm({ ...roleForm, description: e.target.value })
                }
              />
            </label>
            <div className="wide">
              <b className="field-title">Quyền của vai trò</b>
              <div className="perm-grid">
                {groupPermissions(permissions).map(([resource, list]) => (
                  <div className="perm-group" key={resource}>
                    <b>{RESOURCE_LABELS[resource] || resource}</b>
                    {list.map((permission) => (
                      <label className="perm-item" key={permission._id}>
                        <span>
                          {ACTION_LABELS[permission.action] || permission.action}
                          <small>{permission.key}</small>
                        </span>
                        <input
                          type="checkbox"
                          checked={roleForm.permissions.includes(permission._id)}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...roleForm.permissions, permission._id]
                              : roleForm.permissions.filter(
                                  (id) => id !== permission._id,
                                );
                            setRoleForm({ ...roleForm, permissions: next });
                          }}
                        />
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </form>
        </Modal>
      )}

      {permissionEdit && (
        <Modal
          title="Cập nhật mô tả quyền"
          subtitle={permissionEdit.key}
          onClose={() => setPermissionEdit(null)}
          footer={
            <>
              <button
                type="button"
                className="btn outline"
                onClick={() => setPermissionEdit(null)}
              >
                Hủy
              </button>
              <button
                type="submit"
                form="permission-form"
                className="btn primary"
                disabled={busy}
              >
                Lưu
              </button>
            </>
          }
        >
          <form
            id="permission-form"
            className="user-form"
            onSubmit={savePermission}
          >
            <label className="wide">
              Mô tả
              <input
                maxLength="500"
                value={permissionEdit.description || ""}
                onChange={(e) =>
                  setPermissionEdit({
                    ...permissionEdit,
                    description: e.target.value,
                  })
                }
              />
            </label>
          </form>
        </Modal>
      )}

      {detail && (
        <Modal
          wide
          title="Chi tiết quản trị viên"
          subtitle={detail.email}
          onClose={() => setDetail(null)}
          footer={
            <button
              type="button"
              className="btn outline"
              onClick={() => setDetail(null)}
            >
              Đóng
            </button>
          }
        >
          <div className="detail-profile">
            <Avatar name={detail.name || detail.email} src={detail.avatar} size={56} />
            <div>
              <h3>{detail.name || "—"}</h3>
              <div className="detail-badges">
                <StatusBadge value={detail.status} map={ADMIN_STATUS_LABELS} />
                <span className="badge badge-neutral">
                  {detail.role?.name || "Chưa gán vai trò"}
                </span>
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
              className={detailTab === "permissions" ? "active" : ""}
              onClick={() => setDetailTab("permissions")}
            >
              Quyền hiệu lực
            </button>
            {can("activity_logs:view") && (
              <button
                type="button"
                className={detailTab === "activity" ? "active" : ""}
                onClick={() => setDetailTab("activity")}
              >
                Lịch sử hoạt động
              </button>
            )}
          </div>
          {detailTab === "overview" ? (
            <div className="detail-grid">
              <div>
                <span>Mã quản trị viên</span>
                <b>{detail._id}</b>
              </div>
              <div>
                <span>Email</span>
                <b>{detail.email}</b>
              </div>
              <div>
                <span>Ngày tạo</span>
                <b>{fmtDate(detail.createdAt)}</b>
              </div>
              <div>
                <span>Cập nhật cuối</span>
                <b>{fmtDate(detail.updatedAt)}</b>
              </div>
            </div>
          ) : detailTab === "permissions" ? (
            <div className="detail-section">
              <b>
                {detail.effectivePermissions?.includes("*")
                  ? "Toàn quyền (*)"
                  : `${detail.effectivePermissions?.length || 0} quyền hiệu lực`}
              </b>
              <div className="detail-badges">
                {(detail.effectivePermissions || []).map((key) => (
                  <span className="badge badge-neutral" key={key}>
                    {key}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="detail-section">
              <HistoryTimeline
                items={detailActivities}
                loading={detailActivitiesLoading}
                render={(item) => ({
                  title: ACTION_LABELS[item.action] || item.action,
                  subtitle: `${RESOURCE_LABELS[item.resource] || item.resource} · ${
                    item.details || ""
                  }`,
                  time: item.createdAt,
                })}
              />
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
