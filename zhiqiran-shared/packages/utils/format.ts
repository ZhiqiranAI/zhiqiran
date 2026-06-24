const CHINA_TIME_OFFSET_MS = 8 * 60 * 60 * 1000;

function getChinaDateParts(input: string | number | Date) {
  const parsed = new Date(input);

  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  const chinaDate = new Date(parsed.getTime() + CHINA_TIME_OFFSET_MS);

  return {
    year: chinaDate.getUTCFullYear(),
    month: chinaDate.getUTCMonth() + 1,
    day: chinaDate.getUTCDate(),
    hour: chinaDate.getUTCHours(),
    minute: chinaDate.getUTCMinutes(),
    second: chinaDate.getUTCSeconds(),
  };
}

function pad2(value: number) {
  return value.toString().padStart(2, "0");
}

export function formatChinaDateTime(input: string | number | Date) {
  const parts = getChinaDateParts(input);
  if (!parts) return "-";
  return `${parts.year}/${pad2(parts.month)}/${pad2(parts.day)} ${pad2(parts.hour)}:${pad2(parts.minute)}`;
}

export function formatChinaDateTimeWithSeconds(input: string | number | Date) {
  const parts = getChinaDateParts(input);
  if (!parts) return "-";
  return `${parts.year}/${pad2(parts.month)}/${pad2(parts.day)} ${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}`;
}

export function formatChinaMonthDayTime(input: string | number | Date) {
  const parts = getChinaDateParts(input);
  if (!parts) return "-";
  return `${pad2(parts.month)}/${pad2(parts.day)} ${pad2(parts.hour)}:${pad2(parts.minute)}`;
}

export function formatChinaDate(input: string | number | Date) {
  const parts = getChinaDateParts(input);
  if (!parts) return "-";
  return `${parts.year}/${pad2(parts.month)}/${pad2(parts.day)}`;
}

export function formatInteger(value: number) {
  const sign = value < 0 ? "-" : "";
  const digits = Math.abs(Math.trunc(value)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}${digits}`;
}
