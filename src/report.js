// Audit report formatter: verdict -> plain text written back to the
// Jira/JSM ticket as a comment, so the decision trail lives on the ticket.
// Every number comes from engine.evaluate(). No LLM.

export const DECISION_LABEL = {
  USE: "USE - stock can be used",
  QUARANTINE: "QUARANTINE - hold stock, confirm with manufacturer",
  DISCARD: "DISCARD - do not use stock",
};

export function formatVerdictReport(verdict, meta = {}) {
  const label = DECISION_LABEL[verdict.decision];
  if (!label) throw new Error(`unknown decision: ${verdict.decision}`);
  const lines = [`ColdChain Verdict: ${label}`];
  if (meta.fridge) lines.push(`Fridge / location: ${meta.fridge}`);
  lines.push(
    `Product class: ${verdict.productLabel || verdict.productClass}`,
    `Readings: ${verdict.readings} over ${verdict.durationHours.toFixed(1)}h`,
    `Mean kinetic temperature: ${verdict.mktC.toFixed(2)}C`,
    `Peak: ${verdict.peakC.toFixed(1)}C | Minimum: ${verdict.minC.toFixed(1)}C`,
    `Time out of ${verdict.rangeC[0].toFixed(0)}-${verdict.rangeC[1].toFixed(0)}C: ` +
      `${verdict.hoursOut.toFixed(1)}h (${verdict.budgetUsedPct.toFixed(0)}% of illustrative budget)`,
    `Reason: ${verdict.reasons.join("; ")}`,
  );
  if (meta.source) lines.push(`Source: ${meta.source}`);
  lines.push(
    "Decision by deterministic stability-budget rules (MKT per USP <1079>), not by AI. " +
    "Budgets are illustrative; confirm against the manufacturer's stability data."
  );
  return lines.join("\n");
}
