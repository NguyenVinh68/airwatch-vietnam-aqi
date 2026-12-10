export type Station = {
  id: number;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  active: boolean;
};

export type HourlyReading = {
  time: string;
  aqi: number;
  pm25: number;
  pm10?: number;
  no2?: number;
  o3?: number;
  so2?: number;
  co?: number;
  uvIndex?: number;
};

export type PollutantSummary = {
  pm10: number | undefined;
  no2: number | undefined;
  o3: number | undefined;
  so2: number | undefined;
  co: number | undefined;
  uvIndex?: number;
};

export type StationAir = {
  stationId: number;
  aqi: number;
  pm25: number;
  updatedAt: string;
  hourly: HourlyReading[];
  pollutants: PollutantSummary;
  source: "live" | "stale" | "sample";
};

export function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

export function stationDisplayLabel(station: Pick<Station, "name" | "city">): string {
  return station.name === station.city ? station.name : `${station.name} · ${station.city}`;
}

export type AqiStatus = {
  label: string;
  shortLabel: string;
  color: "good" | "moderate" | "sensitive" | "unhealthy" | "very-unhealthy" | "hazardous";
  range: string;
  advice: string;
  outdoorAdvice: string;
  maskAdvice: string;
  windowAdvice: string;
};

export const sampleStations: Station[] = [
  { id: 1, name: "Hà Nội", city: "Hà Nội", latitude: 21.0285, longitude: 105.8542, active: true },
  { id: 2, name: "Thành phố Hồ Chí Minh", city: "Thành phố Hồ Chí Minh", latitude: 10.7770, longitude: 106.6953, active: true },
  { id: 3, name: "Đà Nẵng", city: "Đà Nẵng", latitude: 16.0610, longitude: 108.2270, active: true },
  { id: 4, name: "Huế", city: "Huế", latitude: 16.4698, longitude: 107.5785, active: true },
  { id: 5, name: "Hải Phòng", city: "Hải Phòng", latitude: 20.8620, longitude: 106.6840, active: true },
  { id: 6, name: "Cần Thơ", city: "Cần Thơ", latitude: 10.0452, longitude: 105.7469, active: true },
  { id: 7, name: "Cao Bằng", city: "Cao Bằng", latitude: 22.6657, longitude: 106.2570, active: true },
  { id: 8, name: "Điện Biên", city: "Điện Biên", latitude: 21.3860, longitude: 103.0230, active: true },
  { id: 9, name: "Tuyên Quang", city: "Tuyên Quang", latitude: 21.8227, longitude: 105.2149, active: true },
  { id: 10, name: "Lào Cai", city: "Lào Cai", latitude: 22.4856, longitude: 103.9707, active: true },
  { id: 11, name: "Thái Nguyên", city: "Thái Nguyên", latitude: 21.5942, longitude: 105.8446, active: true },
  { id: 12, name: "Phú Thọ", city: "Phú Thọ", latitude: 21.3227, longitude: 105.4019, active: true },
  { id: 13, name: "Bắc Ninh", city: "Bắc Ninh", latitude: 21.1861, longitude: 106.0763, active: true },
  { id: 14, name: "Hưng Yên", city: "Hưng Yên", latitude: 20.6530, longitude: 106.0518, active: true },
  { id: 15, name: "Quảng Ninh", city: "Quảng Ninh", latitude: 20.9500, longitude: 107.0850, active: true },
  { id: 16, name: "Ninh Bình", city: "Ninh Bình", latitude: 20.2510, longitude: 105.8990, active: true },
  { id: 17, name: "Thanh Hóa", city: "Thanh Hóa", latitude: 19.8078, longitude: 105.7760, active: true },
  { id: 18, name: "Nghệ An", city: "Nghệ An", latitude: 18.6796, longitude: 105.6813, active: true },
  { id: 19, name: "Hà Tĩnh", city: "Hà Tĩnh", latitude: 18.3420, longitude: 105.9060, active: true },
  { id: 20, name: "Quảng Trị", city: "Quảng Trị", latitude: 16.7510, longitude: 107.1870, active: true },
  { id: 21, name: "Quảng Ngãi", city: "Quảng Ngãi", latitude: 15.1098, longitude: 108.8127, active: true },
  { id: 22, name: "Gia Lai", city: "Gia Lai", latitude: 13.9717, longitude: 108.0140, active: true },
  { id: 23, name: "Khánh Hòa", city: "Khánh Hòa", latitude: 12.2650, longitude: 109.1940, active: true },
  { id: 24, name: "Lâm Đồng", city: "Lâm Đồng", latitude: 11.9420, longitude: 108.4380, active: true },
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
      label: "Không tốt cho nhóm nhạy cảm",
      shortLabel: "Nhạy cảm",
      color: "sensitive",
      range: "101–150",
      advice: "Người nhạy cảm nên hạn chế hoạt động ngoài trời kéo dài.",
      outdoorAdvice: "Nhóm nhạy cảm nên giảm vận động mạnh hoặc kéo dài ngoài trời; chọn thời điểm và tuyến đường ít ô nhiễm hơn nếu có thể.",
      maskAdvice: "AQI không cho biết bụi là tác nhân chính. Nếu PM2.5 cao, respirator lọc hạt ôm khít có thể giảm hít phải bụi; độ vừa vặn rất quan trọng.",
      windowAdvice: "Cân nhắc thời điểm thông gió và nguồn ô nhiễm trong nhà; không khí ngoài trời thay đổi theo giờ.",
    };
  }
  if (value <= 200) {
    return {
      label: "Không tốt",
      shortLabel: "Xấu",
      color: "unhealthy",
      range: "151–200",
      advice: "Hạn chế hoạt động ngoài trời; cân nhắc đóng cửa sổ khi ở trong nhà.",
      outdoorAdvice: "Mọi người nên giảm vận động mạnh ngoài trời; nhóm nhạy cảm nên tránh gắng sức kéo dài.",
      maskAdvice: "AQI không cho biết bụi là tác nhân chính. Nếu PM2.5 cao, respirator lọc hạt ôm khít có thể giảm hít phải bụi; độ vừa vặn rất quan trọng.",
      windowAdvice: "Cân nhắc giảm không khí ngoài trời lọt vào và hạn chế nguồn khói trong nhà; hiệu quả phụ thuộc công trình.",
    };
  }
  if (value <= 300) {
    return {
      label: "Rất không tốt",
      shortLabel: "Rất xấu",
      color: "very-unhealthy",
      range: "201–300",
      advice: "Tránh hoạt động ngoài trời và bảo vệ đường hô hấp.",
      outdoorAdvice: "Mọi người nên hạn chế gắng sức ngoài trời; nhóm nhạy cảm nên tránh hoạt động gắng sức.",
      maskAdvice: "AQI không cho biết bụi là tác nhân chính. Nếu PM2.5 cao, respirator lọc hạt ôm khít có thể giảm hít phải bụi; độ vừa vặn rất quan trọng.",
      windowAdvice: "Cân nhắc giảm không khí ngoài trời lọt vào và hạn chế nguồn khói trong nhà; hiệu quả phụ thuộc công trình.",
    };
  }
  return {
    label: "Nguy hại",
    shortLabel: "Nguy hại",
    color: "hazardous",
    range: "301+",
    advice: "Ở trong nhà và làm theo khuyến cáo y tế tại địa phương.",
    outdoorAdvice: "Theo dõi cảnh báo của cơ quan y tế địa phương và hạn chế phơi nhiễm ngoài trời khi có thể.",
    maskAdvice: "AQI không cho biết bụi là tác nhân chính. Nếu PM2.5 cao, respirator lọc hạt ôm khít có thể giảm hít phải bụi; độ vừa vặn rất quan trọng.",
    windowAdvice: "Ưu tiên hướng dẫn y tế tại địa phương; cách thông gió phù hợp còn tùy nguồn ô nhiễm trong nhà và công trình.",
  };
}

