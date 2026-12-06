import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  CalendarDays,
  CircleHelp,
  Cloud,
  Compass,
  Database,
  Download,
  ExternalLink,
  HeartPulse,
  Home as HomeIcon,
  Leaf,
  LocateFixed,
  LogOut,
  Map as MapIcon,
  MapPin,
  RefreshCw,
  Settings2,
  Shield,
  Sparkles,
  Star,
  Sun,
  Wind,
} from "lucide-react";
import { toast } from "sonner";
import type { ChartMode } from "@/components/AirChart";
import {
  aqiColorHex,
  aqiLabel,
  averageHourlyPollutant,
  buildSampleAir,
  fetchStationsAir,
  findNearestStation,
  formatUpdated,
  POLLUTANT_META,
  sampleStations,
  stationDisplayLabel,
  summarizeHourly,
  type Station,
  type StationAir,
} from "@/lib/air-quality";
import { createAirWatchWorkbook } from "@/lib/export-excel";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/hooks/useAuth";

const ranges = [
  { id: "6h", label: "6 giờ qua" },
  { id: "12h", label: "12 giờ qua" },
  { id: "24h", label: "24 giờ qua" },
  { id: "forecast", label: "Dự báo 24h" },
] as const;
type Range = (typeof ranges)[number]["id"];
type DashboardView = "overview" | "indices" | "chart" | "map" | "compare" | "guide";

const StationMap = lazy(() => import("@/components/StationMap"));

const THRESHOLD_OPTIONS = [
  { value: 51, label: "Nhạy cảm (51+)" },
  { value: 101, label: "Trung bình cao (101+)" },
  { value: 151, label: "Mức xấu (151+)" },
] as const;

const FAVORITE_KEY = "airwatch:favorite-station-id";
const THRESHOLD_KEY = "airwatch:alert-threshold";
const COMPARE_KEY = "airwatch:compare-ids";
const NOTIFICATIONS_KEY = "airwatch:aqi-notifications-enabled";
const STATION_CATALOG_VERSION_KEY = "airwatch:station-catalog-version";
const STATION_CATALOG_VERSION = "vn-provincial-catalog-2025-34-v2";

const AQI_GUIDE_LEVELS = [
  { range: "0–50", label: "Tốt", detail: "Không khí được xem là đạt; mức nguy cơ sức khỏe thấp.", color: "#16a56d" },
  { range: "51–100", label: "Trung bình", detail: "Phần lớn mọi người vẫn có thể sinh hoạt bình thường; người rất nhạy cảm nên chú ý khi vận động lâu ngoài trời.", color: "#d89a17" },
  { range: "101–150", label: "Không tốt cho nhóm nhạy cảm", detail: "Trẻ em, người lớn tuổi và người có bệnh tim hoặc phổi có thể bị ảnh hưởng rõ hơn.", color: "#e87927" },
  { range: "151–200", label: "Không tốt", detail: "Một số người trong cộng đồng có thể gặp tác động; nhóm nhạy cảm có thể chịu ảnh hưởng nghiêm trọng hơn.", color: "#d94c4c" },
  { range: "201–300", label: "Rất không tốt", detail: "Cảnh báo sức khỏe tăng lên đối với tất cả mọi người.", color: "#8c56bb" },
  { range: "301+", label: "Nguy hại", detail: "Mức cảnh báo khẩn cấp; mọi người có khả năng bị ảnh hưởng.", color: "#763b4c" },
] as const;

const AirChart = lazy(() => import("@/components/AirChart"));

function BrandMark() {
  return (
    <span className="aw-brand-mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" focusable="false">
        <path d="M7 19.5c2.4-4.5 6.5-7.2 12.3-7.2 2.4 0 4.3.5 5.7 1.5" />
        <path d="M5 23.5c3.2 1.6 6.5 2.4 9.9 2.4 5.7 0 9.6-2.1 12.1-6.3" />
        <path d="M12.1 13.1c.8-2.4 2.3-4.4 4.4-6.1" />
        <circle cx="22.8" cy="8.5" r="2" />
      </svg>
    </span>
  );
}

function AqiGauge({ value, status }: { value: number; status: ReturnType<typeof aqiLabel> }) {
  const angle = Math.min(180, Math.max(0, (value / 300) * 180));
  return (
    <div className={`aw-gauge ${status.color}`}>
      <div className="aw-gauge-arc">
        <div className="aw-gauge-mask" />
        <div className="aw-gauge-needle" style={{ transform: `rotate(${angle - 90}deg)` }} />
      </div>
      <div className="aw-gauge-value">{value}</div>
      <div className="aw-gauge-caption">US AQI</div>
      <div className="aw-gauge-ends">
        <span>0</span>
        <span>300+</span>
      </div>
    </div>
  );
}

