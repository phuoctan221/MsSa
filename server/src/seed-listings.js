// Nhập bộ tin đăng mẫu sát thực tế (ảnh minh họa từ Unsplash, tải lên Cloudinary).
//   npm run seed-listings            → thêm các tin chưa có (theo tiêu đề)
//   npm run seed-listings -- --remove → xóa đúng các tin mẫu này
import "dotenv/config";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import { Admin, Property } from "./models.js";

const U = (id) =>
  `https://images.unsplash.com/photo-${id}?w=1600&q=80&auto=format&fit=crop`;
const IMG = {
  villaPool: U("1600596542815-ffad4c1539a9"),
  modernHouse: U("1600585154340-be6161a56a0c"),
  villaPool2: U("1512917774080-9991f1c4c750"),
  villaGarden: U("1564013799919-ab600027ffc6"),
  aptPlants: U("1502672260266-1c1ef2d93688"),
  aptLiving: U("1522708323590-d24dbb6b0267"),
  aptBright: U("1560448204-e02f11c3d0e2"),
  livingBlue: U("1493809842364-78817add7ffb"),
  kitchen: U("1484154218962-a197022b5858"),
  officeHall: U("1497366216548-37526070297c"),
  officeOpen: U("1497366811353-6870744d04b2"),
  field: U("1500382017468-9049fed747ef"),
  warehouse: U("1586528116311-ad8dd3c8310d"),
  villaModern: U("1613490493576-7fde63acd811"),
  villaModern2: U("1580587771525-78b9dba3b914"),
  livingCozy: U("1505691938895-1758d7feb511"),
  bedroom: U("1631049307264-da0ec9d70304"),
  villaPool3: U("1582268611958-ebfd161ef9cf"),
  street: U("1628624747186-a941c476b7ef"),
  shop: U("1441986300917-64674bd600d8"),
  livingGrey: U("1600607687939-ce8a6c25118c"),
  townhouse: U("1600566753190-17f0baa2a6c3"),
  houseModern: U("1600047509807-ba8f99d2cdde"),
  aptBuilding: U("1545324418-cc1a3fa10c00"),
  livingLeather: U("1554995207-c18c203602cb"),
  villaNight: U("1416331108676-a22ccb276e35"),
  houseWhite: U("1523217582562-09d0def993a6"),
};

