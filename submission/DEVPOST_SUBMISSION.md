# WhyLine: Devpost submission (Atlassian Codegeist 2026)

Deadline: **Dec 22, 2026, 12:00 PM PST** (Dec 23, 4:00 AM MYT). Submit by Dec 21 to leave a buffer.

## Project name

**WhyLine**

## Elevator pitch (180 of 200 characters)

> WhyLine gives code a memory of its incidents: a Rovo agent pins postmortem lessons to the exact lines, shown in Bitbucket and checked by AI coding agents over MCP before they edit.

Shorter alternative (155): *Incident lessons pinned to the exact lines of code. A Rovo agent records them; Bitbucket shows them; AI coding agents check them over MCP before they edit.*

## Category

**Apps for Software Teams.** WhyLine works where software teams build and run code: Bitbucket for code review, Jira Service Management for incidents, Jira for delivery work, Confluence for postmortems and decisions, and the AI coding agents developers now use every day. It is aimed at the moment a change is made, not at reporting afterwards.

---

## Project description

### Inspiration

Every codebase has lines that look wrong and are not: a sleep, a strange retry, an odd ordering. Each one usually exists because something broke. The reason is written down, in a JSM incident, a Confluence postmortem or an ADR, but none of that is visible in the file. Six months later someone tidies the line up, and the incident happens again.

This got worse with AI coding agents. They edit fast and with confidence, and they have no idea that a "pointless" delay saved $40,000. We wanted the reason to travel with the code, and to be visible to people and agents at the moment they change it.

### What it does

WhyLine turns a resolved incident into a **scar**: a record pinned to the exact lines of code that carry the lesson, with a one-sentence rule and links to the evidence.

- **WhyLine Archivist (Rovo agent).** Say `Archive OPS-1`. It reads the incident (priority, duration, cost, root cause, fix), the linked work items and the Confluence postmortem. It finds the code the postmortem points to, proposes the line and a rule, and saves the scar after you confirm.
- **WhyLine ScarMap (Bitbucket).** A file viewer that highlights scar lines and lists them above the code. **Why?** opens a card with the rule, incident, cost and downtime, related work items, postmortem and ADR. Scars are anchored by a fingerprint of the code, so they follow it when lines move.
- **MCP server for coding agents.** `why-is-this-here` and `check-change-risk` let Claude Code, Cursor or Rovo Dev ask before they edit. A diff that removes a scar line returns `block`, with the rule and incident to quote back to the developer.
- **WhyLine sidebar (Jira and JSM).** On every issue: its scars and its context chain (linked incidents, work items, Confluence pages, people).
- **Demo fallback without Rovo.** A Jira admin page button saves the OPS-1 demo scar through the same code path as the Archivist, so the whole flow can be tried on a site without Rovo chat.
- **Incident-resolved prompt.** When an incident is resolved without a scar, WhyLine comments once asking the team to archive it.
- **Teamwork Graph connector.** Scars are pushed as `atlassian:document` objects associated with their incident and work items.

### How we built it

Everything runs on **Forge**, with no external servers.

- **`whyline-core`** (Jira and Confluence site app):
  - `rovo:agent` and four `action` modules.
  - `rovo:mcp`, exposing the same actions as MCP tools.
  - `jira:issueContext` and `jira:adminPage` in UI Kit.
  - A `trigger` on `avi:jira:updated:issue`.
  - A `webtrigger` bridge.
  - A `graph:connector` (`@forge/teamwork-graph`).
  - Scars stored as **Forge KVS custom entities**, with indexes by file, by incident and by sync state.
- **Scar model:**
  - A JSON-Schema-validated record holding the anchor (repo, path, lines, snippet, SHA-256 fingerprint of normalised lines), the injury (incident, priority, downtime, cost), evidence, owners and approval policy.
  - Re-anchoring slides a window over the current file to find the fingerprint nearest the recorded line, so a scar survives refactors that move code.
