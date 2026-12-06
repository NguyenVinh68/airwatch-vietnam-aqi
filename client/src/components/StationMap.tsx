import L from "leaflet";
import { ArrowUpDown, LoaderCircle, MapPin, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { aqiColorHex, normalizeSearchText, stationDisplayLabel, type Station } from "@/lib/air-quality";

type Props = {
  stations: Station[];
  readings: Record<number, number | undefined>;
  selectedId: number;
  onSelect: (id: number) => void;
};

type SortOrder = "default" | "aqi-desc" | "aqi-asc";

export default function StationMap({ stations, readings, selectedId, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<number, L.CircleMarker>>(new Map());
  const initialSelectedId = useRef(selectedId);
  const [query, setQuery] = useState("");
  const [cityFilter, setCityFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("default");

  const cities = useMemo(
    () => Array.from(new Set(stations.map(station => station.city))).sort((a, b) => a.localeCompare(b, "vi")),
    [stations]
  );
  const visibleStations = useMemo(() => {
    const needle = normalizeSearchText(query);
    const filtered = stations.filter(station => {
      if (cityFilter !== "all" && station.city !== cityFilter) return false;
      return !needle || normalizeSearchText(station.name).includes(needle) || normalizeSearchText(station.city).includes(needle);
    });
    if (sortOrder === "aqi-desc") return [...filtered].sort((a, b) => (readings[b.id] ?? -1) - (readings[a.id] ?? -1));
    if (sortOrder === "aqi-asc") return [...filtered].sort((a, b) => (readings[a.id] ?? Number.MAX_SAFE_INTEGER) - (readings[b.id] ?? Number.MAX_SAFE_INTEGER));
    return filtered;
  }, [stations, query, cityFilter, sortOrder, readings]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
      preferCanvas: true,
      minZoom: 4,
      maxZoom: 20,
      zoomSnap: 0.25,
    }).setView([14.3, 109.5], 5.5);
    L.tileLayer("https://maps.opengis.vn/raster/main/{z}/{x}/{y}.png", {
      maxZoom: 20,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> (ODbL) · Nền thế giới: Protomaps · Hành chính: thanglequoc (MIT), HuyChuong (CC BY 4.0) · <a href="https://maps.opengis.vn/" target="_blank" rel="noreferrer">OpenGIS.VN</a>',
    }).addTo(map);
    mapRef.current = map;
    const timer = window.setTimeout(() => map.invalidateSize(), 80);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach(marker => marker.remove());
    markersRef.current.clear();
    for (const station of visibleStations) {
      const value = readings[station.id];
      const color = aqiColorHex(value);
      const selected = station.id === selectedId;
      const marker = L.circleMarker([station.latitude, station.longitude], {
        radius: selected ? 9 : 6,
        color: "#ffffff",
        weight: selected ? 3 : 2,
        fillColor: color,
        fillOpacity: 0.94,
      }).addTo(map);
      const popup = document.createElement("div");
      popup.className = "aw-map-popup";
      const title = document.createElement("strong");
      title.textContent = stationDisplayLabel(station);
      const valueLine = document.createElement("b");
      valueLine.textContent = typeof value === "number" ? `US AQI ${value}` : "Đang chờ dữ liệu AQI";
      popup.append(title, valueLine);
      marker.bindPopup(popup, { closeButton: true, autoPanPadding: [24, 24] });
      marker.bindTooltip(`${stationDisplayLabel(station)}${typeof value === "number" ? ` · AQI ${value}` : ""}`, { direction: "top" });
      marker.on("click", () => onSelect(station.id));
      markersRef.current.set(station.id, marker);
    }
  }, [visibleStations, readings, selectedId, onSelect]);

  useEffect(() => {
    const map = mapRef.current;
    const station = stations.find(item => item.id === selectedId);
    if (!map || !station) return;
    if (initialSelectedId.current !== selectedId) {
      initialSelectedId.current = selectedId;
      map.flyTo([station.latitude, station.longitude], Math.max(map.getZoom(), 8), { duration: 0.45 });
    }
    markersRef.current.get(selectedId)?.openPopup();
  }, [selectedId, stations]);

  const cycleSort = useCallback(() => {
    setSortOrder(current => (current === "default" ? "aqi-desc" : current === "aqi-desc" ? "aqi-asc" : "default"));
  }, []);

  return (
    <article className="aw-card aw-map-card">
      <div className="aw-section-head aw-map-heading">
        <div>
          <span className="aw-kicker">BẢN ĐỒ ĐIỂM THEO DÕI</span>
          <h2>Khu vực trên bản đồ</h2>
          <p>Chọn một điểm để mở AQI và dữ liệu theo giờ.</p>
        </div>
      </div>

      <div ref={containerRef} className="aw-leaflet-map" role="region" aria-label="Bản đồ OpenGIS.VN với dữ liệu OpenStreetMap và các khu vực theo dõi" />

      <div className="aw-map-toolbar">
        <label className="aw-map-search">
          <Search size={15} />
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm khu vực hoặc tỉnh thành…" aria-label="Tìm khu vực" />
        </label>
        <select className="aw-map-city-filter" value={cityFilter} onChange={event => setCityFilter(event.target.value)} aria-label="Lọc theo tỉnh thành">
          <option value="all">Tất cả tỉnh/thành ({stations.length})</option>
          {cities.map(city => <option key={city} value={city}>{city}</option>)}
        </select>
        <button className="aw-map-sort-btn" onClick={cycleSort} title="Đổi thứ tự AQI">
          <ArrowUpDown size={14} />
          <span>{sortOrder === "aqi-desc" ? "AQI cao nhất" : sortOrder === "aqi-asc" ? "AQI thấp nhất" : "Mặc định"}</span>
        </button>
      </div>

      <div className="aw-map-list" aria-label="Danh sách khu vực">
        {visibleStations.map(station => {
          const value = readings[station.id];
          return (
            <button key={station.id} className={`aw-station-row ${station.id === selectedId ? "active" : ""}`} onClick={() => onSelect(station.id)}>
              <span className="aw-station-dot" style={{ background: aqiColorHex(value) }} />
              <span className="aw-station-copy"><strong>{stationDisplayLabel(station)}</strong></span>
              <span className="aw-station-aqi" style={{ color: aqiColorHex(value) }}>{typeof value === "number" ? value : "—"}</span>
            </button>
          );
        })}
        {visibleStations.length === 0 && <p className="aw-map-empty">Không tìm thấy khu vực phù hợp.</p>}
      </div>

      <div className="aw-map-disclaimer"><MapPin size={14} /> Tọa độ là điểm tham chiếu cho mô hình không khí, không phải vị trí cảm biến tại chỗ. Bản đồ OpenGIS.VN dùng dữ liệu OpenStreetMap và chỉ để tham khảo.</div>
    </article>
  );
}
