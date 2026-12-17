export default function TranscriptFeed({ calls }) {
  if (!calls.length) return <p className="empty">No calls recorded for this deal.</p>;
  return (
    <div>
      <div className="section-title" style={{ marginBottom: 8 }}>Call history</div>
      <ol className="calls">
        {calls.map((c, i) => (
          <li key={c.id} className="call">
            <div className="call-head">
              <h4>{i + 1}. {c.title}</h4>
              <span className="date">{new Date(c.date).toLocaleDateString(undefined,
                { year: "numeric", month: "short", day: "numeric" })}</span>
            </div>
            {c.attendees.length > 0 && <p className="attendees">{c.attendees.join(", ")}</p>}
            <p className="transcript">{c.transcript}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
