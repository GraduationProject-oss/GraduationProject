import { prisma } from "../../config/prisma.js";

/**
 * Policy values live in `system_settings` (erd.md, DEC-07, DEC-11) so the service area can grow
 * beyond Sohag without a code change. Missing keys fall back to the seed values.
 */
export interface DistributionSettings {
  serviceAreaCity: string;
  serviceAreaCenter: { latitude: number; longitude: number };
  serviceAreaRadiusMeters: number;
  distributionRadiusMeters: number;
  includeClosedPharmacies: boolean;
  allowedDurations: number[];
  timezone: string;
}

const defaults: DistributionSettings = {
  serviceAreaCity: "Sohag",
  serviceAreaCenter: { latitude: 26.5591, longitude: 31.6957 },
  serviceAreaRadiusMeters: 25_000,
  distributionRadiusMeters: 5_000,
  includeClosedPharmacies: false,
  allowedDurations: [30, 60, 120, 240, 1440],
  timezone: "Africa/Cairo",
};

function number(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return value !== undefined && value.trim() !== "" && Number.isFinite(parsed) ? parsed : fallback;
}

export async function distributionSettings(): Promise<DistributionSettings> {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: [
      "service_area.governorate", "service_area.center_lat", "service_area.center_lng", "service_area.radius_km",
      "distribution.radius_km", "distribution.include_closed_pharmacies", "response.allowed_minutes", "timezone",
    ] } },
  });
  const value = (key: string) => rows.find((row) => row.key === key)?.value;
  const durations = value("response.allowed_minutes")?.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  return {
    serviceAreaCity: value("service_area.governorate") ?? defaults.serviceAreaCity,
    serviceAreaCenter: {
      latitude: number(value("service_area.center_lat"), defaults.serviceAreaCenter.latitude),
      longitude: number(value("service_area.center_lng"), defaults.serviceAreaCenter.longitude),
    },
    serviceAreaRadiusMeters: number(value("service_area.radius_km"), defaults.serviceAreaRadiusMeters / 1000) * 1000,
    distributionRadiusMeters: number(value("distribution.radius_km"), defaults.distributionRadiusMeters / 1000) * 1000,
    includeClosedPharmacies: value("distribution.include_closed_pharmacies") === "true",
    allowedDurations: durations?.length ? durations : defaults.allowedDurations,
    timezone: value("timezone") ?? defaults.timezone,
  };
}
