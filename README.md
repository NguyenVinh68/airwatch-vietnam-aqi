# AirWatch Việt Nam

**Theo dõi chất lượng không khí 34 tỉnh, thành phố Việt Nam: AQI, PM2.5, dữ liệu theo giờ, bản đồ, so sánh khu vực và xuất Excel.**

🔗 **Bản chạy thật:** https://airwatch-vietnam-aqi.vercel.app

<p>
  <img src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white" alt="Vite 7">
  <img src="https://img.shields.io/badge/Express-4-222?logo=express&logoColor=white" alt="Express 4">
  <img src="https://img.shields.io/badge/tRPC-11-2596BE?logo=trpc&logoColor=white" alt="tRPC 11">
  <img src="https://img.shields.io/badge/TiDB-MySQL%20protocol-E30C34?logo=tidb&logoColor=white" alt="TiDB">
  <img src="https://img.shields.io/badge/Deploy-Vercel-000?logo=vercel&logoColor=white" alt="Vercel">
</p>

> [!IMPORTANT]
> Số liệu lấy từ **mô hình CAMS** qua Open-Meteo, là **ước tính tại tọa độ tham chiếu** của mỗi tỉnh, thành, không phải phép đo từ cảm biến tại chỗ. AirWatch là dự án học tập và portfolio. Ứng dụng không thay thế nguồn quan trắc chính thức hay khuyến cáo y tế.

## Mục lục

