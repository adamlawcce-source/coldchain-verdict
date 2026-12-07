# ColdChain Verdict

**Codegeist 2026 entry — Apps for Specialized Industries + Best Agents (Rovo) bonus.**
By Ts Studio (Adam Lawce).

A clinic fridge goes out of 2–8 °C overnight. In the morning someone must
decide: use the vaccine stock, quarantine it, or throw it away. Today that
decision is phone calls, stability-budget PDFs, and guesswork. Wrong calls
waste expensive stock — or risk patients.

ColdChain Verdict puts the decision on the Jira/JSM ticket where the
excursion is already being handled:

1. Paste the temperature-logger CSV (`timestamp,temp_c` or `hours,temp_c`)
   into the issue panel — or load one of three sample excursions.
2. A deterministic engine computes **mean kinetic temperature** (Arrhenius
   form, USP <1079>, activation energy 83.144 kJ/mol), peak/minimum, hours
   out of range, and stability-budget consumption.
3. Verdict: **USE / QUARANTINE / DISCARD**, with the numbers shown.
4. One click posts the full audit report as a ticket comment, so the
   decision trail lives on the ticket.
5. A **Rovo agent** answers "can we use fridge 3 stock?" by calling the
   same engine and quoting the verdict exactly. The agent never decides.

## Honest limits

- Stability budgets per product class are **illustrative** for this demo and
  labelled as such in the UI. A production deployment must replace them
  with the manufacturer's published stability data for the exact product.
- No LLM is involved in any verdict. That is the point: the decision is
  auditable arithmetic, and the Rovo agent is a read-only quoting layer.

## Architecture

- `src/engine.js` — pure deterministic engine (MKT, budgets, CSV parser,
  sample excursions). No dependencies.
- `src/report.js` — audit-report formatter for the ticket comment.
- `src/index.js` — Forge resolver (evaluate, samples, last verdict per
  issue in Forge KVS, post audit comment via Jira REST as the user) and
  the Rovo action handler.
- `src/frontend/index.jsx` — UI Kit issue panel.
- `manifest.yml` — `jira:issuePanel`, `rovo:agent`, `action`, `function`.
  Scopes: `read:jira-work`, `write:jira-work`, `storage:app`.

## Tests

```
npm test   # 12 tests, node:test, no network
```

Covers MKT properties, all three verdicts, hard-peak and freeze discards,
both CSV formats, bad-input errors, frozen product class, audit report.

## Deploy (developer site)

Requires an Atlassian API token for the app owner account.

```
npm install
forge login            # email + API token
forge register         # writes the real app id into manifest.yml
forge deploy
forge install --site <your-site>.atlassian.net --product jira
forge lint
```

Then open any Jira issue: the **ColdChain Verdict** panel is on the right.
Load "Door left ajar 2 hours", evaluate (QUARANTINE), post the audit
comment. Ask the Rovo agent "ColdChain Verdict" with a pasted CSV to see
it quote the same numbers.

## License

MIT
