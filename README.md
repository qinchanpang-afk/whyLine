# WhyLine

A memory of *why* your code is the way it is, which AI coding agents check before they change anything. Codegeist 2026 entry. Design: [docs/BLUEPRINT.md](docs/BLUEPRINT.md).

| Folder | What |
|---|---|
| `seed/` | Idempotent seeder for the fictional company Lumen Pay: Jira, JSM incidents, Confluence postmortems, and a Bitbucket repo with 6 months of history. Not deployed. |
| `core/` | `whyline-core` Forge app (Jira site). Slice 1: scar storage, Teamwork Graph reader, context chain, dev issue panel. |
| `bitbucket/` | `whyline-bitbucket` Forge app (Bitbucket workspace). ScarMap file viewer; scar markers come in Slice 4. |

## Prerequisites

- **Node 22 LTS or 24 LTS.** The Forge CLI refuses Node 25 (needs `^22.23.4 || ^24.22.1 || >=26.12.1`). With nvm-windows: `nvm install 24` then `nvm use 24`.
- Forge CLI 13.3.0 or later: `npm install -g @forge/cli@latest`, then `forge login`.
- A **sandbox** Atlassian site with Jira, JSM, Confluence and Rovo, a Bitbucket workspace, and 3 invited test users.

## Slice 1 runbook

### 1. Seed the demo company

Copy `seed/.env.example` to `seed/.env` and fill it in. Then:

```bash
cd seed
npm test                 # offline: checks the generated git history
npm run seed:dry         # offline: builds the repo locally in seed/.seed-work/repo
npm run seed             # creates or completes everything; safe to re-run
```

- Incidents stay open by default. Closing them later, after WhyLine is installed, is what triggers the Archivist (Slice 3).
- One manual step: connect Bitbucket to Jira so that commit keys show up in the Jira dev panel.
- `npm run seed:reset -- --yes` deletes the seeded issues, pages and repo. Projects and the space are kept.

### 2. Deploy the core app

Two apps, because Forge rejects site scopes (Jira, Confluence, graph) and Bitbucket workspace scopes in one app ("Site scopes can not be used with workspace scopes"). Install **core on the Jira site only** and **bitbucket on the workspace only**.

```bash
cd core
forge register           # once; writes the real app.id into manifest.yml
forge lint
forge deploy -e development
forge install -e development -p Jira -s your-site.atlassian.net

cd ../bitbucket
forge register           # once; this is a separate app with its own id
forge lint
forge deploy -e development
forge install -e development -p Bitbucket -s bitbucket.org/your-workspace
```

In Bitbucket, open a source file, then pick **WhyLine ScarMap** from the file viewer dropdown.

Open any seeded issue (for example the incident) and expand **WhyLine context chain (dev)**. Without graph setup, it shows the Jira and KVS links plus a visible "Teamwork Graph not configured" gap.

### 3. Turn on the Teamwork Graph links (spike S2)

Copy `core/.env.example` to `core/.env` and fill it in. Then:

```bash
npm run twg-schema         # saves graph/twg-schema.graphql and checks the type names we rely on
npm run register-queries   # registers graph/queries/*.cypher, prints `forge variables set ...`
forge variables set TWG_Q_NEIGHBORS <queryKey>
forge deploy
```

An org admin must grant the `read:graph:*` scopes. Links found through the graph show a green `graph` badge in the panel. An empty graph answer shows up as a gap, never as silence.

## Tests

```bash
cd core && npm test && npm run typecheck
cd seed && npm test
```
