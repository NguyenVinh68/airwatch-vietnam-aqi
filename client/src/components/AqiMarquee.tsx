import type { CSSProperties } from "react";
import { aqiColorHex, type StationAir, type Station } from "@/lib/air-quality";

/**
 * Infinite ticker of every area's AQI. Two identical groups sit side by side and the track
 * moves by exactly -50%, so the loop is seamless. Hover or keyboard focus pauses it.
 */
export function AqiMarquee({
  stations,
  readings,
  activeId,
  onSelect,
}: {
  stations: Station[];
  readings: Record<number, StationAir | undefined>;
  activeId: number;
  onSelect: (id: number) => void;
}) {
  const items = stations.filter(station => readings[station.id] && readings[station.id]!.source !== "sample");
  if (items.length < 4) return null;
  const group = (hidden: boolean) => (
    <ul className="aw-marquee-group" aria-hidden={hidden || undefined}>
      {items.map(station => {
        const aqi = readings[station.id]!.aqi;
        return (
          <li key={station.id}>
            <button
              type="button"
              tabIndex={hidden ? -1 : 0}
              className={station.id === activeId ? "is-active" : ""}
              onClick={() => onSelect(station.id)}
              style={{ "--aw-dot": aqiColorHex(aqi) } as CSSProperties}
            >
              <i aria-hidden="true" />
              {station.name}
              <strong>{aqi}</strong>
            </button>
          </li>
        );
      })}
    </ul>
  );
  return (
    <nav className="aw-marquee" aria-label="AQI các tỉnh, thành phố" style={{ "--aw-marquee-dur": `${items.length * 2.2}s` } as CSSProperties}>
      <div className="aw-marquee-track">
        {group(false)}
        {group(true)}
      </div>
    </nav>
  );
}
