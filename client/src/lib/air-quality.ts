0, longitude: 108.4380, active: true },
  { id: 25, name: "Đắk Lắk", city: "Đắk Lắk", latitude: 12.6828, longitude: 108.0515, active: true },
  { id: 26, name: "Đồng Nai", city: "Đồng Nai", latitude: 10.9495, longitude: 106.8249, active: true },
  { id: 27, name: "Tây Ninh", city: "Tây Ninh", latitude: 11.3100, longitude: 106.1000, active: true },
  { id: 28, name: "Đồng Tháp", city: "Đồng Tháp", latitude: 10.3060, longitude: 105.7640, active: true },
  { id: 29, name: "Vĩnh Long", city: "Vĩnh Long", latitude: 10.2380, longitude: 105.9610, active: true },
  { id: 30, name: "An Giang", city: "An Giang", latitude: 10.7110, longitude: 105.1170, active: true },
  { id: 31, name: "Lạng Sơn", city: "Lạng Sơn", latitude: 21.8540, longitude: 106.7620, active: true },
  { id: 32, name: "Lai Châu", city: "Lai Châu", latitude: 22.3970, longitude: 103.4580, active: true },
  { id: 33, name: "Sơn La", city: "Sơn La", latitude: 21.3270, longitude: 103.9140, active: true },
  { id: 34, name: "Cà Mau", city: "Cà Mau", latitude: 9.1767, longitude: 105.1500, active: true },
];

export const POLLUTANT_META = [
  {
    key: "pm10",
    label: "PM10",
    name: "Bụi thô ≤10 µm",
    unit: "µg/m³",
    guideline: 45,
    periodHours: 24,
    periodLabel: "24 giờ",
    description: "Hạt bụi đường kính dưới 10 micromet; mốc WHO 24 giờ để tham khảo.",
  },
  {
    key: "no2",
    label: "NO₂",
    name: "Nitơ đioxit",
    unit: "µg/m³",
    guideline: 25,
    periodHours: 24,
    periodLabel: "24 giờ",
    description: "Khí thải giao thông và đốt nhiên liệu; mốc WHO 24 giờ để tham khảo.",
  },
  {
    key: "o3",
    label: "O₃",
    name: "Ozone tầng mặt",
    unit: "µg/m³",
    guideline: 100,
    periodHours: null,
    periodLabel: "8 giờ",
    description: "Mốc WHO 8 giờ; chuẩn chính thức dựa trên trung bình tối đa mùa cao điểm.",
  },
  {
    key: "so2",
    label: "SO₂",
    name: "Lưu huỳnh đioxit",
    unit: "µg/m³",
    guideline: 40,
    periodHours: 24,
    periodLabel: "24 giờ",
    description: "Khí sinh ra từ hoạt động công nghiệp; mốc WHO 24 giờ để tham khảo.",
  },
  {
    key: "co",
    label: "CO",
    name: "Cacbon monoxit",
    unit: "µg/m³",
    guideline: 4000,
    periodHours: 24,
    periodLabel: "24 giờ",
    description: "Khí không màu từ động cơ; mốc WHO 24 giờ (4 mg/m³) để tham khảo.",
  },
] as const;

export function aqiLabel(value: number): AqiStatus {
  if (value <= 50) {
    return {
      label: "Tốt",
      shortLabel: "Tốt",
      color: "good",
      range: "0–50",
      advice: "Chất lượng không khí tốt. Thích hợp cho hoạt động ngoài trời.",
      outdoorAdvice: "Lý tưởng để chạy bộ, đạp xe và sinh hoạt ngoài trời.",
    maskAdvice: "AQI không cho biết bụi là tác nhân chính. Nếu PM2.5 cao, respirator lọc hạt ôm khít có thể giảm hít phải bụi; độ vừa vặn rất quan trọng.",
    windowAdvice: "Thông gió theo chất lượng không khí ngoài trời, thời tiết và nguồn ô nhiễm trong nhà.",
    };
  }
  if (value <= 100) {
    return {
      label: "Trung bình",
      shortLabel: "Trung bình",
      color: "moderate",
      range: "51–100",
      advice: "Chất lượng không khí chấp nhận được. Nhóm nhạy cảm nên theo dõi thêm.",
      outdoorAdvice: "Hoạt động bình thường; người nhạy cảm giảm vận động gắng sức kéo dài.",
      maskAdvice: "AQI không cho biết bụi là tác nhân chính. Nếu PM2.5 cao, respirator lọc hạt ôm khít có thể giảm hít phải bụi; độ vừa vặn rất quan trọng.",
      windowAdvice: "Chọn lúc không khí ngoài trời tốt hơn để thông gió; tính cả nguồn ô nhiễm trong nhà.",
    };
  }
  if (value <= 150) {
    return {
      