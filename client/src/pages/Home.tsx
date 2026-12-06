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
      </div