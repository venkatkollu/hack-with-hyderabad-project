const text = (value) => (typeof value === "string" ? value : JSON.stringify(value, null, 2));

function Answer({ title, data, memory }) {
  return (
    <article className={`answer${memory ? " memory" : ""}`}>
      <h3>{title}</h3>
      {data.riskSummary && <p className="risk">{text(data.riskSummary)}</p>}
      {Array.isArray(data.missedThreads) && data.missedThreads.length > 0 && (
        <ul>{data.missedThreads.map((t, i) => <li key={i}>{text(t)}</li>)}</ul>
      )}
      {data.tactic && <p className="tactic">Rescue tactic: {text(data.tactic)}</p>}
      {data.deliverable && <pre className="deliverable">{text(data.deliverable)}</pre>}
    </article>
  );
}

export default function CompareView({ result }) {
  return (
    <div>
      <div className="section-title" style={{ marginBottom: 8 }}>Memory OFF vs Memory ON</div>
      <div className="compare">
        <Answer title="Without Memory · Generic LLM" data={result.withoutMemory || {}} />
        <Answer title="With Hindsight Memory · DealPulse" data={result.withMemory || {}} memory />
      </div>
    </div>
  );
}
