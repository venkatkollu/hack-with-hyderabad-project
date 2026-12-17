const { HindsightClient } = require("@vectorize-io/hindsight-client");

let client;
function getClient() {
  if (!process.env.HINDSIGHT_API_URL) throw new Error("HINDSIGHT_API_URL is not set in server/.env");
  client ??= new HindsightClient({
    baseUrl: process.env.HINDSIGHT_API_URL,
    apiKey: process.env.HINDSIGHT_API_KEY || undefined,
  });
  return client;
}

async function call(label, ms, fn) {
  const signal = AbortSignal.timeout(ms);
  try {
    return await fn(getClient(), signal);
  } catch (e) {
    const reason = signal.aborted ? `timed out after ${ms / 1000}s` : e.message;
    throw Object.assign(new Error(`Hindsight ${label} failed: ${reason}`), { status: 502 });
  }
}

module.exports = {
  createBank: (bankId, name, mission) =>
    call("createBank", 30000, (c, signal) =>
      c.createBank(bankId, { name, reflectMission: mission, retainMission: mission, signal })),

  // documentId makes re-seeding replace a document instead of duplicating it
  retain: (bankId, content, options) =>
    call("retain", 120000, (c, signal) => c.retain(bankId, content, { ...options, signal })),

  recall: (bankId, query, options) =>
    call("recall", 45000, async (c, signal) => {
      // Hindsight caps recall queries at about 500 tokens
      const res = await c.recall(bankId, query.slice(0, 1500), { budget: "mid", ...options, signal });
      return res.results || [];
    }),

  reflect: (bankId, query, options) =>
    call("reflect", 90000, async (c, signal) =>
      (await c.reflect(bankId, query, { budget: "low", ...options, signal })).text),

  ping: () => call("ping", 4000, (c, signal) => c.getVersion({ signal })),
};
