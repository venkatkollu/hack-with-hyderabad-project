import { useState } from "react";

export default function AddCallModal({ company, busy, onSave, onClose }) {
  const [form, setForm] = useState({ title: "", attendees: "", transcript: "" });
  const field = (name) => ({
    value: form[name],
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
  });
  const submit = (e) => {
    e.preventDefault();
    onSave({ ...form, attendees: form.attendees.split(",").map((a) => a.trim()).filter(Boolean) });
  };
  return (
    <dialog open>
      <form onSubmit={submit}>
        <h3>New call — {company}</h3>
        <input placeholder="Title" aria-label="Call title" {...field("title")} />
        <input placeholder="Attendees, comma separated" aria-label="Attendees" {...field("attendees")} />
        <textarea placeholder="Transcript or note" aria-label="Transcript" rows={8} required {...field("transcript")} />
        <div className="actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={busy || !form.transcript.trim()}>Save call</button>
        </div>
      </form>
    </dialog>
  );
}
