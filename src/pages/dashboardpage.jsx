import { useCallback, useEffect, useMemo, useState } from "react";
import "../styles/dashboard.css";
import "../styles/dashboard-mobile.css";
import Sidebar from "../components/sidebar/sidebar";
import TopBar from "../components/topbar/topbar";
import KpiSummaryRow from "../components/dashboard/kpisummaryrow";
import PerformanceAndEnergyCharts from "../components/dashboard/performanceandenergycharts";
import UnitMonitoringTable from "../components/dashboard/unitmonitoringtable";
import UnitModal from "../components/dashboard/unitmodal";
import AlertSettingsModal from "../components/dashboard/alertsettingsmodal";
import LoadingScreen from "../components/common/loadingscreen";

const API_ORIGIN = import.meta.env.VITE_API_ORIGIN || "";
const UNITS_API = `${API_ORIGIN}/api/units`;
const TELEMETRY_LATEST_API = `${API_ORIGIN}/api/telemetry/latest`;

function parseAcStatus(unit, latestTelemetry) {
  const rawPayload = String(latestTelemetry?.raw_payload || "").toUpperCase();
  if (rawPayload.includes("AC_NOT_PRESENT") || rawPayload.includes("AC_OFF")) {
    return "AC_NOT_PRESENT";
  }
  if (rawPayload.includes("AC_PRESENT")) {
    return "AC_PRESENT";
  }
  const unitStatus = String(unit?.status || "").toLowerCase();
  if (unitStatus === "online") return "AC_PRESENT";
  if (unitStatus === "offline") return "AC_NOT_PRESENT";
  return unit?.status || "UNKNOWN";
}

function mergeUnitsWithTelemetry(unitsList, telemetryList) {
  const telemetryByUnit = new Map();

  for (const row of Array.isArray(telemetryList) ? telemetryList : []) {
    const key = String(row.unit_code || "")
      .trim()
      .toLowerCase();
    if (!key) continue;

    const existing = telemetryByUnit.get(key) || {};
    const voltage =
      row.voltage != null ? Number(row.voltage) : existing.voltage ?? null;
    const current_amps =
      row.current_amps != null
        ? Number(row.current_amps)
        : existing.current_amps ?? null;
    const power_watts =
      row.power_watts != null
        ? Number(row.power_watts)
        : voltage != null && current_amps != null
        ? Number((voltage * current_amps).toFixed(2))
        : existing.power_watts ?? null;

    telemetryByUnit.set(key, {
      ...existing,
      ...row,
      voltage,
      current_amps,
      power_watts,
    });
  }

  return (Array.isArray(unitsList) ? unitsList : []).map((unit) => {
    const key = String(unit.unit_code || "")
      .trim()
      .toLowerCase();
    const latest = telemetryByUnit.get(key);

    const voltage = latest?.voltage ?? unit.voltage ?? null;
    const current_amps = latest?.current_amps ?? unit.current_amps ?? null;
    const power_watts =
      latest?.power_watts ??
      unit.power_watts ??
      (voltage != null && current_amps != null
        ? Number((Number(voltage) * Number(current_amps)).toFixed(2))
        : null);

    return {
      ...unit,
      voltage,
      current_amps,
      power_watts,
      ac_status: parseAcStatus(unit, latest),
      last_recorded_at: latest?.recorded_at || unit.updated_at || null,
    };
  });
}

function ServerNotFoundScreen({ message, onRetry, retrying }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "1.5rem",
        backgroundColor: "#f4f7f6",
      }}
    >
      <div
        role="alert"
        style={{
          maxWidth: 440,
          width: "100%",
          padding: "2rem",
          borderRadius: "14px",
          backgroundColor: "#ffffff",
          border: "1px solid #e2ece9",
          boxShadow: "0 12px 32px rgba(15, 36, 33, 0.08)",
          textAlign: "center",
        }}
      >
        <h1 style={{ margin: "0 0 0.5rem", fontSize: "1.35rem", color: "#162421" }}>
          Server cannot be found
        </h1>
        <p style={{ margin: "0 0 1.25rem", fontSize: "0.9rem", color: "#5c6b68" }}>
          {message || "Unable to reach the Wingzaway API server."}
        </p>
        <button
          type="button"
          className="wz-btn wz-btn-primary"
          onClick={onRetry}
          disabled={retrying}
        >
          {retrying ? "Checking..." : "Retry Connection"}
        </button>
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
  const [serverUnreachable, setServerUnreachable] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadUnits = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");

    try {
      const [unitsRes, telRes] = await Promise.all([
        fetch(UNITS_API),
        fetch(TELEMETRY_LATEST_API).catch(() => null),
      ]);

      const contentType = unitsRes.headers.get("content-type") || "";
      if (!unitsRes.ok || !contentType.includes("application/json")) {
        throw new Error(
          `Server check failed (${unitsRes.status || "unreachable"})`
        );
      }

      const unitsData = await unitsRes.json();

      let telData = [];
      if (telRes && telRes.ok) {
        const telType = telRes.headers.get("content-type") || "";
        if (telType.includes("application/json")) {
          const parsedTel = await telRes.json();
          if (Array.isArray(parsedTel)) {
            telData = parsedTel;
          }
        }
      }

      setServerUnreachable(false);
      setTelemetry(telData);
      setUnits(mergeUnitsWithTelemetry(unitsData, telData));
    } catch (err) {
      setServerUnreachable(true);
      setError(err.message || "Server cannot be found");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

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
        statusFilter === "all" ||
        (u.status || "").toLowerCase() === statusFilter;
      const matchesText =
        !q ||
        (u.unit_code || "").toLowerCase().includes(q) ||
        (u.location || "").toLowerCase().includes(q) ||
        (u.name || "").toLowerCase().includes(q) ||
        (u.ac_status || "").toLowerCase().includes(q);
      return matchesStatus && matchesText;
    });
  }, [units, search, statusFilter]);

  const hasAlert = useMemo(
    () =>
      units.some((u) =>
        ["offline", "alert"].includes((u.status || "").toLowerCase())
      ),
    [units]
  );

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
        return mergeUnitsWithTelemetry(nextList, telemetry);
      });

      setModalOpen(false);
      setEditingUnit(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (serverUnreachable) {
    return (
      <ServerNotFoundScreen
        message={error}
        retrying={loading}
        onRetry={() => loadUnits()}
      />
    );
  }

  return (
    <div className="wz-layout">
      <LoadingScreen
        isLoading={loading}
        message="Powering up Wingzaway..."
      />

      <Sidebar
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        hasAlert={hasAlert}
        user={user}
        onLogout={onLogout}
        onOpenSettings={() => setSettingsOpen(true)}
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
          units={[]}
          telemetry={activeTelemetryForCharts}
          emptyState={activeTelemetryForCharts.length === 0}
        />

        <UnitMonitoringTable
          units={filteredUnits}
          loading={loading}
          search={search}
          statusFilter={statusFilter}
          onSearchChange={setSearch}
          onStatusFilterChange={setStatusFilter}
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

      <AlertSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}