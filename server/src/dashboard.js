import { Router } from "express";
import { Property } from "./models.js";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const RANGES = {
  day: {
    duration: DAY,
    format: "%Y-%m-%dT%H:00:00.000Z",
    step: HOUR,
    align: "hour",
    label: "24 giờ qua",
  },
  week: {
    duration: 7 * DAY,
    format: "%Y-%m-%d",
    step: DAY,
    align: "day",
    label: "7 ngày qua",
  },
  month: {
    duration: 30 * DAY,
    format: "%Y-%m-%d",
    step: DAY,
    align: "day",
    label: "30 ngày qua",
  },
  year: {
    duration: 365 * DAY,
    format: "%Y-%m",
    align: "month",
    label: "12 tháng qua",
  },
};
const pad = (n) => String(n).padStart(2, "0");

function resolveRange(value) {
  const range = Object.prototype.hasOwnProperty.call(RANGES, value)
    ? value
    : "month";
  const config = RANGES[range];
  const end = new Date();
  const start = new Date(end.getTime() - config.duration);
  const buckets = [];
  let cursor;

  if (config.align === "hour") {
    cursor = new Date(start);
    cursor.setUTCMinutes(0, 0, 0);
    while (cursor <= end) {
      buckets.push({
        key: cursor.toISOString(),
        label: `${pad(cursor.getUTCHours())}:00`,
      });
      cursor = new Date(cursor.getTime() + config.step);
    }
  } else if (config.align === "day") {
    cursor = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()),
    );
    while (cursor <= end) {
      buckets.push({
        key: cursor.toISOString().slice(0, 10),
        label: `${pad(cursor.getUTCDate())}/${pad(cursor.getUTCMonth() + 1)}`,
      });
      cursor = new Date(cursor.getTime() + config.step);
    }
  } else {
    cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
    while (cursor <= end) {
      buckets.push({
        key: `${cursor.getUTCFullYear()}-${pad(cursor.getUTCMonth() + 1)}`,
        label: `T${cursor.getUTCMonth() + 1}/${String(
          cursor.getUTCFullYear(),
        ).slice(2)}`,
      });
      cursor = new Date(
        Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1),
      );
    }
  }
  return { range, config, start, end, buckets };
}

function toSeries(rows, buckets) {
  const values = new Map(
    rows.map((row) => [row._id, Math.max(0, Number(row.value) || 0)]),
  );
  return buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    value: values.get(bucket.key) || 0,
  }));
}

async function timeseries(Model, ctx, match = {}, valueExpression = { $sum: 1 }) {
  const rows = await Model.aggregate([
    {
      $match: {
        ...match,
        createdAt: { $gte: ctx.start, $lte: ctx.end },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: {
            format: ctx.config.format,
            date: "$createdAt",
            timezone: "UTC",
          },
        },
        value: valueExpression,
      },
    },
  ]);
  return toSeries(rows, ctx.buckets);
}

async function countAllAndPeriod(Model, start, extra = {}) {
  const [total, period] = await Promise.all([
    Model.countDocuments(extra),
    Model.countDocuments({ ...extra, createdAt: { $gte: start } }),
  ]);
  return { total, period };
}

function breakdown(rows) {
  return rows.map((row) => ({
    label: row._id || "Khác",
    value: Math.max(0, Number(row.value) || 0),
  }));
}

function activity(item, type, title, subtitle, at) {
  return {
    id: String(item._id),
    type,
    title,
    subtitle,
    at: at || item.createdAt || null,
  };
}

const TASKS = {
  propertyCounts: (ctx) => countAllAndPeriod(Property, ctx.start),
  publishedListings: (ctx) =>
    countAllAndPeriod(Property, ctx.start, { status: "published" }),
  draftListings: (ctx) =>
    countAllAndPeriod(Property, ctx.start, { status: "draft" }),
  hiddenListings: (ctx) =>
    countAllAndPeriod(Property, ctx.start, { status: "hidden" }),
  propertyListings: (ctx) => timeseries(Property, ctx),
  categoryRows: () =>
    Property.aggregate([
      { $group: { _id: "$type", value: { $sum: 1 } } },
      { $sort: { value: -1 } },
      { $limit: 8 },
    ]),
  locationRows: () =>
    Property.aggregate([
      { $group: { _id: "$province", value: { $sum: 1 } } },
      { $sort: { value: -1 } },
      { $limit: 8 },
    ]),
  buyRows: () =>
    Property.aggregate([
      { $group: { _id: "$transaction", value: { $sum: 1 } } },
      { $sort: { value: -1 } },
    ]),
  recentCreated: () =>
    Property.find()
      .select("title province status createdAt")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  recentUpdated: () =>
    Property.find()
      .select("title province status updatedAt")
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean(),
};

const STATUS_LABELS = {
  draft: "Bản nháp",
  published: "Đang hiển thị",
  hidden: "Đã ẩn",
};

export async function getDashboardData(rangeValue) {
  const ctx = resolveRange(rangeValue);
  const names = Object.keys(TASKS);
  const values = await Promise.all(names.map((name) => TASKS[name](ctx)));
  const r = Object.fromEntries(names.map((name, i) => [name, values[i]]));
  const describe = (p) =>
    `${p.province || "Chưa rõ vị trí"} · ${STATUS_LABELS[p.status] || p.status}`;
  return {
    range: ctx.range,
    rangeLabel: ctx.config.label,
    generatedAt: ctx.end.toISOString(),
    cards: {
      properties: r.propertyCounts,
      published: r.publishedListings,
      draft: r.draftListings,
      hidden: r.hiddenListings,
    },
    charts: {
      propertyListings: {
        label: "Tin đăng",
        color: "#7c3aed",
        points: r.propertyListings,
      },
      categories: breakdown(r.categoryRows),
      locations: breakdown(r.locationRows),
      buyVsRent: breakdown(r.buyRows),
    },
    activities: {
      created: r.recentCreated.map((p) =>
        activity(p, "created", p.title, describe(p), p.createdAt),
      ),
      updated: r.recentUpdated.map((p) =>
        activity(p, "updated", p.title, describe(p), p.updatedAt),
      ),
    },
  };
}

const router = Router();
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res)).catch(next);

router.get(
  "/stats",
  wrap(async (req, res) => res.json(await getDashboardData(req.query.range))),
);
export function mountDashboard(app, auth, authorize) {
  const protectedRouter = Router();
  protectedRouter.use(authorize("dashboard:view"));
  protectedRouter.use(router);
  app.use("/api/admin/dashboard", auth, protectedRouter);
}
