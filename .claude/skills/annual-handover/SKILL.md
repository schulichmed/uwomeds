---
name: annual-handover
description: Walk the outgoing and incoming IT Directors through the yearly handover checklist. Use in April or May, or when someone says "handover".
---

# Annual handover

1. Open `docs/runbooks/annual-handover.md` and go through it step by step with them.
2. For each account in `docs/overview/accounts.md`, ask them to confirm ownership moved and the password changed. Never ask for, read or store a password, key or recovery code.
3. Remind them to replace the Cloudflare deploy token and Supabase access token in GitHub Actions secrets themselves, then run Deploy.
4. Check `/admin/people/` roles are reviewed and the new exec sheet uploaded.
5. Draft the new year's log file in `docs/log/` and any runbook fixes as a pull request on `build`. A person merges it.
