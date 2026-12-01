/** Preset windows for connected-account analytics (fromDate / toDate as YYYY-MM-DD). */

export type ZernioAnalyticsRangePreset = "all" | "month" | "3m" | "6m" | "year";

export const ZERNIO_RANGE_PRESET_OPTIONS: { value: ZernioAnalyticsRangePreset; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "month", label: "Month" },
  { value: "3m", label: "3 months" },
  { value: "6m", label: "6 months" },
  { value: "year", label: "Year" },
];

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function getZernioAnalyticsDateRange(preset: ZernioAnalyticsRangePreset): {
  fromDate: string;
  toDate: string;
} {
  const to = new Date();
  const toDate = fmt(to);

  if (preset === "all") {
    return { fromDate: "2000-01-01", toDate };
  }

  const from = new Date(to);
  if (preset === "month") {
    from.setDate(from.getDate() - 30);
  } else if (preset === "3m") {
    from.setDate(from.getDate() - 90);
  } else if (preset === "6m") {
    from.setDate(from.getDate() - 180);
  } else {
    from.setDate(from.getDate() - 365);
  }

  return { fromDate: fmt(from), toDate };
}
