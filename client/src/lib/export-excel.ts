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
    // Surface the server's Vietnamese message (e.g. rate limit) instead of a generic failure.
    const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
    throw new Error(typeof body?.message === "string" ? body.message : "Không thể tạo tệp Excel. Hãy thử lại.");
  }

  return response.arrayBuffer();
}
