import Resolver from "@forge/resolver";
import { asUser, route } from "@forge/api";
import { kvs } from "@forge/kvs";
import { evaluate, parseLoggerCsv, sampleExcursions, readingsToCsv, BUDGETS } from "./engine.js";
import { formatVerdictReport } from "./report.js";

const resolver = new Resolver();

function runVerdict({ csv, productClass, fridge, source }) {
  const readings = parseLoggerCsv(csv);
  const verdict = evaluate(readings, productClass || "vaccine_2_8");
  const report = formatVerdictReport(verdict, { fridge, source });
  return { verdict, report };
}

resolver.define("getSamples", () =>
  sampleExcursions().map((s) => ({
    id: s.id, label: s.label, productClass: s.productClass,
    csv: readingsToCsv(s.readings),
  }))
);

resolver.define("getProductClasses", () =>
  Object.entries(BUDGETS).map(([value, b]) => ({ value, label: b.label }))
);

resolver.define("evaluate", async ({ payload, context }) => {
  const result = runVerdict(payload);
  const issueKey = context?.extension?.issue?.key;
  if (issueKey) {
    await kvs.set(`verdict:${issueKey}`, {
      ...result, fridge: payload.fridge || null, at: new Date().toISOString(),
    });
  }
  return result;
});

resolver.define("getLastVerdict", async ({ context }) => {
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) return null;
  return (await kvs.get(`verdict:${issueKey}`)) || null;
});

// Write the audit report back to the ticket as a comment (ADF).
resolver.define("postAuditComment", async ({ payload, context }) => {
  const issueKey = payload.issueKey || context?.extension?.issue?.key;
  if (!issueKey) throw new Error("no issue key in context");
  const { report } = runVerdict({ ...payload, source: payload.source || "logger CSV pasted in panel" });
  const paragraphs = report.split("\n").map((line) => ({
    type: "paragraph",
    content: line ? [{ type: "text", text: line }] : [],
  }));
  const res = await asUser().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ body: { type: "doc", version: 1, content: paragraphs } }),
  });
  if (!res.ok) throw new Error(`Jira comment failed: ${res.status} ${await res.text()}`);
  return { ok: true, issueKey, report };
});

export const handler = resolver.getDefinitions();

// Rovo agent action. The agent quotes this result; it never decides.
// Payload fields come from the manifest action inputs.
export async function evaluateExcursionAction(payload) {
  const { verdict, report } = runVerdict({
    csv: payload.csvText,
    productClass: payload.productClass || "vaccine_2_8",
    fridge: payload.fridge,
    source: "logger CSV provided to Rovo agent",
  });
  return {
    decision: verdict.decision,
    mktC: Number(verdict.mktC.toFixed(2)),
    peakC: verdict.peakC,
    hoursOut: Number(verdict.hoursOut.toFixed(1)),
    report,
    instruction: "Quote this verdict and its numbers exactly. Do not soften, upgrade, or re-decide it.",
  };
}
