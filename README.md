# WhyLine

**Build with context. Ship with confidence.**

WhyLine gives code a memory of its incidents. It turns a resolved incident into a *scar*: a record pinned to the exact lines of code that carry the lesson, with the rule future changes must respect. Reviewers see scars in Bitbucket. AI coding agents check them over MCP before they edit.

Atlassian Codegeist 2026 entry, built on Forge. Design notes: [docs/BLUEPRINT.md](docs/BLUEPRINT.md).

## The problem

```ts
// src/ledger/capture.ts, line 42
await sleep(200);
```

It looks like a pointless delay. It is not. On 2026-09-14 an immediate capture retry charged 1,312 customers twice: a 3-hour P1 costing $40,000. The 200 ms wait was the hotfix. The knowledge lives in a JSM incident, a Confluence postmortem and an ADR, none of which a developer, or an AI agent, sees when they open the file. Six months later someone "cleans up" the sleep and the incident comes back.

WhyLine puts that context where the change happens.

## What it does

| Where | What you get |
|---|---|
| **Rovo: WhyLine Archivist agent** | Say `Archive OPS-1`. The agent reads the incident and its postmortem, proposes the line that carries the lesson and a one-sentence rule, and saves a scar after you confirm. |
| **Bitbucket: WhyLine ScarMap** | A file viewer that highlights scar lines and lists them above the code. **Why?** opens a card: the rule, incident, cost and downtime, related work items, postmortem and ADR links. Scars follow the code when lines move (fingerprint matching). |
| **Jira / JSM: WhyLine sidebar** | On any issue, the scars recorded for it and the context chain: linked incidents, work items, Confluence pages, people. |
| **MCP: coding agents** | `why-is-this-here` and `check-change-risk` let Claude Code, Cursor or Rovo Dev ask before they edit. A diff that touches a scar returns `block` with the rule to quote. |
| **Teamwork Graph** | Each scar is pushed as an `atlassian:document` associated with its incident and work items, so it shows up next to them across Atlassian. |
| **Jira admin page: demo seed fallback** | For sites without Rovo chat: **Seed demo scar (OPS-1)** saves the same scar through the same code path as the Archivist. Jira admins only; a second click reports that the scar already exists. |
| **Incident resolved** | When an incident is resolved and has no scar yet, WhyLine comments once asking the team to archive it. |

## Try it

Production installation links (Forge sharing):