function readStoredNumber(key: string, fallback: number): number {
  try {
    if (
      key === FAVORITE_KEY &&
      localStorage.getItem(STATION_CATALOG_VERSION_KEY) !== STATION_CATALOG_VERSION
    ) {
      localStorage.setItem(STATION_CATALOG_VERSION_KEY, STATION_CATALOG_VERSION);
      localStorage.setItem(FAVORITE_KEY, String(fallback));
      localStorage.setItem(COMPARE_KEY, JSON.stringify([1, 2, 3]));
      return fallback;
    }
    const raw = localStorage.getItem(key);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function readStoredCompareIds(): Array<number | null> {
  const defaultIds = [1, 2, 3];
  try {
    const raw = localStorage.getItem(COMPARE_KEY);
    if (!raw) return Array.from({ length: 8 }, (_, slot) => defaultIds[slot] ?? null);
    const parsed = JSON.parse(raw);
    const ids = Array.isArray(parsed)
      ? parsed.filter((id): id is number => typeof id === "number").filter((id, index, values) => values.indexOf(id) === index).slice(0, 8)
      : defaultIds;
    return Array.from({ length: 8 }, (_, slot) => ids[slot] ?? null);
  } catch {
    return Array.from({ length: 8 }, (_, slot) => defaultIds[slot] ?? null);
  }
}

function readNotificationsEnabled(): boolean {
  try {
    return (
      typeof Notification !== "undefined" &&
      Notification.permission === "granted" &&
      localStorage.getItem(NOTIFICATIONS_KEY) === "true"
    );
  } catch {
    return false;
  }
}

export default function Home() {
  const auth = useAuth();
  const [activeView, setActiveView] = useState<DashboardView>("overview");
  const stationQuery = trpc.airwatch.stations.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: true,
  });

  const stations = useMemo(
    () => (stationQuery.data?.length ? (stationQuery.data as Station[]) : sampleStations),
    [stationQuery.data]
  );

  const cityCounts = useMemo(
    () =>
      Object.entries(
        stations.reduce<Record<string, number>>((counts, station) => {
          counts[station.city] = (counts[station.city] ?? 0) + 1;
          return counts;
        }, {})
      ).sort(([a], [b]) => a.localeCompare(b, "vi")),
    [stations]
  );

  const [favoriteId, setFavoriteId] = useState<number>(() => readStoredNumber(FAVORITE_KEY, 1));
  const [selectedId, setSelectedId] = useState<number>(() => readStoredNumber(FAVORITE_KEY, 1));
  const [alertThreshold, setAlertThreshold] = useState<number>(() =>
    readStoredNumber(THRESHOLD_KEY, 101)
  );
  const [compareIds, setCompareIds] = useState<Array<number | null>>(() => readStoredCompareIds());
  const [notificationsEnabled, setNotificationsEnabled] = useState(readNotificationsEnabled);

  const [range, setRange] = useState<Range>("24h");
  const [chartMode, setChartMode] = useState<ChartMode>("aqi");
  const [readings, setReadings] = useState<Record<number, StationAir>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [nearestInfo, setNearestInfo] = useState<{ stationId: number; distanceKm: number } | null>(
    null
  );
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const previousAlertState = useRef<Record<number, boolean> | null>(null);

  const activeId = stations.some(item => item.id === selectedId) ? selectedId : (stations[0]?.id ?? 1);
  const selectedStation = stations.find(item => item.id === activeId) ?? stations[0] ?? sampleStations[0];

  const refresh = useCallback(
    async (forceRefresh = false) => {
      if (!stations.length) return;
      setRefreshing(true);
      try {
        const items = await fetchStationsAir(stations, undefined, { forceRefresh });
        setReadings(Object.fromEntries(items.map(item => [item.stationId, item])));
        setLastSync(new Date());
      } finally {
        setRefreshing(false);
      }
    },
    [stations]
  );

  useEffect(() => {
    void refresh(false);
  }, [refresh]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void refresh(true);
    }, 10 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const toggleFavorite = (id: number) => {
    setFavoriteId(id);
    try {
      localStorage.setItem(FAVORITE_KEY, String(id));
    } catch {}
    const target = stations.find(s => s.id === id);
    if (target) toast.success(`Đã ghim "${target.name}" làm điểm đo mặc định`);
  };

  const handleThresholdChange = (value: number) => {
    setAlertThreshold(value);
    try {
      localStorage.setItem(THRESHOLD_KEY, String(value));
    } catch {}
    toast.info(`Đã đặt ngưỡng cảnh báo từ AQI ${value}+`);
  };

  const updateCompareSlot = (slot: number, value: string) => {
    setCompareIds(previous => {
      const next = Array.from({ length: 8 }, (_, index) => previous[index] ?? null);
      if (!value) {
        next[slot] = null;
      } else {
        const id = Number(value);
        if (next.some((selectedId, index) => selectedId === id && index !== slot)) return previous;
        next[slot] = id;
      }
      const compact = next.filter((id): id is number => id !== null);
      try {
        localStorage.setItem(COMPARE_KEY, JSON.stringify(compact));
      } catch {}
      return next;
    });
  };

  const locateNearest = () => {
    if (!("geolocation" in navigator)) {
      toast.error("Trình duyệt không hỗ trợ định vị GPS.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        const found = findNearestStation(pos.coords.latitude, pos.coords.longitude, stations);
        setLocating(false);
        if (!found) return;
        setSelectedId(found.station.id);
        setNearestInfo({ stationId: found.station.id, distanceKm: found.distanceKm });
        toast.success(
          `Điểm đo gần bạn nhất: ${stationDisplayLabel(found.station)} (~${found.distanceKm} km)`
        );
      },
      () => {
        setLocating(false);
        toast.error("Không thể truy cập vị trí. Hãy kiểm tra quyền định vị trình duyệt.");
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  // Safe per-station fallback so switching stations never leaks Station #1's reading
  const fallbackReading = useMemo(() => buildSampleAir(selectedStation), [selectedStation]);
  const reading = readings[activeId] ?? fallbackReading;
  const status = aqiLabel(reading.aqi);
  const pm25Average24h = averageHourlyPollutant(
    reading.hourly,
    "pm25",
    reading.updatedAt,
    24
  );

  const nowMs = Date.now();
  const chartData = useMemo(() => {
    const sourceHourly = reading.hourly.length ? reading.hourly : fallbackReading.hourly;
    if (range === "forecast") {
      const future = sourceHourly.filter(point => new Date(point.time).getTime() >= nowMs - 3_600_000);
      return (future.length ? future : sourceHourly).slice(0, 24);
    }
    const past = sourceHourly.filter(point => new Date(point.time).getTime() <= nowMs);
    const limit = range === "6h" ? 6 : range === "12h" ? 12 : 24;
    return (past.length ? past : sourceHourly).slice(-limit);
  }, [reading.hourly, fallbackReading.hourly, range, nowMs]);

  const chartStats = useMemo(() => summarizeHourly(chartData), [chartData]);

  const stationValues = useMemo(
    () =>
      Object.fromEntries(
        stations.map(station => [
          station.id,
          readings[station.id]?.source === "live" ? readings[station.id].aqi : undefined,
        ])
      ),
    [stations, readings]
  );

  const liveStations = useMemo(
    () => stations.filter(station => readings[station.id]?.source === "live"),
    [stations, readings]
  );

  const staleStations = useMemo(
    () => stations.filter(station => readings[station.id]?.source === "stale"),
    [stations, readings]
  );

  const alertStations = useMemo(
    () =>
      stations
        .filter(station => {
          const item = readings[station.id];
          return item?.source === "live" && item.aqi >= alertThreshold;
        })
        .sort((a, b) => (readings[b.id]?.aqi ?? 0) - (readings[a.id]?.aqi ?? 0)),
    [stations, readings, alertThreshold]
  );

  const notificationCandidates = useMemo(
    () =>
      Object.fromEntries(
        stations.map(station => [
          station.id,
          readings[station.id]?.source === "live" &&
            (readings[station.id]?.aqi ?? 0) >= alertThreshold,
        ])
      ),
    [stations, readings, alertThreshold]
  );

  useEffect(() => {
    const previous = previousAlertState.current;
    previousAlertState.current = notificationCandidates;
    if (
      !previous ||
      !notificationsEnabled ||
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    ) {
      return;
    }

    const newlyExceeded = stations.filter(
      station => notificationCandidates[station.id] && !previous[station.id]
    );
    if (!newlyExceeded.length) return;

    const names = newlyExceeded
      .slice(0, 4)
      .map(station => `${station.name} (AQI ${readings[station.id]?.aqi ?? "—"})`)
      .join(" · ");
    const notification = new Notification("AirWatch · AQI vượt ngưỡng", {
      body: `${names}${newlyExceeded.length > 4 ? ` · và ${newlyExceeded.length - 4} điểm khác` : ""}`,
      tag: `airwatch-aqi-${alertThreshold}`,
    });
    notification.onclick = () => {
      window.focus();
      document.getElementById("alerts")?.scrollIntoView({ behavior: "smooth" });
      notification.close();
    };
  }, [stations, readings, alertThreshold, notificationCandidates, notificationsEnabled]);

  const toggleNotifications = async () => {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      try {
        localStorage.setItem(NOTIFICATIONS_KEY, "false");
      } catch {}
      toast.info("Đã tắt thông báo AQI trên thiết bị này.");
      return;
    }
    if (typeof Notification === "undefined") {
      toast.error("Trình duyệt này không hỗ trợ thông báo.");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error(
          permission === "denied"
            ? "Quyền thông báo đang bị chặn trong cài đặt trình duyệt."
            : "Chưa bật quyền gửi thông báo."
        );
        return;
      }
      localStorage.setItem(NOTIFICATIONS_KEY, "true");
      setNotificationsEnabled(true);
      toast.success("Sẽ báo khi AQI vượt ngưỡng trong lúc AirWatch đang mở.");
    } catch {
      toast.error("Không thể bật thông báo trên thiết bị này.");
    }
  };

  const rankedStations = useMemo(
    () =>
      stations
        .filter(station => readings[station.id]?.source === "live")
        .sort((a, b) => (readings[b.id]?.aqi ?? -1) - (readings[a.id]?.aqi ?? -1)),
    [stations, readings]
  );

  const comparedStations = useMemo(
    () =>
      compareIds
        .filter((id): id is number => id !== null)
        .map(id => stations.find(s => s.id === id))
        .filter((s): s is Station => Boolean(s)),
    [compareIds, stations]
  );

  const comparisonRankings = useMemo(
    () =>
      comparedStations
        .map(station => ({ station, reading: readings[station.id] ?? buildSampleAir(station) }))
        .sort((a, b) => a.reading.aqi - b.reading.aqi),
    [comparedStations, readings]
  );

  const rangeLabel = ranges.find(item => item.id === range)?.label ?? "24 giờ qua";
  const pmTrend = chartData.length > 1 ? chartData.at(-1)!.pm25 - chartData[0].pm25 : 0;

  const exportExcel = async () => {
    try {
      const buffer = await createAirWatchWorkbook({
        stations,
        readings,
        selectedStation,
        selectedReading: reading,
        hourly: reading.hourly,
      });
      const blob = new Blob([new Uint8Array(buffer as ArrayBuffer)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `airwatch-${selectedStation.name.toLowerCase().replace(/\s+/g, "-")}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`Đã tạo workbook Excel cho ${stations.length} khu vực và dữ liệu theo giờ.`);
    } catch (error) {
      console.error("Excel export failed", error);
      toast.error("Không thể tạo tệp Excel. Hãy thử lại.");
    }
  };

  const viewContent: Record<DashboardView, { eyebrow: string; heading: string; accent: string; description: string }> = {
    overview: { eyebrow: "TỔNG QUAN", heading: "Không khí", accent: "quanh bạn.", description: "Theo dõi chất lượng không khí theo khu vực tại Việt Nam." },
    indices: { eyebrow: "CHỈ SỐ & SỨC KHỎE", heading: "Điều gì", accent: "đang có trong không khí?", description: "Xem nồng độ từng chất và mốc tham khảo sức khỏe." },
    chart: { eyebrow: "LỊCH SỬ & DỰ BÁO", heading: "Không khí", accent: "theo từng giờ.", description: "Chuỗi giờ gần nhất và dự báo cho khu vực đang chọn." },
    map: { eyebrow: "BẢN ĐỒ KHU VỰC", heading: "Đo ở đâu", accent: "trên bản đồ?", description: "Mở nền bản đồ thật và chọn từ 34 tỉnh, thành phố theo dõi." },
    compare: { eyebrow: "SO SÁNH KHU VỰC", heading: "Đối chiếu", accent: "các tỉnh thành.", description: "So sánh AQI và thành phần bụi, khí giữa các khu vực." },
    guide: { eyebrow: "CẨM NANG AIRWATCH", heading: "Hiểu đúng", accent: "chất lượng không khí.", description: "Giải thích AQI, bụi mịn, biểu đồ và cách đọc dữ liệu trên bản đồ." },
  };
  const pageContent = viewContent[activeView];

  const formattedDate = useMemo(
    () =>
      new Intl.DateTimeFormat("vi-VN", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Bangkok",
      })
        .format(new Date())
        .toUpperCase(),
    []
  );

  const syncSummary = lastSync
    ? `${liveStations.length}/${stations.length} mới${staleStations.length ? ` · ${staleStations.length} bản lưu` : ""} · ${new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Bangkok",
      }).format(lastSync)}`
    : "Đang đồng bộ…";

  return (
    <div className="aw-app-shell">
      <aside className="aw-sidebar">
        <a href="/" className="aw-logo">
          <BrandMark />
          <span>
            airwatch<small>URBAN AIR OBSERVATORY</small>
          </span>
        </a>

        <div className="aw-nav-label">KHÔNG GIAN</div>
        <button type="button" className={`aw-nav-item ${activeView === "overview" ? "selected" : ""}`} onClick={() => setActiveView("overview")}>
          <Activity size={17} /> Tổng quan
        </button>
        <button type="button" className={`aw-nav-item ${activeView === "indices" ? "selected" : ""}`} onClick={() => setActiveView("indices")}>
          <Sparkles size={17} /> Chỉ số & Khuyến nghị
        </button>
        <button type="button" className={`aw-nav-item ${activeView === "chart" ? "selected" : ""}`} onClick={() => setActiveView("chart")}>
          <CalendarDays size={17} /> Lịch sử & Dự báo
        </button>
        <button type="button" className={`aw-nav-item ${activeView === "map" ? "selected" : ""}`} onClick={() => setActiveView("map")}>
          <MapIcon size={17} /> Bản đồ
        </button>
        <button type="button" className={`aw-nav-item ${activeView === "compare" ? "selected" : ""}`} onClick={() => setActiveView("compare")}>
          <BarChart3 size={17} /> So sánh điểm đo
        </button>
        <button type="button" className={`aw-nav-item ${activeView === "guide" ? "selected" : ""}`} onClick={() => setActiveView("guide")}>
          <BookOpen size={17} /> Hướng dẫn đọc dữ liệu
        </button>

        <div className="aw-nav-label aw-nav-spaced">QUẢN LÝ</div>
        <Link className="aw-nav-item" href="/admin">
          <Settings2 size={17} /> Quản trị điểm đo <ArrowRight size={14} className="aw-nav-arrow" />
        </Link>

        <div className="aw-sidebar-bottom">
          <div className="aw-status-card">
            <div className="aw-status-icon">
              <Leaf size={16} />
            </div>
            <strong>Không khí là tài sản chung.</strong>
            <p>Hiểu dữ liệu hôm nay, chủ động cho ngày mai.</p>
            <a
              href="https://open-meteo.com/en/docs/air-quality-api"
              target="_blank"
              rel="noreferrer"
            >
              Về nguồn dữ liệu <ExternalLink size={12} />
            </a>
          </div>
          <div className="aw-side-foot">
            <span>
              AirWatch <span>·</span> v1.1
            </span>
            <button
              title="Thông tin về dữ liệu"
              onClick={() => document.getElementById("data-note")?.scrollIntoView({ behavior: "smooth" })}
            >
              <CircleHelp size={16} />
            </button>
          </div>
        </div>
      </aside>

      <main className="aw-main">
        <header className="aw-topbar">
          <Link className="aw-logo aw-mobile-brand" href="/" aria-label="AirWatch">
            <BrandMark />
            <span>airwatch<small>URBAN AIR OBSERVATORY</small></span>
          </Link>
          <div className="aw-breadcrumb">
            Bảng điều khiển <span>/</span> <strong>Chất lượng không khí</strong>
          </div>
          <div className="aw-top-actions">
            <div
              className={`aw-live-pill ${liveStations.length > 0 ? "is-live" : staleStations.length ? "is-stale" : "is-sample"}`}
              title="Trạng thái đồng bộ dữ liệu Open-Meteo"
            >
              <i /> <span>{syncSummary}</span>
            </div>
            <button
              className="aw-icon-button"
              title="Đi tới cảnh báo"
              onClick={() => {
                setActiveView("overview");
                window.setTimeout(() => document.getElementById("alerts")?.scrollIntoView({ behavior: "smooth" }), 0);
              }}
            >
              <Bell size={17} />
              {alertStations.length > 0 && <i />}
            </button>
            <Link className="aw-profile" href={auth.user ? "/admin" : "/auth"} title={auth.user ? "Mở tài khoản AirWatch" : "Đăng nhập tài khoản AirWatch"}>
              <span className="aw-avatar">
                <Shield size={13} />
              </span>
              <span>{auth.user?.name ?? "Đăng nhập"}</span>
              <ArrowUpRight size={13} />
            </Link>
            {auth.user && <button className="aw-icon-button aw-logout-button" title="Đăng xuất" onClick={() => void auth.logout().catch(error => toast.error(error.message))}><LogOut size={16} /></button>}
          </div>
        </header>

        {/* Mobile quick navigation bar */}
        <nav className="aw-mobile-nav" aria-label="Điều hướng nhanh">
          <button type="button" className={activeView === "overview" ? "active" : ""} onClick={() => setActiveView("overview")}>Tổng quan</button>
          <button type="button" className={activeView === "indices" ? "active" : ""} onClick={() => setActiveView("indices")}>Chỉ số</button>
          <button type="button" className={activeView === "chart" ? "active" : ""} onClick={() => setActiveView("chart")}>Biểu đồ</button>
          <button type="button" className={activeView === "map" ? "active" : ""} onClick={() => setActiveView("map")}>Bản đồ</button>
          <button type="button" className={activeView === "compare" ? "active" : ""} onClick={() => setActiveView("compare")}>So sánh</button>
          <button type="button" className={activeView === "guide" ? "active" : ""} onClick={() => setActiveView("guide")}>Hướng dẫn</button>
          <Link href="/admin">Quản trị</Link>
        </nav>

        <div className="aw-content" id="top-overview">
          <section className="aw-page-intro">
            <div>
              <div className="aw-eyebrow">
                <span>{pageContent.eyebrow} · {formattedDate}</span>
                <span className="aw-eyebrow-line" />
              </div>
              <h1>{pageContent.heading} <em>{pageContent.accent}</em></h1>
              <p>{pageContent.description}</p>
            </div>
            <div className="aw-intro-actions">
              <button
                className="aw-action-btn"
                onClick={locateNearest}
                disabled={locating}
                title="Tìm điểm đo gần vị trí hiện tại của bạn"
              >
                <LocateFixed size={15} className={locating ? "aw-spin" : ""} />
                <span>{locating ? "Đang định vị…" : "Gần tôi nhất"}</span>
              </button>
              <button
                className="aw-refresh"
                onClick={() => void refresh(true)}
                disabled={refreshing}
              >
                <RefreshCw size={15} className={refreshing ? "aw-spin" : ""} />
                <span>{refreshing ? "Đang cập nhật" : "Cập nhật"}</span>
              </button>
            </div>
          </section>

          {activeView === "overview" && <section className="aw-overview-grid">
            <article className={`aw-card aw-aqi-card ${status.color}`}>
              <div className="aw-card-top">
                <span className="aw-kicker">CHỈ SỐ CHẤT LƯỢNG KHÔNG KHÍ</span>
                <div className="aw-card-badges">
                  <button
                    className={`aw-pin-btn ${favoriteId === selectedStation.id ? "pinned" : ""}`}
                    onClick={() => toggleFavorite(selectedStation.id)}
                    title={
                      favoriteId === selectedStation.id
                        ? "Điểm đo mặc định của bạn"
                        : "Ghim làm điểm đo mặc định"
                    }
                  >
                    <Star
                      size={12}
                      fill={favoriteId === selectedStation.id ? "currentColor" : "none"}
                    />
                    {favoriteId === selectedStation.id ? "Đã ghim" : "Ghim"}
                  </button>
                  <span className="aw-location-tag">
                    <MapPin size={12} />
                    {selectedStation.name === selectedStation.city ? "TỈNH / THÀNH PHỐ" : selectedStation.city}
                    {nearestInfo?.stationId === selectedStation.id && (
                      <em className="aw-dist-badge">~{nearestInfo.distanceKm} km</em>
                    )}
                  </span>
                </div>
              </div>
              <div className="aw-aqi-layout">
                <AqiGauge value={reading.aqi} status={status} />
                <div className="aw-aqi-info">
                  <div className={`aw-status-pill ${status.color}`}>
                    <i />
                    {status.label} ({status.range})
                  </div>
                  <h2>{selectedStation.name}</h2>
                  <p>{status.advice}</p>
                  <span className="aw-updated">
                    <RefreshCw size={12} /> Cập nhật lúc {formatUpdated(reading.updatedAt)}
                  </span>
                </div>
              </div>
              <div className="aw-card-footer">
                <span>
                  <Wind size={14} /> AQI US · thang 0–500
                </span>
                <span className={`aw-source ${reading.source}`}>
                  <i />
                  {reading.source === "live"
                    ? "Open-Meteo · CAMS ENSEMBLE"
                    : reading.source === "stale"
                      ? "Bản lưu mô hình"
                      : "Dữ liệu minh họa"}
                </span>
              </div>
            </article>

            <article className="aw-card aw-pm-card">
              <div className="aw-card-top">
                <span className="aw-kicker">HẠT BỤI MỊN</span>
                <span className="aw-small-badge">PM2.5</span>
              </div>
              <div className="aw-pm-heading">
                <strong>{reading.pm25.toFixed(1)}</strong>
                <span>µg/m³</span>
              </div>
              <p className="aw-pm-note">
                {pm25Average24h === null
                  ? "Chưa đủ chuỗi giờ để tính trung bình PM2.5 trong 24 giờ."
                  : `Trung bình 24 giờ: ${pm25Average24h.toFixed(1)} µg/m³ · mốc hướng dẫn WHO 24 giờ: 15 µg/m³.`}
              </p>
              <div className="aw-pm-scale">
                <div className="aw-scale-bar">
                  <i
                    style={{
                      left: `${Math.min(96, Math.max(3, ((pm25Average24h ?? 0) / 45) * 100))}%`,
                    }}
                  />
                </div>
                <div className="aw-scale-labels">
                  <span>0</span>
                  <span>WHO 15</span>
                  <span>45+ µg/m³</span>
                </div>
              </div>
              <div className="aw-card-footer">
                <span>
                  <Activity size={14} /> Biến động {rangeLabel}
                </span>
                <span className="aw-trend">
                  <span className={pmTrend <= 0 ? "down" : "up"}>
                    {pmTrend <= 0 ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}
                    {Math.abs(pmTrend).toFixed(1)} µg/m³
                  </span>
                  {range === "forecast" ? "dự kiến" : "so với đầu kỳ"}
                </span>
              </div>
            </article>
          </section>}

          {activeView === "overview" && <section id="alerts" className={`aw-alert-banner ${alertStations.length ? "alert-on" : ""}`}>
            <div className="aw-alert-symbol">
              <Bell size={17} />
            </div>
            <div className="aw-alert-copy">
              <strong>
                {!liveStations.length
                  ? "Chưa có dữ liệu mới để kiểm tra ngưỡng cảnh báo"
                  : alertStations.length
                    ? `Chú ý: ${alertStations.length} điểm có dữ liệu mới vượt AQI ${alertThreshold}`
                    : `${liveStations.length} điểm có dữ liệu mới đều dưới ngưỡng AQI ${alertThreshold}`}
              </strong>
              <span>
                {alertStations.length
                  ? alertStations
                      .slice(0, 4)
                      .map(item => `${item.name} (AQI ${readings[item.id]?.aqi ?? "—"})`)
                      .join(" · ")
                  : !liveStations.length
                    ? "Bản lưu và dữ liệu minh họa không được dùng để tạo cảnh báo."
                    : `Đang so sánh ${liveStations.length}/${stations.length} điểm có dữ liệu mới; bạn có thể đổi ngưỡng bên cạnh.`}
              </span>
            </div>
            <div className="aw-alert-controls">
              <label className="aw-threshold-select" aria-label="Ngưỡng cảnh báo AQI">
                <span>Ngưỡng:</span>
                <select
                  value={alertThreshold}
                  onChange={e => handleThresholdChange(Number(e.target.value))}
                >
                  {THRESHOLD_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className={`aw-alert-notification ${notificationsEnabled ? "enabled" : ""}`}
                onClick={() => void toggleNotifications()}
                aria-pressed={notificationsEnabled}
                title="Thông báo trên thiết bị khi AirWatch đang mở"
              >
                <BellRing size={14} />
                {notificationsEnabled ? "Đang báo" : "Bật thông báo"}
              </button>
              <button type="button" className="aw-alert-map-link" onClick={() => setActiveView("map")}>
                {alertStations.length ? "Xem bản đồ" : "Ngưỡng AQI"} <ArrowRight size={14} />
              </button>
            </div>
          </section>}

          {/* Multi-pollutant breakdown & health guidance */}
          {activeView === "indices" && <section id="pollutants-section" className="aw-insights-grid">
            <article className="aw-card aw-pollutants-card">
              <div className="aw-section-head aw-compact-head">
                <div>
                  <span className="aw-kicker">THÀNH PHẦN KHÍ QUYỂN CHI TIẾT</span>
                  <h2>Chỉ số các chất ô nhiễm khác</h2>
                  <p className="aw-panel-note">
                    Số lớn là giá trị giờ gần nhất. Thanh dùng trung bình trượt 24 giờ; O₃ cần
                    thống kê mùa cao điểm nên không so bằng một cửa sổ ngắn.
                  </p>
                </div>
                {typeof reading.pollutants.uvIndex === "number" && (
                  <span className="aw-uv-pill">
                    <Sun size={13} /> UV {reading.pollutants.uvIndex.toFixed(1)}
                  </span>
                )}
              </div>
              <div className="aw-pollutant-grid">
                {POLLUTANT_META.map(meta => {
                  const val = reading.pollutants[meta.key];
                  const periodAverage =
                    meta.periodHours === null
                      ? null
                      : averageHourlyPollutant(
                          reading.hourly,
                          meta.key,
                          reading.updatedAt,
                          meta.periodHours
                        );
                  const ratio =
                    periodAverage === null
                      ? 0
                      : Math.min(100, Math.round((periodAverage / meta.guideline) * 100));
                  const elevated = periodAverage !== null && periodAverage > meta.guideline;
                  return (
                    <div className="aw-pollutant-item" key={meta.key} title={meta.description}>
                      <div className="aw-pollutant-top">
                        <strong>{meta.label}</strong>
                        <span className={elevated ? "is-high" : ""}>
                          {typeof val === "number" ? val.toFixed(1) : "—"} <small>{meta.unit}</small>
                        </span>
                      </div>
                      <div className={`aw-pollutant-bar ${periodAverage === null ? "no-period" : ""}`}>
                        <div
                          className={elevated ? "high" : "ok"}
                          style={{ width: `${Math.max(4, ratio)}%` }}
                        />
                      </div>
                      <div className="aw-pollutant-sub">
                        <span>
                          {meta.periodHours === null
                            ? "WHO cần thống kê mùa cao điểm"
                            : `TB ${meta.periodLabel}: ${periodAverage === null ? "chưa đủ dữ liệu" : `${periodAverage.toFixed(1)} ${meta.unit}`}`}
                        </span>
                        <span>
                          Mốc WHO {meta.guideline} · {meta.periodLabel}
                          {meta.key === "o3" ? " (đỉnh mùa)" : ""}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>

            <article className="aw-card aw-health-card">
              <div className="aw-section-head aw-compact-head">
                <div>
                  <span className="aw-kicker">KHUYẾN NGHỊ SỨC KHỎE</span>
                  <h2>Hành động phù hợp</h2>
                </div>
                <HeartPulse size={18} className="aw-health-icon" />
              </div>
              <ul className="aw-advice-list">
                <li>
                  <span className="aw-advice-tag">Ngoài trời</span>
                  <p>{status.outdoorAdvice}</p>
                </li>
                <li>
                  <span className="aw-advice-tag">Khi có PM2.5</span>
                  <p>{status.maskAdvice}</p>
                </li>
                <li>
                  <span className="aw-advice-tag">Trong nhà</span>
                  <p>{status.windowAdvice}</p>
                </li>
              </ul>
              <p className="aw-health-note">
                Hướng dẫn tổng quát theo AQI US; AQI không đồng nhất giữa các quốc gia và không thay
                khuyến cáo y tế tại địa phương.
              </p>
            </article>
          </section>}

          {activeView === "chart" && <section id="trend-section" className="aw-card aw-chart-card">
            <div className="aw-section-head">
              <div>
                <span className="aw-kicker">DIỄN BIẾN & DỰ BÁO THEO GIỜ</span>
                <h2>Diễn biến không khí theo giờ</h2>
                <p>
                  {chartMode === "aqi"
                    ? "AQI US và PM2.5"
                    : "So sánh nồng độ PM2.5, PM10, NO₂ và O₃"}{" "}
                  · {selectedStation.name}
                </p>
              </div>
              <div className="aw-chart-controls">
                <div className="aw-chart-toolbar">
                  <div className="aw-mode-picker">
                    <button
                      className={chartMode === "aqi" ? "active" : ""}
                      onClick={() => setChartMode("aqi")}
                    >
                      AQI & PM2.5
                    </button>
                    <button
                      className={chartMode === "pollutants" ? "active" : ""}
                      onClick={() => setChartMode("pollutants")}
                    >
                      Đa chất
                    </button>
                  </div>
                  <button
                    className="aw-export-btn"
                    onClick={() => void exportExcel()}
                    title="Tải sổ Excel gồm tổng quan khu vực và dữ liệu theo giờ"
                  >
                    <Download size={13} /> Tải Excel
                  </button>
                </div>

                <div className="aw-chart-row-controls">
                  <div className="aw-series-legend">
                    {chartMode === "aqi" ? (
                      <>
                        <span>
                          <i className="aqi-dot" /> AQI
                        </span>
                        <span>
                          <i className="pm-dot" /> PM2.5
                        </span>
                      </>
                    ) : (
                      <>
                        <span>
                          <i className="aqi-dot" /> PM2.5
                        </span>
                        <span>
                          <i className="pm-dot" /> PM10
                        </span>
                        <span>
                          <i className="no2-dot" /> NO₂
                        </span>
                        <span>
                          <i className="o3-dot" /> O₃
                        </span>
                      </>
                    )}
                  </div>
                  <div className="aw-range-picker">
                    {ranges.map(item => (
                      <button
                        key={item.id}
                        className={range === item.id ? "active" : ""}
                        onClick={() => setRange(item.id)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="aw-chart-summary-strip">
              <div>
                <span>AQI thấp nhất</span>
                <strong>{chartStats.minAqi}</strong>
              </div>
              <div>
                <span>AQI trung bình</span>
                <strong>{chartStats.avgAqi}</strong>
              </div>
              <div>
                <span>AQI đỉnh</span>
                <strong>{chartStats.maxAqi}</strong>
              </div>
              <div>
                <span>PM2.5 TB / Đỉnh</span>
                <strong>
                  {chartStats.avgPm25} / {chartStats.maxPm25} µg/m³
                </strong>
              </div>
            </div>

            <Suspense fallback={<div className="aw-chart-wrap aw-chart-loading">Đang tải biểu đồ…</div>}>
              <AirChart
                data={chartData}
                mode={chartMode}
                alertThreshold={alertThreshold}
              />
            </Suspense>

            <div className="aw-chart-foot">
              <span>
                <Database size={13} />{" "}
                {reading.source === "live"
                  ? "Mô hình: CAMS ENSEMBLE qua Open-Meteo"
                  : reading.source === "stale"
                    ? "Đang dùng bản lưu gần nhất từ mô hình"
                    : "Đang hiển thị bộ dữ liệu minh họa"}
              </span>
              <span>Giờ địa phương · Asia/Bangkok (UTC+7)</span>
            </div>
          </section>}

          {activeView === "map" && <section id="map-section" className="aw-map-section">
            <Suspense fallback={<div className="aw-leaflet-map aw-chart-loading">Đang tải bản đồ khu vực…</div>}>
            <StationMap
              stations={stations}
              readings={stationValues}
              selectedId={activeId}
              onSelect={setSelectedId}
            />
            </Suspense>
            <aside className="aw-side-stat">
              <div className="aw-side-stat-head">
                <span className="aw-kicker">TOÀN CẢNH KHU VỰC</span>
                <Compass size={18} />
              </div>
              <h3>
                {stations.length}
                <small> điểm</small>
              </h3>
              <p>đang được theo dõi tại {cityCounts.length} tỉnh/thành</p>
              <div className="aw-city-list">
                {cityCounts.map(([city, count], index) => (
                  <div className="aw-city-line" key={city}>
                    <span className={`aw-city-dot ${index % 2 ? "hcm" : "hanoi"}`} />
                    <span>{city}</span>
                    <strong>{count}</strong>
                  </div>
                ))}
              </div>
              <div className="aw-stat-divider" />
              <div className="aw-most-polluted">
                <span className="aw-kicker">AQI CAO NHẤT HIỆN TẠI</span>
                {rankedStations.length > 0 ? (
                  rankedStations.slice(0, 3).map(station => (
                    <button key={station.id} onClick={() => setSelectedId(station.id)}>
                      <span>{station.name}</span>
                      <b>{readings[station.id]?.aqi ?? "—"}</b>
                    </button>
                  ))
                ) : (
                  <span className="aw-live-empty">
                    {staleStations.length ? "Chưa có AQI mới; bản lưu không xếp hạng." : "Đang tải số liệu mô hình…"}
                  </span>
                )}
              </div>
              <div className="aw-side-data-note">
                <Cloud size={16} />
                <span>Kiểm tra dữ liệu mỗi 10 phút · mô hình cập nhật theo lịch nguồn</span>
              </div>
            </aside>
          </section>}

          {/* Station comparison & ranking */}
          {activeView === "compare" && <section id="compare-section" className="aw-card aw-compare-card">
            <div className="aw-section-head">
              <div>
                <span className="aw-kicker">SO SÁNH TRỰC TIẾP</span>
                <h2>Đối chiếu giữa các điểm đo</h2>
                <p>Đặt nhiều tỉnh/thành cạnh nhau để xem nơi nào có AQI cao hơn và mức chênh lệch hiện tại.</p>
              </div>
            </div>

            <div className="aw-compare-picker">
              <div className="aw-compare-picker-label">CHỌN ĐIỂM ĐO <span>·</span> TỐI ĐA 8 NƠI</div>
              <div className="aw-compare-selectors" aria-label="Chọn tối đa tám điểm đo">
                {Array.from({ length: 8 }, (_, slot) => {
                  const selectedId = compareIds[slot] ?? null;
                  return (
                    <label className="aw-compare-select" key={slot}>
                      <span>{`Điểm ${slot + 1}`}</span>
                      <select
                        value={selectedId ?? ""}
                        aria-label={`Chọn điểm đo ${slot + 1} để so sánh`}
                        onChange={event => updateCompareSlot(slot, event.target.value)}
                      >
                        <option value="">{slot === 0 ? "Chọn điểm đo" : "Thêm điểm đo"}</option>
                        {stations.filter(station => !compareIds.includes(station.id) || station.id === selectedId).map(station => (
                          <option key={station.id} value={station.id}>{stationDisplayLabel(station)}</option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              </div>
            </div>

            {comparisonRankings.length > 0 && <div className="aw-compare-insights">
              <article className="aw-compare-insight best">
                <span>KHÔNG KHÍ DỄ CHỊU HƠN</span>
                <strong>{comparisonRankings[0].station.name}</strong>
                <small>AQI {comparisonRankings[0].reading.aqi} · {aqiLabel(comparisonRankings[0].reading.aqi).shortLabel}</small>
              </article>
              <article className="aw-compare-insight watch">
                <span>{comparisonRankings.length > 1 ? "CẦN THEO DÕI HƠN" : "THÊM KHU VỰC KHÁC"}</span>
                <strong>{comparisonRankings.length > 1 ? comparisonRankings[comparisonRankings.length - 1].station.name : "Chọn thêm một điểm đo"}</strong>
                <small>{comparisonRankings.length > 1 ? `AQI ${comparisonRankings[comparisonRankings.length - 1].reading.aqi} · ${aqiLabel(comparisonRankings[comparisonRankings.length - 1].reading.aqi).shortLabel}` : "Dùng ô chọn để xem khu vực nào cần chú ý hơn."}</small>
              </article>
              <article className="aw-compare-insight spread">
                <span>KHOẢNG CHÊNH AQI</span>
                <strong>{comparisonRankings.length > 1 ? comparisonRankings.at(-1)!.reading.aqi - comparisonRankings[0].reading.aqi : "—"}</strong>
                <small>{comparisonRankings.length > 1 ? "điểm giữa khu vực cao và thấp" : "thêm một điểm đo để đối chiếu"}</small>
              </article>
            </div>}

            <div className="aw-compare-table-wrap">
              {comparedStations.length > 0 ? <table className="aw-compare-table">
                <thead>
                  <tr>
                    <th>Điểm đo</th>
                    <th>US AQI</th>
                    <th>Đánh giá</th>
                    <th>PM2.5</th>
                    <th>PM10</th>
                    <th>NO₂</th>
                    <th>O₃</th>
                    <th>Nguồn</th>
                  </tr>
                </thead>
                <tbody>
                  {comparedStations.map(station => {
                    const item = readings[station.id] ?? buildSampleAir(station);
                    const itemStatus = aqiLabel(item.aqi);
                    return (
                      <tr
                        key={station.id}
                        className={station.id === activeId ? "is-active-row" : ""}
                        onClick={() => setSelectedId(station.id)}
                      >
                        <td>
                          <strong>{station.name}</strong>
                        </td>
                        <td>
                          <span
                            className="aw-table-aqi"
                            style={{ color: aqiColorHex(item.aqi) }}
                          >
                            {item.aqi}
                          </span>
                        </td>
                        <td>
                          <span className={`aw-status-pill ${itemStatus.color}`}>
                            <i />
                            {itemStatus.shortLabel}
                          </span>
                        </td>
                        <td>{item.pm25.toFixed(1)} µg/m³</td>
                        <td>{item.pollutants.pm10 ?? "—"} µg/m³</td>
                        <td>{item.pollutants.no2 ?? "—"} µg/m³</td>
                        <td>{item.pollutants.o3 ?? "—"} µg/m³</td>
                        <td>
                          {item.source === "live"
                            ? "Mô hình"
                            : item.source === "stale"
                              ? "Bản lưu"
                              : "Minh họa"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table> : <div className="aw-compare-empty">Chọn một điểm đo ở phía trên để bắt đầu so sánh.</div>}
            </div>
          </section>}

          {activeView === "guide" && <section className="aw-guide-page" aria-label="Hướng dẫn về chỉ số chất lượng không khí">
            <header className="aw-guide-lead">
              <span className="aw-guide-lead-icon"><BookOpen size={23} /></span>
              <div>
                <span className="aw-kicker">CẨM NANG AIRWATCH</span>
                <h2>Đọc con số, hiểu bầu trời</h2>
                <p>Các ghi chú ngắn để bạn biết chỉ số đang nói gì, dữ liệu đến từ đâu và nên so sánh thế nào.</p>
              </div>
            </header>

            <div className="aw-guide-grid">
              <article className="aw-guide-card aw-guide-aqi">
                <span className="aw-guide-index">01 · CHỈ SỐ</span>
                <h3>AQI là gì?</h3>
                <p>AQI là thang chỉ số giúp biến thông tin về chất lượng không khí thành một con số dễ đọc. <strong className="aw-guide-key">Số càng cao thì mối quan tâm về sức khỏe càng lớn.</strong> AirWatch lấy chỉ số <strong className="aw-guide-key">US AQI</strong> từ nguồn dữ liệu; đây không phải thang AQI quốc gia Việt Nam và cũng không phải nồng độ bụi tính bằng µg/m³.</p>
                <p>Cùng một mức AQI có thể xuất phát từ các chất ô nhiễm khác nhau. Vì vậy, khi muốn biết bụi mịn đang ở mức nào, hãy xem thêm ô <strong className="aw-guide-key">PM2.5</strong>; khi so sánh, nên đối chiếu cùng tỉnh/thành và cùng khoảng thời gian thay vì chỉ nhìn màu.</p>
                <div className="aw-guide-levels">
                  {AQI_GUIDE_LEVELS.map(level => <div className="aw-guide-level" key={level.range} style={{ borderLeft: `3px solid ${level.color}` }}>
                    <strong>{level.range}</strong><span>{level.label}</span><small>{level.detail}</small>
                  </div>)}
                </div>
                <p className="aw-guide-footnote">Các dải trên theo thang US AQI. Màu giúp nhận ra nhanh mức độ; phần tên mức và dữ liệu của từng chất giúp bạn hiểu rõ hơn điều gì đang thay đổi.</p>
              </article>

              <article className="aw-guide-card">
                <span className="aw-guide-index">02 · CHẤT Ô NHIỄM</span>
                <h3>PM2.5 khác AQI thế nào?</h3>
                <p><strong className="aw-guide-key">PM2.5 là bụi có kích thước không quá 2,5 micromet, không phải số AQI.</strong> Hạt đủ nhỏ để đi sâu vào hệ hô hấp. Trên dashboard, PM được ghi bằng µg/m³, tức khối lượng hạt trong một thể tích không khí.</p>
                <div className="aw-guide-pollutants">
                  <div><strong>PM2.5</strong><span>Bụi mịn rất nhỏ. Nồng độ có thể biến động theo giao thông, đốt nhiên liệu, khói và điều kiện thời tiết.</span></div>
                  <div><strong>PM10</strong><span>Nhóm hạt lớn hơn PM2.5; bụi đất, bụi đường và một số loại phấn hoa có thể góp phần vào lượng hạt này.</span></div>
                  <div><strong>O₃</strong><span>Ozone ở tầng không khí gần mặt đất là chất ô nhiễm khác với lớp ozone bảo vệ ở tầng cao. Nó có thể hình thành khi các khí tiền chất phản ứng dưới ánh nắng.</span></div>
                  <div><strong>NO₂ · SO₂ · CO</strong><span>Các khí có nguồn và hành vi khác nhau. Xem từng giá trị riêng để nhận biết thay đổi; dấu gạch ngang có nghĩa là nguồn chưa trả số liệu, không phải nồng độ bằng 0.</span></div>
                </div>
                <p className="aw-guide-footnote">WHO đưa ra hướng dẫn <strong className="aw-guide-key">PM2.5 trung bình 24 giờ là 15 µg/m³.</strong> Đây là mốc tham khảo cho nồng độ trung bình trong 24 giờ; không thể đổi trực tiếp thành AQI và cũng không nên so với một thời điểm đơn lẻ như thể chúng cùng loại số liệu.</p>
              </article>

              <article className="aw-guide-card">
                <span className="aw-guide-index">03 · BẢN ĐỒ</span>
                <h3>Một điểm trên bản đồ có phải trạm đo?</h3>
                <p><strong className="aw-guide-key">Không nhất thiết.</strong> Các chấm trên bản đồ là tọa độ tham chiếu của tỉnh/thành, dùng để hỏi nguồn dữ liệu về điều kiện không khí gần vị trí đó. Đây không phải danh sách các trạm cảm biến vật lý, và một chấm không thể mô tả mọi con phố trong cả tỉnh.</p>
                <p>Dữ liệu mô hình được tính trên một ô lưới khu vực, khoảng 11 km theo mô tả của nguồn. Vì vậy, <strong className="aw-guide-key">số tại tọa độ tham chiếu có thể khác số đo của cảm biến địa phương</strong>, khu vực ven đường hoặc vị trí ngay cạnh bạn.</p>
                <div className="aw-guide-callout"><MapPin size={17} /><span>Chọn một tỉnh/thành trên danh sách hoặc bản đồ để xem AQI và các chất ô nhiễm gắn với tọa độ đó. Màu chấm là mức AQI, còn tên địa điểm cho biết vị trí đang được truy vấn.</span></div>
              </article>

              <article className="aw-guide-card">
                <span className="aw-guide-index">04 · BIỂU ĐỒ</span>
                <h3>Đọc lịch sử và dự báo</h3>
                <p>Biểu đồ chia dữ liệu theo từng giờ. Có thể chuyển giữa lịch sử và dự báo, chọn khoảng thời gian, rồi bật hoặc tắt từng đường để nhìn rõ AQI, bụi mịn và khí. <strong className="aw-guide-key">Thời gian hiển thị theo giờ Việt Nam (UTC+7).</strong></p>
                <p>Lịch sử giúp nhận ra xu hướng tăng giảm gần đây; dự báo cho biết kịch bản mô hình đang ước tính ở những giờ tới. <strong className="aw-guide-key">Dự báo là ước tính, không phải lời hứa về điều kiện thực tế.</strong> Một giờ thiếu dữ liệu cũng không có nghĩa là không khí sạch.</p>
                <div className="aw-guide-callout"><Activity size={17} /><span>Trước khi so sánh hai đường, hãy kiểm tra tên khu vực, chất ô nhiễm, đơn vị và mốc giờ. AQI dùng thang điểm; nồng độ PM và khí dùng µg/m³.</span></div>
              </article>

              <article className="aw-guide-card aw-guide-wide">
                <span className="aw-guide-index">05 · NGUỒN & ĐỘ TIN CẬY</span>
                <h3>Dữ liệu mới, bản lưu và dữ liệu minh họa</h3>
                <p>AirWatch hỏi Open-Meteo về dữ liệu khí quyển từ mô hình CAMS. Ứng dụng kiểm tra nguồn định kỳ, nhưng nguồn không nhất thiết tạo số liệu mới mỗi lần ứng dụng đồng bộ. Vì thế, dòng “mới nhất” cho biết thời điểm dữ liệu được cập nhật từ nguồn chứ không khẳng định đang có một cảm biến gửi số liên tục.</p>
                <p>Nếu kết nối gián đoạn, AirWatch có thể đánh dấu và dùng bản lưu trước đó để bạn vẫn xem được thông tin gần nhất đã nhận. Khi không có dữ liệu phù hợp, một số màn hình có thể dùng dữ liệu minh họa để trình bày cách hoạt động; <strong className="aw-guide-key">dữ liệu minh họa không phải phép đo thực tế.</strong></p>
                <div className="aw-guide-source-chips">
                  <span><i className="is-live" /><strong>Mô hình mới</strong> · dữ liệu vừa nhận theo thời điểm hiển thị</span>
                  <span><i className="is-stale" /><strong>Bản lưu</strong> · số đã nhận trước đó, có thể cũ hơn điều kiện hiện tại</span>
                  <span><i className="is-sample" /><strong>Minh họa</strong> · dữ liệu mẫu để xem giao diện, không phải phép đo</span>
                </div>
                <div className="aw-guide-links">
                  <a href="https://www.airnow.gov/aqi/aqi-basics/" target="_blank" rel="noreferrer">Cách đọc AQI · AirNow <ExternalLink size={13} /></a>
                  <a href="https://www.airnow.gov/sites/default/files/2020-05/aqi-technical-assistance-document-sept2018.pdf" target="_blank" rel="noreferrer">Màu và dải AQI · EPA <ExternalLink size={13} /></a>
                  <a href="https://www.who.int/publications/i/item/9789240034228/" target="_blank" rel="noreferrer">Hướng dẫn PM2.5 · WHO 2021 <ExternalLink size={13} /></a>
                  <a href="https://www.epa.gov/ground-level-ozone-pollution/ground-level-ozone-basics" target="_blank" rel="noreferrer">Ozone tầng mặt đất · EPA <ExternalLink size={13} /></a>
                  <a href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noreferrer">Nguồn dữ liệu · Open-Meteo <ExternalLink size={13} /></a>
                </div>
              </article>

              <article className="aw-guide-card">
                <span className="aw-guide-index">06 · SỨC KHỎE HẰNG NGÀY</span>
                <h3>Dùng chỉ số để lên kế hoạch ra ngoài</h3>
                <p><strong className="aw-guide-key">AQI giúp chọn thời gian và mức vận động, không chẩn đoán sức khỏe cá nhân.</strong> Khi chỉ số tăng, bạn có thể kiểm tra lại theo giờ và xem chất nào đang góp phần vào mức AQI trước khi quyết định chạy bộ, tập ngoài trời hay đưa trẻ đi chơi.</p>
                <p>Ở mức <strong className="aw-guide-key">101–150</strong>, hướng dẫn AirNow khuyên nhóm nhạy cảm giảm hoặc dời hoạt động gắng sức kéo dài. Từ <strong className="aw-guide-key">151–200</strong>, mọi người nên giảm hoạt động gắng sức ngoài trời; nhóm nhạy cảm cần thận trọng hơn. Nếu bạn có bệnh nền hoặc triệu chứng, hãy làm theo hướng dẫn của cơ sở y tế tại địa phương.</p>
                <div className="aw-guide-callout"><CircleHelp size={17} /><span>Đây là hướng dẫn đọc dữ liệu chung, không thay thế tư vấn y tế. Mức AQI trên ứng dụng cũng là ước tính mô hình, nên hãy kết hợp với cảnh báo chính thức nơi bạn sống.</span></div>
              </article>
            </div>
          </section>}

          <footer id="data-note" className="aw-footer">
            <div className="aw-footer-mark">
              <BrandMark />
              <strong>AirWatch</strong>
            </div>
            <p>
              Dữ liệu chất lượng không khí được cung cấp bởi{" "}
              <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
                Open-Meteo
              </a>
              {" / "}
              <a
                href="https://open-meteo.com/en/docs/air-quality-api"
                target="_blank"
                rel="noreferrer"
              >
                CAMS ENSEMBLE
              </a>
              . Đây là ước tính từ ô lưới mô hình khoảng 11 km theo tọa độ, không phải cảm biến tại
              chỗ; AQI hiển thị theo thang US. Bản lưu gần nhất được đánh dấu riêng, dữ liệu minh họa
              không phải phép đo. Mốc PM2.5 24 giờ tham khảo{" "}
              <a
                href="https://www.who.int/publications/i/item/9789240034228/"
                target="_blank"
                rel="noreferrer"
              >
                hướng dẫn WHO 2021
              </a>
              . Thời điểm và độ sẵn có phụ thuộc nguồn bên ngoài.
            </p>
            <span>
              Đồng hành cùng bầu trời trong lành hơn <Leaf size={13} />
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}
