# 🌬️ AirWatch Việt Nam – Theo dõi chất lượng không khí

<p align="center">
  <strong>Bản đồ AQI · Dữ liệu theo giờ · So sánh khu vực · Xuất Excel</strong><br>
  Dashboard chất lượng không khí cho 34 tỉnh, thành phố tại Việt Nam.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Express-4-222?logo=express&logoColor=white" alt="Express">
  <img src="https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white" alt="Vite 7">
  <img src="https://img.shields.io/badge/License-MIT-2E8B57" alt="MIT License">
</p>

## 📖 Giới thiệu

AirWatch là dashboard tiếng Việt để xem thông tin chất lượng không khí tại các tỉnh, thành phố Việt Nam. Người dùng có thể xem chỉ số trên bản đồ, theo dõi dữ liệu theo giờ, so sánh nhiều khu vực, quản lý điểm theo dõi và tải báo cáo Excel.

Dữ liệu chất lượng không khí lấy từ lưới mô hình CAMS qua Open-Meteo. Vì vậy, con số là **ước tính tại tọa độ tham chiếu**, không phải phép đo trực tiếp từ cảm biến tại từng địa điểm. AirWatch phục vụ tham khảo và học tập, không thay thế nguồn quan trắc chính thức hay khuyến cáo y tế.

## 🧭 Mục lục