- **WhyLine** for Jira and Confluence: [install](https://developer.atlassian.com/console/install/bae4bcfa-7d24-4bd7-a3ca-a684b8d294f2?signature=AYABeLPZOs8ZJL%2BWURwupiLGV0MAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBm9WTDyAQsO%2FlRzG0kQQR8wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDL8z6TqGlSYvlGIqAQIBEIA7DShhYZ5LE7jxGnVhZ7FJS1dnl4GORH2oLwxdpdtFJlx7BXC8hfZxUCnW3UtKa6nQeWTauqAlNaTEdysAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEaTdBlpMEYSxn6J3wouk5FAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMuyKU%2FvfPIXIopsYmAgEQgDu2qsHUdDjx5BO2GpSXzQDmwXL4GF2Z7iA1tWjhCeTbMpi2BNJBn4lbUwdDvde2QjbANq8yddZ6iP%2F3jwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYg5kBnmDV7NmZHljWR9NuMAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwG8lRItYhQeP%2BA55sCARCAO7BLO7X2R9uH85fVcujMeOK6cf%2B9Q49BTFOVi62xhUUj5GbCn8pJj%2FpIRfDoIpb40SV5nlXw2zBKHCxJAgAAAAAMAAAQAAAAAAAAAAAAAAAAAMtyswZgiSzBR%2Ffi4cgCx7f%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKSOvNTof0fvkYS1WBRLXuCV46vvtzc80P07MKBYx%2B%2F9ipJzTIRqHvptk51hvwvYuudtyLUNJZhaftdNpdH3e3OVU0%3D&product=jira&product=confluence)
- **WhyLine for Bitbucket** (ScarMap): [install](https://developer.atlassian.com/console/install/7d450a47-ab89-436a-b5b0-541cb9632605?signature=AYABePGiHn6f56Q87S2mUqQvyDUAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBCiWV%2BxYaMJq%2BfDsKSBAGbAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJwMzeG8ssUc7uxwaQIBEIA7HS7p3Dfc%2FFYi%2F5AxerHnEmTJD15h0YxhyeheF4iLZL0FUMVeTqSQdLFeIjRot%2BKvqw0RrQM4wtuw75kAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHOklCKaj%2FfnqhnnYDHUihDAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM1ReVfS3BGymHtzpSAgEQgDuuCebp2gSsZkJQjoETuqcaiAsR9CUwDgg1dJy1Uht8wECfuu%2BXlf%2BTQnglClnRVrgMPJfrVYgLGLU4QQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAc9gEOj7vLBQmdZR9YXnSQcAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzv4rbFxROkNjLNjV0CARCAO0NRHaWBB%2FsCRL70dWe0FOXkRCBVykmzB7w6li%2FRAlG8JG6NpqpM%2BqnsH9KVNAYSN%2B4XsnoA%2BatyUX1xAgAAAAAMAAAQAAAAAAAAAAAAAAAAALSICiisCI%2FPxd%2Fv%2FX30OBj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLDxggfU4uR%2BuvNWBIaPB5ygKZem6BK5qtu8eyd%2FXD%2F0Hyvs0YfBYFr0WOiIiXoRMOksevQKw5rWloMrxLGeJLNi1U%3D&product=bitbucket)

Step-by-step testing, demo data and troubleshooting: [submission/JUDGE_GUIDE.md](submission/JUDGE_GUIDE.md).

### Live verification status

| Feature | Status |
|---|---|
| Bitbucket ScarMap (highlight, scar strip, **Why?** card) | Verified live |
| Jira WhyLine sidebar on `OPS-1` (scar and context chain) | Verified live |
| **Seed demo scar (OPS-1)** on the Jira admin page | Verified live |
| Bitbucket ↔ core bridge pairing | Verified live |
| Teamwork Graph connector connection | Verified live (admin page shows *connected*) |
| Rovo Archivist agent | Built; not tested live (our site has no Rovo chat) |
| MCP tools for coding agents (`why-is-this-here`, `check-change-risk`, `get-incident-brief`) | Verified live (all three, Claude Code) |
| Incident-resolved comment | Built; not tested live (needs the OPS permission in Known limitations) |

## Architecture

```mermaid
flowchart TB
  agent["Coding agent<br/>(Claude Code, Cursor, Rovo Dev)"]
  rovo["Rovo chat"]
  subgraph core["whyline-core (Forge app, Jira + Confluence site)"]
    mcp["rovo:mcp: why-is-this-here, check-change-risk, get-incident-brief"]
    archivist["rovo:agent Archivist: get-incident-brief, save-scar"]
    trigger["trigger: incident resolved, prompt comment"]
    panel["jira:issueContext WhyLine sidebar"]
    admin["jira:adminPage: bridge URL and secret"]
    kvs[("Forge KVS: scar entities")]
    bridge["webtrigger bitbucket-bridge (read-only, bearer secret)"]
    connector["graph:connector: scars as atlassian:document"]
  end
  subgraph bb["whyline-bitbucket (Forge app, Bitbucket workspace)"]
    scarmap["repoCodeFileViewer WhyLine ScarMap"]
    settings["workspace settings: paste URL and secret"]
  end
  twg[("Teamwork Graph")]
  jira[("Jira, JSM, Confluence REST")]

  agent -->|"MCP over OAuth 2.1"| mcp
  rovo --> archivist
  mcp --> kvs
  archivist --> jira
  archivist --> kvs
  archivist --> connector --> twg
  trigger --> jira
  panel --> jira
  panel --> kvs
  scarmap -->|"HTTPS POST file content"| bridge --> kvs
  settings -.-> scarmap
  admin -.-> bridge
```

### Why two apps

Forge rejects Jira/Confluence site scopes and Bitbucket workspace scopes in one app (*"Site scopes can not be used with workspace scopes"*), and two Forge apps cannot share storage. So:

- **`whyline-core`** owns all data (scars in Forge KVS) and every Atlassian site integration.
- **`whyline-bitbucket`** only reads files from Bitbucket and asks core for scars through core's **web trigger bridge**: `POST {op: "scarsForFile", repo, path, content}` with `Authorization: Bearer <secret>`. Core re-locates each scar against the posted content and returns the matches. The bridge is read-only, so a leaked secret cannot plant false scars.
- The secret is generated per core installation (Jira settings → Apps → WhyLine, admins only) and pasted once into Bitbucket (Workspace settings → Forge apps → WhyLine). Each customer pairs their own site and workspace; no data crosses tenants.

### Repository layout

| Folder | What |
|---|---|
| `core/` | `whyline-core` Forge app. `src/scars` (record, schema, fingerprint, service), `src/rovo` (actions for the agent and MCP), `src/incident` (incident brief parsing), `src/bridge`, `src/graph` (connector writer, Teamwork Graph reader), `src/chain` (context chain), `src/frontend` (UI Kit). |
| `bitbucket/` | `whyline-bitbucket` Forge app: ScarMap viewer, settings page, bridge client. |
| `seed/` | Idempotent seeder for the fictional company Lumen Pay: Jira `PAY`, JSM `OPS` incidents, Confluence `ENG` postmortems and ADR, and a Bitbucket repo with 38 backdated commits. Not deployed. |
| `submission/` | Codegeist demo script, Devpost text, judge guide. |
| `docs/` | Blueprint and design decisions. |

## Setup

### Prerequisites

- **Node 22 LTS or 24 LTS** (the Forge CLI warns on other versions).
- Forge CLI: `npm install -g @forge/cli@latest`, then `forge login`.
- An Atlassian **sandbox** site with Jira, Jira Service Management, Confluence and Rovo, plus a Bitbucket Cloud workspace.

### 1. Seed the demo company (optional)

```powershell
cd seed
copy .env.example .env    # then fill it in; .env is git-ignored
npm test                  # offline check of the generated git history
npm run seed:dry          # offline: builds the repo in seed/.seed-work/repo
npm run seed              # creates or completes everything; safe to re-run
```

Incidents stay open by default. Resolving one after WhyLine is installed fires the Archivist prompt. `npm run seed:reset -- --yes` deletes seeded issues, pages and the repo. Connect Bitbucket to Jira once so commit keys show in the Jira development panel.

### 2. Deploy and install

```powershell
cd core
npm install
forge register            # first time only: writes your own app id into manifest.yml
forge deploy -e development
forge install -e development -p Jira -s your-site.atlassian.net
forge install -e development -p Confluence -s your-site.atlassian.net

cd ..\bitbucket
npm install
forge register            # first time only: a separate app with its own id
forge deploy -e development
forge install -e development -p Bitbucket -s bitbucket.org/your-workspace
```

After a manifest change that adds scopes, rerun the install commands with `--upgrade`.

### 3. Pair Bitbucket with the site

1. Jira → Settings → Apps → **WhyLine**. Copy the bridge URL and the secret.
2. Bitbucket → Workspace settings → Forge apps → **WhyLine**. Paste both and click **Test and save**.

### 4. Record and see a scar

1. Open Rovo chat, pick **WhyLine Archivist**, say `Archive OPS-1` and confirm the proposed line.
   **No Rovo chat?** Jira → Settings → Apps → **WhyLine** → set the repository (`<workspace>/payments-gateway`) → **Seed demo scar (OPS-1)**.
2. In Bitbucket open `src/ledger/capture.ts` in `payments-gateway` and choose **WhyLine ScarMap** in the file viewer dropdown. Line 42 is highlighted; click **Why?**.
3. Open `OPS-1` in Jira: the **WhyLine** panel in the right sidebar lists the scar.

### 5. Connect a coding agent over MCP

1. admin.atlassian.com → Apps → your site → Connected apps → WhyLine: enable the MCP tools.
2. Claude Code: `claude mcp add --transport http whyline https://mcp.atlassian.com/forge/bae4bcfa-7d24-4bd7-a3ca-a684b8d294f2`, then sign in when prompted.
   **Troubleshooting:** if the scar tools return no scars, check that the site has only one WhyLine installation in the environment you test. On chan378 we keep `development` installed on Jira only; a second `development` install on Confluence alongside it broke MCP routing until we removed it, then turned **Expose tools to MCP-compatible apps** off and on again in the app's Details and re-authenticated `/mcp`.
3. Ask: *"Before you edit it, why is line 42 of src/ledger/capture.ts in why_line/payments-gateway here?"*

### 6. Teamwork Graph

- **Writes:** admin.atlassian.com → Apps → your site → Connected apps → WhyLine → Connections → connect **WhyLine scars**. Scars saved afterwards are pushed as documents; the Jira admin page shows the connection state.
- **Reads (optional):** copy `core/.env.example` to `core/.env`, then `npm run twg-schema`, `npm run register-queries`, `forge variables set TWG_Q_NEIGHBORS <queryKey>` and `forge deploy`. Graph-found links then carry a green `graph` badge in the Jira panel.

## Tests

```powershell
cd core;      npm test; npm run typecheck
cd ..\bitbucket; npm test; npm run typecheck
cd ..\seed;   npm test
```

## Known limitations

- **ScarMap detail is a click, not a hover.** UI Kit's code block cannot attach a popup to a single line, so scars are listed above the code and open a card.
- **The Archivist anchors on line text.** Core cannot read Bitbucket, so the agent records the line text (and line number if known); ScarMap and the MCP tools find it in the real file by fingerprint and report when it moved.
- **Scars saved before the graph connector is connected stay `pending`.** A Jira admin pushes them with **Resync** on the admin page. There is no background resync.
- **Who can record or retire a scar.** Only the assignee or reporter of the incident, or a Jira admin, can save one. Only a Jira admin can retire one: admin page → Manage scars, or the Archivist's `retire-scar` action. A retired scar stops showing and blocking, and is removed from the Teamwork Graph. Saving the same scar again brings it back.
- **`rovo:mcp` and the Teamwork Graph APIs are Preview** on Forge. A site admin must enable the MCP tools and connect the connector.
- **Teamwork Graph reads** depend on a persisted Cypher query that must be registered per site; without it the Jira panel says so and uses Jira REST only.
- The incident-resolved trigger can take up to 3 minutes to fire. Forge sends no events for issues the app cannot browse: in a JSM project, give the `atlassian-addons-project-access` role **Browse projects** and **Add comments**.
- **The seed button is demo-only.** It always saves the OPS-1 scar from the demo data.
- **Not on the Atlassian Marketplace.** The apps are distributed with Forge sharing links.

## Security and data

- **Secrets:** no tokens are stored in the repo. `seed/.env` and `core/.env` are git-ignored and only used by local scripts. The bridge secret is generated in Forge, kept in KVS secret storage, compared in constant time, and can be rotated by a Jira admin.
- **Bridge:** Forge web trigger URLs are public, so every call must carry the secret. It only reads scars. The Bitbucket app only sends to Forge web trigger hosts (`*.hello.atlassian-dev.net`, `*.webtrigger.atlassian.app`), enforced in code and by the manifest egress list.
- **Who sees what:** the Archivist, MCP tools and Jira panel call Jira and Confluence **as the signed-in user**, so they never show an issue or page the user cannot open. Saving a scar requires a user who can see the incident.
- **Personal data:** scars store Atlassian accountIds only, never names or emails.
- **Data residency:** all data stays in Forge storage on Atlassian infrastructure; no external servers.

## License

[MIT](LICENSE)
