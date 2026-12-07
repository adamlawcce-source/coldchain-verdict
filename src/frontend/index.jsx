import React, { useEffect, useState } from "react";
import ForgeReconciler, {
  Box, Button, Heading, Inline, Lozenge, SectionMessage, Select,
  Spinner, Stack, Text, TextArea, Textfield,
} from "@forge/react";
import { invoke } from "@forge/bridge";

const LOZENGE = { USE: "success", QUARANTINE: "moved", DISCARD: "removed" };

function App() {
  const [samples, setSamples] = useState([]);
  const [classes, setClasses] = useState([]);
  const [csv, setCsv] = useState("");
  const [productClass, setProductClass] = useState("vaccine_2_8");
  const [fridge, setFridge] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [posted, setPosted] = useState(false);

  useEffect(() => {
    invoke("getSamples").then(setSamples).catch(() => {});
    invoke("getProductClasses").then(setClasses).catch(() => {});
    invoke("getLastVerdict").then((last) => { if (last) setResult(last); }).catch(() => {});
  }, []);

  const run = async () => {
    setBusy(true); setError(null); setPosted(false);
    try {
      setResult(await invoke("evaluate", { csv, productClass, fridge }));
    } catch (e) {
      setError(String(e.message || e));
    } finally { setBusy(false); }
  };

  const postComment = async () => {
    setBusy(true); setError(null);
    try {
      await invoke("postAuditComment", { csv, productClass, fridge });
      setPosted(true);
    } catch (e) {
      setError(String(e.message || e));
    } finally { setBusy(false); }
  };

  const v = result?.verdict;

  return (
    <Stack space="space.200">
      <Heading as="h3">ColdChain Verdict</Heading>
      <Text>
        Paste a temperature-logger CSV (timestamp,temp_c or hours,temp_c).
        The verdict is computed by deterministic stability-budget rules and
        mean kinetic temperature (USP &lt;1079&gt;) — not by AI. Budgets are
        illustrative; confirm against manufacturer stability data.
      </Text>

      <Inline space="space.100" shouldWrap>
        {samples.map((s) => (
          <Button key={s.id} appearance="subtle" onClick={() => {
            setCsv(s.csv); setProductClass(s.productClass); setResult(null);
          }}>
            {s.label}
          </Button>
        ))}
      </Inline>

      <Textfield label="Fridge / location" value={fridge}
        onChange={(e) => setFridge(e.target.value)} placeholder="Fridge 3, pharmacy" />
      <Select label="Product class" value={productClass}
        options={classes.map((c) => ({ label: c.label, value: c.value }))}
        onChange={(opt) => setProductClass(opt.value)} />
      <TextArea label="Logger CSV" value={csv} minimumRows={8}
        onChange={(e) => setCsv(e.target.value)}
        placeholder={"timestamp,temp_c\n2026-12-07T00:00:00Z,5.1\n2026-12-07T01:00:00Z,5.4"} />

      <Inline space="space.100">
        <Button appearance="primary" isDisabled={busy || !csv.trim()} onClick={run}>
          Evaluate excursion
        </Button>
        <Button isDisabled={busy || !v} onClick={postComment}>
          Post audit comment to ticket
        </Button>
        {busy && <Spinner />}
      </Inline>

      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
      {posted && (
        <SectionMessage appearance="confirmation">
          <Text>Audit comment posted to this ticket.</Text>
        </SectionMessage>
      )}

      {v && (
        <Box>
          <Stack space="space.100">
            <Inline space="space.100" alignBlock="center">
              <Lozenge appearance={LOZENGE[v.decision]}>{v.decision}</Lozenge>
              <Text>{v.reasons.join("; ")}</Text>
            </Inline>
            <Text>Mean kinetic temperature: {v.mktC.toFixed(2)}C</Text>
            <Text>Peak {v.peakC.toFixed(1)}C · Minimum {v.minC.toFixed(1)}C</Text>
            <Text>
              Out of {v.rangeC[0]}-{v.rangeC[1]}C: {v.hoursOut.toFixed(1)}h
              ({v.budgetUsedPct.toFixed(0)}% of illustrative budget)
            </Text>
            <Text>{v.readings} readings over {v.durationHours.toFixed(1)}h</Text>
          </Stack>
        </Box>
      )}
    </Stack>
  );
}

ForgeReconciler.render(<App />);
