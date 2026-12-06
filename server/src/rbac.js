import jwt from "jsonwebtoken";
import {
  Admin,
  Permission,
  Role,
  ActivityLog,
  Property,
  PROPERTY_STATUSES,
} from "./models.js";

const p = (resource, action, description) => ({
  key: `${resource}:${action}`,
  resource,
  action,
  description,
});

export const PERMISSION_DEFS = [
  p("dashboard", "view", "Xem tổng quan và thống kê"),
  p("properties", "view", "Xem tin đăng"),
  p("properties", "create", "Tạo tin đăng"),
  p("properties", "edit", "Sửa tin đăng"),
  p("properties", "delete", "Xóa tin đăng"),
  p("properties", "manage", "Đăng/ẩn tin, đánh dấu nổi bật"),
  p("administrators", "view", "Xem quản trị viên"),
  p("administrators", "create", "Tạo quản trị viên"),
  p("administrators", "edit", "Sửa quản trị viên"),
  p("administrators", "delete", "Xóa quản trị viên"),
  p("roles", "view", "Xem vai trò"),
  p("roles", "create", "Tạo vai trò"),
  p("roles", "edit", "Sửa vai trò"),
  p("roles", "delete", "Xóa vai trò"),
  p("roles", "manage", "Gán quyền cho vai trò"),
  p("permissions", "view", "Xem quyền"),
  p("permissions", "edit", "Sửa mô tả quyền"),
  p("activity_logs", "view", "Xem lịch sử hoạt động"),
  p("settings", "view", "Xem banner quảng cáo trang chủ"),
  p("settings", "edit", "Sửa banner quảng cáo trang chủ"),
];

const keys = (...items) => items.map((item) => `${item[0]}:${item[1]}`);
export const ROLE_DEFS = [
  {
    key: "super_admin",
    name: "Super Admin",
    description: "Toàn quyền trên toàn bộ hệ thống.",
    keys: ["*"],
  },
  {
    key: "admin",
    name: "Admin",
    description: "Đăng, quản lý tin bất động sản và banner quảng cáo.",
    keys: keys(
      ["dashboard", "view"],
      ["properties", "view"], ["properties", "create"], ["properties", "edit"],
      ["properties", "delete"], ["properties", "manage"],
      ["settings", "view"], ["settings", "edit"],
    ),
  },
];
const OBSOLETE_ROLE_KEYS = ["content_moderator", "finance_admin"];

// Chuyển dữ liệu cũ (có duyệt tin, giao dịch) sang mô hình chỉ Admin đăng tin.
async function migrateLegacyData() {
  const properties = Property.collection;
  await properties.updateMany(
    { status: { $in: ["approved", "active"] } },
    { $set: { status: "published" } },
  );
  await properties.updateMany(
    { status: { $in: ["pending", "rejected"] } },
    { $set: { status: "draft" } },
  );
  await properties.updateMany(
    { status: { $nin: PROPERTY_STATUSES } },
    { $set: { status: "hidden" } },
  );
  await properties.updateMany(
    { approvalStatus: { $exists: true } },
    {
      $unset: {
        approvalStatus: "",
        submittedAt: "",
        reviewedAt: "",
        reviewer: "",
        rejectionReason: "",
        infoRequestNote: "",
        owner: "",
      },
    },
  );
}

export async function ensureRbacSeed() {
  await migrateLegacyData();
  const validKeys = PERMISSION_DEFS.map((item) => item.key);
  const obsolete = await Permission.find({ key: { $nin: validKeys } }).select("_id").lean();
  if (obsolete.length) {
    const ids = obsolete.map((item) => item._id);
    await Promise.all([
      Role.updateMany({}, { $pull: { permissions: { $in: ids } } }),
      Admin.updateMany(
        {},
        { $pull: { permissions: { $in: ids }, permissionOverrides: { permission: { $in: ids } } } },
      ),
      Permission.deleteMany({ _id: { $in: ids } }),
    ]);
  }
  const permissionDocs = await Promise.all(
    PERMISSION_DEFS.map((item) =>
      Permission.findOneAndUpdate(
        { key: item.key },
        { $set: item },
        { upsert: true, new: true },
      ),
    ),
  );
  const byKey = new Map(permissionDocs.map((item) => [item.key, item._id]));
  const roles = {};
  for (const def of ROLE_DEFS) {
    const permissions =
      def.keys[0] === "*"
        ? permissionDocs.map((item) => item._id)
        : def.keys.map((key) => byKey.get(key)).filter(Boolean);
    roles[def.key] = await Role.findOneAndUpdate(
      { key: def.key },
      {
        $set: {
          name: def.name,
          description: def.description,
          isSystem: true,
          permissions,
        },
      },
      { upsert: true, new: true },
    );
  }
  const obsoleteRoles = await Role.find({ key: { $in: OBSOLETE_ROLE_KEYS } }).select("_id").lean();
  if (obsoleteRoles.length) {
    const ids = obsoleteRoles.map((item) => item._id);
    await Admin.updateMany({ role: { $in: ids } }, { $set: { role: roles.admin._id } });
    await Role.deleteMany({ _id: { $in: ids } });
  }
  await Admin.updateMany({ role: null }, { $set: { role: roles.super_admin._id } });
}

export function effectivePermissions(admin) {
  if (!admin) return [];
  const role = admin.role;
  if (role && (typeof role.key === "string" ? role.key : "") === "super_admin") {
    return ["*"];
  }
  const granted = new Set();
  for (const permission of role?.permissions || []) {
    const key = typeof permission === "object" ? permission.key : null;
    if (key) granted.add(key);
  }
  for (const permission of admin.permissions || []) {
    const key = typeof permission === "object" ? permission.key : null;
    if (key) granted.add(key);
  }
  for (const override of admin.permissionOverrides || []) {
    const key = override.permission?.key;
    if (!key) continue;
    if (override.enabled) granted.add(key);
    else granted.delete(key);
  }
  return [...granted];
}

export const auth = async (req, res, next) => {
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const admin = await Admin.findById(decoded.sub)
      .populate({ path: "role", populate: { path: "permissions" } })
      .populate("permissions")
      .populate("permissionOverrides.permission");
    if (!admin || admin.status !== "active") throw new Error("unauthorized");
    req.admin = admin;
    req.adminId = String(admin._id);
    req.adminPermissions = effectivePermissions(admin);
    next();
  } catch {
    res.status(401).json({ error: "Không có quyền truy cập" });
  }
};

export const authorize =
  (...required) =>
  (req, res, next) => {
    const granted = req.adminPermissions || [];
    if (
      granted.includes("*") ||
      required.every((permission) => granted.includes(permission))
    ) {
      return next();
    }
    return res.status(403).json({
      error: "Bạn không có quyền thực hiện hành động này",
      required,
      granted: req.adminPermissions,
    });
  };

export const authorizeAny =
  (...required) =>
  (req, res, next) => {
    const granted = req.adminPermissions || [];
    if (
      granted.includes("*") ||
      required.some((permission) => granted.includes(permission))
    ) {
      return next();
    }
    return res.status(403).json({
      error: "Bạn không có quyền thực hiện hành động này",
      required,
    });
  };

export async function logActivity(req, action, resource, resourceId = "", details = "") {
  try {
    await ActivityLog.create({
      admin: req.adminId || null,
      adminEmail: req.admin?.email || "",
      action,
      resource,
      resourceId: String(resourceId || ""),
      details: String(details || "").slice(0, 1000),
      ip: req.ip || "",
    });
  } catch {
    return undefined;
  }
}