const LISTINGS = [
  {
    title: "Biệt thự hồ bơi view biển Sơn Trà, 3 tầng, nội thất cao cấp",
    transaction: "sale",
    type: "Biệt thự",
    price: 32_000_000_000,
    area: 300,
    province: "Đà Nẵng",
    district: "Quận Sơn Trà",
    ward: "Phường Phước Mỹ",
    street: "Hồ Xuân Hương",
    direction: "Đông",
    bedrooms: 5,
    bathrooms: 6,
    legalStatus: "Sổ hồng chính chủ",
    featured: true,
    images: ["villaModern", "livingGrey", "bedroom", "kitchen"],
    description: `Biệt thự 3 tầng cách biển Mỹ Khê khoảng 300m, khu dân cư an ninh, đường trước nhà 10,5m.

- Diện tích đất 300m² (15 x 20m), xây dựng 3 tầng + sân thượng
- Hồ bơi riêng, sân vườn, gara 2 ô tô
- 5 phòng ngủ đều có WC riêng, phòng khách thông tầng
- Nội thất gỗ óc chó, thiết bị vệ sinh nhập khẩu, hệ thống nhà thông minh

Phù hợp ở gia đình kết hợp cho thuê villa du lịch, khai thác ổn định 70–90 triệu/tháng.`,
  },
  {
    title: "Nhà mặt tiền Nguyễn Văn Linh, Hải Châu – 4 tầng, kinh doanh sầm uất",
    transaction: "sale",
    type: "Nhà mặt tiền",
    price: 18_500_000_000,
    area: 100,
    province: "Đà Nẵng",
    district: "Quận Hải Châu",
    ward: "Phường Phước Ninh",
    street: "Nguyễn Văn Linh",
    direction: "Nam",
    bedrooms: 4,
    bathrooms: 5,
    legalStatus: "Sổ hồng chính chủ",
    featured: true,
    images: ["townhouse", "livingBlue", "kitchen"],
    description: `Nhà mặt tiền tuyến đường trung tâm nối sân bay và cầu Rồng, vỉa hè rộng, xe cộ qua lại đông.

- Ngang 5m, dài 20m, công nhận đủ 100m²
- Kết cấu 4 tầng, tầng trệt thông suốt làm showroom/văn phòng
- Đang cho thuê 45 triệu/tháng, hợp đồng còn 1 năm

Pháp lý rõ ràng, sẵn sàng công chứng trong ngày.`,
  },
  {
    title: "Nhà 3 tầng kiệt ô tô Hà Huy Tập, Thanh Khê – gần chợ, trường học",
    transaction: "sale",
    type: "Nhà trong hẻm",
    price: 4_350_000_000,
    area: 72,
    province: "Đà Nẵng",
    district: "Quận Thanh Khê",
    ward: "Phường Xuân Hà",
    street: "Kiệt 254 Hà Huy Tập",
    direction: "Tây Nam",
    bedrooms: 3,
    bathrooms: 3,
    legalStatus: "Sổ hồng chính chủ",
    images: ["houseWhite", "livingLeather", "bedroom"],
    description: `Nhà kiệt 5m, ô tô đỗ trước cửa, cách mặt tiền Hà Huy Tập 50m.

- Diện tích 72m² (4,5 x 16m), 3 tầng đúc chắc chắn, xây năm 2021
- 3 phòng ngủ, 3 WC, sân phơi, chỗ đậu xe máy rộng
- Đi bộ 3 phút ra chợ Hà Huy Tập, gần trường tiểu học và THCS

Nhà mới, chủ để lại toàn bộ nội thất, dọn vào ở ngay.`,
  },
  {
    title: "Cho thuê căn hộ 2PN view sông Hàn, full nội thất, có hồ bơi",
    transaction: "rent",
    type: "Căn hộ chung cư",
    price: 14_000_000,
    area: 75,
    province: "Đà Nẵng",
    district: "Quận Sơn Trà",
    ward: "Phường An Hải Bắc",
    street: "Trần Hưng Đạo",
    direction: "Tây",
    bedrooms: 2,
    bathrooms: 2,
    legalStatus: "Hợp đồng thuê tối thiểu 6 tháng",
    featured: true,
    images: ["aptBuilding", "aptBright", "aptLiving"],
    description: `Căn hộ tầng 18 nhìn thẳng sông Hàn và cầu Rồng, xem pháo hoa ngay tại ban công.

- 2 phòng ngủ, 2 WC, phòng khách liền bếp
- Đầy đủ nội thất: sofa, giường, tủ lạnh, máy giặt, điều hòa các phòng
- Tiện ích: hồ bơi, phòng gym, bảo vệ 24/7, hầm gửi xe

Giá đã gồm phí quản lý. Điện nước tính theo đồng hồ riêng.`,
  },
  {
    title: "Đất nền khu đô thị Hòa Xuân, Cẩm Lệ – lô 5x20, đường 7,5m",
    transaction: "sale",
    type: "Đất nền dự án",
    price: 4_200_000_000,
    area: 100,
    province: "Đà Nẵng",
    district: "Quận Cẩm Lệ",
    ward: "Phường Hòa Xuân",
    street: "Đường Phạm Hùng (nối dài)",
    direction: "Đông Nam",
    legalStatus: "Sổ đỏ từng lô",
    images: ["street", "field"],
    description: `Lô đất nằm trong khu dân cư đã hoàn thiện hạ tầng: điện âm, cấp thoát nước, vỉa hè lát đá.

- Diện tích 100m² (5 x 20m), đường 7,5m, lề 4m mỗi bên
- Hướng Đông Nam mát mẻ, xung quanh dân đã xây nhà ở đông
- 5 phút tới cầu Hòa Xuân, 10 phút vào trung tâm thành phố

Sổ đỏ riêng từng lô, có thể xây dựng ngay.`,
  },
  {
    title: "Đất thổ cư Hòa Phong, Hòa Vang – 150m², đường bê tông 5m",
    transaction: "sale",
    type: "Đất thổ cư",
    price: 1_650_000_000,
    area: 150,
    province: "Đà Nẵng",
    district: "Huyện Hòa Vang",
    ward: "Xã Hòa Phong",
    street: "Thôn Dương Lâm",
    direction: "Bắc",
    legalStatus: "Sổ đỏ, 100m² đất ở",
    images: ["field"],
    description: `Đất ở nông thôn yên tĩnh, không khí trong lành, phù hợp xây nhà vườn nghỉ dưỡng hoặc đầu tư giữ tiền.

- Diện tích 150m² (7,5 x 20m), trong đó 100m² đất ở
- Đường bê tông 5m, ô tô vào tận nơi
- Cách trung tâm hành chính huyện Hòa Vang 2km, cách trung tâm TP 18km

Giá có thương lượng cho khách thiện chí.`,
  },
  {
    title: "Văn phòng cho thuê đường 2/9, Hải Châu – 120m², sàn trống",
    transaction: "rent",
    type: "Văn phòng",
    price: 36_000_000,
    area: 120,
    province: "Đà Nẵng",
    district: "Quận Hải Châu",
    ward: "Phường Hòa Cường Bắc",
    street: "Đường 2 Tháng 9",
    direction: "Đông",
    bathrooms: 2,
    legalStatus: "Hợp đồng thuê, xuất hóa đơn VAT",
    images: ["officeOpen", "officeHall"],
    description: `Sàn văn phòng hạng B trên trục đường 2/9, gần Cung Hội nghị Quốc tế Ariyana và trung tâm triển lãm.

- Diện tích 120m² sàn trống, trần cao 3,2m, kính bao quanh lấy sáng tự nhiên
- Thang máy, máy phát điện dự phòng, điều hòa trung tâm
- Bãi đậu ô tô và xe máy dưới tầng hầm

Miễn phí 1 tháng thi công khi ký hợp đồng 2 năm.`,
  },
  {
    title: "Cho thuê kho xưởng 800m² gần KCN Hòa Khánh, container vào được",
    transaction: "rent",
    type: "Kho xưởng",
    price: 60_000_000,
    area: 800,
    province: "Đà Nẵng",
    district: "Quận Liên Chiểu",
    ward: "Phường Hòa Khánh Bắc",
    street: "Đường số 3, KCN Hòa Khánh",
    direction: "Nam",
    bathrooms: 2,
    legalStatus: "Hợp đồng thuê dài hạn",
    images: ["warehouse"],
    description: `Kho xưởng khung thép tiền chế, nền bê tông chịu tải cao, phù hợp làm kho hàng, xưởng sản xuất nhẹ.

- Diện tích 800m², chiều cao 9m, cửa cuốn 5m
- Điện 3 pha 250kVA, hệ thống PCCC đã nghiệm thu
- Sân bãi rộng, container 40 feet ra vào thuận tiện

Cách cảng Tiên Sa 18km, sân bay Đà Nẵng 12km.`,
  },
  {
    title: "Mặt bằng kinh doanh phố du lịch An Thượng, Ngũ Hành Sơn",
    transaction: "rent",
    type: "Mặt bằng",
    price: 25_000_000,
    area: 90,
    province: "Đà Nẵng",
    district: "Quận Ngũ Hành Sơn",
    ward: "Phường Mỹ An",
    street: "An Thượng 2",
    direction: "Tây",
    bathrooms: 1,
    legalStatus: "Hợp đồng thuê 3 năm",
    images: ["shop"],
    description: `Mặt bằng trệt ngay khu phố Tây An Thượng, khách du lịch đông cả ngày lẫn đêm.

- Ngang 6m, sâu 15m, trần cao, có gác lửng làm kho
- Phù hợp: nhà hàng, cà phê, spa, cửa hàng thời trang
- Cách biển Mỹ Khê 400m

Bàn giao mặt bằng trống, đặt cọc 3 tháng.`,
  },
  {
    title: "Phòng trọ mới xây gần ĐH Bách khoa, có gác, giờ giấc tự do",
    transaction: "rent",
    type: "Phòng trọ",
    price: 2_800_000,
    area: 25,
    province: "Đà Nẵng",
    district: "Quận Liên Chiểu",
    ward: "Phường Hòa Khánh Bắc",
    street: "Kiệt 15 Ngô Sĩ Liên",
    direction: "Đông",
    bedrooms: 1,
    bathrooms: 1,
    legalStatus: "Hợp đồng thuê",
    images: ["aptPlants"],
    description: `Phòng trọ mới, sạch sẽ, cách Đại học Bách khoa và Sư phạm Đà Nẵng 5 phút đi bộ.

- Diện tích 25m², có gác lửng, WC riêng, cửa sổ thoáng
- Sẵn máy lạnh, nóng lạnh, kệ bếp
- Giờ giấc tự do, khóa vân tay, camera an ninh, chỗ để xe miễn phí

Điện 3.500đ/kWh, nước 100.000đ/người/tháng, wifi miễn phí.`,
  },
  {
    title: "Biệt thự sân vườn Cẩm Thanh, Hội An – 450m², không gian xanh",
    transaction: "sale",
    type: "Biệt thự",
    price: 22_000_000_000,
    area: 450,
    province: "Quảng Nam",
    district: "Thành phố Hội An",
    ward: "Xã Cẩm Thanh",
    street: "Đường Lý Thái Tổ",
    direction: "Nam",
    bedrooms: 4,
    bathrooms: 5,
    legalStatus: "Sổ hồng, đất ở lâu dài",
    images: ["villaNight", "villaGarden", "livingCozy"],
    description: `Biệt thự nghỉ dưỡng phong cách nhiệt đới giữa rừng dừa Cẩm Thanh, cách phố cổ Hội An 3km, biển An Bàng 4km.

- Đất 450m², xây 2 tầng, hồ bơi 40m², sân vườn rộng
- 4 phòng ngủ hướng vườn, phòng khách mở, bếp kiểu Âu
- Đang vận hành homestay, công suất phòng trên 70%

Bàn giao kèm toàn bộ nội thất và giấy phép kinh doanh lưu trú.`,
  },
  {
    title: "Cho thuê nhà nguyên căn 3PN Hòa Cường Bắc, gần đường 2/9",
    transaction: "rent",
    type: "Nhà",
    price: 18_000_000,
    area: 90,
    province: "Đà Nẵng",
    district: "Quận Hải Châu",
    ward: "Phường Hòa Cường Bắc",
    street: "Núi Thành",
    direction: "Đông Bắc",
    bedrooms: 3,
    bathrooms: 3,
    legalStatus: "Hợp đồng thuê tối thiểu 1 năm",
    images: ["modernHouse", "livingBlue", "kitchen"],
    description: `Nhà 3 tầng nằm trong khu dân cư yên tĩnh, đi bộ ra đường 2/9 và Lotte Mart.

- 3 phòng ngủ, 3 WC, phòng khách, bếp, sân thượng
- Nội thất cơ bản: điều hòa, giường tủ, bếp từ
- Sân để ô tô 4 chỗ

Phù hợp gia đình hoặc nhóm chuyên gia làm việc tại trung tâm.`,
  },
  {
    title: "Căn hộ 2PN Thảo Điền, Thủ Đức – view sông Sài Gòn, sổ hồng",
    transaction: "sale",
    type: "Căn hộ chung cư",
    price: 7_800_000_000,
    area: 80,
    province: "TP. Hồ Chí Minh",
    district: "Thành phố Thủ Đức",
    ward: "Phường Thảo Điền",
    street: "Nguyễn Văn Hưởng",
    direction: "Đông Nam",
    bedrooms: 2,
    bathrooms: 2,
    legalStatus: "Sổ hồng lâu dài",
    images: ["aptLiving", "livingGrey", "bedroom"],
    description: `Căn hộ tầng cao khu Thảo Điền, cộng đồng cư dân văn minh, nhiều trường quốc tế xung quanh.

- 80m², 2 phòng ngủ, 2 WC, ban công rộng nhìn sông
- Bàn giao nội thất liền tường, bếp và thiết bị vệ sinh cao cấp
- Hồ bơi, gym, khu vui chơi trẻ em, siêu thị dưới chân tòa nhà

Sổ hồng đã có, hỗ trợ vay ngân hàng 70%.`,
  },
  {
    title: "Nhà phố 4 tầng Tân Phong, Quận 7 – gần Phú Mỹ Hưng",
    transaction: "sale",
    type: "Nhà",
    price: 16_000_000_000,
    area: 100,
    province: "TP. Hồ Chí Minh",
    district: "Quận 7",
    ward: "Phường Tân Phong",
    street: "Đường số 17",
    direction: "Tây Bắc",
    bedrooms: 4,
    bathrooms: 5,
    legalStatus: "Sổ hồng chính chủ",
    images: ["houseModern", "livingLeather", "kitchen"],
    description: `Nhà phố khu dân cư hiện hữu, đường 12m, cách khu Phú Mỹ Hưng và Crescent Mall 5 phút.

- 5 x 20m, 1 trệt 3 lầu, sân thượng trồng cây
- 4 phòng ngủ có WC riêng, thang máy gia đình
- Hẻm thông, ô tô tránh nhau thoải mái

Phù hợp ở kết hợp làm văn phòng công ty.`,
  },
  {
    title: "Căn hộ 3PN Cầu Giấy, Hà Nội – 105m², nội thất đầy đủ",
    transaction: "sale",
    type: "Căn hộ chung cư",
    price: 8_600_000_000,
    area: 105,
    province: "Hà Nội",
    district: "Quận Cầu Giấy",
    ward: "Phường Yên Hoà",
    street: "Trần Duy Hưng",
    direction: "Nam",
    bedrooms: 3,
    bathrooms: 2,
    legalStatus: "Sổ hồng lâu dài",
    images: ["aptBright", "livingCozy", "bedroom"],
    description: `Căn góc 3 mặt thoáng tại trục Trần Duy Hưng, gần công viên Cầu Giấy và các trường đại học.

- 105m², 3 phòng ngủ, 2 WC, phòng khách và bếp tách biệt
- Để lại toàn bộ nội thất gỗ tự nhiên, điều hòa âm trần
- Tòa nhà có 2 tầng hầm, bể bơi bốn mùa, an ninh 24/7

Chủ nhà thiện chí bán, xem nhà mọi lúc.`,
  },
  {
    title: "Cho thuê biệt thự hồ bơi Hòa Hải, gần biển Non Nước",
    transaction: "rent",
    type: "Biệt thự",
    price: 55_000_000,
    area: 250,
    province: "Đà Nẵng",
    district: "Quận Ngũ Hành Sơn",
    ward: "Phường Hoà Hải",
    street: "Trường Sa",
    direction: "Đông",
    bedrooms: 4,
    bathrooms: 4,
    legalStatus: "Hợp đồng thuê 1 năm trở lên",
    images: ["villaPool", "villaPool3", "livingGrey"],
    description: `Biệt thự 2 tầng trong khu resort ven biển, cách bãi biển Non Nước 200m.

- Đất 250m², hồ bơi riêng, sân BBQ, bãi cỏ
- 4 phòng ngủ đều có WC, nội thất đầy đủ cao cấp
- Dịch vụ dọn phòng và bảo trì hồ bơi hằng tuần

Phù hợp gia đình chuyên gia nước ngoài hoặc kinh doanh villa du lịch.`,
  },
];

