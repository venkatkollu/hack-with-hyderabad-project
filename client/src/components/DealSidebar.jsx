export default function DealSidebar({ deals, selectedId, disabled, onSelect, onAddCall }) {
  const groups = [
    ["Active Deals", deals.filter((d) => d.status !== "Won")],
    ["Closed-Won Playbook", deals.filter((d) => d.status === "Won")],
  ];
  const chipClass = (d) =>
    "status-chip" + (d.status === "Won" ? " won" : d.status === "At Risk" ? " risk" : "");
  return (
    <aside className="sidebar">
      {groups.map(([title, items]) => (
        <div key={title}>
          <h3>{title}</h3>
          <ul className="deal-list">
            {items.map((d) => (
              <li key={d.id}>
                <button className="deal-item" disabled={disabled} aria-current={d.id === selectedId}
                  onClick={() => onSelect(d.id)}>
                  <span className="name">{d.company}</span>
                  <span className="meta">
                    <span>${d.arr.toLocaleString()} · {d.callCount} calls</span>
                    <span className={chipClass(d)}>{d.status}</span>
                  </span>
                </button>
              </li>
            ))}
            {!items.length && <li className="empty" style={{ padding: "4px" }}>None yet</li>}
          </ul>
        </div>
      ))}
      <button className="add-call" disabled={disabled || !selectedId} onClick={onAddCall}>Add call</button>
    </aside>
  );
}
