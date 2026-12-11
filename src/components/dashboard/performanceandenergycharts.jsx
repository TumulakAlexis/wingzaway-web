import { useMemo } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

function toNum(val) {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function getValidDate(row) {
  if (row?.recorded_at) {
    const d = new Date(row.recorded_at);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

function pickBucketMinutes(dates) {
  if (!Array.isArray(dates) || dates.length < 2) return 5;
  const times = dates.map((d) => d.getTime());
  const spanMinutes = (Math.max(...times) - Math.min(...times)) / 60000;

  if (spanMinutes < 20) return 5;
  if (spanMinutes < 45) return 10;
  if (spanMinutes < 90) return 20;
  if (spanMinutes < 180) return 30;
  return 60;
}

function floorToBucket(dateObj, bucketMinutes) {
  const d = new Date(dateObj);
  if (bucketMinutes === 60) {
    d.setMinutes(0, 0, 0);
  } else {
    const bucketMin = Math.floor(d.getMinutes() / bucketMinutes) * bucketMinutes;
    d.setMinutes(bucketMin, 0, 0);
  }
  return d;
}

function formatBucketKey(bucketDate, bucketMinutes) {
  const year = bucketDate.getFullYear();
  const month = String(bucketDate.getMonth() + 1).padStart(2, "0");
  const day = String(bucketDate.getDate()).padStart(2, "0");
  const hour = String(bucketDate.getHours()).padStart(2, "0");
  if (bucketMinutes === 60) {
    return `${year}-${month}-${day} ${hour}:00`;
  }
  const minStr = String(bucketDate.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day} ${hour}:${minStr}`;
}

function formatBucketLabel(bucketDate) {
  return bucketDate.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatResolutionText(bucketMinutes) {
  return bucketMinutes === 60 ? "Hourly (1h)" : `${bucketMinutes}m intervals`;
}

export default function PerformanceAndEnergyCharts({
  telemetry = [],
  units = [],
  reportingDateLabel,
}) {
  const todayLabel =
    reportingDateLabel ||
    new Date().toLocaleDateString([], {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const { bucketSeries, bucketMinutes } = useMemo(() => {
    const sourceRows =
      Array.isArray(telemetry) && telemetry.length > 0
        ? telemetry
        : (Array.isArray(units) ? units : []).map((u) => ({
            unit_code: u.unit_code,
            voltage: u.voltage,
            current_amps: u.current_amps,
            power_watts: u.power_watts,
            recorded_at: u.last_recorded_at || u.updated_at,
          }));

    const parsedRows = sourceRows
      .map((row) => ({ row, date: getValidDate(row) }))
      .filter((item) => item.date !== null)
      .sort((a, b) => a.date.getTime() - b.date.getTime());

    if (parsedRows.length === 0) {
      return { bucketSeries: [], bucketMinutes: 5 };
    }

    const selectedBucketMinutes = pickBucketMinutes(
      parsedRows.map((p) => p.date)
    );
    const bucketHours = selectedBucketMinutes / 60;
    const buckets = new Map();

    for (const { row, date: validDate } of parsedRows) {
      const floored = floorToBucket(validDate, selectedBucketMinutes);
      const bucketKey = formatBucketKey(floored, selectedBucketMinutes);

      const voltage = toNum(row.voltage);
      const current = toNum(row.current_amps);
      const explicitPower = toNum(row.power_watts);
      const power =
        explicitPower !== null
          ? explicitPower
          : voltage !== null && current !== null
          ? Number((voltage * current).toFixed(2))
          : null;

      if (!buckets.has(bucketKey)) {
        buckets.set(bucketKey, {
          sortKey: bucketKey,
          label: formatBucketLabel(floored),
          voltageSum: 0,
          voltageCount: 0,
          currentSum: 0,
          currentCount: 0,
          maxCurrent: 0,
          powerSum: 0,
          powerCount: 0,
          peakPower: 0,
        });
      }

      const b = buckets.get(bucketKey);

      if (voltage !== null) {
        b.voltageSum += voltage;
        b.voltageCount += 1;
      }
      if (current !== null) {
        b.currentSum += current;
        b.currentCount += 1;
        if (current > b.maxCurrent) b.maxCurrent = current;
      }
      if (power !== null) {
        b.powerSum += power;
        b.powerCount += 1;
        if (power > b.peakPower) b.peakPower = power;
      }
    }

    const mapped = Array.from(buckets.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map((b) => {
        const avgVoltage =
          b.voltageCount > 0
            ? Number((b.voltageSum / b.voltageCount).toFixed(1))
            : 0;
        const avgCurrent =
          b.currentCount > 0
            ? Number((b.currentSum / b.currentCount).toFixed(3))
            : 0;
        const avgPower =
          b.powerCount > 0 ? Number((b.powerSum / b.powerCount).toFixed(2)) : 0;
        const bucketKwh = Number(((avgPower * bucketHours) / 1000).toFixed(4));

        return {
          slot: b.label,
          voltage: avgVoltage,
          current: avgCurrent,
          maxCurrent: Number(b.maxCurrent.toFixed(3)),
          power: avgPower,
          peakPower: Number(b.peakPower.toFixed(2)),
          bucketKwh,
        };
      });

    return { bucketSeries: mapped, bucketMinutes: selectedBucketMinutes };
  }, [telemetry, units]);

  const dailySummary = useMemo(() => {
    if (bucketSeries.length === 0) {
      return {
        peakPower: 0,
        avgVoltage: 0,
        maxCurrent: 0,
        totalDailyKwh: 0,
      };
    }

    let peakPower = 0;
    let maxCurrent = 0;
    let voltageSum = 0;
    let voltageSlots = 0;
    let totalDailyKwh = 0;

    for (const pt of bucketSeries) {
      if (pt.peakPower > peakPower) peakPower = pt.peakPower;
      if (pt.maxCurrent > maxCurrent) maxCurrent = pt.maxCurrent;
      if (pt.voltage > 0) {
        voltageSum += pt.voltage;
        voltageSlots += 1;
      }
      totalDailyKwh += pt.bucketKwh;
    }

    return {
      peakPower: Number(peakPower.toFixed(2)),
      avgVoltage:
        voltageSlots > 0 ? Number((voltageSum / voltageSlots).toFixed(1)) : 0,
      maxCurrent: Number(maxCurrent.toFixed(3)),
      totalDailyKwh: Number(totalDailyKwh.toFixed(4)),
    };
  }, [bucketSeries]);

  const isEmpty = bucketSeries.length === 0;
  const resolutionLabel = formatResolutionText(bucketMinutes);

  return (
    <section
      className="wz-charts-grid"
      aria-label="Daily performance and energy reports"
    >
      <div className="wz-card">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "baseline",
            gap: "0.5rem",
          }}
        >
          <div>
            <h2 className="wz-card-title">
              Daily Performance Report ({resolutionLabel})
            </h2>
            <p className="wz-card-subtitle">
              {todayLabel} • Peak: <strong>{dailySummary.peakPower} W</strong> •
              Avg Voltage: <strong>{dailySummary.avgVoltage} V</strong> • Max
              Current: <strong>{dailySummary.maxCurrent} A</strong>
            </p>
          </div>
        </div>

        {isEmpty ? (
          <div className="wz-chart-empty">
            No telemetry recorded yet today. Readings remain visible even when
            units turn off.
          </div>
        ) : (
          <div className="wz-perf-split">
            <div>
              <div className="wz-mini-chart-label">
                Avg Power (W) & Voltage (V)
              </div>
              <div className="wz-main-chart-box" style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={bucketSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="slot" tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11 }} width={38} />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      domain={["auto", "auto"]}
                      tick={{ fontSize: 11 }}
                      width={42}
                    />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "0.78rem" }} />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="power"
                      name="Avg Power (W)"
                      stroke="#f97316"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="voltage"
                      name="Avg Voltage (V)"
                      stroke="#2563eb"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div>
              <div className="wz-mini-chart-label">Current Draw (A)</div>
              <div className="wz-main-chart-box" style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={bucketSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="slot" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} width={42} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="current"
                      name="Avg Current (A)"
                      stroke="#0f9d58"
                      fill="#0f9d58"
                      fillOpacity={0.2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="wz-card">
        <h2 className="wz-card-title">
          Daily Energy Consumption ({resolutionLabel})
        </h2>
        <p className="wz-card-subtitle">
          Accumulated Today: <strong>{dailySummary.totalDailyKwh} kWh</strong>{" "}
          (retained when turned off)
        </p>

        {isEmpty ? (
          <div className="wz-chart-empty">
            No energy consumption data recorded yet.
          </div>
        ) : (
          <div className="wz-bar-chart-box" style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bucketSeries}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e5e7eb"
                  vertical={false}
                />
                <XAxis dataKey="slot" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={44} />
                <Tooltip />
                <Bar
                  dataKey="bucketKwh"
                  name="Energy (kWh)"
                  fill="#006257"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}