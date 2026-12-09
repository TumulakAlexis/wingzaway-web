function normalizeUnitStatus(unit) {
  const explicit = String(unit?.status || "").trim().toLowerCase();
  if (explicit === "online" || explicit === "offline" || explicit === "alert") {
    return explicit;
  }

  const ac = String(unit?.ac_status || "").trim().toUpperCase();
  if (ac === "AC_PRESENT") return "online";
  if (ac === "AC_NOT_PRESENT" || ac === "AC_OFF") return "offline";

  return explicit || "offline";
}

export default function KpiSummaryRow({ units = [], telemetry = [] }) {
  const safeUnits = Array.isArray(units) ? units : [];
  const totalUnits = safeUnits.length;

  let onlineCount = 0;
  let offlineCount = 0;
  let alertsCount = 0;

  for (const unit of safeUnits) {
    const status = normalizeUnitStatus(unit);
    if (status === "online") onlineCount += 1;
    else if (status === "offline") offlineCount += 1;
    else if (status === "alert") alertsCount += 1;
  }

  const hasZeroTelemetry =
    Array.isArray(telemetry) &&
    telemetry.length > 0 &&
    telemetry.every(
      (row) =>
        Number(row?.voltage ?? 0) === 0 &&
        Number(row?.current_amps ?? 0) === 0 &&
        Number(row?.power_watts ?? 0) === 0
    );

  let healthLabel = "Excellent";
  if (totalUnits === 0) {
    healthLabel = "Standby";
  } else if (alertsCount > 0 || offlineCount / totalUnits > 0.35) {
    healthLabel = "Attention";
  } else if (offlineCount > 0 || hasZeroTelemetry) {
    healthLabel = "Good";
  }

  return (
    <section className="wz-kpi-row" aria-label="Unit status counts">
      <div className="wz-kpi-card is-featured">
        <div className="wz-kpi-label">Total Units</div>
        <div className="wz-kpi-value is-total">{totalUnits}</div>
      </div>

      <div className="wz-kpi-card">
        <div className="wz-kpi-label">Online</div>
        <div className="wz-kpi-value is-online">{onlineCount}</div>
      </div>

      <div className="wz-kpi-card">
        <div className="wz-kpi-label">Offline</div>
        <div className="wz-kpi-value is-offline">{offlineCount}</div>
      </div>

      <div className="wz-kpi-card">
        <div className="wz-kpi-label">Alerts</div>
        <div className="wz-kpi-value is-alerts">{alertsCount}</div>
      </div>

      <div className="wz-kpi-card">
        <div className="wz-kpi-label">System Health</div>
        <div className="wz-kpi-value is-health">{healthLabel}</div>
      </div>
    </section>
  );
}