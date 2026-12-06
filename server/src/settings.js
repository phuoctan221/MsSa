import express from "express";
import { z } from "zod";
import { Setting } from "./models.js";
import { authorize, logActivity } from "./rbac.js";

// Banner quảng cáo ở cuối trang chủ (khối màu xanh "Một nơi ở tốt...").
export const BANNER_THEMES = ["green", "dark", "orange", "blue"];
export const DEFAULT_BANNER = {
  enabled: true,
  eyebrow: "MS SA REAL ESTATE",
  title: "Một nơi ở tốt, một khởi đầu mới.",
  description: "Khám phá danh sách bất động sản đang được giới thiệu.",
  buttonText: "Xem bất động sản",
  buttonLink: "/nha-dat",
  image: "",
  theme: "green",
};
const KEY = "home_banner";

const bannerSchema = z.object({
  enabled: z.boolean(),
  eyebrow: z.string().trim().max(60),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(300),
  buttonText: z.string().trim().max(40),
  // Link trong web ("/nha-dat?...") hoặc link ngoài (https://...).
  buttonLink: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^\/(?!\/)/.test(v) || /^https?:\/\//i.test(v), {
      message: "phải bắt đầu bằng / (trang trong web) hoặc https://",
    }),
  image: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https:\/\//i.test(v), {
      message: "phải là link https://",
    }),
  theme: z.enum(BANNER_THEMES),
});

// Link các nút mạng xã hội nổi ở góc phải trang khách.
export const DEFAULT_SOCIAL = { facebook: "" };
const SOCIAL_KEY = "social_links";
const socialSchema = z.object({
  // Link bất kỳ, chỉ cần là http(s) (chặn javascript:, data:... để an toàn).
  facebook: z
    .string()
    .trim()
    .max(500)
    .refine((v) => {
      if (v === "") return true;
      try {
        return ["https:", "http:"].includes(new URL(v).protocol);
      } catch {
        return false;
      }
    }, { message: "phải là link đầy đủ, bắt đầu bằng https://" }),
});
async function readSocial() {
  const doc = await Setting.findOne({ key: SOCIAL_KEY }).lean();
  return { ...DEFAULT_SOCIAL, ...(doc?.value || {}) };
}

async function readBanner() {
  const doc = await Setting.findOne({ key: KEY }).lean();
  return { ...DEFAULT_BANNER, ...(doc?.value || {}) };
}

export function mountSettings(app, auth) {
  app.get("/api/settings/home-banner", async (_req, res, next) => {
    try {
      res.json(await readBanner());
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/settings/social", async (_req, res, next) => {
    try {
      res.json(await readSocial());
    } catch (err) {
      next(err);
    }
  });

  const router = express.Router();
  router.get("/social", authorize("settings:view"), async (_req, res, next) => {
    try {
      res.json({ social: await readSocial() });
    } catch (err) {
      next(err);
    }
  });
  router.put("/social", authorize("settings:edit"), async (req, res, next) => {
    try {
      const value = socialSchema.parse({ ...DEFAULT_SOCIAL, ...req.body });
      await Setting.findOneAndUpdate(
        { key: SOCIAL_KEY },
        { $set: { value, updatedBy: req.adminId } },
        { upsert: true },
      );
      await logActivity(req, "edit", "settings", SOCIAL_KEY, value.facebook || "(trống)");
      res.json({ social: value });
    } catch (err) {
      next(err);
    }
  });
  router.get("/home-banner", authorize("settings:view"), async (_req, res, next) => {
    try {
      res.json({ banner: await readBanner(), defaults: DEFAULT_BANNER });
    } catch (err) {
      next(err);
    }
  });
  router.put("/home-banner", authorize("settings:edit"), async (req, res, next) => {
    try {
      const value = bannerSchema.parse({ ...DEFAULT_BANNER, ...req.body });
      await Setting.findOneAndUpdate(
        { key: KEY },
        { $set: { value, updatedBy: req.adminId } },
        { upsert: true },
      );
      await logActivity(req, "edit", "settings", KEY, value.title);
      res.json({ banner: value });
    } catch (err) {
      next(err);
    }
  });
  app.use("/api/admin/settings", auth, router);
}
