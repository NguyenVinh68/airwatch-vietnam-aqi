import { useEffect, useRef, useState, type PointerEvent } from "react";
import { parseBangkokTime, type HourlyReading } from "@/lib/air-quality";

export type ChartMode = "aqi" | "pollutants";

type Props = {
  data: HourlyReading[];
  mode?: ChartMode;
  alertThreshold?: number;
  nowTimeIso?: string;
};

type Series = {
  key: Exclude<keyof HourlyReading, "time">;
  label: string;
  color: string;
};

const pollutantSeries: Series[] = [
  { key: "pm25", label: "PM2.5", color: "#2687d8" },
  { key: "pm10", label: "PM10", color: "#eab545" },
  { key: "no2", label: "NO₂", color: "#9a78d0" },
  { key: "o3", label: "O₃", color: "#2bad9a" },
];

function chartTick(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(parseBangkokTime(value));
}

function chartLabel(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(parseBangkokTime(value));
}

function buildPath(
  data: HourlyReading[],
  valueAt: (row: HourlyReading) => number | undefined,
  xAt: (index: number) => number,
  yAt: (value: number) => number
) {
  let path = "";
  let drawing = false;
  data.forEach((row, index) => {
    const value = valueAt(row);
    if (typeof value !== "number" || !Number.isFinite(value)) {
      drawing = false;
      return;
    }
    path += `${drawing ? "L" : "M"}${xAt(index).toFixed(1)},${yAt(value).toFixed(1)} `;
    drawing = true;
  });
  return path.trim();
}

