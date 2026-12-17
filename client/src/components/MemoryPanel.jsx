export default function MemoryPanel({ memories, reflection }) {
  const banks = [
    ["Deal memory", memories.dealMemories, reflection.deal],
    ["Sales playbook", memories.playbookMemories, reflection.playbook],
  ];
  return (
    <details className="trace">
      <summary>
        Hindsight Memory Trace ({memories.dealMemories.length} deal · {memories.playbookMemories.length} playbook)
      </summary>
      <div className="trace-body">
        {banks.map(([title, items, synthesis]) => (
          <div key={title} className="trace-bank">
            <h4>{title}</h4>
            {items.length ? (
              <ul>
                {items.map((m) => (
                  <li key={m.id}>
                    {m.text}
                    {m.metadata?.title && <span className="tag">{m.metadata.title}</span>}
                    {m.metadata?.company && <span className="tag">{m.metadata.company}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">No memories recalled.</p>
            )}
            <p className="reflection">reflect(): {synthesis}</p>
          </div>
        ))}
      </div>
    </details>
  );
}
