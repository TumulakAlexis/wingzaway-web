import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getUnitKey, mergeUnitsWithTelemetry } from "../utils/telemetrymerge";

const API_ORIGIN = import.meta.env.VITE_API_ORIGIN || "";
const UNITS_API = `${API_ORIGIN}/api/units`;
const TELEMETRY_LATEST_API = `${API_ORIGIN}/api/telemetry/latest`;

export function useDashboardData() {
  const [units, setUnits] = useState([]);
  const [telemetry, setTelemetry] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [alertQueue, setAlertQueue] = useState([]);
  const previousStatusesRef = useRef(new Map());
  const hasInitializedStatusesRef = useRef(false);

  const detectStatusTransitions = useCallback((nextUnits) => {
    const prevMap = previousStatusesRef.current;
    const transitions = [];

    for (const unit of nextUnits) {
      const key = getUnitKey(unit);
      if (!key) continue;

      const normalized = String(unit.status || "")
        .trim()
        .toLowerCase();
      if (normalized !== "online" && normalized !== "offline") continue;

      if (hasInitializedStatusesRef.current && prevMap.has(key)) {
        const prevStatus = prevMap.get(key);
        if (prevStatus !== normalized) {
          transitions.push({
            id: `${key}-${normalized}-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 6)}`,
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
        statusFilter === "all" ||
        (u.status || "").toLowerCase() === statusFilter;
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
      units.some((u) =>
        ["offline", "alert"].includes((u.status || "").toLowerCase())
      ),
    [units]
  );

  const saveUnit = useCallback(
    async (values, editingUnit) => {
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

        return true;
      } catch (err) {
        setError(err.message);
        return false;
      } finally {
        setSaving(false);
      }
    },
    [detectStatusTransitions, telemetry]
  );

  const deleteUnit = useCallback(async (id) => {
    setError("");
    try {
      const res = await fetch(`${UNITS_API}/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete unit");

      setUnits((prev) => prev.filter((u) => u.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const dismissAlert = useCallback(() => {
    setAlertQueue((prev) => prev.slice(1));
  }, []);

  return {
    units,
    telemetry,
    filteredUnits,
    loading,
    saving,
    error,
    setError,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    hasAlert,
    activeAlert: alertQueue[0] || null,
    remainingAlertsCount: Math.max(0, alertQueue.length - 1),
    loadUnits,
    saveUnit,
    deleteUnit,
    dismissAlert,
  };
}