- **Incident brief:** parses Jira's ADF description (impact, root cause, fix) and Confluence storage format (postmortem excerpts and inline `code` hints). The agent uses those hints to point at the right file and line.
- **`whyline-bitbucket`** (Bitbucket workspace app):
  - A `bitbucket:repoCodeFileViewer` reads the file at the viewed commit.
  - It asks core for scars over the bridge, then renders UI Kit `CodeBlock` with highlighted lines, a scar strip and detail modals.
  - A `bitbucket:workspaceSettingsMenuPage` pairs the workspace with a site.
- **Security:**
  - The agent, MCP tools and Jira panel call Jira and Confluence as the signed-in user, so they only show what that user can see.
  - The bridge is read-only and requires a per-installation secret, generated in Forge, kept in KVS secret storage and compared in constant time.
  - The Bitbucket app only sends to Forge web trigger hosts.
  - Scars store accountIds only, never names or emails.
- **Demo data:** a dependency-free, idempotent Node seeder builds a fictional payments company, Lumen Pay. It creates 24 Jira work items, 2 JSM incidents, 3 Confluence pages, and a Bitbucket repository with 38 backdated commits in which the scar line is written by a hotfix and then moved by later refactors.
- **Tests** run with Vitest and the Node test runner. They cover fingerprint re-anchoring against the seeded file history, incident parsing, diff risk, the bridge's authentication, and the Bitbucket URL allowlist.

### Challenges we ran into

- **Site scopes and workspace scopes cannot live in one Forge app.** Our first install failed with *"Site scopes can not be used with workspace scopes"*, and Forge apps cannot share storage. We split WhyLine into two apps. Core owns all data; Bitbucket reads code and asks core over a read-only web trigger bridge. Each customer pairs their own site and workspace with a per-installation secret, so nothing crosses tenants.
- **Bitbucket Cloud has no blame API.** We anchor on a fingerprint of the code instead of a line number or commit, and re-locate it against whatever version of the file is open.
- **The Archivist cannot read Bitbucket.** It records the line text the postmortem points to. ScarMap and the MCP tools find that text in the real file.
- **Preview platform features.** `rovo:mcp` and the Teamwork Graph APIs are Preview. Teamwork Graph reads go through persisted queries with granular `read:graph:*` scopes, and a missing scope returns HTTP 200 with data silently dropped. We surface every such gap in the UI instead of showing an empty list.
- **Realistic demo data.** A believable story needed real git history. The seeder writes backdated commits whose messages reference the Jira keys, so Jira's development panel and WhyLine both see the same history.

### Accomplishments we're proud of

- One record serves four audiences: the Rovo agent writes it, and Bitbucket reviewers, Jira users and AI coding agents read it.
- Scars survive code moving around, which line-number annotations do not.
- A clean, documented answer to Forge's site/workspace split that keeps all data on Atlassian infrastructure and works per tenant.
- A demo story that holds up end to end: a $40,000 P1, the hotfix commit, the postmortem, the ADR, and the line that would be deleted without them.

### What we learned

- Agents need **write-back context**, not only search. The useful moment is just before a change, so the answer has to be specific to a file and line.
- Forge's module model (Rovo actions doubling as MCP tools) means one implementation serves a chat agent and external coding agents.
- Silent data gaps are the real risk with graph APIs, so every missing link is shown as a visible gap.

### What's next for WhyLine

- A pull request panel and an optional merge check that asks a scar's approver before a scar line changes.
- Recording consultations: when an agent or reviewer checks a scar, write it back as evidence that the rule still matters.
- Background re-sync of scars to the Teamwork Graph, and graph-first context chains once persisted queries are generally available.
- Retiring scars: the removal condition (for example *"after idempotency keys ship"*) checked against the linked work item.
- Marketplace listing after Codegeist.

---

## Bonus prize eligibility (be honest)

Fill in the **Verified** column only after testing on the deployed app. Claim a prize only if every box in its row is ticked.

