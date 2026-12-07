// ColdChain Verdict — deterministic temperature-excursion engine.
// No LLM anywhere in the decision. Mean kinetic temperature (MKT) follows
// the Arrhenius form used by USP <1079> / WHO cold-chain guidance with the
// conventional activation energy of 83.144 kJ/mol.
//
// Stability budgets below are ILLUSTRATIVE per product class for the demo.
// They are labelled as such in the UI and README: a real deployment must
// replace them with the manufacturer's published stability data for the
// exact product. The engine structure (range, time-out budget, hard peak)
// is how those tables are applied in practice.

const R = 8.314462618; // J/mol/K
const DH = 83144.0; // J/mol

export const BUDGETS = {
  vaccine_2_8: {
    label: "Vaccine / biologic 2-8C",
    lowC: 2.0, highC: 8.0, maxHoursOut: 4.0, maxPeakC: 25.0, freezeC: 0.0,
  },
  insulin_2_8: {
    label: "Insulin 2-8C",
    lowC: 2.0, highC: 8.0, maxHoursOut: 8.0, maxPeakC: 30.0, freezeC: 0.0,
  },
  "frozen_-20": {
    label: "Frozen -20C",
    lowC: -25.0, highC: -15.0, maxHoursOut: 2.0, maxPeakC: -5.0, freezeC: null,
  },
};

export function meanKineticTempC(tempsC) {
  if (!tempsC.length) throw new Error("no readings");
  const terms = tempsC.map((t) => Math.exp(-DH / (R * (t + 273.15))));
  const avg = terms.reduce((a, b) => a + b, 0) / terms.length;
  return DH / R / -Math.log(avg) - 273.15;
}

// readings: [{ hours, tempC }] — hours from logger start, any order.
export function evaluate(readings, productClass = "vaccine_2_8") {
  if (!Array.isArray(readings) || readings.length < 2) {
    throw new Error("need at least 2 readings");
  }
  const budget = BUDGETS[productClass];
  if (!budget) throw new Error(`unknown product class: ${productClass}`);
  const sorted = [...readings].sort((a, b) => a.hours - b.hours);
  const { lowC, highC, maxHoursOut, maxPeakC, freezeC } = budget;
  const temps = sorted.map((r) => r.tempC);
  const peakC = Math.max(...temps);
  const minC = Math.min(...temps);
  let hoursOut = 0;
  let hoursAbove = 0;
  let hoursBelow = 0;
  for (let i = 0; i + 1 < sorted.length; i++) {
    const dt = Math.max(0, sorted[i + 1].hours - sorted[i].hours);
    const t = sorted[i].tempC;
    if (t > highC) { hoursOut += dt; hoursAbove += dt; }
    else if (t < lowC) { hoursOut += dt; hoursBelow += dt; }
  }
  const base = {
    productClass,
    productLabel: budget.label,
    rangeC: [lowC, highC],
    readings: sorted.length,
    durationHours: sorted[sorted.length - 1].hours - sorted[0].hours,
    mktC: meanKineticTempC(temps),
    peakC, minC, hoursOut, hoursAbove, hoursBelow,
    maxHoursOut, maxPeakC,
    budgetUsedPct: maxHoursOut > 0 ? (hoursOut / maxHoursOut) * 100 : 0,
  };
  if (freezeC !== null && minC <= freezeC) {
    return { ...base, decision: "DISCARD",
      reasons: [`minimum ${minC.toFixed(1)}C reached freezing point ${freezeC.toFixed(0)}C; freeze-sensitive product`] };
  }
  if (peakC > maxPeakC) {
    return { ...base, decision: "DISCARD",
      reasons: [`peak ${peakC.toFixed(1)}C exceeds hard limit ${maxPeakC.toFixed(0)}C`] };
  }
  if (hoursOut === 0) {
    return { ...base, decision: "USE",
      reasons: [`all readings inside ${lowC.toFixed(0)}-${highC.toFixed(0)}C`] };
  }
  if (hoursOut <= maxHoursOut) {
    return { ...base, decision: "QUARANTINE",
      reasons: [`${hoursOut.toFixed(1)}h out of range, within ${maxHoursOut.toFixed(0)}h illustrative budget; hold stock and confirm with manufacturer`] };
  }
  return { ...base, decision: "DISCARD",
    reasons: [`${hoursOut.toFixed(1)}h out of range exceeds ${maxHoursOut.toFixed(0)}h illustrative budget`] };
}

// Logger CSV: header with temp_c (or temperature/temp) plus timestamp
// (ISO) or hours. Extra columns ignored, blank lines skipped.
export function parseLoggerCsv(text) {
  const lines = String(text).split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 3) throw new Error("CSV needs a header and at least 2 rows");
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const tempIdx = header.findIndex((h) =>
    ["temp_c", "temperature_c", "temp", "temperature"].includes(h));
  const hoursIdx = header.indexOf("hours");
  const tsIdx = header.findIndex((h) => ["timestamp", "time", "datetime"].includes(h));
  if (tempIdx === -1) throw new Error("CSV has no temp_c column");
  if (hoursIdx === -1 && tsIdx === -1) throw new Error("CSV needs a timestamp or hours column");
  const rows = lines.slice(1).map((line, i) => {
    const cells = line.split(",").map((c) => c.trim());
    const tempC = Number(cells[tempIdx]);
    if (!Number.isFinite(tempC)) throw new Error(`bad temperature on row ${i + 2}`);
    if (hoursIdx !== -1) {
      const hours = Number(cells[hoursIdx]);
      if (!Number.isFinite(hours)) throw new Error(`bad hours on row ${i + 2}`);
      return { hours, tempC };
    }
    const ms = Date.parse(cells[tsIdx]);
    if (!Number.isFinite(ms)) throw new Error(`bad timestamp on row ${i + 2}`);
    return { ms, tempC };
  });
  let readings;
  if (hoursIdx !== -1) readings = rows;
  else {
    const t0 = rows[0].ms;
    readings = rows.map((r) => ({ hours: (r.ms - t0) / 3600000, tempC: r.tempC }));
  }
  readings.sort((a, b) => a.hours - b.hours);
  return readings;
}

export function readingsToCsv(readings) {
  return ["hours,temp_c", ...readings.map((r) => `${r.hours},${r.tempC}`)].join("\n");
}

// Three scripted demo excursions (sample-data loader + video).
export function sampleExcursions() {
  const hourly = (temps) => temps.map((tempC, hours) => ({ hours, tempC }));
  return [
    { id: "normal-night", label: "Normal night, fridge 3", productClass: "vaccine_2_8",
      readings: hourly([5.1, 4.8, 5.4, 6.0, 5.6, 5.2, 4.9, 5.0]) },
    { id: "door-ajar", label: "Door left ajar 2 hours", productClass: "vaccine_2_8",
      readings: hourly([5.0, 5.3, 9.8, 12.4, 7.1, 5.4, 5.1]) },
    { id: "compressor-failure", label: "Compressor failure overnight", productClass: "vaccine_2_8",
      readings: hourly([5.2, 6.1, 8.9, 12.7, 16.3, 19.8, 22.1, 23.4, 21.0, 14.2, 8.4, 5.6]) },
  ];
}
