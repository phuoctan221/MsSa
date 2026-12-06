import { Router } from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { z } from "zod";
import {
  Admin,
  Role,
  Permission,
  ActivityLog,
} from "./models.js";
import {
  authorize,
  effectivePermissions,
  logActivity,
} from "./rbac.js";

const router = Router();
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res)).catch(next);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/);
const SORT_FIELDS = new Set(["name", "email", "createdAt", "status"]);

const adminBase = z.object({
  name: z.string().trim().max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  role: objectId.nullable(),
  permissions: z.array(objectId),
  permissionOverrides: z.array(
    z.object({ permission: objectId, enabled: z.boolean() }),
  ),
  status: z.enum(["active", "disabled"]),
});
const adminCreate = adminBase.extend({
  password: z.string().min(12, "Mật khẩu tối thiểu 12 ký tự"),
}).transform(({ password, ...rest }) => ({ ...rest, password }));
const adminUpdate = adminBase.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Không có dữ liệu để cập nhật" },
);
const passwordSchema = z.object({
  password: z.string().min(12, "Mật khẩu tối thiểu 12 ký tự"),
});
const roleCreate = z.object({
  key: z.string().trim().toLowerCase().min(2).max(50).regex(/^[a-z0-9_]+$/),
  name: z.string().trim().min(2).max(120),
  description: z.string().max(500),
  permissions: z.array(objectId),
});
const roleUpdate = roleCreate.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Không có dữ liệu để cập nhật" },
);
const rolePermissionsSchema = z.object({ permissions: z.array(objectId) });
const permissionUpdate = z.object({ description: z.string().max(500) });

function requireId(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: "Không tìm thấy bản ghi" });
    return false;
  }
  return true;
}

async function populatedAdmin(query) {
  return Admin.findOne(query)
    .populate({ path: "role", populate: { path: "permissions" } })
    .populate("permissions")
    .populate("permissionOverrides.permission");
}

async function roleKey(roleId) {
  if (!roleId) return null;
  const role = await Role.findById(roleId).lean();
  return role?.key || null;
}

async function assertNotLastSuperAdmin(req, res, admin) {
  const roleId = admin.role?._id || admin.role;
  const key = await roleKey(roleId);
  if (key !== "super_admin") return true;
  const count = await Admin.countDocuments({
    role: roleId,
    status: "active",
  });
  if (count <= 1) {
    res
      .status(400)
      .json({ error: "Không thể thay đổi quản trị viên Super Admin cuối cùng" });
    return false;
  }
  return true;
}

router.get(
  "/administrators",
  authorize("administrators:view"),
  wrap(async (req, res) => {
    const page = clamp(Number(req.query.page) || 1, 1, 10000);
    const limit = clamp(Number(req.query.limit) || 20, 1, 100);
    const filter = {};
    if (["active", "disabled"].includes(req.query.status))
      filter.status = req.query.status;
    if (req.query.role && mongoose.isValidObjectId(req.query.role))
      filter.role = req.query.role;
    if (req.query.q) {
      const pattern = new RegExp(
        String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i",
      );
      filter.$or = [{ name: pattern }, { email: pattern }];
    }
    const sortBy = SORT_FIELDS.has(req.query.sortBy)
      ? req.query.sortBy
      : "createdAt";
    const order = req.query.sortOrder === "asc" ? 1 : -1;
    const [docs, total] = await Promise.all([
      Admin.find(filter)
        .populate("role", "key name")
        .sort({ [sortBy]: order, _id: order })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Admin.countDocuments(filter),
    ]);
    res.json({
      items: docs.map((item) => ({
        ...item,
        passwordHash: undefined,
      })),
      total,
      page,
      pages: Math.ceil(total / limit),
      limit,
    });
  }),
);

router.get(
  "/administrators/:id",
  authorize("administrators:view"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const admin = await populatedAdmin({ _id: req.params.id });
    if (!admin) return res.status(404).json({ error: "Không tìm thấy quản trị viên" });
    const object = admin.toObject();
    delete object.passwordHash;
    res.json({
      ...object,
      effectivePermissions: effectivePermissions(admin),
    });
  }),
);

router.get(
  "/administrators/:id/activities",
  authorize("activity_logs:view"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const logs = await ActivityLog.find({ admin: req.params.id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json(logs);
  }),
);

router.post(
  "/administrators",
  authorize("administrators:create"),
  wrap(async (req, res) => {
    const data = adminCreate.parse(req.body);
    if (await Admin.exists({ email: data.email }))
      return res.status(409).json({ error: "Email này đã được sử dụng" });
    if (data.role && !(await Role.exists({ _id: data.role })))
      return res.status(400).json({ error: "Vai trò không tồn tại" });
    const admin = await Admin.create({
      ...data,
      passwordHash: await bcrypt.hash(data.password, 12),
    });
    await logActivity(req, "create", "administrators", admin._id, admin.email);
    const object = admin.toObject();
    delete object.passwordHash;
    res.status(201).json(object);
  }),
);

router.put(
  "/administrators/:id",
  authorize("administrators:edit"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const data = adminUpdate.parse(req.body);
    const admin = await populatedAdmin({ _id: req.params.id });
    if (!admin) return res.status(404).json({ error: "Không tìm thấy quản trị viên" });
    if (data.email && data.email !== admin.email) {
      if (await Admin.exists({ email: data.email }))
        return res.status(409).json({ error: "Email này đã được sử dụng" });
    }
    if (data.role && !(await Role.exists({ _id: data.role })))
      return res.status(400).json({ error: "Vai trò không tồn tại" });
    const currentRoleId = String(admin.role?._id || admin.role || "");
    const changesRole =
      data.role !== undefined && String(data.role || "") !== currentRoleId;
    const disables = data.status !== undefined && data.status !== "active";
    if (String(req.adminId) === String(admin._id) && (changesRole || disables))
      return res
        .status(400)
        .json({ error: "Không thể tự đổi vai trò hoặc vô hiệu hóa chính mình" });
    const losesSuperAdmin = changesRole || disables;
    if (losesSuperAdmin && !(await assertNotLastSuperAdmin(req, res, admin)))
      return;
    Object.assign(admin, data);
    await admin.save();
    await logActivity(req, "edit", "administrators", admin._id, admin.email);
    const object = admin.toObject();
    delete object.passwordHash;
    res.json(object);
  }),
);

