import type ExcelJS from "exceljs";
import { aqiLabel, parseBangkokTime, type HourlyReading, type Station, type StationAir } from "../client/src/lib/air-quality";

const palette = {
  navy: "173B63",
  blue: "2F73D9",
  aqua: "DFF7F4",
  pale: "F2F7FC",
  ink: "203247",
  muted: "61748A",
  white: "FFFFFF",
};

function paintTitle(sheet: ExcelJS.Worksheet, endColumn: number, title: string, subtitle: string) {
  const last = String.fromCharCode(64 + endColumn);
  sheet.mergeCells(`A1:${last}1`);
  const heading = sheet.getCell("A1");
  heading.value = title;
  heading.font = { name: "Manrope", size: 18, bold: true, color: { argb: palette.white } };
  heading.fill = { type: "pattern", pattern: "solid", fgColor: { argb: palette.navy } };
  heading.alignment = { vertical: "middle" };
  sheet.getRow(1).height = 36;
  sheet.mergeCells(`A2:${last}2`);
  const note = sheet.getCell("A2");
  note.value = subtitle;
  note.font = { name: "Manrope", size: 10, color: { argb: palette.muted }, italic: true };
  note.alignment = { vertical: "middle", wrapText: true };
  sheet.getRow(2).height = 28;
  sheet.views = [{ state: "normal", showGridLines: false }];
}

function styleHeader(row: ExcelJS.Row) {
  row.height = 28;
  row.eachCell(cell => {
    cell.font = { name: "Manrope", size: 10, bold: true, color: { argb: palette.white } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: palette.blue } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = { bottom: { style: "medium", color: { argb: palette.navy } } };
  });
}

function styleDataRows(sheet: ExcelJS.Worksheet, start: number, end: number) {
  for (let rowIndex = start; rowIndex <= end; rowIndex++) {
    const row = sheet.getRow(rowIndex);
    row.height = 24;
    row.eachCell(cell => {
      cell.font = { name: "Manrope", size: 10, color: { argb: palette.ink } };
      cell.alignment = { vertical: "middle", wrapText: false };
      if ((rowIndex - start) % 2 === 1) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: palette.pale } };
      }
      cell.border = { bottom: { style: "hair", color: { argb: "DDE7F0" } } };
    });
  }
}

const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Excel stores dates without a timezone and ExcelJS writes the UTC fields of a Date.
 * Shift the instant by UTC+7 so the cell shows Vietnam local time, matching the column header.
 */
export function toVietnamWallClock(time: string): Date {
  return new Date(parseBangkokTime(time).getTime() + VIETNAM_OFFSET_MS);
}

function dataSourceLabel(reading: StationAir | undefined) {
  if (reading?.source === "live") return "Open-Meteo · CAMS ENSEMBLE";
  if (reading?.source === "stale") return "Bản lưu mô hình";
  if (reading?.source === "sample") return "Dữ liệu minh họa";
  return "Chưa có dữ liệu";
}

