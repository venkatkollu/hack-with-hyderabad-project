import { useEffect, useState } from "react";
import { api } from "./api.jsx";
import DealSidebar from "./components/DealSidebar.jsx";
import TranscriptFeed from "./components/TranscriptFeed.jsx";
import CompareView from "./components/CompareView.jsx";
import MemoryPanel from "./components/MemoryPanel.jsx";
import AddCallModal from "./components/AddCallModal.jsx";

const PROMPTS = {
  "Rescue this deal (Follow-up Email)": "Write a follow-up email that rescues this deal.",
  "Pre-call Brief for Next Meeting": "Write a pre-call brief for the next meeting.",
  "Objection Handling Strategy": "Give an objection handling strategy.",
};

export default function App() {
  const [health, setHealth] = useState(null);
  const [deals, setDeals] = useState([]);
  const [deal, setDeal] = useState(null);
  const [asOf, setAsOf] = useState("");
  const [result, setResult] = useState(null);
  const [curve, setCurve] = useState({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);

  async function run(label, task) {
    setBusy(label);
    setError("");
    try {
      await task();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy("");
    }
  }

  async function select(id) {
    const next = await api.deal(id);
    setDeal(next);
    setAsOf("");
  }

  useEffect(() => {
    run("Loading deals", async () => {
      setHealth(await api.health());
      const list = await api.deals();
      setDeals(list);
      const first = list.find((d) => d.status !== "Won") || list[0];
      if (first) await select(first.id);
    });
  }, []);

  const refresh = async (id) => {
    setDeals(await api.deals());
    await select(id);
  };

  const analyze = (prompt) =>
    run("Analyzing with and without memory", async () => {
      const callId = asOf || deal.calls.at(-1)?.id;
      const data = await api.analyze(deal.id, prompt, callId);
      setResult({ ...data, dealId: deal.id });
      setCurve((c) => ({ ...c, [`${deal.id}:${callId}`]: data.recalledMemories.dealMemories.length }));
    });

  const markWon = () => {
    const tactic = window.prompt("Which tactic won this deal?");
    if (tactic?.trim()) {
      run("Teaching the playbook", async () => {
        await api.win(deal.id, tactic);
        await refresh(deal.id);
      });
    }
  };

  const shown = result?.dealId === deal?.id ? result : null;

  return (
    <main>
      <header className="appbar">
        <span className="brand-mark"><h1>DealPulse</h1></span>
        <span className={`badge ${health?.hindsightReachable ? "on" : "off"}`}>
          Hindsight {health?.hindsightReachable ? "connected" : "not connected"}
        </span>
        <span className={`badge ${health?.llmConfigured ? "on" : "off"}`}>
          {health?.llmConfigured ? `${health.provider} · ${health.model}` : "LLM not configured"}
        </span>
        <span className="spacer" />
        {deal && <span className="value">${deal.arr.toLocaleString()} ARR</span>}
        <button className="primary" disabled={!!busy} onClick={() =>
          run("Seeding memory", () =>
            api.seed((p) => setBusy(`${p.step}/${p.total} ${p.message}`)))}>
          Seed Demo Memory
        </button>
      </header>

      {busy && <p className="status" role="status">{busy}…</p>}
      {error && <p className="alert" role="alert">{error}</p>}

      <div className="layout">
      <DealSidebar deals={deals} selectedId={deal?.id} disabled={!!busy}
        onSelect={(id) => run("Loading deal", () => select(id))}
        onAddCall={() => setAdding(true)} />

      {deal && (
        <section className="panel">
          <div className="deal-head">
            <h2>{deal.company}</h2>
            <p className="sub">
              {deal.stage} · {deal.stakeholders.length ? deal.stakeholders.join(", ") : "No stakeholders recorded"}
            </p>
            {deal.win
              ? <p className="win-note">Won — winning tactic: {deal.win.tactic}</p>
              : <p><button disabled={!!busy} onClick={markWon}>Mark Deal Won &amp; Teach Playbook</button></p>}
          </div>

          <TranscriptFeed calls={deal.calls} />

          {deal.calls.length > 0 && (
            <div className="controls">
              <span className="section-title">Run analysis</span>
              <div className="controls-row">
                <label>
                  Memory as of
                  <select value={asOf} onChange={(e) => setAsOf(e.target.value)}>
                    <option value="">latest call</option>
                    {deal.calls.map((c, i) => <option key={c.id} value={c.id}>Call {i + 1}: {c.title}</option>)}
                  </select>
                </label>
                {Object.entries(PROMPTS).map(([label, prompt]) => (
                  <button key={label} disabled={!!busy} onClick={() => analyze(prompt)}>{label}</button>
                ))}
              </div>
              <ul className="curve">
                {deal.calls.map((c, i) => {
                  const count = curve[`${deal.id}:${c.id}`];
                  return count === undefined ? null :
                    <li key={c.id}>After call {i + 1}: {count} memories recalled</li>;
                })}
              </ul>
            </div>
          )}

          {shown && <CompareView result={shown} />}
          {shown && <MemoryPanel memories={shown.recalledMemories} reflection={shown.reflection} />}
        </section>
      )}
      </div>

      {adding && deal && (
        <AddCallModal company={deal.company} busy={!!busy} onClose={() => setAdding(false)}
          onSave={async (call) => {
            const ok = await run("Retaining call in Hindsight", async () => {
              await api.addCall(deal.id, call);
              await refresh(deal.id);
            });
            if (ok) setAdding(false);
          }} />
      )}
    </main>
  );
}
