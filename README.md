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
2. Claude Code: `claude mcp add --transport http whyline https://mcp.atlassian.com/forge/<core-app-uuid>` (the UUID at the end of `app.id` in `core/manifest.yml`), then sign in when prompted.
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
- **Scars saved before the graph connector is connected stay `pending`.** There is no background resync yet.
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
