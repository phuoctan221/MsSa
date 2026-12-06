import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { z } from "zod";
import { Admin, Property, PUBLIC_STATUSES } from "./models.js";
import {
  auth,
  authorize,
  authorizeAny,
  effectivePermissions,
  ensureRbacSeed,
} from "./rbac.js";
import { mountDashboard } from "./dashboard.js";
import { mountProperties } from "./properties.js";
import { mountAdministrators } from "./administrators.js";
import { mountSettings } from "./settings.js";
const app = express();
app.disable("x-powered-by");
// Render/Vercel đặt API sau proxy: cần để lấy đúng IP người dùng cho rate limit.
app.set("trust proxy", Number(process.env.TRUST_PROXY ?? 1));
app.use(helmet());
app.use(express.json({ limit: "1mb" }));
const allowed = [
  "https://bds-mssa.netlify.app",
  ...(process.env.CLIENT_ORIGIN ||
    "http://localhost:5174,http://localhost:5175"
  ).split(",")
    .map(s => s.trim().replace(/\/+$/, ""))
    .filter(Boolean)
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowed.includes(origin)) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);

console.log("Allowed CORS origins:", allowed);
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 1500,
    standardHeaders: "draft-7",
    legacyHeaders: false,
  }),
);
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
z.config(z.locales.vi());
const FIELD_LABELS = {
  title: "Tiêu đề",
  description: "Mô tả",
  price: "Giá",
  area: "Diện tích",
  province: "Tỉnh / Thành phố",
  address: "Địa chỉ chi tiết",
  bedrooms: "Phòng ngủ",
  bathrooms: "Phòng tắm",
  images: "Hình ảnh",
  videos: "Video",
  contactPhone: "Số điện thoại liên hệ",
  contactZalo: "Số Zalo",
  name: "Tên",
  email: "Email",
  password: "Mật khẩu",
  key: "Mã vai trò",
  eyebrow: "Dòng chữ nhỏ",
  buttonText: "Chữ trên nút",
  buttonLink: "Link của nút",
  image: "Ảnh nền",
  theme: "Màu nền",
  facebook: "Link Facebook",
};
const zodMessage = (err) => {
  const issue = err.issues?.[0];
  if (!issue) return "Dữ liệu không hợp lệ";
  const label = FIELD_LABELS[issue.path?.[0]] || issue.path?.join(".");
  return label ? `${label}: ${issue.message}` : issue.message;
};
const handle = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res)).catch(next);
// Trang gốc: mở thẳng địa chỉ server (VD trên Render) để biết backend đang chạy.
app.get("/", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "MSSA Backend is running!",
  });
});
app.get("/api/health", (_req, res) => res.json({ ok: true, name: "MsSa API" }));
app.post(
  "/api/auth/login",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
  }),
  handle(async (req, res) => {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const admin = await Admin.findOne({ email });
    const valid =
      admin &&
      (await bcrypt.compare(
        String(req.body.password || ""),
        admin.passwordHash,
      ));
    if (!valid)
      return res.status(401).json({ error: "Email hoặc mật khẩu không đúng" });
    if (admin.status !== "active")
      return res.status(403).json({ error: "Tài khoản đã bị vô hiệu hóa" });
    const current = await Admin.findById(admin._id)
      .populate({ path: "role", populate: { path: "permissions" } })
      .populate("permissions")
      .populate("permissionOverrides.permission");
    admin.lastLogin = new Date();
    await admin.save();
    res.json({
      token: jwt.sign({ sub: String(admin._id) }, process.env.JWT_SECRET, {
        expiresIn: "8h",
      }),
      admin: {
        id: String(admin._id),
        name: admin.name,
        email: admin.email,
        role: current.role?.key || null,
        roleName: current.role?.name || "Admin",
      },
      permissions: effectivePermissions(current),
    });
  }),
);
app.get(
  "/api/properties",
  handle(async (req, res) => {
    const isAdmin = req.query.admin === "true";
    if (isAdmin) {
      return res.status(400).json({ error: "Sử dụng /api/admin/properties" });
    }
    const filter = { status: { $in: PUBLIC_STATUSES } };
    if (["sale", "rent"].includes(req.query.transaction))
      filter.transaction = req.query.transaction;
    if (req.query.type) filter.type = String(req.query.type);
    if (req.query.province) filter.province = String(req.query.province);
    const q = String(req.query.q || "").trim().slice(0, 100);
    if (q) {
      const pattern = new RegExp(escapeRegex(q), "i");
      filter.$or = [
        { title: pattern },
        { address: pattern },
        { street: pattern },
        { ward: pattern },
        { district: pattern },
        { province: pattern },
      ];
    }
    const minPrice = Number(req.query.minPrice),
      maxPrice = Number(req.query.maxPrice),
      minArea = Number(req.query.minArea),
      maxArea = Number(req.query.maxArea);
    if (req.query.minPrice || req.query.maxPrice) {
      filter.price = {};
      if (Number.isFinite(minPrice) && req.query.minPrice)
        filter.price.$gte = minPrice;
      if (Number.isFinite(maxPrice) && req.query.maxPrice)
        filter.price.$lte = maxPrice;
    }
    if (req.query.minArea || req.query.maxArea) {
      filter.area = {};
      if (Number.isFinite(minArea) && req.query.minArea)
        filter.area.$gte = minArea;
      if (Number.isFinite(maxArea) && req.query.maxArea)
        filter.area.$lte = maxArea;
    }
    const page = Math.max(1, Math.min(10000, Number(req.query.page) || 1)),
      limit = 12;
    const SORTS = {
      newest: { featured: -1, createdAt: -1 },
      price_asc: { price: 1, createdAt: -1 },
      price_desc: { price: -1, createdAt: -1 },
      area_desc: { area: -1, createdAt: -1 },
    };
    const sort = SORTS[req.query.sort] || SORTS.newest;
    const [items, total] = await Promise.all([
      Property.find(filter)
        .select("-statusHistory -createdBy")
        .sort({ ...sort, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Property.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  }),
);
app.get(
  "/api/properties/:id",
  handle(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ error: "Không tìm thấy" });
    const item = await Property.findOne({
      _id: req.params.id,
      status: { $in: PUBLIC_STATUSES },
    })
      .select("-statusHistory -createdBy")
      .lean();
    if (!item) return res.status(404).json({ error: "Không tìm thấy" });
    res.json(item);
  }),
);
mountDashboard(app, auth, authorize);
mountProperties(app, auth);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    cb(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)),
});
const cloudinaryReady = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  );
app.get("/api/admin/upload/status", auth, (_req, res) =>
  res.json({ enabled: cloudinaryReady() }),
);
app.post(
  "/api/admin/upload",
  auth,
  authorizeAny("properties:create", "properties:edit", "settings:edit"),
  upload.single("image"),
  handle(async (req, res) => {
    if (!req.file)
      return res
        .status(400)
        .json({ error: "Chọn ảnh JPG, PNG hoặc WebP dưới 5MB" });
    if (!cloudinaryReady())
      return res.status(503).json({
        error: "Chưa cấu hình Cloudinary trong server/.env, chưa thể tải ảnh lên",
      });
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "mssa-realestate",
          resource_type: "image",
          // Thu nhỏ ảnh quá lớn và tự chọn định dạng/chất lượng để web tải nhanh.
          transformation: [
            { width: 1920, height: 1920, crop: "limit" },
            { quality: "auto", fetch_format: "auto" },
          ],
        },
        (err, r) => (err ? reject(err) : resolve(r)),
      );
      stream.end(req.file.buffer);
    });
    res.json({ url: result.secure_url });
  }),
);
mountAdministrators(app, auth);
mountSettings(app, auth);
app.use("/api", (_req, res) => res.status(404).json({ error: "Không tìm thấy API" }));
app.use((err, _req, res, _next) => {
  if (err instanceof z.ZodError)
    return res
      .status(400)
      .json({ error: zodMessage(err), details: err.issues });
  if (err instanceof multer.MulterError)
    return res.status(400).json({
      error:
        err.code === "LIMIT_FILE_SIZE" ? "Ảnh vượt quá 5MB" : err.message,
    });
  if (err?.type === "entity.parse.failed")
    return res.status(400).json({ error: "Dữ liệu gửi lên không hợp lệ" });
  if (err?.type === "entity.too.large")
    return res.status(413).json({ error: "Dữ liệu gửi lên quá lớn" });
  console.error(err);
  res.status(500).json({ error: "Đã xảy ra lỗi máy chủ" });
});
if (
  !process.env.MONGO_URI ||
  !process.env.JWT_SECRET ||
  process.env.JWT_SECRET.length < 32
) {
  console.error("Missing MONGO_URI or strong JWT_SECRET");
  process.exit(1);
}
try {
  await mongoose.connect(process.env.MONGO_URI);
  await ensureRbacSeed();
  app.listen(process.env.PORT || 4000, () => console.log("MsSa API ready"));
} catch (e) {
  console.error("MongoDB connection error:", e.message);
  process.exit(1);
}