- [Tính năng](#-tính-năng)
- [Dữ liệu và cách đọc](#-dữ-liệu-và-cách-đọc)
- [Công nghệ](#-công-nghệ)
- [Cấu trúc dự án](#-cấu-trúc-dự-án)
- [Cài đặt trên máy](#-cài-đặt-trên-máy)
- [Tài khoản và quản trị](#-tài-khoản-và-quản-trị)
- [Kiểm tra và build](#-kiểm-tra-và-build)
- [Triển khai Vercel](#-triển-khai-vercel)
- [Giới hạn và việc cần làm](#-giới-hạn-và-việc-cần-làm)
- [Nguồn dữ liệu và ghi công](#-nguồn-dữ-liệu-và-ghi-công)

## ✨ Tính năng

| Khu vực | Chức năng |
| --- | --- |
| Tổng quan | Dashboard riêng cho chất lượng không khí, khu vực quanh bạn, lịch sử và hướng dẫn |
| Bản đồ | Bản đồ nền OpenStreetMap với các điểm AQI và thông tin khi chọn điểm |
| Theo dõi địa phương | Danh sách 34 tỉnh/thành phố, tìm kiếm và sắp xếp theo mức AQI |
| Biểu đồ | Dữ liệu theo giờ và kiểm tra dữ liệu mới định kỳ |
| So sánh | Chọn nhiều khu vực để xem chỉ số cạnh nhau trên biểu đồ |
| Tài khoản | Đăng ký, đăng nhập và phân quyền xem dashboard/quản trị |
| Quản trị | Quản lý điểm theo dõi và thông tin khu vực |
| Xuất báo cáo | Tải bảng tính Excel đã định dạng để lưu hoặc chia sẻ dữ liệu |

## 🌫️ Dữ liệu và cách đọc

### AQI là gì?

AQI là chỉ số quy đổi giúp diễn giải mức độ ô nhiễm không khí thành một thang dễ hiểu. Giá trị cao hơn thường báo hiệu chất lượng không khí kém hơn. Hãy xem thêm loại chất ô nhiễm, thời gian dữ liệu và hướng dẫn sức khỏe đi kèm; một con số đơn lẻ không mô tả đầy đủ mọi rủi ro.

### Dữ liệu trong AirWatch đến từ đâu?

- Open-Meteo cung cấp dữ liệu chất lượng không khí theo giờ từ mô hình CAMS.
- Bản đồ nền dùng tile của OpenStreetMap.
- Điểm khu vực dùng tọa độ tham chiếu để truy vấn lưới mô hình; độ phân giải mô hình không đại diện cho từng con phố hay cảm biến tại chỗ.
- Dashboard làm mới dữ liệu nền định kỳ khoảng 10 phút để kiểm tra dữ liệu mới. Tần suất phát hành thực tế vẫn phụ thuộc lịch cập nhật của nhà cung cấp.

Hãy xem đây là dữ liệu ước tính và so sánh xu hướng theo thời gian thay vì coi đó là phép đo chính xác tại vị trí của bạn.

## 🧰 Công nghệ

- **React 19 + TypeScript** – giao diện và kiểu dữ liệu phía trình duyệt
- **Vite 7** – phát triển và build frontend
- **Express 4** – máy chủ Node.js
- **tRPC + Zod** – giao tiếp client/server có kiểm tra kiểu và dữ liệu đầu vào
- **SQLite** – lưu tài khoản và điểm theo dõi trên môi trường local
- **Leaflet + OpenStreetMap** – bản đồ tương tác
- **ExcelJS** – tạo bảng tính Excel có định dạng
- **Vitest + TypeScript** – kiểm tra tự động và kiểu dữ liệu

## 🗂️ Cấu trúc dự án

~~~text
airwatch-vietnam-aqi/
├── client/
│   ├── index.html
│   └── src/                 # Giao diện React
├── server/
│   ├── app.ts               # Ứng dụng Express
│   ├── auth.ts              # Đăng ký, đăng nhập và phiên
│   ├── rate-limit.ts        # Giới hạn tần suất (đăng nhập, đăng ký, xuất Excel)
│   ├── export-excel.ts      # Tạo workbook Excel phía server
│   ├── database.ts          # SQLite
│   ├── routers.ts            # Các router tRPC
│   ├── airwatch.ts           # Nghiệp vụ dữ liệu chất lượng không khí
│   ├── index.ts              # Điểm chạy server local
│   └── vercel.ts             # Entry dành cho Vercel
├── scripts/                  # Script chạy và chuẩn bị build
├── package.json
├── pnpm-lock.yaml
├── vercel.json
└── vitest.config.ts
~~~

## 🚀 Cài đặt trên máy

### Yêu cầu

- Node.js **22.13 trở lên**
- Corepack và pnpm **10**
- Kết nối Internet để lấy dữ liệu và bản đồ nền

### Các bước

~~~bash
git clone https://github.com/NguyenVinh68/airwatch-vietnam-aqi.git
cd airwatch-vietnam-aqi
corepack enable
corepack pnpm install --frozen-lockfile
corepack pnpm dev
~~~

Mở [http://127.0.0.1:3000](http://127.0.0.1:3000). Server mặc định chỉ bind ở loopback. Có thể đặt cổng bằng biến `PORT`; chỉ đổi `HOST` nếu bạn chủ động muốn thiết bị khác truy cập.

Database SQLite local tự tạo tại `data/airwatch.sqlite`. Sao lưu thư mục `data/` nếu muốn giữ tài khoản và thay đổi điểm theo dõi.

## 👤 Tài khoản và quản trị

- Tạo tài khoản bằng mục đăng ký trong giao diện.
- Tài khoản đầu tiên tạo trên một database local được cấp quyền quản trị; các tài khoản tiếp theo có quyền xem dashboard.
- Khu quản trị dùng để quản lý các điểm theo dõi.
- Mỗi máy/database có SQLite riêng nếu chưa cấu hình dùng chung.
- Phiên đăng nhập là cookie ký HMAC, kèm bản ghi trong bảng `sessions`. Đăng xuất xóa bản ghi, nên cookie cũ bị vô hiệu ngay cả khi chưa hết hạn (7 ngày).
- Đăng nhập (12 lần / 10 phút), đăng ký (5 lần / 10 phút) và xuất Excel (20 lần / 10 phút) bị giới hạn theo IP. Khi vượt giới hạn, API trả lỗi 429 kèm thông báo tiếng Việt.

## ✅ Kiểm tra và build

~~~bash
corepack pnpm check
corepack pnpm test
corepack pnpm build
corepack pnpm start
~~~

- `check`: kiểm tra TypeScript.
- `test`: chạy bộ kiểm tra tự động bằng Vitest.
- `build`: build giao diện và server Node.
- `start`: chạy bản build production.

Để chạy giao diện tĩnh khi phát triển, dùng `corepack pnpm dev:static`. Bản tĩnh không cung cấp chức năng cần API như tài khoản và quản trị.

## ☁️ Triển khai Vercel

1. Import repository vào Vercel và giữ **Root Directory** tại thư mục gốc.
2. Dùng lệnh build `pnpm run build:vercel` (đã khai báo trong `vercel.json`).
3. Kiểm tra log triển khai và thử các đường dẫn API sau khi deploy.

> **Lưu trữ trên Vercel:** SQLite nằm trong `/tmp/airwatch`, là vùng lưu tạm của function. Tài khoản và thay đổi quản trị có thể mất khi instance bị thay thế. Nếu cần lưu dữ liệu ổn định trên website công khai, hãy chuyển sang database bền vững trước khi dựa vào dữ liệu production.

## 🧩 Giới hạn và việc cần làm

- Dữ liệu CAMS là dữ liệu mô hình, không phải phép đo cảm biến tại chỗ.
- SQLite local phù hợp cho demo; môi trường serverless cần database bền vững để lưu lâu dài.
- Giao diện kiểm tra dữ liệu định kỳ không có nghĩa nhà cung cấp cập nhật mô hình mỗi 10 phút.
- Có thể bổ sung nguồn cảm biến đã xác thực, lịch sử dài hạn và database production.
- Dịch vụ bản đồ và dữ liệu bên ngoài tuân theo điều khoản sử dụng riêng.
- Bộ đếm giới hạn tần suất nằm trong bộ nhớ của từng process. Trên Vercel, mỗi instance đếm riêng, nên đây là lớp bảo vệ cơ bản, chưa thay được Vercel Firewall hoặc bộ đếm dùng chung (Redis).
- Trên Vercel, bảng `sessions` cũng nằm trong SQLite tạm, nên người dùng có thể bị đăng xuất khi instance bị thay thế.

## 🗺️ Nguồn dữ liệu và ghi công

- Chất lượng không khí: [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) – dữ liệu mô hình CAMS.
- Bản đồ nền: [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

AirWatch là dự án học tập/portfolio của **Nguyễn Quang Vinh**, không đại diện cho cơ quan quan trắc chính thức.

---

<p align="center"><sub>AirWatch Việt Nam · Theo dõi để hiểu rõ hơn, không thay thế nguồn đo chính thức</sub></p>
