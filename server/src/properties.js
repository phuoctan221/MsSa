import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { Property, PROPERTY_STATUSES } from "./models.js";
import { authorize, logActivity } from "./rbac.js";

const router = Router();
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res)).catch(next);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SORT_FIELDS = new Set([
  "createdAt",
  "updatedAt",
  "title",
  "price",
  "area",
  "status",
]);

// Trống hoặc 9–11 chữ số (cho phép dấu cách, chấm, +).
const PHONE = /^$|^\+?[0-9 .]{9,15}$/;
const baseSchema = z.object({
  title: z.string().trim().min(5).max(160),
  description: z.string().max(10000),
  transaction: z.enum(["sale", "rent"]),
  type: z.string().min(1).max(80),
  price: z.coerce.number().min(0),
  area: z.coerce.number().positive(),
  province: z.string().min(1).max(100),
  district: z.string().max(100),
  ward: z.string().max(100),
  street: z.string().max(120),
  address: z.string().trim().max(250),
  direction: z.string().max(30),
  bedrooms: z.coerce.number().int().min(0),
  bathrooms: z.coerce.number().int().min(0),
  legalStatus: z.string().max(120),
  images: z.array(z.string().url().max(2000)).max(20),
  videos: z.array(z.string().url().max(2000)).max(10),
  featured: z.boolean(),
  status: z.enum(PROPERTY_STATUSES),
  contactPhone: z.string().trim().max(30).regex(PHONE, "không hợp lệ (cần 9–11 chữ số)"),
  contactZalo: z.string().trim().max(30).regex(PHONE, "không hợp lệ (cần 9–11 chữ số)"),
});
const createSchema = baseSchema.extend({
  description: baseSchema.shape.description.default(""),
  district: baseSchema.shape.district.default(""),
  ward: baseSchema.shape.ward.default(""),
  street: baseSchema.shape.street.default(""),
  address: baseSchema.shape.address.default(""),
  direction: baseSchema.shape.direction.default(""),
  bedrooms: baseSchema.shape.bedrooms.default(0),
  bathrooms: baseSchema.shape.bathrooms.default(0),
  legalStatus: baseSchema.shape.legalStatus.default(""),
  images: baseSchema.shape.images.default([]),
  videos: baseSchema.shape.videos.default([]),
  featured: baseSchema.shape.featured.default(false),
  status: baseSchema.shape.status.default("draft"),
  contactPhone: baseSchema.shape.contactPhone.default(""),
  contactZalo: baseSchema.shape.contactZalo.default(""),
});
const updateSchema = baseSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Không có dữ liệu để cập nhật" },
);
const statusSchema = z.object({
  status: z.enum(PROPERTY_STATUSES),
  note: z.string().max(500).default(""),
});
const featureSchema = z.object({ featured: z.boolean() });

function requireId(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: "Không tìm thấy tin đăng" });
    return false;
  }
  return true;
}

function historyEntry(status, note, adminId) {
  return { status, note, changedAt: new Date(), changedBy: adminId || null };
}

router.get(
  "/",
  authorize("properties:view"),
  wrap(async (req, res) => {
    const page = clamp(Number(req.query.page) || 1, 1, 10000);
    const limit = clamp(Number(req.query.limit) || 20, 1, 100);
    const filter = {};
    if (PROPERTY_STATUSES.includes(req.query.status))
      filter.status = req.query.status;
    if (["sale", "rent"].includes(req.query.transaction))
      filter.transaction = req.query.transaction;
    if (req.query.type) filter.type = String(req.query.type).slice(0, 80);
    if (req.query.province)
      filter.province = String(req.query.province).slice(0, 100);
    if (req.query.featured === "true") filter.featured = true;
    const q = String(req.query.q || "")
      .trim()
      .slice(0, 100);
    if (q) {
      const pattern = new RegExp(escapeRegex(q), "i");
      filter.$or = [
        { title: pattern },
        { address: pattern },
      ];
      if (mongoose.isValidObjectId(q)) filter.$or.push({ _id: q });
    }
    const minPrice = Number(req.query.minPrice);
    const maxPrice = Number(req.query.maxPrice);
    if (Number.isFinite(minPrice) && req.query.minPrice)
      filter.price = { ...(filter.price || {}), $gte: minPrice };
    if (Number.isFinite(maxPrice) && req.query.maxPrice)
      filter.price = { ...(filter.price || {}), $lte: maxPrice };
    const sortBy = SORT_FIELDS.has(req.query.sortBy)
      ? req.query.sortBy
      : "createdAt";
    const order = req.query.sortOrder === "asc" ? 1 : -1;
    const [items, total] = await Promise.all([
      Property.find(filter)
        .select("-statusHistory -description")
        .sort({ [sortBy]: order, _id: order })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Property.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit), limit });
  }),
);

