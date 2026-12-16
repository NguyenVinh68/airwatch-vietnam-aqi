# 🌍 AirWatch Việt Nam – Theo dõi chất lượng không khí

<p align="center">
  <strong>Xem AQI theo giờ · So sánh khu vực · Xuất báo cáo Excel</strong><br>
  Bản đồ và biểu đồ chất lượng không khí tại các điểm tham chiếu ở 34 tỉnh, thành phố.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5.9">
  <img src="https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white" alt="Vite 7">
  <img src="https://img.shields.io/badge/Express-4-222222?logo=express&logoColor=white" alt="Express 4">
  <img src="https://img.shields.io/badge/tRPC-11-2596BE?logo=trpc&logoColor=white" alt="tRPC 11">
  <img src="https://img.shields.io/badge/Database-MySQL-4479A1?logo=mysql&logoColor=white" alt="Database MySQL">
</p>

<p align="center"><a href="https://airwatch-vietnam-aqi.vercel.app"><strong>Xem bản demo ↗</strong></a></p>

## 📖 Giới thiệu

AirWatch Việt Nam hiển thị chỉ số chất lượng không khí (AQI), bụi mịn PM2.5 và các chất ô nhiễm theo giờ. Bạn có thể chọn địa phương trên bản đồ, xem xu hướng trong ngày, so sánh nhiều khu vực và tải dữ liệu để làm báo cáo.

Trình duyệt lấy dữ liệu không khí từ Open-Meteo và bản đồ nền từ OpenStreetMap. Máy chủ quản lý tài khoản, danh mục điểm tham chiếu và tạo tệp Excel.

> **Cách đọc số liệu** · Các giá trị là ước tính từ mô hình CAMS qua Open-Meteo tại một tọa độ đại diện cho mỗi địa phương. Chúng không phản ánh phép đo cảm biến tại từng đường phố. Hãy tham khảo nguồn quan trắc chính thức khi cần ra quyết định về sức khỏe.

## 🧭 Mục lục

