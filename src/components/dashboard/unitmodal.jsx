import { useEffect, useState } from "react";

const EMPTY_FORM = {
  unit_code: "",
  location: "",
  name: "",
};

export default function UnitModal({
  isOpen,
  initialUnit,
  onClose,
  onSave,
  saving = false,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setFormError("");
    if (initialUnit) {
      setForm({
        unit_code: initialUnit.unit_code || "",
        location: initialUnit.location || "",
        name: initialUnit.name || "",
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [isOpen, initialUnit]);

  if (!isOpen) return null;

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const unitCode = form.unit_code.trim();
    const location = form.location.trim();
    const name = form.name.trim();

    if (!unitCode || !location) {
      setFormError("Unit / User ID and Location are required.");
      return;
    }

    setFormError("");
    await onSave({
      unit_code: unitCode,
      location,
      name: name || unitCode,
      // Keep default status on create; preserve existing status when editing
      status: initialUnit?.status || "offline",
    });
  }

  return (
    <div className="wz-modal-backdrop" role="dialog" aria-modal="true">
      <div className="wz-modal-card">
        <h2 className="wz-modal-title">
          {initialUnit ? "Edit Monitoring Unit" : "Add Monitoring Unit"}
        </h2>

        {formError && (
          <div className="wz-error-banner" role="alert">
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="wz-modal-form">
          <label className="wz-field">
            <span>Unit / User ID *</span>
            <input
              type="text"
              name="unit_code"
              className="wz-input"
              placeholder="e.g. device001"
              value={form.unit_code}
              onChange={handleChange}
              disabled={saving}
              required
            />
          </label>

          <label className="wz-field">
            <span>Location *</span>
            <input
              type="text"
              name="location"
              className="wz-input"
              placeholder="e.g. Pampanga"
              value={form.location}
              onChange={handleChange}
              disabled={saving}
              required
            />
          </label>

          <label className="wz-field">
            <span>Unit Label</span>
            <input
              type="text"
              name="name"
              className="wz-input"
              placeholder="e.g. Wingzaway Unit 001"
              value={form.name}
              onChange={handleChange}
              disabled={saving}
            />
          </label>

          <div className="wz-modal-actions">
            <button
              type="button"
              className="wz-btn wz-btn-ghost"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="wz-btn wz-btn-primary"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}