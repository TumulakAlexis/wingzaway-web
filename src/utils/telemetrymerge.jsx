export function getUnitKey(unit) {
  return String(unit?.unit_code || unit?.id || "")
    .trim()
    .toLowerCase();
}

export function toFiniteNumber(val) {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

export function resolveUnitStatus(unit, latestTelemetry) {
  const rawPayload = String(latestTelemetry?.raw_payload || "").toUpperCase();
  if (rawPayload.includes("AC_NOT_PRESENT") || rawPayload.includes("AC_OFF")) {
    return "offline";
  }
  if (rawPayload.includes("AC_PRESENT")) {
    return "online";
  }

  const telemetryStatus = String(latestTelemetry?.unit_status || "")
    .trim()
    .toLowerCase();
  if (telemetryStatus) return telemetryStatus;

  const unitStatus = String(unit?.status || "")
    .trim()
    .toLowerCase();
  return unitStatus || "offline";
}

export function mergeUnitsWithTelemetry(unitsList, telemetryList) {
  const telemetryByUnit = new Map();
  const rows = Array.isArray(telemetryList) ? [...telemetryList].reverse() : [];

  for (const row of rows) {
    const key = String(row.unit_code || "")
      .trim()
      .toLowerCase();
    if (!key) continue;

    const existing = telemetryByUnit.get(key) || {
      voltage: null,
      current_amps: null,
      power_watts: null,
      raw_payload: null,
      recorded_at: null,
    };

    const parsedVoltage = toFiniteNumber(row.voltage);
    const parsedCurrent = toFiniteNumber(row.current_amps);
    const parsedPower = toFiniteNumber(row.power_watts);

    const voltage = parsedVoltage !== null ? parsedVoltage : existing.voltage;
    const current_amps =
      parsedCurrent !== null ? parsedCurrent : existing.current_amps;

    let power_watts = existing.power_watts;
    if (parsedPower !== null) {
      power_watts = parsedPower;
    } else if (voltage !== null && current_amps !== null) {
      power_watts = Number((voltage * current_amps).toFixed(2));
    }

    telemetryByUnit.set(key, {
      ...existing,
      ...row,
      voltage,
      current_amps,
      power_watts,
      raw_payload: row.raw_payload ?? existing.raw_payload,
      recorded_at: row.recorded_at ?? existing.recorded_at,
    });
  }

  return (Array.isArray(unitsList) ? unitsList : []).map((unit) => {
    const key = String(unit.unit_code || "")
      .trim()
      .toLowerCase();
    const latest = telemetryByUnit.get(key);

    const voltage =
      toFiniteNumber(latest?.voltage) ?? toFiniteNumber(unit.voltage) ?? null;
    const current_amps =
      toFiniteNumber(latest?.current_amps) ??
      toFiniteNumber(unit.current_amps) ??
      null;

    const explicitPower =
      toFiniteNumber(latest?.power_watts) ?? toFiniteNumber(unit.power_watts);
    const power_watts =
      explicitPower !== null
        ? explicitPower
        : voltage !== null && current_amps !== null
        ? Number((voltage * current_amps).toFixed(2))
        : null;

    return {
      ...unit,
      status: resolveUnitStatus(unit, latest),
      voltage,
      current_amps,
      power_watts,
      last_recorded_at: latest?.recorded_at || unit.updated_at || null,
    };
  });
}