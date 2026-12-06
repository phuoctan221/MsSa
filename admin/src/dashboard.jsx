import React, { useCallback, useEffect, useState } from "react";
import {
  RefreshCw,
  Building2,
  CheckCircle2,
  FileEdit,
  EyeOff,
  FilePlus2,
  PencilLine,
  AlertCircle,
  Inbox,
} from "lucide-react";
import { request, authHeaders } from "./api.js";
import { LineChart, BarChart, DonutChart } from "./charts.jsx";

const RANGES = [
  { id: "day", label: "Ngày" },
  { id: "week", label: "Tuần" },
  { id: "month", label: "Tháng" },
  { id: "year", label: "Năm" },
];
const CARDS = [
  { key: "properties", label: "Tổng tin đăng", icon: Building2, tone: "violet" },
  { key: "published", label: "Đang hiển thị", icon: CheckCircle2, tone: "green" },
  { key: "draft", label: "Bản nháp", icon: FileEdit, tone: "amber" },
  { key: "hidden", label: "Đã ẩn", icon: EyeOff, tone: "rose" },
];
const ACTIVITIES = [
  { key: "created", label: "Tin đăng mới", icon: FilePlus2 },
  { key: "updated", label: "Cập nhật gần đây", icon: PencilLine },
];
const full = (n) => (Number(n) || 0).toLocaleString("vi-VN");
const fmtDate = (value) =>
  value
    ? new Date(value).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

function ChartCard({ title, note, children }) {
  return (
    <article className="dash-card chart-card">
      <div className="card-head">
        <div>
          <h3>{title}</h3>
          {note && <small>{note}</small>}
        </div>
      </div>
      {children}
    </article>
  );
}

function ActivityCard({ config, items }) {
  const Icon = config.icon;
  return (
    <article className="dash-card activity-card">
      <div className="card-head">
        <div>
          <h3>{config.label}</h3>
          <small>{items.length ? `${items.length} mục gần nhất` : "Chưa có dữ liệu"}</small>
        </div>
        <span className="activity-icon">
          <Icon size={17} />
        </span>
      </div>
      {items.length ? (
        <ul className="activity-list">
          {items.map((item) => (
            <li key={item.id + "-" + item.type}>
              <span className="activity-dot" />
              <div>
                <strong>{item.title}</strong>
                <small>{item.subtitle}</small>
              </div>
              <time>{fmtDate(item.at)}</time>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mini-empty">
          <Inbox size={22} />
          <span>Chưa có hoạt động</span>
        </div>
      )}
    </article>
  );
}

export default function Dashboard({ onActivities }) {
  const [range, setRange] = useState("month");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await request(
        `/api/admin/dashboard/stats?range=${encodeURIComponent(range)}`,
        { headers: authHeaders() },
      );
      setData(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (data?.activities) onActivities?.(data.activities);
  }, [data, onActivities]);

  useEffect(() => {
    const timer = setInterval(load, 60_000);
    return () => clearInterval(timer);
  }, [load]);

  const cards = data?.cards || {};
  const isEmpty = data && !cards.properties?.total;

  return (
    <div className="dashboard">
      <div className="dash-heading">
        <div>
          <div className="breadcrumb">
            <span>Admin</span> / <b>Tổng quan</b>
          </div>
          <h1>Tổng quan tin đăng</h1>
          <p>
            Số liệu được tổng hợp trực tiếp từ cơ sở dữ liệu
            {data ? ` · Cập nhật ${fmtDate(data.generatedAt)}` : ""}
          </p>
        </div>
        <div className="dash-controls">
          <div className="range-switch" role="group" aria-label="Khoảng thời gian">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                className={range === r.id ? "active" : ""}
                onClick={() => setRange(r.id)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn outline small"
            onClick={load}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            Làm mới
          </button>
        </div>
      </div>

      {error && (
        <div className="dash-error">
          <AlertCircle size={20} />
          <div>
            <strong>
              {data ? "Một số số liệu chưa cập nhật" : "Không thể tải số liệu"}
            </strong>
            <span>{error}</span>
          </div>
          <button type="button" className="btn primary small" onClick={load}>
            Thử lại
          </button>
        </div>
      )}

      {isEmpty && !loading && (
        <div className="dash-empty">
          <Inbox size={20} />
          Chưa có tin đăng nào. Số liệu sẽ tự động cập nhật khi có tin mới.
        </div>
      )}

      <div className="dash-cards">
        {loading && !data
          ? CARDS.map((card) => (
              <div key={card.key} className="dash-card stat-card skeleton">
                <span className="skeleton-line short" />
                <span className="skeleton-line" />
                <span className="skeleton-line tiny" />
              </div>
            ))
          : CARDS.map((card) => {
              const Icon = card.icon;
              const value = data?.cards?.[card.key];
              return (
                <article key={card.key} className={`dash-card stat-card ${card.tone}`}>
                  <div className="stat-top">
                    <span>{card.label}</span>
                    <span className="stat-icon">
                      <Icon size={18} />
                    </span>
                  </div>
                  <strong>{full(value?.total)}</strong>
                  <small>
                    {`+${full(value?.period)} ${data?.rangeLabel || "trong kỳ"}`}
                  </small>
                </article>
              );
            })}
      </div>

      {data && (
        <>
          <section className="dash-section">
            <div className="section-head">
              <h2>Tin đăng theo thời gian</h2>
              <span>{data.rangeLabel}</span>
            </div>
            <ChartCard title="Tin đăng" note="Số tin được tạo mới">
              <LineChart
                data={data.charts.propertyListings.points}
                series={[
                  {
                    key: "value",
                    label: data.charts.propertyListings.label,
                    color: data.charts.propertyListings.color,
                  },
                ]}
              />
            </ChartCard>
          </section>

          <section className="dash-section">
            <div className="section-head">
              <h2>Cơ cấu bất động sản</h2>
            </div>
            <div className="breakdown-grid">
              <ChartCard title="Theo loại BĐS" note="Top 8 loại phổ biến">
                <BarChart data={data.charts.categories} color="#2563eb" />
              </ChartCard>
              <ChartCard title="Theo khu vực" note="Top 8 tỉnh / thành phố">
                <BarChart data={data.charts.locations} color="#7c3aed" />
              </ChartCard>
              <ChartCard title="Mua vs Thuê" note="Tỷ lệ tin đăng">
                <DonutChart
                  data={data.charts.buyVsRent.map((item, index) => ({
                    ...item,
                    label: item.label === "sale" ? "Cần bán" : item.label === "rent" ? "Cho thuê" : item.label,
                    color: index === 0 ? "#2563eb" : "#16a34a",
                  }))}
                />
              </ChartCard>
            </div>
          </section>

          <section className="dash-section">
            <div className="section-head">
              <h2>Hoạt động gần đây</h2>
            </div>
            <div className="activity-grid">
              {ACTIVITIES.map((config) => (
                <ActivityCard
                  key={config.key}
                  config={config}
                  items={data.activities[config.key] || []}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
