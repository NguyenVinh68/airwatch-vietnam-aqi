import type { HourlyReading, Station, StationAir } from "./air-quality";

export async function createAirWatchWorkbook(input: {
  stations: Station[];
  readings: Record<number, StationAir>;
  selectedStation: Station;
  selectedReading: StationAir;
  hourly: HourlyReading[];
}): Promise<ArrayBuffer> {
  const response = await fetch("/api/export/excel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error("Excel export request failed");
  }

  return response.arrayBuffer();
}
