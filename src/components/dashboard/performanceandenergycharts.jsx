import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

function EmptyChartMessage({ text = "Waiting for live telemetry data..." }) {
  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#6b7280",
        fontSize: "0.85rem",
        border: "1px dashed #d1d5db",
        borderRadius: "8px",
        padding: "0.75rem",
        textAlign: "center",
      }}
    >
      {text}
    </div>
  );
}

export default function PerformanceAndEnergyCharts({
  reportingPeriod = "Live Session",
  telemetry = [],
  energyData = [],
  emptyState = false,
}) {
  const hasTelemetry =
    !emptyState && Array.isArray(telemetry) && telemetry.length > 0;

  const trendSeries = hasTelemetry
    ? telemetry.map((row, idx) => {
        const voltage = Number(row.voltage ?? 0);
        const current = Number(row.current_amps ?? 0);
        const power =
          row.power_watts !== null && row.power_watts !== undefined
            ? Number(row.power_watts)
            : Number((voltage * current).toFixed(2));

        return {
          label: row.recorded_at
            ? new Date(row.recorded_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })
            : `#${idx + 1}`,
          voltage,
          current,
          power,
        };
      })
    : [];

  const barSeries =
    !emptyState && Array.isArray(energyData) && energyData.length > 0
      ? energyData
      : [];

  return (
    <section className="wz-charts-grid" aria-label="Performance and energy charts">
      {/* Left Card: Telemetry & Load */}
      <div className="wz-card">
        <h2 className="wz-card-title">Monthly Performance Report</h2>
        <p className="wz-card-subtitle">
          Reporting Period: <strong>{reportingPeriod}</strong>
        </p>

        {!hasTelemetry ? (
          <div style={{ height: 220, marginTop: "0.75rem" }}>
            <EmptyChartMessage text="No live telemetry readings yet. Graphs will populate once active sensor data arrives." />
          </div>
        ) : (
          <div className="wz-perf-split">
            <div>
              <div className="wz-mini-chart-label">Power & Voltage Trend</div>
              <div className="wz-main-chart-box" style={{ height: 210 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} width={38} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="voltage"
                      stroke="#3b82f6"
                      fill="#3b82f6"
                      fillOpacity={0.35}
                    />
                    <Area
                      type="monotone"
                      dataKey="power"
                      stroke="#f97316"
                      fill="#fb923c"
                      fillOpacity={0.35}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <div>
                <div className="wz-mini-chart-label">Current Draw (A)</div>
                <div className="wz-mini-chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={trendSeries}>
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="current" fill="#3b5bdb" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div>
                <div className="wz-mini-chart-label">Voltage Line (V)</div>
                <div className="wz-mini-chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendSeries}>
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                      <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10 }} width={34} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="voltage"
                        stroke="#f97316"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Card: Energy Consumption */}
      <div className="wz-card">
        <h2 className="wz-card-title">Energy Consumption</h2>
        <p className="wz-card-subtitle">Live & recorded AC load output</p>

        <div className="wz-bar-chart-box">
          {barSeries.length === 0 ? (
            <EmptyChartMessage text="No energy consumption data yet while starting/idle." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={34} />
                <Tooltip />
                <Bar dataKey="kwh" fill="#3b5bdb" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </section>
  );
}