export function aqiColorHex(aqi?: number): string {
  if (typeof aqi !== "number" || !Number.isFinite(aqi)) return "#7c8b87";
  if (aqi <= 50) return "#13a77a";
  if (aqi <= 100) return "#e7ad38";
  if (aqi <= 150) return "#ef7c37";
  if (aqi <= 200) return "#e54f55";
  if (aqi <= 300) return "#9f4670";
  return "#6e243e";
}

/**
 * Open-Meteo returns local timestamps without offset (e.g. "2026-12-05T02:00")
 * when `timezone=Asia/Bangkok` is requested. Normalize them to `+07:00` so
 * timestamp comparisons work identically regardless of browser timezone.
 */
export function parseBangkokTime(value: string): Date {
  if (!value) return new Date(NaN);
  const hasOffset = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  return new Date(hasOffset ? value : `${value}+07:00`);
}

export function buildSampleAir(station: Station, nowMs = Date.now()): StationAir {
  const seed = Math.abs(Math.round(station.latitude * 100 + station.longitude * 10));
  const center = 42 + (seed % 75);
  const currentHourMs = Math.floor(nowMs / 3_600_000) * 3_600_000;

  // 24h past + current + 23h forecast = 48 hourly points
  const hourly: HourlyReading[] = Array.from({ length: 48 }, (_, index) => {
    const offsetHours = index - 24;
    const hourDate = new Date(currentHourMs + offsetHours * 3_600_000);
    const wave = Math.sin(((index % 24) / 24) * Math.PI * 2) * 11;
    const aqi = Math.max(8, Math.round(center + wave + ((seed + index * 7) % 13) - 6));
    const pm25 = Math.max(3, Math.round(((center + wave) * 0.43 + ((seed + index) % 5)) * 10) / 10);
    const pm10 = Math.round((pm25 * 1.65 + (seed % 9)) * 10) / 10;
    const no2 = Math.round((12 + (seed % 18) + Math.abs(wave) * 0.6) * 10) / 10;
    const o3 = Math.round((28 + (seed % 34) + Math.max(0, wave) * 1.4) * 10) / 10;
    const so2 = Math.round((4 + (seed % 9) + (index % 4)) * 10) / 10;
    const co = Math.round(240 + (seed % 260) + Math.abs(wave) * 9);
    const hourOfDay = (hourDate.getUTCHours() + 7) % 24;
    const uvIndex = hourOfDay >= 7 && hourOfDay <= 17
      ? Math.round(Math.sin(((hourOfDay - 6) / 12) * Math.PI) * 8 * 10) / 10
      : 0;

    return {
      time: hourDate.toISOString(),
      aqi,
      pm25,
      pm10,
      no2,
      o3,
      so2,
      co,
      uvIndex,
    };
  });

  const currentPoint = hourly[24] ?? hourly[hourly.length - 1];
  return {
    stationId: station.id,
    aqi: currentPoint.aqi,
    pm25: currentPoint.pm25,
    updatedAt: new Date(nowMs).toISOString(),
    hourly,
    pollutants: {
      pm10: currentPoint.pm10 ?? 0,
      no2: currentPoint.no2 ?? 0,
      o3: currentPoint.o3 ?? 0,
      so2: currentPoint.so2 ?? 0,
      co: currentPoint.co ?? 0,
      uvIndex: currentPoint.uvIndex,
    },
    source: "sample",
  };
}