- [Giới thiệu](#giới-thiệu)
- [Tính năng](#tính-năng)
- [Thiết kế giao diện](#thiết-kế-giao-diện)
- [Kiến trúc](#kiến-trúc)
- [Công nghệ](#công-nghệ)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Cài đặt và chạy trên máy](#cài-đặt-và-chạy-trên-máy)
- [Biến môi trường](#biến-môi-trường)
- [Cơ sở dữ liệu](#cơ-sở-dữ-liệu)
- [API](#api)
- [Bảo mật](#bảo-mật)
- [Kiểm thử](#kiểm-thử)
- [Triển khai](#triển-khai)
- [Giới hạn hiện tại](#giới-hạn-hiện-tại)
- [Hướng phát triển](#hướng-phát-triển)
- [Nguồn dữ liệu và ghi công](#nguồn-dữ-liệu-và-ghi-công)
- [Giấy phép](#giấy-phép)

## Giới thiệu

Muốn biết không khí hôm nay ở nơi mình sống ra sao, người dùng thường phải đọc những con số rời rạc trên các trang tiếng Anh. AirWatch gom thông tin đó vào một dashboard tiếng Việt cho cả 34 tỉnh, thành phố sau sáp nhập 2025: chỉ số AQI hiện tại, xu hướng theo giờ, khung giờ phù hợp để ra ngoài, so sánh giữa các địa phương và báo cáo Excel để lưu lại.

**Người dùng hướng tới:**
- Người dân muốn xem nhanh chất lượng không khí và lời khuyên sinh hoạt.
- Người cần số liệu để so sánh hoặc báo cáo, như sinh viên hay giáo viên.
- Quản trị viên duy trì danh mục điểm theo dõi.

## Tính năng

| Màn hình | Chức năng |
| --- | --- |
| **Tổng quan** | Bầu trời đổi màu theo mức AQI, hạt bụi minh họa theo PM2.5, dải AQI chạy ngang của 34 tỉnh, thành, chỉ số chi tiết và khung giờ ra ngoài tốt nhất |
| **Chỉ số** | AQI, PM2.5, PM10, O₃, NO₂, SO₂, CO kèm thang màu và lời khuyên sức khỏe |
| **Biểu đồ** | 6, 12 và 24 giờ qua, dự báo 24 giờ tới; có vạch "bây giờ" |
| **Bản đồ** | Leaflet + OpenStreetMap; tìm kiếm, lọc theo mức AQI, sắp xếp |
| **So sánh** | Đặt tối đa 8 khu vực cạnh nhau; khu vực chưa có dữ liệu thật không được xếp hạng |
| **Hướng dẫn** | Cách đọc AQI và nguồn dữ liệu |
| **Tài khoản** | Đăng ký, đăng nhập, đăng xuất có thu hồi phiên phía server |
| **Quản trị** | Thêm, sửa, ẩn, xóa điểm theo dõi; điền nhanh tọa độ tỉnh, thành; khôi phục danh mục mẫu |
| **Xuất Excel** | Workbook hai sheet (tổng quan, theo giờ), giờ hiển thị theo múi giờ Việt Nam (UTC+7) |

Các tính năng phụ:
- Đánh dấu khu vực yêu thích và đặt ngưỡng cảnh báo AQI.
- Bật thông báo trình duyệt.
- Lưu dữ liệu đã tải vào bộ nhớ đệm để mở lại nhanh.
- Giao diện co giãn từ 375 px đến màn hình lớn.

## Thiết kế giao diện

Hướng thiết kế là **"Bầu trời đo được"**: màu chỉ xuất hiện khi mang thông tin.

- **Bảng màu trung tính** (ink `#13233a`, slate `#5b6b7d`, mist `#dce5eb`, paper `#f4f8fa`). Màu sắc dành riêng cho thang AQI, qua biến `--aw-air`.
- **Một họ chữ** Manrope. Bo góc theo cấp bậc (28 / 22 / 12 / 99 px). Không dùng đổ bóng; thẻ có một dải màu AQI ở mép trên.
- **Chuyển động chỉ dùng API có sẵn của trình duyệt, không thêm thư viện:**
  - View Transitions API khi chuyển tab.
  - Màu bầu trời đổi mượt nhờ `@property`.
  - Hạt bụi vẽ bằng Canvas, có parallax, tự dừng khi ra khỏi màn hình.
  - Tiêu đề hiện dần từng từ.
  - Nút "hút" theo con trỏ chuột.
  - Đồng hồ AQI đếm số dần lên.
  - Logo tự vẽ nét bằng SVG.
- **Tiếp cận:**
  - Tôn trọng `prefers-reduced-motion`.
  - Tiêu đề tách từng từ vẫn có bản văn bản đầy đủ cho trình đọc màn hình.
  - Dải AQI chạy ngang dừng khi rê chuột hoặc focus.
  - Có viền focus khi dùng bàn phím.

Mã nguồn chính nằm ở:
- `client/src/design.css`, `client/src/sky.css`: hệ thống thiết kế.
- `client/src/lib/motion.ts`: tiện ích chuyển động.
- `client/src/components/SkyHero.tsx`, `ParticleSky.tsx`, `AqiMarquee.tsx`: khu vực đầu trang.

## Kiến trúc

```mermaid
flowchart LR
  B["Trình duyệt<br/>React 19 + Vite"] -- "tRPC (/api/trpc)" --> S["Express 4<br/>Vercel Function"]
  B -- "POST /api/export/excel" --> S
  B -- "HTTPS" --> OM["Open-Meteo<br/>(mô hình CAMS)"]
  B -- "tiles" --> OSM["OpenStreetMap"]
  S -- "mysql2 + TLS" --> DB[("TiDB Cloud")]
```

- **Dữ liệu không khí** được trình duyệt gọi thẳng tới Open-Meteo. Kết quả được lưu đệm trong bộ nhớ và `localStorage`, làm mới khoảng mỗi 10 phút.
- **Server** lo những việc cần tin cậy: tài khoản, phiên đăng nhập, phân quyền, danh mục điểm theo dõi và tạo file Excel.
- **Một mã nguồn, hai cách chạy:** `server/index.ts` chạy server Node trên máy hoặc trong Docker; `server/vercel.ts` là entry cho Vercel. Cả hai dùng chung `createApp()` và `serveClient()`.

## Công nghệ

| Tầng | Công nghệ |
| --- | --- |
| Giao diện | React 19, TypeScript, Vite 7, wouter, TanStack Query, Tailwind CSS 4 + CSS thuần, Leaflet |
| API | Express 4, tRPC 11, superjson, Zod 4 |
| Lưu trữ | TiDB (giao thức MySQL) qua `mysql2/promise` |
| Báo cáo | ExcelJS (tạo file phía server) |
| Kiểm thử | Vitest, TypeScript `tsc --noEmit` |
| Triển khai | Vercel (Express framework preset), có sẵn Dockerfile |

## Cấu trúc thư mục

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

## Cài đặt và chạy trên máy

**Yêu cầu:**
- Node.js 22.13 trở lên và Corepack (pnpm 10).
- Một database TiDB (gói miễn phí TiDB Cloud Serverless) **hoặc** MySQL 8 cài trên máy.

~~~bash
git clone https://github.com/NguyenVinh68/airwatch-vietnam-aqi.git
cd airwatch-vietnam-aqi
corepack enable
corepack pnpm install --frozen-lockfile
cp .env.example .env        # điền DATABASE_URL
corepack pnpm dev
~~~

Mở http://127.0.0.1:3000.
- Lần chạy đầu, server tự tạo bảng và nạp 34 tỉnh, thành. Không cần chạy migration.
- **Người đăng ký đầu tiên trở thành quản trị viên.**

| Lệnh | Tác dụng |
| --- | --- |
| `corepack pnpm dev` | Chạy server kèm Vite (tự nạp lại khi sửa code) |
| `corepack pnpm check` | Kiểm tra kiểu TypeScript |
| `corepack pnpm test` | Chạy Vitest |
| `corepack pnpm build` | Build giao diện vào `dist/public` và server vào `dist/index.js` |
| `corepack pnpm start` | Chạy bản build production |
| `corepack pnpm dev:static` | Chỉ chạy giao diện, không có API (tài khoản và quản trị sẽ không hoạt động) |

## Biến môi trường

| Biến | Bắt buộc | Mô tả |
| --- | --- | --- |
| `DATABASE_URL` | Có | `mysql://user:password@host:4000/airwatch`. Tự bật TLS khi host là `*.tidbcloud.com`. |
| `DATABASE_SSL` | Không | `true` hoặc `false` để ép bật hay tắt TLS với host khác |
| `DATABASE_POOL_SIZE` | Không | Số kết nối mỗi instance (mặc định 5) |
| `SESSION_SECRET` | Không | Khóa ký cookie phiên. Nếu không đặt, server sinh một khóa ngẫu nhiên và lưu vào database để mọi instance dùng chung. |
| `PORT`, `HOST` | Không | Mặc định `3000` và `127.0.0.1` |
| `TEST_DATABASE_URL` | Chỉ khi test | Server MySQL hoặc TiDB mà bộ test được phép tạo và xóa database tạm |

Lấy chuỗi kết nối TiDB Cloud:
1. Mở cluster, bấm **Connect**, chọn **General**, rồi sao chép chuỗi kết nối.
2. Tạo database riêng bằng `CREATE DATABASE airwatch;`.
3. Đặt `/airwatch` ở cuối chuỗi.

File `.env` đã nằm trong `.gitignore`, **không commit file này**.

## Cơ sở dữ liệu

Schema được tạo bằng `CREATE TABLE IF NOT EXISTS` khi có request đầu tiên (xem `server/database.ts`).

```mermaid
erDiagram
  users ||--o{ sessions : "có"
  users {
    BIGINT id PK
    VARCHAR name
    VARCHAR email UK "lưu chữ thường"
    VARCHAR password_salt
    VARCHAR password_hash "scrypt"
    VARCHAR role "admin | user"
    TIMESTAMP created_at
  }
  sessions {
    VARCHAR id PK "ngẫu nhiên 24 byte"
    BIGINT user_id FK "ON DELETE CASCADE"
    BIGINT expires_at "epoch ms"
    TIMESTAMP created_at
  }
  air_stations {
    BIGINT id PK
    VARCHAR name
    VARCHAR city
    DOUBLE latitude
    DOUBLE longitude
    TINYINT active
    TIMESTAMP updated_at
  }
  app_settings {
    VARCHAR key PK
    TEXT value
  }
```

- `air_stations` có khóa duy nhất `(name, city)`.
- `app_settings` lưu phiên bản danh mục, khóa phiên (nếu không có `SESSION_SECRET`) và suất quản trị viên đầu tiên.

## API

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

Lỗi kiểm tra dữ liệu đầu vào được trả bằng câu tiếng Việt dễ đọc, ví dụ "Tên cần ít nhất 2 ký tự.", thay vì JSON thô của Zod.

## Bảo mật

- **Mật khẩu:** băm bằng `scrypt` (N = 2¹⁵) với salt riêng; so sánh bằng `timingSafeEqual`.
- **Phiên đăng nhập:**
  - Cookie `HttpOnly`, `SameSite=Lax`, `Secure` trên production hoặc khi chạy HTTPS.
  - Cookie được ký HMAC-SHA256 và gắn với một bản ghi trong bảng `sessions`.
  - Đăng xuất **thu hồi phiên ngay** phía server, kể cả khi cookie đã bị sao chép.
- **Phân quyền:** procedure admin được kiểm tra phía server. Quyền admin đầu tiên được giành nguyên tử, nên hai lượt đăng ký đồng thời không thể cùng thành admin.
- **Giới hạn tần suất** theo IP: đăng nhập 12 lần / 10 phút, đăng ký 5 lần / 10 phút, xuất Excel 20 lần / 10 phút. Vượt giới hạn thì nhận lỗi `429`.
- **Dữ liệu đầu vào:** kiểm tra bằng Zod; truy vấn SQL dùng tham số `?`, không ghép chuỗi. Body JSON giới hạn 1 MB.
- **Cache:** `index.html` gửi kèm `no-cache` và không có ETag, để bản deploy mới luôn được tải. File trong `/assets` mang mã băm nên được cache một năm; file không tồn tại trả `404`.
- **Bí mật:** chuỗi kết nối chỉ nằm trong biến môi trường, không có trong repo.

## Kiểm thử

~~~bash
corepack pnpm check
corepack pnpm test                                              # bỏ qua test cần database
TEST_DATABASE_URL=mysql://root@127.0.0.1:3306 corepack pnpm test # chạy đủ bộ test
~~~

- Khi có `TEST_DATABASE_URL`, mỗi file test **tự tạo một database tạm rồi xóa đi**, không chạm vào dữ liệu thật.
- Bộ test hiện có 12 test:
  - Đăng ký, đăng nhập và phân quyền.
  - Thu hồi phiên khi đăng xuất.
  - Thêm, sửa, ẩn, xóa điểm theo dõi.
  - File Excel và giờ UTC+7 trong file.
  - Câu lỗi tiếng Việt.
  - Bộ giới hạn tần suất.
  - Thuật toán khung giờ ra ngoài tốt nhất.
  - Header cache của file tĩnh.

## Triển khai

### Vercel

1. Import repository; giữ **Root Directory** ở thư mục gốc. `vercel.json` đã khai báo `pnpm run build:vercel`.
2. **Settings → Environment Variables**: thêm `DATABASE_URL` cho Production (và Preview nếu cần).
3. Deploy, rồi mở `/api/health` để xác nhận `database: "ok"`. Nếu nhận `503`, xem **Runtime Logs**.

Nên đặt cluster TiDB gần region của function (mặc định `iad1`, Mỹ) để giảm độ trễ.

Các link riêng của từng bản deploy (`*-git-main-*`, `*-<hash>-*`) được Vercel Deployment Protection bảo vệ. Tên miền chính thì công khai.

### Docker

~~~bash
docker build -t airwatch .
docker run -p 3000:3000 -e HOST=0.0.0.0 -e DATABASE_URL="mysql://..." airwatch
~~~

## Giới hạn hiện tại

- **Dữ liệu:** là dữ liệu mô hình CAMS, độ phân giải không đại diện cho từng con phố. Ứng dụng làm mới mỗi khoảng 10 phút, nhưng nhà cung cấp không phát hành dữ liệu mới với tần suất đó.
- **Hạt bụi minh họa:** hàm `particlesForPm25` trong `ParticleSky.tsx` đang trả số hạt cố định, chưa thay đổi theo PM2.5.
- **Giới hạn tần suất:** bộ đếm nằm trong bộ nhớ từng instance. Trên Vercel mỗi instance đếm riêng, nên đây mới là lớp bảo vệ cơ bản, chưa thay được Vercel Firewall hay bộ đếm dùng chung như Redis.
- **Schema:** được tạo bằng `CREATE TABLE IF NOT EXISTS`, chưa có công cụ migration theo phiên bản.
- **Tài khoản:** chưa có xác minh email, quên mật khẩu hay xác thực hai lớp.
- **Kiểm thử giao diện** được thực hiện thủ công ở chiều rộng 1440 px và 375 px. Dự án chưa có kiểm thử đầu cuối tự động trên trình duyệt.
- **Dữ liệu tài khoản** trên SQLite và TiDB được lưu riêng, không tự đồng bộ giữa hai hệ thống.

## Hướng phát triển

- [ ] Ánh xạ PM2.5 sang mật độ hạt bụi (`particlesForPm25`).
- [ ] Lưu lịch sử AQI dài hạn phía server và vẽ biểu đồ theo tuần, tháng.
- [ ] Bộ giới hạn tần suất dùng chung giữa các instance.
- [ ] Migration có phiên bản cho schema.
- [ ] Test end-to-end (Playwright) cho đăng nhập, quản trị và xuất Excel.
- [ ] Ảnh chụp màn hình và video demo trong README.
- [ ] Kết hợp nguồn cảm biến đã xác thực bên cạnh dữ liệu mô hình.

## Nguồn dữ liệu và ghi công

- Chất lượng không khí: [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api), dữ liệu từ Copernicus Atmosphere Monitoring Service (CAMS).
- Bản đồ nền: [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
- Font: Manrope, IBM Plex Mono (qua Fontsource).

AirWatch là dự án học tập và portfolio của **Nguyễn Quang Vinh**, không đại diện cho cơ quan quan trắc nào.

## Giấy phép

Repository hiện **chưa có file LICENSE**, nên theo mặc định mọi quyền thuộc về tác giả. Nếu muốn cho phép người khác dùng lại mã nguồn, hãy thêm một giấy phép, ví dụ MIT, bằng file `LICENSE` ở thư mục gốc.
