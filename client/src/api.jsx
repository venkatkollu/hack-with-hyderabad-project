const BASE = `${import.meta.env.VITE_API_URL || ""}/api`;

async function request(path, body) {
  const res = await fetch(BASE + path, body && {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

async function seed(onProgress) {
  const res = await fetch(`${BASE}/seed`, { method: "POST" });
  if (!res.ok) throw new Error(`Seeding failed (${res.status})`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let finished = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const lines = (buffer + value).split("\n");
    buffer = lines.pop();
    for (const line of lines.filter(Boolean)) {
      const event = JSON.parse(line);
      if (event.error) throw new Error(event.error);
      if (event.done) finished = true;
      else onProgress(event);
    }
  }
  if (!finished) throw new Error("Seeding stopped before it finished");
}

export const api = {
  health: () => request("/health"),
  deals: () => request("/deals"),
  deal: (id) => request(`/deals/${id}`),
  addCall: (id, call) => request(`/deals/${id}/calls`, call),
  win: (id, tactic) => request(`/deals/${id}/win`, { tactic }),
  analyze: (id, prompt, callId) => request(`/deals/${id}/analyze`, { prompt, callId }),
  seed,
};