router.get(
  "/:id",
  authorize("properties:view"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const item = await Property.findById(req.params.id)
      .select("-statusHistory")
      .populate("createdBy", "name email")
      .lean();
    if (!item) return res.status(404).json({ error: "Không tìm thấy tin đăng" });
    res.json(item);
  }),
);

router.get(
  "/:id/history",
  authorize("properties:view"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const item = await Property.findById(req.params.id)
      .select("statusHistory")
      .populate("statusHistory.changedBy", "name email")
      .lean();
    if (item) item.statusHistory?.reverse();
    if (!item) return res.status(404).json({ error: "Không tìm thấy tin đăng" });
    res.json(item.statusHistory || []);
  }),
);

router.post(
  "/",
  authorize("properties:create"),
  wrap(async (req, res) => {
    const data = createSchema.parse(req.body);
    data.createdBy = req.adminId;
    data.statusHistory = [historyEntry(data.status, "Tạo tin đăng", req.adminId)];
    const item = await Property.create(data);
    await logActivity(req, "create", "properties", item._id, item.title);
    res.status(201).json(item);
  }),
);

router.put(
  "/:id",
  authorize("properties:edit"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const data = updateSchema.parse(req.body);
    const current = await Property.findById(req.params.id);
    if (!current) return res.status(404).json({ error: "Không tìm thấy tin đăng" });
    const entry = historyEntry(data.status || current.status, "Cập nhật tin đăng", req.adminId);
    const item = await Property.findByIdAndUpdate(
      req.params.id,
      { ...data, $push: { statusHistory: entry } },
      { new: true, runValidators: true },
    );
    await logActivity(req, "edit", "properties", item._id, item.title);
    res.json(item);
  }),
);

router.patch(
  "/:id/status",
  authorize("properties:manage"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const { status, note } = statusSchema.parse(req.body);
    const current = await Property.findById(req.params.id);
    if (!current) return res.status(404).json({ error: "Không tìm thấy tin đăng" });
    const previous = current.status;
    const item = await Property.findByIdAndUpdate(
      req.params.id,
      {
        status,
        $push: { statusHistory: historyEntry(status, note, req.adminId) },
      },
      { new: true, runValidators: true },
    );
    await logActivity(req, "status", "properties", item._id, `${previous} → ${status}`);
    res.json(item);
  }),
);

router.patch(
  "/:id/feature",
  authorize("properties:manage"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const { featured } = featureSchema.parse(req.body);
    const current = await Property.findById(req.params.id);
    if (!current) return res.status(404).json({ error: "Không tìm thấy tin đăng" });
    const item = await Property.findByIdAndUpdate(
      req.params.id,
      {
        featured,
        $push: {
          statusHistory: historyEntry(
            current.status,
            featured ? "Đánh dấu tin nổi bật" : "Bỏ nổi bật",
            req.adminId,
          ),
        },
      },
      { new: true, runValidators: true },
    );
    await logActivity(req, "feature", "properties", item._id, String(featured));
    res.json(item);
  }),
);

router.delete(
  "/:id",
  authorize("properties:delete"),
  wrap(async (req, res) => {
    if (!requireId(req, res)) return;
    const item = await Property.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ error: "Không tìm thấy tin đăng" });
    await logActivity(req, "delete", "properties", item._id, item.title);
    res.json({ ok: true });
  }),
);

export function mountProperties(app, auth) {
  app.use("/api/admin/properties", auth, router);
}
