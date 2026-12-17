const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const won = (id, company, arr, age, objection, competitor, tactic, outcome) => ({
  id, company, arr, stage: "Closed-Won", status: "Won", closedAt: daysAgo(age),
  stakeholders: [], calls: [], win: { objection, competitor, tactic, outcome },
});

module.exports = {
  deals: [
    won("cloudnova", "CloudNova Systems", 84000, 210,
      "CFO pushed back on per-seat pricing", "AcmeScale",
      "Proposed a 60-day paid pilot capped at 15 seats with usage-based rollover",
      "Pilot gave the CFO ROI evidence and converted to an $84,000 ARR contract"),
    won("meridian", "Meridian Logistics", 120000, 150,
      "Security/IT lead blocked procurement over SOC 2 Type II and EU data residency", "None recorded",
      "Shared the trust portal early and offered a dedicated Frankfurt region deployment",
      "Security approved and the deal closed at $120,000 ARR"),
    won("vantahealth", "VantaHealth Labs", 65000, 90,
      "VP of Ops feared onboarding disruption during Q4", "None recorded",
      "Assigned a dedicated solutions engineer and a phased 2-week rollout plan",
      "Ops signed off and the deal closed at $65,000 ARR"),
    {
      id: "northstar", company: "Northstar FinTech", arr: 95000, stage: "Negotiation", status: "At Risk",
      stakeholders: ["Maya Patel (VP Engineering)", "David Chen (CFO)"],
      calls: [
        {
          id: "c1", title: "Discovery", date: daysAgo(14), attendees: ["Maya Patel", "Sam Rivera (AE)"],
          transcript:
            "Sam: What would make this quarter a success for your team?\n" +
            "Maya: Cutting CI/CD incident time. A broken pipeline costs us about half a day.\n" +
            "Sam: Are you looking at other options?\n" +
            "Maya: We evaluated AcmeScale too. One thing to flag: our Dublin office has a strict EU data requirement.\n" +
            "Sam: Noted. I'll come back to you on data residency.",
        },
        {
          id: "c2", title: "Pricing & Security", date: daysAgo(7),
          attendees: ["David Chen", "Maya Patel", "Sam Rivera (AE)"],
          transcript:
            "Sam: The quote is $95,000 a year, priced per seat.\n" +
            "David: Annual per-seat pricing is a problem. We pay for seats that sit idle.\n" +
            "David: Budget is frozen unless I see proof of ROI first.\n" +
            "Maya: I also need to go back to InfoSec before we move.\n" +
            "Sam: Understood. I'll send the quote over.",
        },
        {
          id: "c3", title: "Stalled Check-in", date: daysAgo(0), attendees: ["Maya Patel"],
          transcript:
            "Note: David hasn't replied to the quote. Maya mentioned leadership is leaning toward " +
            "renewing AcmeScale because procurement is already cleared.",
        },
      ],
    },
  ],
};
