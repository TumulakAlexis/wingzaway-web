import { AlertTriangle, Check, Clock, Zap, ZapOff } from "lucide-react";

export default function PowerStateAlertModal({
  alert,
  remainingCount,
  onClose,
}) {
  if (!alert) return null;

  const isSuspicious = alert.type === "suspicious";
  const isTurnedOn = alert.type === "turned_on";

  const accentColor = isSuspicious
    ? "#d97706"
    : isTurnedOn
    ? "#0f9d58"
    : "#d93025";

  const badgeBg = isSuspicious
    ? "#fef3c7"
    : isTurnedOn
    ? "#e6f4ea"
    : "#fce8e6";

  const badgeColor = isSuspicious
    ? "#b45309"
    : isTurnedOn
    ? "#0f9d58"
    : "#c5221f";

  const softBannerBg = isSuspicious
    ? "#fffbeb"
    : isTurnedOn
    ? "#f2fbf5"
    : "#fef6f5";

  const softBannerBorder = isSuspicious
    ? "#fde68a"
    : isTurnedOn
    ? "#bbf7d0"
    : "#fecaca";

  const badgeText = isSuspicious
    ? "Suspicious Telemetry Alert"
    : isTurnedOn
    ? "Device Turned On"
    : "Device Turned Off";

  const headingText = isSuspicious
    ? `${alert.unitCode} telemetry anomaly detected`
    : `${alert.unitCode} ${isTurnedOn ? "is now ONLINE" : "went OFFLINE"}`;

  const bodyText = isSuspicious
    ? alert.message ||
      `Abnormal readings detected on ${alert.unitCode}${
        alert.location ? ` (${alert.location})` : ""
      }. Please check the device.`
    : isTurnedOn
    ? `AC power is present on ${alert.unitCode}${
        alert.location ? ` (${alert.location})` : ""
      }.`
    : `AC power is no longer detected on ${alert.unitCode}${
        alert.location ? ` (${alert.location})` : ""
      }.`;

  const StatusIcon = isSuspicious ? AlertTriangle : isTurnedOn ? Zap : ZapOff;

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
          maxWidth: 450,
          borderTop: `4px solid ${accentColor}`,
          boxShadow: "0 20px 45px rgba(15, 36, 33, 0.18)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            marginBottom: "0.75rem",
          }}
        >
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              fontSize: "0.74rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              padding: "0.28rem 0.65rem",
              borderRadius: "999px",
              backgroundColor: badgeBg,
              color: badgeColor,
            }}
          >
            <StatusIcon size={14} strokeWidth={2.3} />
            {badgeText}
          </span>

          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.3rem",
              fontSize: "0.8rem",
              color: "#5c6b68",
            }}
          >
            <Clock size={13} />
            {alert.timestamp}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "0.75rem",
            padding: "0.85rem",
            borderRadius: "10px",
            backgroundColor: softBannerBg,
            border: `1px solid ${softBannerBorder}`,
            marginBottom: "1rem",
          }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: "10px",
              backgroundColor: badgeBg,
              color: badgeColor,
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <StatusIcon size={20} strokeWidth={2.2} />
          </div>

          <div>
            <h3
              id="power-alert-title"
              style={{
                margin: "0 0 0.3rem",
                color: "#162421",
                fontSize: "1.08rem",
                lineHeight: 1.35,
              }}
            >
              {headingText}
            </h3>

            <p
              style={{
                margin: 0,
                color: "#4a5855",
                fontSize: "0.9rem",
                lineHeight: 1.5,
              }}
            >
              {bodyText}
            </p>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            paddingTop: "0.75rem",
            borderTop: "1px solid #e5ecea",
          }}
        >
          <span style={{ fontSize: "0.8rem", color: "#5c6b68" }}>
            {remainingCount > 0
              ? `+${remainingCount} more alert(s) queued`
              : "Live status alert"}
          </span>

          <button
            type="button"
            className="wz-btn wz-btn-primary"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
            }}
            onClick={onClose}
          >
            <Check size={15} strokeWidth={2.4} />
            Acknowledge
          </button>
        </div>
      </div>
    </div>
  );
}