type CacheEntry = { data: StationAir; expiresAt: number };
const CACHE_TTL_MS = 5 * 60 * 1000;
const airCache = new Map<string, CacheEntry>();

export function clearAirCache() {
  airCache.clear();
}

export async function fetchStationAir(
  station: Station,
  signal?: AbortSignal,
  options?: { forceRefresh?: boolean }
): Promise<StationAir> {
  const [reading] = await fetchStationsAir([station], signal, options);
  return reading ?? buildSampleAir(station);
}
const STALE_TTL_MS = 36 * 60 * 60 * 1000;
const AIR_STORAGE_KEY = "airwatch:last-live-readings:v1";

function stationCacheKey(station: Pick<Station, "latitude" | "longitude">) {
  return `${station.latitude.toFixed(4)},${station.longitude.toFixed(4)}`;
}

function finiteValue(value: unknown): number | undefined {
  if (typeof value !== "number" && typeof value !== "string") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function isPersistedAir(value: unknown): value is StationAir {
  if (!value || typeof value !== "object") return false;
  const air = value as Partial<StationAir>;
  return (
    air.source === "live" &&
    typeof air.stationId === "number" &&
    Number.isFinite(air.aqi) &&
    Number.isFinite(air.pm25) &&
    typeof air.updatedAt === "string" &&
    Number.isFinite(Date.parse(air.updatedAt)) &&
    Array.isArray(air.hourly) &&
    air.hourly.every(
      row =>
        typeof row?.time === "string" &&
        Number.isFinite(Date.parse(row.time)) &&
        Number.isFinite(row.aqi) &&
        Number.isFinite(row.pm25)
    ) &&
    Boolean(air.pollutants && typeof air.pollutants === "object")
  );
}

function readPersistedAir(): Map<string, StationAir> {
  try {
    if (typeof window === "undefined") return new Map();
    const raw = window.localStorage.getItem(AIR_STORAGE_KEY);
    if (!raw) return new Map();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return new Map();
    const entries = (parsed as { entries?: unknown }).entries;
    if (!entries || typeof entries !== "object") return new Map();

    const result = new Map<string, StationAir>();
    for (const [key, value] of Object.entries(entries)) {
      if (!isPersistedAir(value)) continue;
      const age = Date.now() - Date.parse(value.updatedAt);
      if (age >= -60 * 60 * 1000 && age <= STALE_TTL_MS) result.set(key, value);
    }
    return result;
  } catch {
    return new Map();
  }
}

function persistLiveAir(entries: Map<string, StationAir>) {
  try {
    if (typeof window === "undefined") return;
    const merged = readPersistedAir();
    for (const [key, value] of entries) {
      if (value.source === "live") merged.set(key, value);
    }
    window.localStorage.setItem(AIR_STORAGE_KEY, JSON.stringify({ entries: Object.fromEntries(merged) }));
  } catch {
    // The in-memory cache still works when browser storage is unavailable.
  }
}

function staleOrSample(station: Station, persisted: Map<string, StationAir>): StationAir {
  const key = stationCacheKey(station);
  const memory = airCache.get(key)?.data;
  const previous = (memory?.source === "live" ? memory : undefined) ?? persisted.get(key);
  if (previous) return { ...previous, stationId: station.id, source: "stale" };
  return buildSampleAir(station);
}

function parseOpenMeteoLocation(payload: unknown, station: Station): StationAir {
  if (!payload || typeof payload !== "object") throw new Error("Open-Meteo trả dữ liệu không hợp lệ");
  const data = payload as {
    current?: Record<string, unknown>;
    hourly?: Record<string, unknown>;
  };
  const hourlyData = data.hourly ?? {};
  const times = Array.isArray(hourlyData.time) ? hourlyData.time : [];
  const series = {
    aqi: Array.isArray(hourlyData.us_aqi) ? hourlyData.us_aqi : [],
    pm25: Array.isArray(hourlyData.pm2_5) ? hourlyData.pm2_5 : [],
    pm10: Array.isArray(hourlyData.pm10) ? hourlyData.pm10 : [],
    no2: Array.isArray(hourlyData.nitrogen_dioxide) ? hourlyData.nitrogen_dioxide : [],
    o3: Array.isArray(hourlyData.ozone) ? hourlyData.ozone : [],
    so2: Array.isArray(hourlyData.sulphur_dioxide) ? hourlyData.sulphur_dioxide : [],
    co: Array.isArray(hourlyData.carbon_monoxide) ? hourlyData.carbon_monoxide : [],
    uv: Array.isArray(hourlyData.uv_index) ? hourlyData.uv_index : [],
  };

  const hourly: HourlyReading[] = times.flatMap((rawTime, index) => {
    if (typeof rawTime !== "string") return [];
    const parsed = parseBangkokTime(rawTime);
    const aqi = finiteValue(series.aqi[index]);
    const pm25 = finiteValue(series.pm25[index]);
    if (Number.isNaN(parsed.getTime()) || aqi === undefined || pm25 === undefined) return [];
    const round = (value: unknown, decimals = 1) => {
      const number = finiteValue(value);
      if (number === undefined) return undefined;
      const factor = 10 ** decimals;
      return Math.round(number * factor) / factor;
    };
    return [{
      time: parsed.toISOString(),
      aqi: Math.round(aqi),
      pm25: round(pm25)!,
      pm10: round(series.pm10[index]),
      no2: round(series.no2[index]),
      o3: round(series.o3[index]),
      so2: round(series.so2[index]),
      co: round(series.co[index], 0),
      uvIndex: round(series.uv[index]),
    }];
  });

  const current = data.current ?? {};
  const currentAqi = finiteValue(current.us_aqi);
  const currentPm = finiteValue(current.pm2_5);
  const parsedUpdated = typeof current.time === "string" ? parseBangkokTime(current.time) : new Date(NaN);
  if (
    currentAqi === undefined ||
    currentPm === undefined ||
    Number.isNaN(parsedUpdated.getTime()) ||
    hourly.length === 0
  ) {
    throw new Error("Open-Meteo thiếu AQI, PM2.5 hoặc chuỗi giờ hợp lệ");
  }

  const roundCurrent = (value: unknown, decimals = 1): number | undefined => {
    const number = finiteValue(value);
    if (number === undefined) return undefined;
    const factor = 10 ** decimals;
    return Math.round(number * factor) / factor;
  };
  const uv = finiteValue(current.uv_index);
  return {
    stationId: station.id,
    aqi: Math.round(currentAqi),
    pm25: Math.round(currentPm * 10) / 10,
    updatedAt: parsedUpdated.toISOString(),
    hourly,
    pollutants: {
      pm10: roundCurrent(current.pm10),
      no2: roundCurrent(current.nitrogen_dioxide),
      o3: roundCurrent(current.ozone),
      so2: roundCurrent(current.sulphur_dioxide),
      co: roundCurrent(current.carbon_monoxide, 0),
      uvIndex: uv === undefined ? undefined : roundCurrent(uv),
    },
    source: "live",
  };
}

/** Fetches every selected location in one request and keeps the last good reading available offline. */
export async function fetchStationsAir(
  stations: Station[],
  signal?: AbortSignal,
  options?: { forceRefresh?: boolean }
): Promise<StationAir[]> {
  if (!stations.length) return [];
  const persisted = readPersistedAir();
  const resultById = new Map<number, StationAir>();
  const needsFetch: Station[] = [];

  for (const station of stations) {
    const key = stationCacheKey(station);
    const cached = airCache.get(key);
    if (!options?.forceRefresh && cached && cached.expiresAt > Date.now() && cached.data.source === "live") {
      resultById.set(station.id, { ...cached.data, stationId: station.id });
    } else {
      needsFetch.push(station);
    }
  }

  if (!needsFetch.length) return stations.map(station => resultById.get(station.id)!);

  const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
  url.search = new URLSearchParams({
    latitude: needsFetch.map(station => station.latitude).join(","),
    longitude: needsFetch.map(station => station.longitude).join(","),
    current:
      "pm2_5,pm10,us_aqi,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,uv_index",
    hourly:
      "pm2_5,pm10,us_aqi,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,uv_index",
    past_days: "1",
    forecast_days: "2",
    timezone: "Asia/Bangkok",
  }).toString();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  const onParentAbort = () => controller.abort();
  if (signal?.aborted) onParentAbort();
  signal?.addEventListener("abort", onParentAbort, { once: true });

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`Open-Meteo ${response.status}`);
    const json: unknown = await response.json();
    const payloads = Array.isArray(json) ? json : [json];
    if (payloads.length !== needsFetch.length) {
      throw new Error("Open-Meteo trả về số địa điểm khác với yêu cầu");
    }

    const newLive = new Map<string, StationAir>();
    needsFetch.forEach((station, index) => {
      try {
        const data = parseOpenMeteoLocation(payloads[index], station);
        resultById.set(station.id, data);
        newLive.set(stationCacheKey(station), data);
        airCache.set(stationCacheKey(station), { data, expiresAt: Date.now() + CACHE_TTL_MS });
      } catch (error) {
        console.warn("AirWatch bỏ qua dữ liệu lỗi cho điểm", station.name, error);
        resultById.set(station.id, staleOrSample(station, persisted));
      }
    });
    persistLiveAir(newLive);
  } catch (error) {
    if (signal?.aborted) throw error;
    console.warn("AirWatch giữ dữ liệu gần nhất hoặc dùng dữ liệu minh họa", error);
    for (const station of needsFetch) {
      if (!resultById.has(station.id)) resultById.set(station.id, staleOrSample(station, persisted));
    }
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", onParentAbort);
  }

  return stations.map(station => resultById.get(station.id) ?? staleOrSample(station, persisted));
}