router.patch(
  "/administrators/:id/password",
  authorize("administrators:edit"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const { password } = passwordSchema.parse(req.body);
    const admin = await Admin.findById(req.params.id);
    if (!admin) return res.status(404).json({ error: "Không tìm thấy quản trị viên" });
    admin.passwordHash = await bcrypt.hash(password, 12);
    await admin.save();
    await logActivity(req, "password", "administrators", admin._id, admin.email);
    res.json({ ok: true });
  }),
);

router.delete(
  "/administrators/:id",
  authorize("administrators:delete"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    if (String(req.adminId) === String(req.params.id))
      return res.status(400).json({ error: "Không thể xóa chính mình" });
    const admin = await populatedAdmin({ _id: req.params.id });
    if (!admin) return res.status(404).json({ error: "Không tìm thấy quản trị viên" });
    if (!(await assertNotLastSuperAdmin(req, res, admin))) return;
    await Admin.findByIdAndDelete(req.params.id);
    await logActivity(req, "delete", "administrators", admin._id, admin.email);
    res.json({ ok: true });
  }),
);

router.get(
  "/roles",
  authorize("roles:view"),
  wrap(async (_req, res) => {
    const roles = await Role.find()
      .populate("permissions")
      .sort({ createdAt: 1 })
      .lean();
    res.json(roles);
  }),
);

router.post(
  "/roles",
  authorize("roles:create"),
  wrap(async (req, res) => {
    const data = roleCreate.parse(req.body);
    if (await Role.exists({ key: data.key }))
      return res.status(409).json({ error: "Khóa vai trò đã tồn tại" });
    const role = await Role.create({ ...data, isSystem: false });
    await logActivity(req, "create", "roles", role._id, role.key);
    res.status(201).json(role);
  }),
);

router.put(
  "/roles/:id",
  authorize("roles:edit"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const data = roleUpdate.parse(req.body);
    const role = await Role.findById(req.params.id);
    if (!role) return res.status(404).json({ error: "Không tìm thấy vai trò" });
    if (data.key && data.key !== role.key && (await Role.exists({ key: data.key })))
      return res.status(409).json({ error: "Khóa vai trò đã tồn tại" });
    Object.assign(role, data);
    await role.save();
    await logActivity(req, "edit", "roles", role._id, role.key);
    res.json(role);
  }),
);

router.put(
  "/roles/:id/permissions",
  authorize("roles:manage"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const { permissions } = rolePermissionsSchema.parse(req.body);
    if (permissions.length && (await Permission.countDocuments({ _id: { $in: permissions } })) !== permissions.length)
      return res.status(400).json({ error: "Quyền không tồn tại" });
    const role = await Role.findByIdAndUpdate(
      req.params.id,
      { permissions },
      { new: true },
    ).populate("permissions");
    if (!role) return res.status(404).json({ error: "Không tìm thấy vai trò" });
    await logActivity(req, "permissions", "roles", role._id, role.key);
    res.json(role);
  }),
);

router.delete(
  "/roles/:id",
  authorize("roles:delete"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const role = await Role.findById(req.params.id);
    if (!role) return res.status(404).json({ error: "Không tìm thấy vai trò" });
    if (role.isSystem)
      return res.status(400).json({ error: "Không thể xóa vai trò hệ thống" });
    if (await Admin.exists({ role: role._id }))
      return res.status(400).json({ error: "Vai trò đang được sử dụng" });
    await Role.findByIdAndDelete(role._id);
    await logActivity(req, "delete", "roles", role._id, role.key);
    res.json({ ok: true });
  }),
);

router.get(
  "/permissions",
  authorize("permissions:view"),
  wrap(async (_req, res) => res.json(await Permission.find().sort({ resource: 1, action: 1 }).lean())),
);

router.put(
  "/permissions/:id",
  authorize("permissions:edit"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const data = permissionUpdate.parse(req.body);
    const permission = await Permission.findByIdAndUpdate(req.params.id, data, {
      new: true,
    });
    if (!permission)
      return res.status(404).json({ error: "Không tìm thấy quyền" });
    await logActivity(req, "edit", "permissions", permission._id, permission.key);
    res.json(permission);
  }),
);

router.get(
  "/activity-logs",
  authorize("activity_logs:view"),
  wrap(async (req, res) => {
    const page = clamp(Number(req.query.page) || 1, 1, 10000);
    const limit = clamp(Number(req.query.limit) || 20, 1, 100);
    const filter = {};
    if (req.query.admin && mongoose.isValidObjectId(req.query.admin))
      filter.admin = req.query.admin;
    if (req.query.action) filter.action = String(req.query.action);
    const [items, total] = await Promise.all([
      ActivityLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ActivityLog.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit), limit });
  }),
);

export function mountAdministrators(app, auth) {
  app.use("/api/admin", auth, router);
}