| Prize | Built | What a judge can check | Verified |
|---|---|---|---|
| **Best Agents (Rovo)** | Yes: `rovo:agent` WhyLine Archivist with the `get-incident-brief` and `save-scar` actions | Rovo chat → WhyLine Archivist → `Archive OPS-1` saves a scar that appears in ScarMap. **Not yet tested: our site has no Rovo chat.** Claim only after it works on a Rovo-enabled site. | ☐ |
| **Best App with Atlassian MCP** | Yes: `rovo:mcp` with `why-is-this-here`, `check-change-risk`, `get-incident-brief` | Claude Code connected to `mcp.atlassian.com/forge/<app id>` gets `block` for a diff that removes line 42 | ☐ |
| **Best Apps with Teamwork Graph Integration** | Partly: a `graph:connector` writes scars as `atlassian:document` associated with incident keys. Graph reads via persisted query are optional and per site. | Admin connects *WhyLine scars*; a newly archived scar is pushed (admin page shows *connected*, sync state `synced`) | ☐ |
| **Best Marketplace Published App** | **No.** Not listed. The apps use Forge sharing links, which a Marketplace listing would disable. | (not claimed) | n/a |

## Links to fill in

- Demo video (YouTube, public): `[OWNER]`
- Source code: https://github.com/qinchanpang-afk/whyLine
- Installation links: see [JUDGE_GUIDE.md](JUDGE_GUIDE.md) `[OWNER: paste the links there and into Devpost's testing instructions]`
- Built with: Forge, UI Kit, Rovo agents, Rovo actions, `rovo:mcp`, Forge KVS custom entities, web triggers, Jira events, Teamwork Graph connector (`@forge/teamwork-graph`), Teamwork Graph API, Jira Cloud REST, Confluence REST v2, Bitbucket Cloud REST, TypeScript, React, Vitest.

## Testing instructions for judges (paste into Devpost)

> WhyLine is two Forge apps: one for your Jira site (also install it on Confluence) and one for your Bitbucket workspace. Install both with the links below, then in Jira go to Settings → Apps → WhyLine, copy the bridge URL and secret, and paste them in Bitbucket under Workspace settings → Forge apps → WhyLine. Full steps, demo data and troubleshooting: https://github.com/qinchanpang-afk/whyLine/blob/main/submission/JUDGE_GUIDE.md.
> Jira and Confluence: `[link]` · Bitbucket: `[link]`

## Final pre-submission checklist (before Dec 22, 12:00 PM PST)

**App**
- [ ] `forge lint` is clean in `core/` and `bitbucket/`.
- [ ] Both apps deployed to **production**: `forge deploy -e production`, then the production installs on the demo site and workspace.
- [ ] Production pairing done: production web trigger URL and secret pasted in Bitbucket. The production URL differs from development.
- [ ] Every judge step in JUDGE_GUIDE.md tested on production, including on a second site if you have one.
- [ ] Sharing enabled for both apps in the developer console (Distribution); links copied into JUDGE_GUIDE.md and Devpost.
- [ ] **No Marketplace listing submitted for these app IDs**, so the sharing links keep working.
- [ ] Bonus prize table updated: only verified rows claimed.

**Repository**
- [ ] `git status` clean, latest code pushed to a **public** GitHub repo, LICENSE present.
- [ ] No secrets in tracked files or history (`git log -p | Select-String ATATT` returns nothing).
- [ ] README renders on GitHub (Mermaid diagram visible), links work.
- [ ] Connector icon URL in `core/manifest.yml` points at your real public repo.

**Video**
- [ ] Under 5:00, public on YouTube, plays in a private window, no copyrighted music or secrets on screen.

**Devpost**
- [ ] Name, elevator pitch (≤ 200 characters), category *Apps for Software Teams*.
- [ ] Description, video URL, repo URL, testing instructions with both links.
- [ ] Bonus prizes selected only where verified.
- [ ] Submitted, with the confirmation email received, **before Dec 22, 12:00 PM PST**.
