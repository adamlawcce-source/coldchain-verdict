import test from "node:test";
import assert from "node:assert";
import { meanKineticTempC, evaluate, parseLoggerCsv, sampleExcursions } from "../src/engine.js";
import { formatVerdictReport } from "../src/report.js";

test("MKT of constant temperature equals that temperature", () => {
  assert.ok(Math.abs(meanKineticTempC(Array(10).fill(5.0)) - 5.0) < 0.01);
});

test("MKT weights warm readings more than arithmetic mean", () => {
  const temps = [5, 5, 5, 25];
  const mean = temps.reduce((a, b) => a + b) / temps.length;
  assert.ok(meanKineticTempC(temps) > mean);
});

test("in-range night is USE", () => {
  const v = evaluate(sampleExcursions()[0].readings);
  assert.strictEqual(v.decision, "USE");
  assert.strictEqual(v.hoursOut, 0);
});

test("door ajar 2h is QUARANTINE within budget", () => {
  const v = evaluate(sampleExcursions()[1].readings);
  assert.strictEqual(v.decision, "QUARANTINE");
  assert.ok(v.hoursOut > 0 && v.hoursOut <= v.maxHoursOut);
});

test("compressor failure overnight is DISCARD", () => {
  const v = evaluate(sampleExcursions()[2].readings);
  assert.strictEqual(v.decision, "DISCARD");
  assert.ok(v.hoursOut > v.maxHoursOut);
});

test("peak above hard limit is DISCARD even if brief", () => {
  const v = evaluate([{ hours: 0, tempC: 5 }, { hours: 0.5, tempC: 31 }, { hours: 1, tempC: 5 }]);
  assert.strictEqual(v.decision, "DISCARD");
});

test("freezing a vaccine is DISCARD", () => {
  const v = evaluate([{ hours: 0, tempC: 5 }, { hours: 1, tempC: -1 }, { hours: 2, tempC: 5 }]);
  assert.strictEqual(v.decision, "DISCARD");
  assert.match(v.reasons[0], /freezing/);
});

test("CSV with hours column parses and evaluates", () => {
  const readings = parseLoggerCsv("hours,temp_c\n0,5.0\n1,12.0\n3,5.0\n4,5.0\n");
  assert.strictEqual(evaluate(readings).decision, "QUARANTINE");
});

test("CSV with ISO timestamps converts to hours", () => {
  const readings = parseLoggerCsv(
    "timestamp,temp_c\n2026-12-07T00:00:00Z,5.0\n2026-12-07T02:00:00Z,12.0\n2026-12-07T03:00:00Z,5.0\n"
  );
  assert.strictEqual(readings[1].hours, 2);
  assert.strictEqual(evaluate(readings).decision, "QUARANTINE");
});

test("bad CSV throws a clear error", () => {
  assert.throws(() => parseLoggerCsv("foo,bar\n1,2\n3,4\n"), /temp_c/);
  assert.throws(() => parseLoggerCsv("hours,temp_c\n0,warm\n1,5\n"), /bad temperature/);
});

test("frozen class uses its own range", () => {
  const v = evaluate(
    [{ hours: 0, tempC: -20 }, { hours: 4, tempC: -19 }, { hours: 8, tempC: -21 }],
    "frozen_-20"
  );
  assert.strictEqual(v.decision, "USE");
});

test("audit report contains decision and numbers, no AI claim", () => {
  const v = evaluate(sampleExcursions()[1].readings);
  const report = formatVerdictReport(v, { fridge: "Fridge 3" });
  assert.match(report, /QUARANTINE/);
  assert.match(report, /Mean kinetic temperature:/);
  assert.match(report, /not by AI/);
  assert.match(report, /Fridge 3/);
});
