import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "../styles/dashboard.css";
import "../styles/dashboard-mobile.css";
import Sidebar from "../components/sidebar/sidebar";
import TopBar from "../components/topbar/topbar";
import KpiSummaryRow from "../components/dashboard/kpisummaryrow";
import PerformanceAndEnergyCharts from "../components/dashboard/performanceandenergycharts";
import UnitMonitoringTable from "../components/dashboard/unitmonitoringtable";
import UnitModal from "../components/dashboard/unitmodal";

const API_ORIGIN = import.meta.env.VITE_API_ORIGIN || "http://localhost:4000";
const UNITS_API = `${API_ORIGIN}/api/units`;
const TELEMETRY_LATEST_API = `${API_ORIGIN}/api/telemetry/latest`;

function toFiniteNumber(val) {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function resolveUnitStatus(unit, latestTelemetry) {
  const rawPayload = String(latestTelemetry?.raw_payload || "").toUpperCase();
  if (rawPayload.includes("AC_NOT_PRESENT") || rawPayload.includes("AC_OFF")) {
    return "offline";
  }
  if (rawPayload.includes("AC_PRESENT")) {
    return "online";
  }

  const telemetryStatus = String(latestTelemetry?.unit_status || "").trim().toLowerCase();
  if (telemetryStatus) return telemetryStatus;

  const unitStatus = String(unit?.status || "").trim().toLowerCase();
  return unitStatus || "offline";
}

function mergeUnitsWithTelemetry(unitsList, telemetryList) {
  const telemetryByUnit = new Map();

  // Process oldest-to-newest so newer non-null values overwrite older ones cleanly
  const rows = Array.isArray(telemetryList) ? [...telemetryList].reverse() : [];

  for (const row of rows) {
    const key = String(row.unit_code || "").trim().toLowerCase();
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
    const current_amps = parsedCurrent !== null ? parsedCurrent : existing.current_amps;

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
    const key = String(unit.unit_code || "").trim().toLowerCase();
    const latest = telemetryByUnit.get(key);

    const voltage =
      toFiniteNumber(latest?.voltage) ?? toFiniteNumber(unit.voltage) ?? null;
    const current_amps =
      toFiniteNumber(latest?.current_amps) ?? toFiniteNumber(unit.current_amps) ?? null;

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

function PowerStateAlertModal({ alert, remainingCount, onClose }) {
  if (!alert) return null;

  const isTurnedOn = alert.type === "turned_on";

  return (
    <div
      className="wz-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="power-alert-title"
      style={{ zIndex: 1200 }}
    >
      <div
        className="wz-modal-card"
        style={{
          maxWidth: 420,
          borderTop: `4px solid ${isTurnedOn ? "#0f9d58" : "#d93025"}`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            marginBottom: "0.5rem",
          }}
        >
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              padding: "0.2rem 0.55rem",
              borderRadius: "999px",
              backgroundColor: isTurnedOn ? "#e6f4ea" : "#fce8e6",
              color: isTurnedOn ? "#0f9d58" : "#c5221f",
            }}
          >
            {isTurnedOn ? "Device Turned On" : "Device Turned Off"}
          </span>

          <span style={{ fontSize: "0.8rem", color: "#5c6b68" }}>
            {alert.timestamp}
          </span>
        </div>

        <h3
          id="power-alert-title"
          style={{
            margin: "0.35rem 0 0.5rem",
            color: "#162421",
            fontSize: "1.15rem",
          }}
        >
          {alert.unitCode} {isTurnedOn ? "is now ONLINE" : "went OFFLINE"}
        </h3>

        <p style={{ margin: "0 0 1rem", color: "#4a5855", fontSize: "0.92rem", lineHeight: 1.5 }}>
          {isTurnedOn
            ? `AC power is present on ${alert.unitCode}${
                alert.location ? ` (${alert.location})` : ""
              }.`
            : `AC power is no longer detected on ${alert.unitCode}${
                alert.location ? ` (${alert.location})` : ""
              }.`}
        </p>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            marginTop: "1rem",
          }}
        >
          <span style={{ fontSize: "0.8rem", color: "#5c6b68" }}>
            {remainingCount > 0 ? `+${remainingCount} more alert(s) queued` : "Live status alert"}
          </span>

          <button
            type="button"
            className="wz-btn wz-btn-primary"
            onClick={onClose}
          >
            Acknowledge
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage({ user, onLogout }) {
  const [activeNav, setActiveNav] = useState("overview");
  const [units, setUnits] = useState([]);
  const [telemetry, setTelemetry] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState(null);

  const [alertQueue, setAlertQueue] = useState([]);
  const previousStatusesRef = useRef(new Map());
  const hasInitializedStatusesRef = useRef(false);

  const detectStatusTransitions = useCallback((nextUnits) => {
    const prevMap = previousStatusesRef.current;
    const transitions = [];

    for (const unit of nextUnits) {
      const key = String(unit.unit_code || unit.id || "").trim().toLowerCase();
      if (!key) continue;

      const normalized = String(unit.status || "").trim().toLowerCase();
      if (normalized !== "online" && normalized !== "offline") continue;

      if (hasInitializedStatusesRef.current && prevMap.has(key)) {
        const prevStatus = prevMap.get(key);
        if (prevStatus !== normalized) {
          transitions.push({
            id: `${key}-${normalized}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: normalized === "online" ? "turned_on" : "turned_off",
            unitCode: unit.unit_code || unit.name || `Unit #${unit.id}`,
            location: unit.location || unit.name || "",
            timestamp: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            }),
          });
        }
      }

      prevMap.set(key, normalized);
    }

    hasInitializedStatusesRef.current = true;

    if (transitions.length > 0) {
      setAlertQueue((prev) => [...prev, ...transitions]);
    }
  }, []);

  const loadUnits = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError("");

      try {
        const [unitsRes, telRes] = await Promise.all([
          fetch(UNITS_API),
          fetch(TELEMETRY_LATEST_API).catch(() => null),
        ]);

        const unitsData = await unitsRes.json();
        if (!unitsRes.ok) {
          throw new Error(unitsData.error || "Failed to fetch units");
        }

        let telData = [];
        if (telRes && telRes.ok) {
          const parsedTel = await telRes.json();
          if (Array.isArray(parsedTel)) {
            telData = parsedTel;
          }
        }

        const merged = mergeUnitsWithTelemetry(unitsData, telData);
        setTelemetry(telData);
        setUnits(merged);
        detectStatusTransitions(merged);
      } catch (err) {
        setError(err.message);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [detectStatusTransitions]
  );

  useEffect(() => {
    loadUnits();
  }, [loadUnits]);

  useEffect(() => {
    const interval = setInterval(() => {
      loadUnits({ silent: true });
    }, 5000);
    return () => clearInterval(interval);
  }, [loadUnits]);

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter((u) => {
      const matchesStatus =
        statusFilter === "all" || (u.status || "").toLowerCase() === statusFilter;
      const matchesText =
        !q ||
        (u.unit_code || "").toLowerCase().includes(q) ||
        (u.location || "").toLowerCase().includes(q) ||
        (u.name || "").toLowerCase().includes(q) ||
        (u.status || "").toLowerCase().includes(q);
      return matchesStatus && matchesText;
    });
  }, [units, search, statusFilter]);

  const hasAlert = useMemo(
    () =>
      units.some((u) => ["offline", "alert"].includes((u.status || "").toLowerCase())),
    [units]
  );

  // Only pass non-zero / recorded telemetry points so graphs stay empty while starting/idle
  const activeTelemetryForCharts = useMemo(
    () =>
      telemetry.filter(
        (row) =>
          row &&
          (Number(row.voltage || 0) > 0 ||
            Number(row.current_amps || 0) > 0 ||
            Number(row.power_watts || 0) > 0)
      ),
    [telemetry]
  );

  async function handleSaveUnit(values) {
    setSaving(true);
    setError("");
    const isEdit = Boolean(editingUnit?.id);
    const url = isEdit ? `${UNITS_API}/${editingUnit.id}` : UNITS_API;
    const method = isEdit ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save unit");

      setUnits((prev) => {
        const nextList = isEdit
          ? prev.map((u) => (u.id === editingUnit.id ? { ...u, ...data } : u))
          : [data, ...prev];
        const merged = mergeUnitsWithTelemetry(nextList, telemetry);
        detectStatusTransitions(merged);
        return merged;
      });

      setModalOpen(false);
      setEditingUnit(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteUnit(id) {
    setError("");
    try {
      const res = await fetch(`${UNITS_API}/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete unit");
      setUnits((prev) => prev.filter((u) => u.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  function handleDismissAlert() {
    setAlertQueue((prev) => prev.slice(1));
  }

  const activeAlert = alertQueue[0] || null;

  return (
    <div className="wz-layout">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        hasAlert={hasAlert}
        user={user}
        onLogout={onLogout}
      />

      <main className="wz-main">
        <TopBar
          onRefresh={() => loadUnits()}
          onAddUnit={() => {
            setEditingUnit(null);
            setModalOpen(true);
          }}
          loading={loading}
        />

        {error && (
          <div className="wz-error-banner" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="wz-btn wz-btn-ghost wz-btn-sm"
              onClick={() => setError("")}
            >
              Dismiss
            </button>
          </div>
        )}

        <KpiSummaryRow units={units} telemetry={telemetry} />

        <PerformanceAndEnergyCharts
  units={units}
  telemetry={telemetry}
/>

        <UnitMonitoringTable
          units={filteredUnits}
          loading={loading}
          search={search}
          statusFilter={statusFilter}
          onSearchChange={setSearch}
          onStatusFilterChange={setStatusFilter}
          onEditUnit={(unit) => {
            setEditingUnit(unit);
            setModalOpen(true);
          }}
          onDeleteUnit={handleDeleteUnit}
        />
      </main>

      <UnitModal
        isOpen={modalOpen}
        initialUnit={editingUnit}
        onClose={() => {
          if (!saving) {
            setModalOpen(false);
            setEditingUnit(null);
          }
        }}
        onSave={handleSaveUnit}
        saving={saving}
      />

      <PowerStateAlertModal
        alert={activeAlert}
        remainingCount={Math.max(0, alertQueue.length - 1)}
        onClose={handleDismissAlert}
      />
    </div>
  );
}