export function formatUpdated(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(parseBangkokTime(value));
}

export function summarizeHourly(rows: HourlyReading[]) {
  if (!rows.length) {
    return { minAqi: 0, maxAqi: 0, avgAqi: 0, minPm25: 0, maxPm25: 0, avgPm25: 0 };
  }
  let minAqi = Infinity;
  let maxAqi = -Infinity;
  let sumAqi = 0;
  let minPm25 = Infinity;
  let maxPm25 = -Infinity;
  let sumPm25 = 0;

  for (const row of rows) {
    if (row.aqi < minAqi) minAqi = row.aqi;
    if (row.aqi > maxAqi) maxAqi = row.aqi;
    sumAqi += row.aqi;

    if (row.pm25 < minPm25) minPm25 = row.pm25;
    if (row.pm25 > maxPm25) maxPm25 = row.pm25;
    sumPm25 += row.pm25;
  }

  return {
    minAqi: Math.round(minAqi),
    maxAqi: Math.round(maxAqi),
    avgAqi: Math.round(sumAqi / rows.length),
    minPm25: Math.round(minPm25 * 10) / 10,
    maxPm25: Math.round(maxPm25 * 10) / 10,
    avgPm25: Math.round((sumPm25 / rows.length) * 10) / 10,
  };
}

