import { useEffect, useState } from "react";

// Dữ liệu 63 tỉnh → quận/huyện → phường/xã (trước 1/7/2025), dạng
// [[tỉnh, [[quận, [phường...]], ...]], ...] — nằm trong public/vn-address.json.
let cache = null;
function loadAddress() {
  if (!cache) {
    cache = fetch(import.meta.env.BASE_URL + "vn-address.json")
      .then((r) => {
        if (!r.ok) throw new Error("Không tải được danh sách địa chỉ");
        return r.json();
      })
      .catch((e) => {
        cache = null;
        throw e;
      });
  }
  return cache;
}

export function useAddressData() {
  const [data, setData] = useState([]);
  useEffect(() => {
    let cancelled = false;
    loadAddress()
      .then((value) => !cancelled && setData(value))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return data;
}

// So khớp không phân biệt tiền tố hành chính, hoa/thường:
// "Hải Châu" khớp "Quận Hải Châu", "tp hồ chí minh" khớp "TP. Hồ Chí Minh".
const PREFIX =
  /^(thành phố|tp\.?|tỉnh|quận|huyện|thị xã|phường|xã|thị trấn)\s+/i;
export const normalizePlace = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(PREFIX, "")
    .replace(/\s+/g, " ");

export function findPlace(list, name) {
  const key = normalizePlace(name);
  if (!key) return null;
  return list.find((item) => normalizePlace(item[0]) === key) || null;
}
