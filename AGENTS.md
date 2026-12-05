# ShopLedger Support Playbook

## Triage Each Ticket

When you discover a defect outside the requested ticket, record it in `rootcause.md` and tell the user. Do not start work on that defect, modify code or tests to address it, or open a PR for it unless the user explicitly asks you to fix that specific defect.

1. Record the ticket ID, reported behavior, expected behavior, and steps to reproduce. Confirm whether it is a defect, a change or enhancement, or a support question. Treat independent defects as separate tickets.
2. Read the relevant code, `requirements.md`, `userflows.md`, and existing tests. Reproduce the issue with synthetic data and an isolated ledger. Never run write tests against a live or shared ledger.
3. Trace the defect to its cause. Add or update one row in `rootcause.md` with the evidence, affected flow, cause, fix or disposition, verification, status, and PR link when available. If the issue cannot be reproduced, record what was checked and what evidence is missing.
4. Fix confirmed defects with the smallest change that preserves unrelated behavior. Add a focused regression test that fails before the fix and passes after it. Replace a relevant TODO test with a regular test once fixed.
5. For a requested change or enhancement, update the affected requirements and append a change log row to `requirements.md`. Include the date, ticket ID, scope, and requirement IDs. Update affected flows and tests as applicable.
6. Run the focused test and `npm test`. Review the diff and report the result, including failures or checks that could not run. Use synthetic examples in tickets and PRs. Keep customer records, credentials, and live ledger exports out of commits and logs.

## One Pull Request Per Ticket

- Check the working tree and remote before editing. Preserve existing local changes. Use a separate branch or worktree per ticket, based on the repository's target branch.
- Commit only the ticket's fix or enhancement, focused tests, and relevant documentation. Keep separate tickets in separate PRs, even when reported together.
- Open a PR for each ticket with changes. Include the ticket reference, behavior or root cause, fix, tests, and any remaining risks. Link the PR in the ticket or root-cause record when available. Never open an empty PR for a support question or an unreproduced issue.
- Report a publishing blocker if GitHub access prevents a push or PR. Do not claim a PR exists until GitHub returns its URL. Do not merge, deploy, or modify production data without authorization.
