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

function getHourBucketKey(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  const hour = String(dateObj.getHours()).padStart(2, "0");
  return `${year}-${month}-${day} ${hour}:00`;
}

function formatHourLabel(dateObj) {
  return dateObj.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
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

  // Group telemetry into hourly buckets for the daily report (keeps data even when device is off)
  const hourlySeries = useMemo(() => {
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

    const buckets = new Map();

    for (let i = 0; i < sourceRows.length; i += 1) {
      const row = sourceRows[i];
      const parsedDate = row?.recorded_at ? new Date(row.recorded_at) : new Date();
      const validDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

      const bucketKey = getHourBucketKey(validDate);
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
          hourLabel: formatHourLabel(validDate),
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

    return Array.from(buckets.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map((b) => {
        const avgVoltage =
          b.voltageCount > 0 ? Number((b.voltageSum / b.voltageCount).toFixed(1)) : 0;
        const avgCurrent =
          b.currentCount > 0 ? Number((b.currentSum / b.currentCount).toFixed(3)) : 0;
        const avgPower =
          b.powerCount > 0 ? Number((b.powerSum / b.powerCount).toFixed(2)) : 0;
        // Energy in kWh for that 1-hour bucket: (Avg Watts * 1 hr) / 1000
        const hourlyKwh = Number((avgPower / 1000).toFixed(4));

        return {
          hour: b.hourLabel,
          voltage: avgVoltage,
          current: avgCurrent,
          maxCurrent: Number(b.maxCurrent.toFixed(3)),
          power: avgPower,
          peakPower: Number(b.peakPower.toFixed(2)),
          hourlyKwh,
        };
      });
  }, [telemetry, units]);

  const dailySummary = useMemo(() => {
    if (hourlySeries.length === 0) {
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
    let voltageHours = 0;
    let totalDailyKwh = 0;

    for (const pt of hourlySeries) {
      if (pt.peakPower > peakPower) peakPower = pt.peakPower;
      if (pt.maxCurrent > maxCurrent) maxCurrent = pt.maxCurrent;
      if (pt.voltage > 0) {
        voltageSum += pt.voltage;
        voltageHours += 1;
      }
      totalDailyKwh += pt.hourlyKwh;
    }

    return {
      peakPower: Number(peakPower.toFixed(2)),
      avgVoltage: voltageHours > 0 ? Number((voltageSum / voltageHours).toFixed(1)) : 0,
      maxCurrent: Number(maxCurrent.toFixed(3)),
      totalDailyKwh: Number(totalDailyKwh.toFixed(4)),
    };
  }, [hourlySeries]);

  const isEmpty = hourlySeries.length === 0;

  return (
    <section className="wz-charts-grid" aria-label="Daily hourly performance and energy reports">
      {/* Left Card: Hourly Daily Performance Report */}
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
            <h2 className="wz-card-title">Daily Performance Report (Hourly)</h2>
            <p className="wz-card-subtitle">
              {todayLabel} • Peak: <strong>{dailySummary.peakPower} W</strong> • Avg Voltage:{" "}
              <strong>{dailySummary.avgVoltage} V</strong> • Max Current:{" "}
              <strong>{dailySummary.maxCurrent} A</strong>
            </p>
          </div>
        </div>

        {isEmpty ? (
          <div className="wz-chart-empty">
            No hourly telemetry recorded yet today. Readings remain visible even when units turn off.
          </div>
        ) : (
          <div className="wz-perf-split">
            <div>
              <div className="wz-mini-chart-label">Hourly Avg Power (W) & Voltage (V)</div>
              <div className="wz-main-chart-box" style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={hourlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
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
              <div className="wz-mini-chart-label">Hourly Current Draw (A)</div>
              <div className="wz-main-chart-box" style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={hourlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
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

      {/* Right Card: Hourly Daily Energy Consumption */}
      <div className="wz-card">
        <h2 className="wz-card-title">Daily Energy Consumption (Hourly)</h2>
        <p className="wz-card-subtitle">
          Accumulated Today: <strong>{dailySummary.totalDailyKwh} kWh</strong> (retained when
          turned off)
        </p>

        {isEmpty ? (
          <div className="wz-chart-empty">
            No hourly energy consumption data recorded yet.
          </div>
        ) : (
          <div className="wz-bar-chart-box" style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={44} />
                <Tooltip />
                <Bar
                  dataKey="hourlyKwh"
                  name="Hourly Energy (kWh)"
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