export async function createAirWatchWorkbook(input: {
  stations: Station[];
  readings: Record<number, StationAir>;
  selectedStation: Station;
  selectedReading: StationAir;
  hourly: HourlyReading[];
}) {
  const { default: ExcelJSRuntime } = await import("exceljs");
  const workbook = new ExcelJSRuntime.Workbook();
  workbook.creator = "AirWatch";
  workbook.subject = "Chất lượng không khí tại Việt Nam";
  workbook.title = "AirWatch · Chất lượng không khí";
  workbook.created = new Date();
  workbook.modified = new Date();

  const overview = workbook.addWorksheet("Tổng quan", { views: [{ state: "frozen", ySplit: 6 }] });
  paintTitle(overview, 12, "AIRWATCH · BẢNG TỔNG QUAN", "Dữ liệu chất lượng không khí theo tỉnh/thành · AQI theo thang US · Các tọa độ là điểm tham chiếu cho ô lưới mô hình.");
  overview.mergeCells("A4:L4");
  overview.getCell("A4").value = `Tỉnh/thành đang xem: ${input.selectedStation.name}    |    AQI ${input.selectedReading.aqi}    |    PM2.5 ${input.selectedReading.pm25.toFixed(1)} µg/m³`;
  overview.getCell("A4").font = { name: "Manrope", size: 10, bold: true, color: { argb: palette.navy } };
  overview.getCell("A4").fill = { type: "pattern", pattern: "solid", fgColor: { argb: palette.aqua } };
  overview.getCell("A4").alignment = { vertical: "middle" };
  overview.getRow(4).height = 25;
  overview.getRow(5).height = 8;

  const overviewHeaders = ["Tỉnh/thành", "Vĩ độ", "Kinh độ", "US AQI", "Đánh giá", "PM2.5 µg/m³", "PM10 µg/m³", "NO₂ µg/m³", "O₃ µg/m³", "SO₂ µg/m³", "CO µg/m³", "Nguồn dữ liệu"];
  overview.addRow([]);
  const header = overview.addRow(overviewHeaders);
  styleHeader(header);
  overview.autoFilter = { from: { row: 6, column: 1 }, to: { row: 6 + input.stations.length, column: overviewHeaders.length } };
  overview.columns = [
    { width: 28 }, { width: 12 }, { width: 12 }, { width: 12 }, { width: 24 },
    { width: 15 }, { width: 15 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 13 }, { width: 29 },
  ];
  const rows = input.stations.map(station => {
    const reading = input.readings[station.id];
    const pollutants = reading?.pollutants;
    return [
      station.name,
      station.latitude,
      station.longitude,
      reading?.aqi ?? null,
      reading ? aqiLabel(reading.aqi).shortLabel : "Chưa có dữ liệu",
      reading?.pm25 ?? null,
      pollutants?.pm10 ?? null,
      pollutants?.no2 ?? null,
      pollutants?.o3 ?? null,
      pollutants?.so2 ?? null,
      pollutants?.co ?? null,
      dataSourceLabel(reading),
    ];
  });
  rows.forEach(values => overview.addRow(values));
  styleDataRows(overview, 7, 6 + rows.length);
  for (let rowIndex = 7; rowIndex <= 6 + rows.length; rowIndex++) {
    const row = overview.getRow(rowIndex);
    [2, 3, 6, 7, 8, 9, 10, 11].forEach(column => {
      row.getCell(column).numFmt = column < 4 ? "0.0000" : "0.0";
    });
    const aqiCell = row.getCell(4);
    const aqi = typeof aqiCell.value === "number" ? aqiCell.value : null;
    if (aqi !== null) {
      const tone = aqi <= 50 ? "E7F7EA" : aqi <= 100 ? "FFF3D8" : aqi <= 150 ? "FFE8D8" : "FDE5E8";
      aqiCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: tone } };
      aqiCell.font = { name: "IBM Plex Mono", size: 10, bold: true, color: { argb: palette.ink } };
    }
  }
  overview.views = [{ state: "frozen", ySplit: 6, xSplit: 1 }];

  const hourly = workbook.addWorksheet("Theo giờ", { views: [{ state: "frozen", ySplit: 5 }] });
  paintTitle(hourly, 9, `THEO GIỜ · ${input.selectedStation.name.toLocaleUpperCase("vi")}`, `${input.selectedStation.latitude.toFixed(4)}, ${input.selectedStation.longitude.toFixed(4)} · Nguồn: ${dataSourceLabel(input.selectedReading)}`);
  hourly.mergeCells("A4:I4");
  hourly.getCell("A4").value = "Chuỗi giờ ước tính từ mô hình; thời điểm mới và độ sẵn có phụ thuộc nguồn dữ liệu bên ngoài.";
  hourly.getCell("A4").font = { name: "Manrope", size: 9, color: { argb: palette.muted }, italic: true };
  hourly.getRow(4).height = 23;
  const hourlyHeaders = ["Thời điểm (giờ VN)", "US AQI", "PM2.5 µg/m³", "PM10 µg/m³", "NO₂ µg/m³", "O₃ µg/m³", "SO₂ µg/m³", "CO µg/m³", "UV"];
  const hourlyHeader = hourly.addRow(hourlyHeaders);
  styleHeader(hourlyHeader);
  hourly.columns = [{ width: 24 }, { width: 12 }, { width: 15 }, { width: 15 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 13 }, { width: 10 }];
  const hourRows = input.hourly.map(point => [
    toVietnamWallClock(point.time), point.aqi, point.pm25, point.pm10 ?? null, point.no2 ?? null,
    point.o3 ?? null, point.so2 ?? null, point.co ?? null, point.uvIndex ?? null,
  ]);
  hourRows.forEach(values => hourly.addRow(values));
  styleDataRows(hourly, 6, 5 + hourRows.length);
  for (let rowIndex = 6; rowIndex <= 5 + hourRows.length; rowIndex++) {
    hourly.getCell(rowIndex, 1).numFmt = "dd/mm/yyyy hh:mm";
    hourly.getRow(rowIndex).getCell(1).font = { name: "IBM Plex Mono", size: 9, color: { argb: palette.ink } };
    for (let column = 2; column <= 9; column++) hourly.getCell(rowIndex, column).numFmt = "0.0";
  }
  if (hourRows.length) {
    hourly.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + hourRows.length, column: hourlyHeaders.length } };
  }

  return workbook.xlsx.writeBuffer();
}
