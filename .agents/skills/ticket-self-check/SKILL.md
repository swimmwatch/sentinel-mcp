---
name: ticket-self-check
description: "Compare a finished ticket with the rules it cites, rule by rule, before review. Use when an implementer is about to report its ticket done, or after corrections from a review."
---

<!-- setup-project-workflow 1.3.0 · shared: an update replaces this file; rules of this project belong in WORKFLOW.md -->

Reviews mostly find a rule that the ticket cited and the code missed. Find it first.

1. **List the rules.** Open every section and criterion the ticket cites and write one row for each statement the code must obey, refusals, limits and order of steps included. Done when every citation has a row.
2. **Fill the rows:** `Rule | Code | Test`, with the place in the code and the test that fails without it. A row without code is missing work. A row without a test gets one, or says why none can fail.
3. **Try the neighbours** that the rules name: absent, damaged, foreign, repeated, late, cancelled.
4. **Cut** every test that changes no file of ours when it fails.
5. **Record** the table in the ticket, run the tests of what you changed once and report done. Done when every row has all three cells.