- [Tính năng](#-tính-năng)
- [Luồng tra cứu và so sánh](#-luồng-tra-cứu-và-so-sánh)
- [Kiến trúc](#-kiến-trúc)
- [Công nghệ](#-công-nghệ)
- [Cấu trúc thư mục](#-cấu-trúc-thư-mục)
- [Cài đặt và chạy](#-cài-đặt-và-chạy)
- [Khu quản trị](#-khu-quản-trị)
- [Cấu hình và an toàn](#-cấu-hình-và-an-toàn)
- [API](#-api)
- [Kiểm thử và triển khai](#-kiểm-thử-và-triển-khai)
- [Giới hạn hiện tại](#-giới-hạn-hiện-tại)
- [Nguồn dữ liệu và ghi công](#-nguồn-dữ-liệu-và-ghi-công)
- [Tác giả](#-tác-giả)

## ✨ Tính năng

| Khu vực | Chức năng |
| --- | --- |
| Tổng quan | Xem AQI, màu bầu trời theo mức chỉ số và dải thông tin của các địa phương |
| Chỉ số | Đọc AQI theo thang US AQI cùng PM2.5, PM10, O₃, NO₂, SO₂ và CO |
| Biểu đồ | Chọn 6, 12 hoặc 24 giờ qua và xem dự báo cho 24 giờ tới |
| Bản đồ | Tìm điểm theo dõi, lọc theo mức AQI và sắp xếp danh sách |
| So sánh | Chọn tối đa 8 khu vực. Điểm chưa có dữ liệu phù hợp được loại khỏi xếp hạng |
| Cá nhân hóa | Lưu điểm yêu thích, đặt ngưỡng AQI và cho phép trình duyệt gửi thông báo |
| Báo cáo | Xuất Excel với hai trang tính tổng quan và theo giờ, hiển thị giờ Việt Nam (UTC+7) |
| Quản trị | Thêm, sửa, ẩn, xóa điểm theo dõi và bổ sung điểm mẫu còn thiếu |

### 🔄 Luồng tra cứu và so sánh

1. Tìm địa phương trên bản đồ, chẳng hạn Hà Nội, rồi chọn điểm tham chiếu.
2. Kiểm tra thời gian cập nhật, nguồn dữ liệu, chỉ số AQI và nồng độ PM2.5.
3. Chuyển giữa các khoảng thời gian để xem diễn biến đã qua và phần dự báo.
4. Chọn thêm địa phương trong **So sánh** để đối chiếu cùng thời điểm.
5. Xuất Excel nếu cần lưu lại các giá trị đang xem.

Trang tổng quan yêu cầu làm mới khoảng 10 phút một lần. Tần suất này có thể khác chu kỳ cập nhật của mô hình. Trình duyệt có thể sử dụng dữ liệu đã lưu khi kết nối gián đoạn, vì vậy cần xem cả thời điểm của số liệu.

## 🏗 Kiến trúc

~~~mermaid
flowchart TD
  B["Trình duyệt React"] -->|AQI và dự báo| O["Open-Meteo"]
  B -->|Bản đồ nền| M["OpenStreetMap"]
  B -->|tRPC và Excel| S["Express"]
  S -->|mysql2| D[("TiDB hoặc MySQL")]
~~~

[Trang tổng quan](client/src/pages/Home.tsx) điều phối việc tải số liệu. [Mô-đun dữ liệu không khí](client/src/lib/air-quality.ts) chuẩn hóa thời gian và lưu kết quả trong bộ nhớ cùng `localStorage`. Cả bản Node.js và bản Vercel dùng chung [ứng dụng Express](server/app.ts).

Giao diện dùng Canvas cho bầu trời, SVG cho biểu đồ và hỗ trợ `prefers-reduced-motion`. Dải AQI dừng khi rê chuột hoặc đưa tiêu điểm bàn phím vào.

## 🧰 Công nghệ

| Tầng | Công nghệ |
| --- | --- |
| Giao diện | React 19, TypeScript, Vite 7, wouter, TanStack Query, Tailwind CSS 4 + CSS thuần, Leaflet |
| API | Express 4, tRPC 11, superjson, Zod 4 |
| Lưu trữ | TiDB (giao thức MySQL) qua `mysql2/promise` |
| Báo cáo | ExcelJS (tạo file phía server) |
| Kiểm thử | Vitest, TypeScript `tsc --noEmit` |
| Triển khai | Vercel (Express framework preset), có sẵn Dockerfile |

## 🗂 Cấu trúc thư mục

~~~text
airwatch-vietnam-aqi/
├── client/
│   ├── index.html
│   └── src/
│       ├── pages/            # Home (dashboard), AuthPage, Admin, NotFound
│       ├── components/       # SkyHero, ParticleSky, AqiMarquee, AirChart, StationMap, motion/
│       ├── lib/              # air-quality (gọi API, tính AQI), motion, export-excel, trpc
│       ├── design.css        # Hệ thống thiết kế
│       └── sky.css           # Bầu trời, chuyển động
├── server/
│   ├── app.ts                # createApp(): health, xuất Excel, tRPC
│   ├── routers.ts            # auth.* và ghép router
│   ├── airwatch.ts           # airwatch.* (danh mục điểm, quản trị)
│   ├── auth.ts               # Băm mật khẩu scrypt, phiên HMAC, giới hạn tần suất
│   ├── database.ts           # Kết nối TiDB, schema, truy vấn
│   ├── export-excel.ts       # Workbook Excel
│   ├── rate-limit.ts         # Bộ đếm cửa sổ trượt
│   ├── static.ts             # Phục vụ file build và chính sách cache
│   ├── index.ts              # Entry chạy trên máy / Docker
│   ├── vercel.ts             # Entry Vercel
│   └── *.test.ts             # Kiểm thử
├── scripts/                  # run.mjs (dev/start), prepare-vercel.mjs
├── .env.example
├── Dockerfile
├── vercel.json
└── package.json
~~~

## 🚀 Cài đặt và chạy

### Yêu cầu

Node.js 22.x từ 22.13, Corepack, pnpm 10 và một cơ sở dữ liệu TiDB hoặc MySQL 8. Dự án ghim pnpm 10.18.0 trong [package.json](package.json).

### 1. Tải mã nguồn và cài thư viện

~~~bash
git clone https://github.com/NguyenVinh68/airwatch-vietnam-aqi.git
cd airwatch-vietnam-aqi
corepack pnpm install --frozen-lockfile
~~~

### 2. Chuẩn bị cơ sở dữ liệu

Trong MySQL hoặc TiDB, tạo cơ sở dữ liệu riêng cho ứng dụng.

~~~sql
CREATE DATABASE airwatch CHARACTER SET utf8mb4;
~~~

Sao chép [.env.example](.env.example) thành `.env`. Thay tên người dùng và mật khẩu trong mẫu bên dưới. Khi dùng TiDB Cloud, lấy máy chủ và cổng từ chuỗi kết nối của cụm.

~~~dotenv
DATABASE_URL=mysql://USER:PASSWORD@127.0.0.1:3306/airwatch
~~~

### 3. Chạy toàn bộ ứng dụng

~~~bash
corepack pnpm dev
~~~

Mở [AirWatch](http://127.0.0.1:3000) và [kiểm tra kết nối](http://127.0.0.1:3000/api/health). Lần đầu truy cập cơ sở dữ liệu, máy chủ khởi tạo các bảng và nạp danh mục mẫu. Nếu chỉ cần xem giao diện, `corepack pnpm dev:static` chạy riêng Vite, không có API tài khoản và quản trị.

## 🔐 Khu quản trị

**Tài khoản đăng ký đầu tiên trên cơ sở dữ liệu mới được cấp quyền quản trị.** Hãy tạo tài khoản này ở môi trường riêng trước khi mở đăng ký công khai.

1. Truy cập [đăng ký và đăng nhập](http://127.0.0.1:3000/auth).
2. Mở [khu quản trị](http://127.0.0.1:3000/admin) để kiểm tra tên, tọa độ và trạng thái hiển thị.
3. Dùng chức năng bổ sung danh mục mẫu khi thiếu địa phương. Điểm bị ẩn vẫn có thể xem trong trang quản trị.

Bảng `users` liên kết với `sessions` qua mã người dùng. `air_stations` lưu điểm tham chiếu, còn `app_settings` giữ phiên bản danh mục và cấu hình dùng chung. Xem [định nghĩa các bảng](server/database.ts).

## ⚙ Cấu hình và an toàn

| Biến | Bắt buộc | Mô tả |
| --- | --- | --- |
| `DATABASE_URL` | Có | `mysql://user:password@host:4000/airwatch`. Tự bật TLS khi host là `*.tidbcloud.com`. |
| `DATABASE_SSL` | Không | `true` hoặc `false` để ép bật hay tắt TLS với host khác |
| `DATABASE_POOL_SIZE` | Không | Số kết nối mỗi instance (mặc định 5) |
| `SESSION_SECRET` | Không | Khóa ký cookie phiên. Nếu không đặt, server sinh một khóa ngẫu nhiên và lưu vào database để mọi instance dùng chung. |
| `PORT`, `HOST` | Không | Mặc định `3000` và `127.0.0.1` |
| `TEST_DATABASE_URL` | Chỉ khi test | Server MySQL hoặc TiDB mà bộ test được phép tạo và xóa database tạm |

- Không đưa `.env` vào Git. Chỉ đặt thông tin kết nối ở máy chủ.
- Máy chủ băm mật khẩu bằng scrypt, ký cookie phiên bằng HMAC-SHA256 và thu hồi phiên khi đăng xuất.
- API kiểm tra quyền quản trị ở máy chủ. Đăng nhập, đăng ký và xuất Excel có giới hạn số lần gửi theo địa chỉ IP.
- Tùy chọn yêu thích và cảnh báo nằm trong trình duyệt. Chỉ bật thông báo nếu bạn muốn nhận cảnh báo trên thiết bị này.

## 🔌 API

**REST**

| Phương thức | Đường dẫn | Mô tả |
| --- | --- | --- |
| `GET` | `/api/health` | `{"status":"ok","database":"ok"}`, hoặc `503` khi không kết nối được database |
| `POST` | `/api/export/excel` | Nhận dữ liệu đang xem và trả file `.xlsx` (giới hạn 20 lần / 10 phút mỗi IP) |

**tRPC** (`/api/trpc`)

| Procedure | Quyền | Mô tả |
| --- | --- | --- |
| `auth.me` | Công khai | Người dùng hiện tại hoặc `null` |
| `auth.register`, `auth.login` | Công khai | Tạo phiên và đặt cookie `airwatch_session` |
| `auth.logout` | Công khai | Xóa bản ghi phiên và cookie |
| `airwatch.stations` | Công khai | Các điểm theo dõi đang bật |
| `airwatch.admin.stations` | Admin | Tất cả điểm theo dõi, kể cả điểm đang ẩn |
| `airwatch.admin.createStation`, `updateStation`, `toggleStationActive`, `deleteStation` | Admin | Quản lý danh mục |
| `airwatch.admin.seedSampleStations` | Admin | Thêm lại các tỉnh, thành còn thiếu trong danh mục |

## 🧪 Kiểm thử và triển khai

~~~bash
corepack pnpm check
corepack pnpm test
corepack pnpm build
corepack pnpm start
~~~

- **Kiểm thử** · Khi thiếu `TEST_DATABASE_URL`, Vitest bỏ qua các bài cần cơ sở dữ liệu. Nếu đặt biến này, [vitest.setup.ts](vitest.setup.ts) tạo và xóa cơ sở dữ liệu tạm cho từng tệp kiểm thử. Dùng máy chủ thử nghiệm với quyền phù hợp.
- **Bản dựng** · `dist/public` chứa giao diện và `dist/index.js` là điểm khởi chạy Node.js.
- **Vercel** · Chọn thư mục gốc, đặt `DATABASE_URL` và dùng lệnh `pnpm run build:vercel` đã khai báo trong [vercel.json](vercel.json). Kiểm tra `/api/health` sau khi triển khai. Mã `503` cho biết kết nối cơ sở dữ liệu chưa sẵn sàng.

### Docker

Dùng địa chỉ cơ sở dữ liệu có thể truy cập từ container trong `.env` và cấp biến môi trường khi chạy.

~~~bash
docker build -t airwatch .
docker run --env-file .env -e HOST=0.0.0.0 -e PORT=3000 -p 127.0.0.1:3000:3000 airwatch
~~~

## 🧩 Giới hạn hiện tại

- Độ phân giải của mô hình không thể hiện sự khác biệt giữa từng con phố. Khi mất mạng, bản đồ và dữ liệu mới có thể không tải được.
- [Hiệu ứng hạt bụi](client/src/components/ParticleSky.tsx) hiện vẽ 60 hạt khi có giá trị PM2.5 hợp lệ. Mật độ hạt chưa thay đổi theo nồng độ.
- Bộ đếm giới hạn tần suất được lưu riêng theo từng tiến trình. Cấu trúc cơ sở dữ liệu chưa có migration theo phiên bản.
- Chưa có xác minh email, khôi phục mật khẩu, xác thực hai lớp hoặc bộ kiểm thử tự động trên trình duyệt.

## 📚 Nguồn dữ liệu và ghi công

- [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) cung cấp dữ liệu từ Copernicus Atmosphere Monitoring Service (CAMS).
- Bản đồ nền do [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) đóng góp.
- Phông chữ Manrope và IBM Plex Mono được cung cấp qua Fontsource.

Kho mã nguồn hiện chưa có tệp `LICENSE` riêng.

## 👤 Tác giả

**Nguyễn Quang Vinh** · [GitHub](https://github.com/NguyenVinh68)

---

<p align="center"><sub>AirWatch Việt Nam · Dự án học tập về dữ liệu chất lượng không khí</sub></p>