export default function AirChart({
  data,
  mode = "aqi",
  alertThreshold = 101,
  nowTimeIso,
}: Props) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 800, height: 330 });
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;
    const measure = () => {
      const bounds = element.getBoundingClientRect();
      setSize(previous => {
        const width = Math.max(300, Math.round(bounds.width));
        const height = Math.max(260, Math.round(bounds.height));
        return previous.width === width && previous.height === height
          ? previous
          : { width, height };
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  if (!data.length) {
    return <div className="aw-chart-wrap aw-chart-loading">Chưa có dữ liệu chuỗi giờ cho khoảng thời gian này.</div>;
  }

  const isAqi = mode === "aqi";
  const left = isAqi ? 48 : 40;
  const right = isAqi ? 48 : 14;
  const top = 20;
  const bottom = size.height - 38;
  const plotWidth = Math.max(100, size.width - left - right);
  const plotHeight = Math.max(100, bottom - top);
  const xAt = (index: number) =>
    left + (data.length <= 1 ? plotWidth / 2 : (index / (data.length - 1)) * plotWidth);
  const maxAqi = Math.max(...data.map(row => row.aqi).filter(Number.isFinite), 50, alertThreshold);
  const aqiStep = 25;
  const aqiMax = Math.ceil(maxAqi / aqiStep) * aqiStep;
  const maxPm25 = Math.max(...data.map(row => row.pm25).filter(Number.isFinite), 5);
  const pm25Step = Math.max(5, Math.ceil(maxPm25 / 4 / 5) * 5);
  const pm25Max = Math.ceil(maxPm25 / pm25Step) * pm25Step;
  const sharedMax = Math.max(
    10,
    ...data.flatMap(row => pollutantSeries.map(series => row[series.key])).filter(
      (value): value is number => typeof value === "number" && Number.isFinite(value)
    )
  );
  const sharedStep = Math.max(5, Math.ceil(sharedMax / 4 / 5) * 5);
  const pollutantMax = Math.ceil(sharedMax / sharedStep) * sharedStep;
  const leftMax = isAqi ? aqiMax : pollutantMax;
  const yAt = (value: number, maximum: number) => bottom - (value / maximum) * plotHeight;
  const leftTicks = Array.from({ length: 5 }, (_, index) => (leftMax / 4) * index);
  const rightTicks = Array.from({ length: 5 }, (_, index) => (pm25Max / 4) * index);
  const tickIndexes = Array.from(
    new Set(Array.from({ length: Math.min(5, data.length) }, (_, index) =>
      Math.round((index / Math.max(1, Math.min(5, data.length) - 1)) * (data.length - 1))
    ))
  );
  const activeIndex = hoverIndex === null ? null : Math.max(0, Math.min(data.length - 1, hoverIndex));
  const activeRow = activeIndex === null ? null : data[activeIndex];
  const activeX = activeIndex === null ? 0 : xAt(activeIndex);
  const tooltipX = Math.min(size.width - 110, Math.max(110, activeX));

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const viewX = ((event.clientX - bounds.left) / Math.max(1, bounds.width)) * size.width;
    const ratio = Math.min(1, Math.max(0, (viewX - left) / plotWidth));
    setHoverIndex(Math.round(ratio * (data.length - 1)));
  };

  const aqiPath = buildPath(data, row => row.aqi, xAt, value => yAt(value, aqiMax));
  const aqiAreaPath = aqiPath
    ? `${aqiPath} L${xAt(data.length - 1).toFixed(1)},${bottom} L${xAt(0).toFixed(1)},${bottom} Z`
    : "";
  const pm25Path = buildPath(data, row => row.pm25, xAt, value => yAt(value, pm25Max));
  const currentX = nowTimeIso
    ? xAt(data.reduce((closestIndex, row, index) =>
        Math.abs(parseBangkokTime(row.time).getTime() - parseBangkokTime(nowTimeIso).getTime()) <
        Math.abs(parseBangkokTime(data[closestIndex].time).getTime() - parseBangkokTime(nowTimeIso).getTime())
          ? index
          : closestIndex, 0))
    : null;

  return (
    <div
      ref={wrapperRef}
      className="aw-chart-wrap aw-svg-chart"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setHoverIndex(null)}
    >
      <svg
        className="aw-chart-svg"
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={isAqi ? "Biểu đồ AQI và PM2.5 theo giờ" : "Biểu đồ các chất ô nhiễm theo giờ"}
      >
        <defs>
          <linearGradient id="airwatch-aqi-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2687d8" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#2687d8" stopOpacity="0.015" />
          </linearGradient>
        </defs>

        {leftTicks.map((tick, index) => {
          const y = yAt(tick, leftMax);
          return (
            <g key={`grid-${index}`}>
              <line x1={left} y1={y} x2={size.width - right} y2={y} stroke="#e6edf3" strokeDasharray="3 5" />
              <text x={left - 9} y={y + 3.5} textAnchor="end" className="aw-chart-axis-label">
                {Math.round(tick)}
              </text>
            </g>
          );
        })}

        {tickIndexes.map(index => (
          <text key={`time-${index}`} x={xAt(index)} y={size.height - 12} textAnchor="middle" className="aw-chart-axis-label">
            {chartTick(data[index].time)}
          </text>
        ))}

        <text x={left} y={12} className="aw-chart-axis-title">{isAqi ? "AQI US" : "µg/m³"}</text>
        {isAqi && <text x={size.width - right} y={12} textAnchor="end" className="aw-chart-axis-title">PM2.5 · µg/m³</text>}

        {isAqi && alertThreshold <= aqiMax && (
          <g>
            <line x1={left} y1={yAt(alertThreshold, aqiMax)} x2={size.width - right} y2={yAt(alertThreshold, aqiMax)} stroke="#e2a34d" strokeDasharray="5 5" strokeWidth="1.5" />
            <text x={size.width - right - 3} y={yAt(alertThreshold, aqiMax) - 6} textAnchor="end" className="aw-chart-threshold-label">Ngưỡng {alertThreshold}</text>
          </g>
        )}

        {currentX !== null && <line x1={currentX} y1={top} x2={currentX} y2={bottom} stroke="#8b9caf" strokeDasharray="3 5" />}

        {isAqi ? (
          <>
            {aqiAreaPath && <path d={aqiAreaPath} fill="url(#airwatch-aqi-fill)" stroke="none" />}
            {aqiPath && <path d={aqiPath} fill="none" stroke="#2687d8" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
            {pm25Path && <path d={pm25Path} fill="none" stroke="#e98254" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
            {rightTicks.map((tick, index) => (
              <text key={`pm-tick-${index}`} x={size.width - right + 8} y={yAt(tick, pm25Max) + 3.5} textAnchor="start" className="aw-chart-axis-label">
                {tick.toFixed(tick % 1 ? 1 : 0)}
              </text>
            ))}
            {activeIndex !== null && (
              <>
                <circle cx={activeX} cy={yAt(data[activeIndex].aqi, aqiMax)} r="5" fill="#2687d8" stroke="white" strokeWidth="2" />
                <circle cx={activeX} cy={yAt(data[activeIndex].pm25, pm25Max)} r="4.5" fill="#e98254" stroke="white" strokeWidth="2" />
              </>
            )}
          </>
        ) : (
          pollutantSeries.map(series => {
            const path = buildPath(data, row => row[series.key], xAt, value => yAt(value, pollutantMax));
            const value = activeIndex === null ? undefined : data[activeIndex][series.key];
            return (
              <g key={series.key}>
                {path && <path d={path} fill="none" stroke={series.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
                {activeIndex !== null && typeof value === "number" && (
                  <circle cx={activeX} cy={yAt(value, pollutantMax)} r="4.5" fill={series.color} stroke="white" strokeWidth="2" />
                )}
              </g>
            );
          })
        )}
      </svg>

      {activeRow && (
        <div className="aw-chart-tooltip" style={{ left: `${(tooltipX / size.width) * 100}%` }} aria-live="polite">
          <strong>{chartLabel(activeRow.time)}</strong>
          {isAqi ? (
            <>
              <span><i style={{ background: "#2687d8" }} /> AQI <b>{activeRow.aqi}</b></span>
              <span><i style={{ background: "#e98254" }} /> PM2.5 <b>{activeRow.pm25.toFixed(1)} µg/m³</b></span>
            </>
          ) : pollutantSeries.map(series => {
            const value = activeRow[series.key];
            return typeof value === "number" ? (
              <span key={series.key}><i style={{ background: series.color }} /> {series.label} <b>{value.toFixed(1)} µg/m³</b></span>
            ) : null;
          })}
        </div>
      )}
    </div>
  );
}
