import type ExcelJS from "exceljs";
import { aqiLabel, parseBangkokTime, type HourlyReading, type Station, type StationAir } from "./air-quality";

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

  const overviewHeaders = ["Tỉnh/thành", "Vĩ độ", "Kinh độ"