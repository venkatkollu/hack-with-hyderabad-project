const router = require("express").Router();
const memory = require("../services/hindsight");
const { askJSON, model, configured, provider } = require("../services/llm");
const { load, save, seed } = require("../services/store");

const PLAYBOOK = "sales-playbook";
const bankOf = (id) => `deal-${id}`;
const fail = (status, message) => Object.assign(new Error(message), { status });

function findDeal(db, id) {
  const deal = db.deals.find((d) => d.id === id);
  if (!deal) throw fail(404, "Deal not found");
  return deal;
}

const createPlaybook = () =>
  memory.createBank(PLAYBOOK, "Sales Playbook",
    "Remember objections, competitors, winning tactics and outcomes from closed-won B2B deals.");

const createDealBank = (deal) =>
  memory.createBank(bankOf(deal.id), deal.company,
    "Track objections, budget concerns, competitors, stakeholder concerns, requirements and commitments.");

const retainCall = (deal, c) =>
  memory.retain(bankOf(deal.id),
    `Sales call "${c.title}" with ${deal.company} on ${c.date.slice(0, 10)}. ` +
    `Attendees: ${c.attendees.join(", ")}.\n${c.transcript}`,
    {
      timestamp: c.date, context: "sales call transcript", documentId: `${deal.id}-${c.id}`,
      tags: [`call:${c.id}`], metadata: { dealId: deal.id, callId: c.id, title: c.title },
    });

const retainWin = (deal) =>
  memory.retain(PLAYBOOK,
    `Closed-won deal: ${deal.company} ($${deal.arr} ARR). Objection: ${deal.win.objection}. ` +
    `Competitor: ${deal.win.competitor}. Winning tactic: ${deal.win.tactic}. Outcome: ${deal.win.outcome}.`,
    {
      timestamp: deal.closedAt, context: "closed-won lesson", documentId: `win-${deal.id}`,
      metadata: { dealId: deal.id, company: deal.company },
    });

router.get("/health", async (_req, res) => {
  const hindsightConfigured = Boolean(process.env.HINDSIGHT_API_URL);
  const hindsightReachable = hindsightConfigured && (await memory.ping().then(() => true, () => false));
  res.json({
    ok: true, hindsightConfigured, hindsightReachable,
    llmConfigured: configured(), provider: provider(), model: model(),
  });
});

router.get("/deals", (_req, res) =>
  res.json(load().deals.map(({ calls, ...d }) => ({ ...d, callCount: calls.length }))));

router.get("/deals/:id", (req, res) => res.json(findDeal(load(), req.params.id)));

// Streams one JSON line per step so the UI can show memory filling up live
router.post("/seed", async (_req, res) => {
  const wins = seed.deals.filter((d) => d.win);
  const active = seed.deals.filter((d) => !d.win);
  const steps = [
    ["Creating playbook bank", createPlaybook],
    ...wins.map((d) => [`Teaching playbook: ${d.company}`, () => retainWin(d)]),
    ...active.flatMap((d) => [
      [`Creating memory bank: ${d.company}`, () => createDealBank(d)],
      ...d.calls.map((c) => [`Remembering ${d.company}: ${c.title}`, () => retainCall(d, c)]),
    ]),
  ];
  res.setHeader("Content-Type", "application/x-ndjson");
  const send = (line) => res.write(JSON.stringify(line) + "\n");
  try {
    for (const [i, [message, run]] of steps.entries()) {
      send({ step: i + 1, total: steps.length, message });
      await run();
    }
    send({ done: true });
  } catch (e) {
    send({ error: e.message });
  }
  res.end();
});

router.post("/deals/:id/calls", async (req, res) => {
  const { title, transcript, attendees = [] } = req.body || {};
  if (!transcript?.trim()) throw fail(400, "Transcript is required");
  const deal = findDeal(load(), req.params.id);
  const call = {
    id: `c${Date.now()}`, title: title?.trim() || "Call note", date: new Date().toISOString(),
    attendees, transcript: transcript.trim(),
  };
  await createDealBank(deal);
  await retainCall(deal, call); // retain first, so a failure can be retried without duplicates
  const db = load();
  findDeal(db, deal.id).calls.push(call);
  save(db);
  res.status(201).json(call);
});

