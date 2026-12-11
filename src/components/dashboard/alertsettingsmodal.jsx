import { useCallback, useEffect, useState } from "react";
import { Mail, Plus, Trash2, X } from "lucide-react";

const API_ORIGIN = import.meta.env.VITE_API_ORIGIN || "";
const RECIPIENTS_API = `${API_ORIGIN}/api/alert-recipients`;

export default function AlertSettingsModal({ isOpen, onClose }) {
  const [recipients, setRecipients] = useState([]);
  const [email, setEmail] = useState("");
  const [label, setLabel] = useState("");
  const [notifyOnline, setNotifyOnline] = useState(true);
  const [notifyOffline, setNotifyOffline] = useState(true);
  const [notifySuspicious, setNotifySuspicious] = useState(true);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const fetchRecipients = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(RECIPIENTS_API);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load email recipients");
      }
      setRecipients(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchRecipients();
    }
  }, [isOpen, fetchRecipients]);

  if (!isOpen) return null;

  async function handleAddRecipient(e) {
    e.preventDefault();
    if (!email.trim()) {
      setError("Please enter an email address.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(RECIPIENTS_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          label: label.trim() || null,
          notify_on_online: notifyOnline,
          notify_on_offline: notifyOffline,
          notify_on_suspicious: notifySuspicious,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add email");

      setRecipients((prev) => [data, ...prev]);
      setEmail("");
      setLabel("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleField(recipient, field) {
    setError("");
    const nextVal = !Boolean(recipient[field]);
    try {
      const res = await fetch(`${RECIPIENTS_API}/${recipient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: nextVal }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update recipient");

      setRecipients((prev) =>
        prev.map((item) => (item.id === recipient.id ? data : item))
      );
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteRecipient(id) {
    setError("");
    try {
      const res = await fetch(`${RECIPIENTS_API}/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to remove email");

      setRecipients((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div
      className="wz-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-settings-title"
      style={{ zIndex: 1300 }}
    >
      <div
        className="wz-modal-card"
        style={{
          maxWidth: 640,
          width: "92vw",
          maxHeight: "88vh",
          overflowY: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "0.75rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Mail size={18} />
            <h3 id="alert-settings-title" style={{ margin: 0 }}>
              Alert Email Recipients
            </h3>
          </div>

          <button
            type="button"
            className="wz-btn wz-btn-ghost wz-btn-sm"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={16} />
          </button>
        </div>

        <p style={{ margin: "0 0 1rem", fontSize: "0.86rem", color: "#5c6b68" }}>
          Add users or operators to receive email alerts when a unit turns{" "}
          <strong>ON</strong>, turns <strong>OFF</strong>, or triggers a{" "}
          <strong>Suspicious</strong> telemetry alert.
        </p>

        {error && (
          <div
            role="alert"
            style={{
              padding: "0.6rem 0.75rem",
              borderRadius: "8px",
              backgroundColor: "#fce8e6",
              color: "#c5221f",
              fontSize: "0.84rem",
              marginBottom: "0.85rem",
            }}
          >
            {error}
          </div>
        )}

        <form
          onSubmit={handleAddRecipient}
          style={{
            display: "grid",
            gap: "0.65rem",
            padding: "0.85rem",
            borderRadius: "10px",
            backgroundColor: "#f7faf9",
            border: "1px solid #e2ece9",
            marginBottom: "1rem",
          }}
        >
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <input
              type="email"
              className="wz-input"
              placeholder="operator@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ flex: "1 1 220px" }}
              required
            />
            <input
              type="text"
              className="wz-input"
              placeholder="Name / Role (optional)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              style={{ flex: "1 1 160px" }}
            />
            <button
              type="submit"
              className="wz-btn wz-btn-primary wz-btn-sm"
              disabled={submitting}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.3rem",
              }}
            >
              <Plus size={15} />
              {submitting ? "Adding..." : "Add Email"}
            </button>
          </div>

          <div
            style={{
              display: "flex",
              gap: "1rem",
              flexWrap: "wrap",
              fontSize: "0.82rem",
              color: "#374744",
            }}
          >
            <label
              style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
            >
              <input
                type="checkbox"
                checked={notifyOnline}
                onChange={(e) => setNotifyOnline(e.target.checked)}
              />
              Turned ON
            </label>
            <label
              style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
            >
              <input
                type="checkbox"
                checked={notifyOffline}
                onChange={(e) => setNotifyOffline(e.target.checked)}
              />
              Turned OFF
            </label>
            <label
              style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
            >
              <input
                type="checkbox"
                checked={notifySuspicious}
                onChange={(e) => setNotifySuspicious(e.target.checked)}
              />
              Suspicious
            </label>
          </div>
        </form>

        {loading ? (
          <p style={{ fontSize: "0.88rem", color: "#5c6b68" }}>
            Loading recipients...
          </p>
        ) : recipients.length === 0 ? (
          <p style={{ fontSize: "0.88rem", color: "#5c6b68" }}>
            No email recipients added yet.
          </p>
        ) : (
          <div className="wz-table-wrap">
            <table className="wz-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>ON</th>
                  <th>OFF</th>
                  <th>Suspicious</th>
                  <th>Active</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {recipients.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.email}</div>
                      {r.label && (
                        <div style={{ fontSize: "0.75rem", color: "#6b7b77" }}>
                          {r.label}
                        </div>
                      )}
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={Boolean(r.notify_on_online)}
                        onChange={() => handleToggleField(r, "notify_on_online")}
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={Boolean(r.notify_on_offline)}
                        onChange={() => handleToggleField(r, "notify_on_offline")}
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={Boolean(r.notify_on_suspicious)}
                        onChange={() =>
                          handleToggleField(r, "notify_on_suspicious")
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={Boolean(r.is_active)}
                        onChange={() => handleToggleField(r, "is_active")}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="wz-btn wz-btn-danger wz-btn-sm"
                        onClick={() => handleDeleteRecipient(r.id)}
                        title="Remove email"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}