/** A trailing time-window average for comparing hourly model values with reference periods. */
export function averageHourlyPollutant(
  rows: HourlyReading[],
  key: Exclude<keyof HourlyReading, "time" | "aqi">,
  endTime: string,
  hours: number
): number | null {
  const endMs = parseBangkokTime(endTime).getTime();
  if (!Number.isFinite(endMs) || !Number.isFinite(hours) || hours <= 0) return null;
  const startMs = endMs - hours * 3_600_000;
  const values = rows.flatMap(row => {
    const time = parseBangkokTime(row.time).getTime();
    const value = row[key];
    return time > startMs && time <= endMs && typeof value === "number" && Number.isFinite(value)
      ? [value]
      : [];
  });
  if (values.length < Math.ceil(hours * 0.75)) return null;
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

export function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestStation(
  latitude: number,
  longitude: number,
  stations: Station[]
): { station: Station; distanceKm: number } | null {
  if (!stations.length) return null;
  let best = stations[0];
  let bestDist = calculateDistanceKm(latitude, longitude, best.latitude, best.longitude);
  for (let i = 1; i < stations.length; i++) {
    const candidate = stations[i];
    const dist = calculateDistanceKm(latitude, longitude, candidate.latitude, candidate.longitude);
    if (dist < bestDist) {
      best = candidate;
      bestDist = dist;
    }
  }
  return { station: best, distanceKm: Math.round(bestDist * 10) / 10 };
}


export type OutdoorWindow = { startIndex: number; endIndex: number; avgAqi: number };

/**
 * Picks the stretch of `windowHours` consecutive forecast hours with the cleanest air,
 * so the dashboard can suggest a time to go outside. Returns null when the rows are too short.
 * `rows` are hourly readings already sorted by time, starting from the current hour.
 */
export function findBestOutdoorWindow(rows: HourlyReading[], windowHours = 3): OutdoorWindow | null {
  const size = Math.floor(windowHours);
  if (size < 1 || rows.length < size) return null;

  // Sliding window: add the hour entering on the right, drop the one leaving on the left.
  let windowSum = 0;
  for (let index = 0; index < size; index++) windowSum += rows[index].aqi;
  let bestSum = windowSum;
  let bestStart = 0;
  for (let start = 1; start + size <= rows.length; start++) {
    windowSum += rows[start + size - 1].aqi - rows[start - 1].aqi;
    // Strict "<" keeps the earliest window on ties, which is the more useful suggestion.
    if (windowSum < bestSum) {
      bestSum = windowSum;
      bestStart = start;
    }
  }
  return { startIndex: bestStart, endIndex: bestStart + size - 1, avgAqi: Math.round(bestSum / size) };
}
