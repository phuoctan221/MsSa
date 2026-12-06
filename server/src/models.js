import mongoose from "mongoose";

export const PROPERTY_STATUSES = ["draft", "published", "hidden"];
export const PUBLIC_STATUSES = ["published"];

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: "" },
    changedAt: { type: Date, default: Date.now },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
  },
  { _id: true },
);

const propertySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "" },
    transaction: { type: String, enum: ["sale", "rent"], required: true },
    type: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    area: { type: Number, required: true, min: 1 },
    province: { type: String, required: true },
    district: { type: String, default: "" },
    ward: { type: String, default: "" },
    street: { type: String, default: "" },
    address: { type: String, default: "" },
    direction: { type: String, default: "" },
    bedrooms: { type: Number, default: 0, min: 0 },
    bathrooms: { type: Number, default: 0, min: 0 },
    legalStatus: { type: String, default: "" },
    images: [String],
    videos: [String],
    featured: { type: Boolean, default: false },
    status: {
      type: String,
      enum: PROPERTY_STATUSES,
      default: "draft",
    },
    contactPhone: { type: String, default: "" },
    contactZalo: { type: String, default: "" },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
  },
  { timestamps: true },
);
propertySchema.index({ status: 1, transaction: 1, createdAt: -1 });
propertySchema.index({ province: 1, type: 1 });
export const Property = mongoose.model("Property", propertySchema);

const permissionSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, required: true, lowercase: true },
    resource: { type: String, required: true },
    action: {
      type: String,
      enum: ["view", "create", "edit", "delete", "manage"],
      required: true,
    },
    description: { type: String, default: "" },
  },
  { timestamps: true },
);
export const Permission = mongoose.model("Permission", permissionSchema);

const roleSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, required: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    permissions: [
      { type: mongoose.Schema.Types.ObjectId, ref: "Permission" },
    ],
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true },
);
export const Role = mongoose.model("Role", roleSchema);

const adminSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    email: { type: String, unique: true, required: true, lowercase: true },
    passwordHash: { type: String, required: true },
    avatar: { type: String, default: "" },
    role: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Role",
      default: null,
    },
    permissions: [
      { type: mongoose.Schema.Types.ObjectId, ref: "Permission" },
    ],
    permissionOverrides: [
      {
        permission: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Permission",
          required: true,
        },
        enabled: { type: Boolean, default: true },
      },
    ],
    status: {
      type: String,
      enum: ["active", "disabled"],
      default: "active",
    },
    lastLogin: { type: Date, default: null },
  },
  { timestamps: true },
);
export const Admin = mongoose.model("Admin", adminSchema);

const activityLogSchema = new mongoose.Schema(
  {
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
    adminEmail: { type: String, default: "" },
    action: { type: String, required: true },
    resource: { type: String, required: true },
    resourceId: { type: String, default: "" },
    details: { type: String, default: "" },
    ip: { type: String, default: "" },
  },
  { timestamps: true },
);
activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ admin: 1, createdAt: -1 });
export const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);

// Cấu hình website do admin chỉnh (ví dụ banner quảng cáo trang chủ).
const settingSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, required: true },
    value: { type: mongoose.Schema.Types.Mixed, default: {} },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
  },
  { timestamps: true },
);
export const Setting = mongoose.model("Setting", settingSchema);