const titles = LISTINGS.map((l) => l.title);

async function uploadImages(cache, keys) {
  const ready =
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET;
  const urls = [];
  for (const key of keys) {
    if (!cache.has(key)) {
      let url = IMG[key];
      if (ready) {
        const r = await cloudinary.uploader.upload(IMG[key], {
          folder: "mssa-realestate/mau",
          resource_type: "image",
          transformation: [
            { width: 1920, height: 1920, crop: "limit" },
            { quality: "auto", fetch_format: "auto" },
          ],
        });
        url = r.secure_url;
      }
      cache.set(key, url);
    }
    urls.push(cache.get(key));
  }
  return urls;
}

await mongoose.connect(process.env.MONGO_URI);
try {
  if (process.argv.includes("--remove")) {
    const r = await Property.deleteMany({ title: { $in: titles } });
    console.log(`Đã xóa ${r.deletedCount} tin mẫu.`);
  } else {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    const admin = await Admin.findOne({ status: "active" }).sort({ createdAt: 1 });
    const existing = new Set(
      (await Property.find({ title: { $in: titles } }, "title").lean()).map(
        (p) => p.title,
      ),
    );
    const cache = new Map();
    let added = 0;
    for (const [i, listing] of LISTINGS.entries()) {
      if (existing.has(listing.title)) continue;
      const images = await uploadImages(cache, listing.images);
      // Rải ngày đăng trong 30 ngày qua để trang Tổng quan có số liệu theo thời gian.
      const createdAt = new Date(
        Date.now() - (LISTINGS.length - i) * 1.8 * 86_400_000 + i * 3_600_000,
      );
      const doc = await Property.create({
        ...listing,
        images,
        videos: [],
        status: "published",
        createdBy: admin?._id || null,
        statusHistory: [
          {
            status: "published",
            note: "Đăng tin",
            changedAt: createdAt,
            changedBy: admin?._id || null,
          },
        ],
      });
      await Property.updateOne(
        { _id: doc._id },
        { $set: { createdAt, updatedAt: createdAt } },
        { timestamps: false },
      );
      added++;
      console.log(`+ ${listing.title}`);
    }
    console.log(
      `Đã thêm ${added} tin (bỏ qua ${LISTINGS.length - added} tin đã có).`,
    );
  }
} finally {
  await mongoose.disconnect();
}