router.post("/deals/:id/win", async (req, res) => {
  const { tactic, objection } = req.body || {};
  if (!tactic?.trim()) throw fail(400, "Winning tactic is required");
  const deal = findDeal(load(), req.params.id);
  if (deal.win) throw fail(409, "Deal is already won");

  const found = await memory.recall(bankOf(deal.id), "Main objections and competitors in this deal");
  const update = {
    stage: "Closed-Won", status: "Won", closedAt: new Date().toISOString(),
    win: {
      objection: objection?.trim() || found.slice(0, 6).map((m) => m.text).join("; ") || "Not recorded",
      competitor: "See objection notes",
      tactic: tactic.trim(),
      outcome: "Closed-Won",
    },
  };
  await createPlaybook();
  await retainWin({ ...deal, ...update });
  const db = load();
  const saved = Object.assign(findDeal(db, deal.id), update);
  save(db);
  res.json(saved);
});

router.post("/deals/:id/analyze", async (req, res) => {
  const { prompt, callId } = req.body || {};
  if (!prompt?.trim()) throw fail(400, "Prompt is required");
  const deal = findDeal(load(), req.params.id);
  const index = callId ? deal.calls.findIndex((c) => c.id === callId) : deal.calls.length - 1;
  const latest = deal.calls[index];
  if (!latest) throw fail(400, "This deal has no such call");

  // Memory is limited to calls up to the selected one, which shows the learning curve
  const scope = {
    tags: deal.calls.slice(0, index + 1).map((c) => `call:${c.id}`),
    tagsMatch: "any_strict",
  };
  const note = `Latest call note (${latest.title}):\n${latest.transcript}`;

  const baseline = askJSON(
    'You are a B2B sales assistant. Use only the note provided. JSON keys: "riskSummary" (string), "deliverable" (string).',
    `${note}\n\nRequest: ${prompt}`);

  const withHindsight = (async () => {
    const dealMemories = await memory.recall(bankOf(deal.id),
      `Objections, budget, competitors, security requirements, stakeholder concerns, commitments. ${prompt}`, scope);
    const issues = dealMemories.slice(0, 10).map((m) => m.text).join("; ");
    const playbookQuery = `Winning tactics for these objections and competitors: ${issues || latest.transcript}`;

    const [playbookMemories, dealReflection, playbookReflection] = await Promise.all([
      memory.recall(PLAYBOOK, playbookQuery),
      memory.reflect(bankOf(deal.id), "Which concerns, requirements and promises are still unresolved?", scope),
      memory.reflect(PLAYBOOK, playbookQuery.slice(0, 1500)),
    ]);

    const list = (items) => items.map((m) => `- ${m.text}`).join("\n") || "- none";
    const answer = await askJSON(
      "You are DealPulse, a deal rescue assistant. Ground every claim in the context. Do not invent facts, " +
      "discounts or certifications. A tactic from a past deal is a proposal to offer, not something already agreed. " +
      "Never name other customers in customer-facing text. JSON keys: " +
      '"riskSummary" (string), "missedThreads" (string array), "tactic" (string, naming the past deal it comes from), ' +
      '"deliverable" (string: the email, brief or strategy requested, using real stakeholder names).',
      `Deal: ${deal.company}, $${deal.arr} ARR\n${note}\n\nDeal memories:\n${list(dealMemories)}\n\n` +
      `Unresolved (reflection):\n${dealReflection}\n\nPlaybook memories:\n${list(playbookMemories)}\n\n` +
      `Playbook reflection:\n${playbookReflection}\n\nRequest: ${prompt}`);

    return {
      withMemory: answer,
      recalledMemories: { dealMemories, playbookMemories },
      reflection: { deal: dealReflection, playbook: playbookReflection },
    };
  })();

  const [withoutMemory, rest] = await Promise.all([
    baseline,
    withHindsight.catch((e) => {
      if (/Bank .* not found/i.test(e.message)) {
        throw fail(409, "Deal memory has not been seeded in this Hindsight instance. Click Seed Demo Memory, wait for it to finish, then run analysis again.");
      }
      throw e;
    }),
  ]);
  res.json({ withoutMemory, ...rest });
});

module.exports = router;
