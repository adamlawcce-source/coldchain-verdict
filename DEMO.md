# Demo video script (<5 min, target ~2:30)

1. (0:00) Hook: "Fridge 3 went warm overnight. Use the vaccines, quarantine
   them, or bin them? Guessing wrong costs money or risks patients."
2. (0:15) Open the JSM/Jira excursion ticket on tsstudio-dev. Show the
   ColdChain Verdict panel.
3. (0:30) Load sample "Door left ajar 2 hours" → Evaluate →
   QUARANTINE. Read the numbers: MKT, peak, hours out, % of budget.
4. (1:00) Load "Compressor failure overnight" → DISCARD. Load
   "Normal night" → USE. Three verdicts, ten seconds each.
5. (1:30) Paste a raw logger CSV with ISO timestamps → same verdict path.
   Point out: deterministic rules, USP <1079> MKT, no AI deciding.
6. (2:00) Post audit comment → show the comment on the ticket: full
   decision trail where auditors already look.
7. (2:20) Rovo agent: paste the door-ajar CSV, ask "can we use fridge 3
   stock?" Agent quotes QUARANTINE + numbers exactly. Say the line:
   "The agent quotes the code. It never decides."
8. (2:45) Close: illustrative budgets labelled honestly; production swaps
   in manufacturer stability tables. Built on Forge for Specialized
   Industries.

Recording notes: real screen recording of the installed app only; no fake
UI. English voiceover + burned captions (same pipeline as qnx-portwise).
Upload public to "Mr Adam" YouTube with Abdo's go-ahead.
