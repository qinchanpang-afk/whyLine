# WhyLine: Step 1 Blueprint (Codegeist 2026)

> Status: **DRAFT, awaiting approval.** No application code exists yet.
> Product name: **WhyLine** (was "Scar Tissue" / "ScarMap" / "Sleep200"). The domain noun stays **scar**: a `ScarRecord` is one remembered injury anchored to lines of code. The Bitbucket view is called **ScarMap**.
> Docs checked against developer.atlassian.com on 2026-11-17. Items marked **[VERIFY]** were not confirmed in the docs and get a spike on Day 1–2.

---

## 0. Corrections to the original prompt (read first)

The docs as of today differ from the working prompt in eight places. The blueprint below already applies these fixes.

| # | Prompt said | Docs say (2026-11-17) | What we do |
|---|---|---|---|
| 1 | One `manifest.yml` with Rovo, the connector, the JSM trigger **and** the Bitbucket panel | Multi-app Forge apps support **only Jira + Confluence**, on a single site. Bitbucket appears only in **Global Apps (EAP, sign-up form)**. | **Two Forge apps**: `whyline-core` (Jira site) and `whyline-bitbucket` (Bitbucket workspace). They talk through a signed web trigger. |
| 2 | `bitbucket:pullRequestOverviewPanel` | The key is `bitbucket:repoPullRequestOverviewPanel`. Its context has only repo UUID + PR id. | Use it for "scars this PR touches". |
| 3 | A generic repo panel with its own code preview | **`bitbucket:repoCodeFileViewer`** exists: a custom viewer in the file header dropdown, with `file.path` and `commit.hash` in its context and `filePattern` filtering. | ScarMap **is** a file viewer. That gets us the brief's original "red marks in the margin" in an official extension point. |
| 4 | "JSM incident trigger" | No JSM incident event confirmed. Incidents are Jira work items; transitions fire `avi:jira:updated:issue` with a `changelog`. | Trigger on `avi:jira:updated:issue`, filter to Incident type + status category Done. |
| 5 | Graph reads anywhere | `requestTeamworkGraph` runs **as the user** (`api.asUser()`). Triggers have no user. | Graph reads happen only on user paths (MCP tools, Rovo actions, UI resolvers). The trigger only queues the interview. |
| 6 | Action inputs like `lines` or `diff` objects | Action input types are only `string`, `integer`, `number`, `boolean`. Payload limit is 5 MB. | `startLine`/`endLine` as integers, `diff` as a unified-diff string. |
| 7 | Core app Jira + Confluence | Multi-app compatible apps can be **listed only as paid** on Marketplace. | Core is **Jira-only** (free listing). Confluence is reached through the Teamwork Graph (`read:graph:page:confluence`), and Rovo reads page text in chat. See Decision D1. |
| 8 | `rovo:mcp` endpoint + admin toggle | Confirmed: `https://mcp.atlassian.com/forge/<appId>` over OAuth 2.1, off by default. Admin path: **admin.atlassian.com → Apps → Sites → (site) → Connected apps → WhyLine → turn tools on**. Needs `@forge/cli >= 13.3.0` and Rovo activated. **Preview.** The docs don't say whether Preview modules may be used in Marketplace-listed apps. | Ask at the Build Session / forum (Day 1). |

Also: Teamwork Graph API is **Preview**. Raw Cypher is unavailable to new apps. Persisted queries are registered in the **TWG Labs Query Builder** (or its REST endpoint), not in the manifest. Missing scopes return **HTTP 200 with silently empty data**, so every query needs a test that asserts non-empty results on seeded data.

---

## 1. System architecture

```
                         Coding agent (Claude Code / Cursor / Rovo Dev)
                                      │  MCP over OAuth 2.1
                                      ▼
                   https://mcp.atlassian.com/forge/<core-app-id>
┌──────────────────────────── whyline-core (Forge, Jira site) ───────────────────────────┐
│  rovo:mcp  ──► actions: why-is-this-here · who-should-approve · check-change-risk      │
│                         · record-consultation                                          │
│  rovo:agent "Archivist" ──► actions: get-incident-brief · find-candidate-lines         │
│                                      · save-scar                                       │
│  trigger avi:jira:updated:issue (incident closed) ──► queue interview + comment        │
│  webtrigger bitbucket-bridge  ◄── HMAC-signed calls from whyline-bitbucket             │
│  scheduledTrigger graph-resync (hourly) ──► retry failed connector pushes              │
│                                                                                        │
│  ┌─ ScarService ─────────────────────────────────────────────────────────────────┐     │
│  │  Source of truth: Forge KVS custom entities (scar, consultation, codeFact)     │     │
│  │  Line lookup:     entity index by-file (partition fileKey, range startLine)    │     │
│  │  Re-anchoring:    sha256 fingerprint of normalized lines + snippet search      │     │
│  └────────────────────────────────────────────────────────────────────────────────┘    │
│  ┌─ GraphReader (asUser) ───────────┐   ┌─ GraphWriter (graph:connector) ─────────┐    │
│  │ requestTeamworkGraph customQuery │   │ @forge/teamwork-graph setObjects         │    │
│  │ persisted queryKeys (env vars)   │   │ ScarRecord  → atlassian:document         │    │
│  │ + curated fields (teams)         │   │ Consultation→ atlassian:document (child) │    │
│  └──────────────────────────────────┘   │ associations: issueIdOrKeys              │    │
│                                         └──────────────────────────────────────────┘    │
└────────────────────────────────────────────────────────────────────────────────────────┘
                                      ▲  signed JSON over HTTPS
┌──────────────────── whyline-bitbucket (Forge, Bitbucket workspace) ─────────────────────┐
│  bitbucket:repoCodeFileViewer  "WhyLine ScarMap"  (Custom UI, file.path + commit.hash)  │
│  bitbucket:repoPullRequestOverviewPanel  "Scars this PR touches"                        │
│  (stretch) bitbucket:mergeCheck  "Scar approval required"                               │
│  Resolvers: api.asApp().requestBitbucket(/2.0/.../src, /diff, /filehistory)            │
│  Pushes code facts to core: commits touching a file + Jira keys in their messages      │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### The context chain, made honest

The brief's chain is *Bitbucket blame → commits → Jira issues → JSM incidents → Confluence postmortems → owners*. Two facts change how we build it:

1. **Bitbucket Cloud REST has no blame endpoint.** Line → commit comes from either (a) the coding agent, which has local git and can pass `blameCommit`, or (b) the companion app walking `/filehistory` + `/diff`. The anchor itself never depends on blame: it is a fingerprint, so it survives refactors that move lines.
2. **Whether Bitbucket commits/PRs are queryable in the Teamwork Graph is [VERIFY].** Spike S2 decides this. If they are, a persisted query goes from commit → issue. If not, `codeFact` records pushed by the companion app (commit hash → Jira keys parsed from the message) fill that link. Either way, everything from the Jira issue onward runs through the graph.

```
anchor (path + fingerprint) ─► commits (codeFact or TWG) ─► Jira issue (TWG)
     ─► incident (Jira link / TWG) ─► postmortem page (TWG: read:graph:page:confluence)
     ─► owners → teams (TWG curated atlassianTeamMembers)
```

### Who runs what, as whom

| Path | Runs as | Can read graph? | Writes |
|---|---|---|---|
| MCP tool call | Invoking user (OAuth 2.1) | Yes | Consultation → KVS + connector |
| Rovo Archivist action | Chatting user | Yes | ScarRecord → KVS + connector |
| Incident-closed trigger | App | **No** | Interview queue (KVS), Jira comment |
| Bitbucket resolvers | App in Bitbucket | No (different app) | Calls core bridge |
| Core bridge web trigger | App | No | Returns scars from KVS only |
| Hourly resync | App | No | Retries connector pushes |

Personal data: store **accountIds only**, never names or emails. Resolve display names at render time.

---

## 2. Hybrid data schema

### 2.1 `ScarRecord`: JSON Schema (source of truth, KVS)

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://whyline.app/schema/scar-record/1.0",
  "title": "ScarRecord",
  "type": "object",
  "additionalProperties": false,
  "required": ["schemaVersion", "id", "status", "title", "rule", "severity", "anchor", "injury", "owners", "createdAt", "updatedAt", "createdBy", "graph"],
  "properties": {
    "schemaVersion": { "const": "1.0" },
    "id": { "type": "string", "pattern": "^scar_[0-9A-HJKMNP-TV-Z]{26}$", "description": "ULID; also the connector object id" },
    "status": { "enum": ["draft", "active", "retired"] },
    "title": { "type": "string", "maxLength": 120, "examples": ["200 ms retry delay prevents double-capture at the card processor"] },
    "summary": { "type": "string", "maxLength": 1000 },
    "rule": { "type": "string", "maxLength": 300, "description": "What an agent must not do", "examples": ["Do not remove or shorten this delay below 200 ms without payments-oncall approval"] },
    "severity": { "enum": ["critical", "high", "medium", "low"] },
    "removalCondition": { "type": "string", "maxLength": 300, "examples": ["Safe to remove after idempotency keys ship (PAY-311)"] },

    "anchor": {
      "type": "object",
      "additionalProperties": false,
      "required": ["repo", "path", "commit", "startLine", "endLine", "fingerprint", "snippet"],
      "properties": {
        "repo": {
          "type": "object",
          "required": ["workspace", "slug", "uuid"],
          "properties": {
            "workspace": { "type": "string" },
            "slug": { "type": "string" },
            "uuid": { "type": "string", "pattern": "^\\{[0-9a-f-]{36}\\}$" }
          }
        },
        "path": { "type": "string", "examples": ["src/ledger/capture.ts"] },
        "commit": { "type": "string", "pattern": "^[0-9a-f]{40}$", "description": "Commit the line numbers refer to" },
        "startLine": { "type": "integer", "minimum": 1 },
        "endLine": { "type": "integer", "minimum": 1 },
        "fingerprint": { "type": "string", "pattern": "^sha256:[0-9a-f]{64}$", "description": "Hash of the anchored lines, trimmed, whitespace collapsed" },
        "snippet": { "type": "string", "maxLength": 2000, "description": "Anchored lines verbatim; used to re-anchor after edits" },
        "blameCommits": { "type": "array", "items": { "type": "string", "pattern": "^[0-9a-f]{40}$" }, "maxItems": 20 }
      }
    },

    "injury": {
      "type": "object",
      "additionalProperties": false,
      "required": ["incidentKey"],
      "properties": {
        "incidentKey": { "type": "string", "pattern": "^[A-Z][A-Z0-9]+-\\d+$", "examples": ["OPS-42"] },
        "priority": { "enum": ["P1", "P2", "P3", "P4", "P5"] },
        "startedAt": { "type": "string", "format": "date-time" },
        "resolvedAt": { "type": "string", "format": "date-time" },
        "downtimeMinutes": { "type": "integer", "minimum": 0, "examples": [180] },
        "impact": {
          "type": "object",
          "properties": {
            "amount": { "type": "number", "examples": [40000] },
            "currency": { "type": "string", "pattern": "^[A-Z]{3}$", "examples": ["USD"] },
            "description": { "type": "string", "maxLength": 500 }
          }
        }
      }
    },

    "evidence": {
      "type": "array",
      "maxItems": 30,
      "items": {
        "type": "object",
        "required": ["kind", "ref"],
        "properties": {
          "kind": { "enum": ["jira-issue", "confluence-page", "commit", "pull-request", "interview"] },
          "ref": { "type": "string", "description": "Issue key, page ARI, commit hash, PR id" },
          "url": { "type": "string", "format": "uri" },
          "title": { "type": "string" },
          "excerpt": { "type": "string", "maxLength": 1200, "description": "Quoted text the agent shows, frozen at capture time" },
          "source": { "enum": ["graph", "codeFact", "interview", "agent-supplied"] }
        }
      }
    },

    "owners": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "required": ["accountId", "role"],
        "properties": {
          "accountId": { "type": "string" },
          "role": { "enum": ["approver", "author", "responder"] }
        }
      }
    },
    "approvalPolicy": {
      "type": "object",
      "properties": {
        "approverAccountIds": { "type": "array", "items": { "type": "string" } },
        "teamAri": { "type": "string", "description": "ari:cloud:identity::team/..." },
        "minApprovals": { "type": "integer", "minimum": 1, "default": 1 }
      }
    },

    "interview": {
      "type": "object",
      "properties": {
        "answeredBy": { "type": "string" },
        "capturedAt": { "type": "string", "format": "date-time" },
        "answers": {
          "type": "array",
          "maxItems": 5,
          "items": { "type": "object", "required": ["q", "a"], "properties": { "q": { "type": "string" }, "a": { "type": "string", "maxLength": 2000 } } }
        }
      }
    },

    "stats": {
      "type": "object",
      "properties": {
        "consultations": { "type": "integer", "minimum": 0 },
        "blockedChanges": { "type": "integer", "minimum": 0 },
        "lastConsultedAt": { "type": "string", "format": "date-time" }
      }
    },

    "graph": {
      "type": "object",
      "required": ["syncState", "updateSequenceNumber"],
      "properties": {
        "syncState": { "enum": ["pending", "synced", "rejected", "failed"] },
        "updateSequenceNumber": { "type": "integer", "description": "Date.now() at last write; must increase" },
        "connectionId": { "type": "string" },
        "lastSyncedAt": { "type": "string", "format": "date-time" },
        "lastError": { "type": "string", "maxLength": 1000 }
      }
    },

    "createdAt": { "type": "string", "format": "date-time" },
    "updatedAt": { "type": "string", "format": "date-time" },
    "createdBy": { "type": "string", "description": "accountId" }
  }
}
```

### 2.2 `Consultation`: the write-back record ("this change consulted scar X, approved by Y")

```json
{
  "id": "cons_01JD...",
  "scarId": "scar_01JC...",
  "at": "2026-12-03T09:14:00Z",
  "channel": "mcp | rovo | bitbucket-pr",
  "actorAccountId": "557058:...",
  "change": { "repoUuid": "{...}", "path": "src/ledger/capture.ts", "startLine": 118, "endLine": 124, "pullRequestId": 17 },
  "outcome": "proceeded-unaffected | needs-approval | approved | abandoned",
  "approverAccountId": "557058:...",
  "note": "Agent kept the delay; refactored around it"
}
```

### 2.3 KVS layout (`@forge/kvs` custom entities + plain keys)

| Store | Key / index | Purpose |
|---|---|---|
| entity `scar` | key = `id` · index `by-file` (partition `fileKey` = `workspace/slug:path`, lowercased repo part, so MCP input and Bitbucket context produce the same key; range `startLine`) · index `by-incident` (partition `incidentKey`, range `updatedAtEpoch`) · index `by-sync` (partition `syncState`) | Line lookup in one query, then filter `endLine >= requestedStart` in code |
| entity `consultation` | index `by-scar` (partition `scarId`, range `atEpoch`) | History + stats |
| entity `codeFact` | index `by-file` (partition `fileKey`, range `committedAtEpoch`) | Commit → Jira keys, pushed by companion app |
| key `interview:<incidentKey>` | value `{ state, responderAccountId, queuedAt }` | Archivist queue |
| key `cfg:connectionId` | string | Set by `onConnectionChange` |
| env vars | `TWG_Q_ISSUE_CONTEXT`, `TWG_Q_SCARS_FOR_ISSUE`, `TWG_Q_PAGE_FOR_ISSUE`, `BRIDGE_HMAC_SECRET` | Persisted query keys + bridge secret (`forge variables set --encrypt`) |

Write order: **KVS first, then connector.** KVS is always correct for the demo. The graph is a projection, and `syncState` + the hourly resync make that projection reliable.

### 2.4 Mapping `ScarRecord` → Teamwork Graph `atlassian:document`

| ScarRecord | atlassian:document | Notes |
|---|---|---|
| — | `schemaVersion: "1.0"` | |
| `id` | `id` | Stable external id |
| `graph.updateSequenceNumber` | `updateSequenceNumber` | Must increase on every push |
| `title` + `anchor.path` + lines | `displayName` | `Scar · capture.ts L118–124 · 200 ms retry delay` |
| `summary` | `description` | |
| Bitbucket permalink | `url` | `https://bitbucket.org/<ws>/<slug>/src/<commit>/<path>#lines-118:124` |
| `createdAt` / `updatedAt` | `createdAt` / `lastUpdatedAt` | |
| — | `permissions` | `[{ "accessControls": [{ "principals": [{ "type": "ATLASSIAN_WORKSPACE" }] }] }]` |
| `injury.incidentKey` + `evidence[kind=jira-issue].ref` | `associations` | `{ updateSequenceNumber, lastUpdatedAt, set: [{ associationType: "issueIdOrKeys", values: ["OPS-42","PAY-118"] }] }`. This edge lets graph queries go **incident → scar**. |
| severity, status | `labels` | `["whyline-scar", "severity-critical"]` **[VERIFY shape]** |
| rendered markdown (rule, injury, evidence quotes, removal condition) | `atlassian:document.content` | `{ mimeType: "text/markdown", text: "..." }` **[VERIFY field name for body]** |
| — | `atlassian:document.type` | `{ category: "document" }` |
| `owners` | `owners` | **[VERIFY shape]**; omit if it needs emails |

`Consultation` maps to its own `atlassian:document` with `parentKey = { type: "atlassian:document", value: { entityId: <scarId> } }` and the same `issueIdOrKeys` associations plus the PR's issue keys. Each consultation therefore adds a node under its scar: the memory grows in the graph.

**Round trip proof for judges:** persisted query `TWG_Q_SCARS_FOR_ISSUE` (incident → associated documents from our connector) is used by `why_is_this_here`, so the app reads back what it wrote.

### 2.5 MCP tool contracts

| Tool (action key) | Verb | Inputs (primitive only) | Returns |
|---|---|---|---|
| `why-is-this-here` | GET | `repo` (string, "workspace/slug"), `path`, `startLine`, `endLine` (int), `lineContent` (string, optional, for re-anchoring), `blameCommit` (string, optional) | `{ scars: [{ id, rule, severity, injury, quote, owners, removalCondition, anchorMatch: "exact|relocated|stale" }], chain: [...6 links with urls], verdict }` |
| `who-should-approve` | GET | `repo`, `path` | Approvers by scar policy + incident responders + team (graph), ranked |
| `check-change-risk` | GET | `repo`, `diff` (unified diff string) | `{ risk: "block|ask|ok", hits: [{ scarId, file, hunk, reason }], requiredApprovers }`. Matches by line overlap **and** by fingerprint of removed lines, so it still works after line drift. |
| `record-consultation` | CREATE | `scarId`, `outcome`, `path`, `note`, `approverAccountId` (optional) | Consultation id; pushes to graph |

Tool descriptions tell the agent: *call `check-change-risk` before editing; if `risk != ok`, quote the scar to the user and stop until approval; then call `record-consultation`.*

---

## 3. Manifest drafts

### 3.1 `whyline-core/manifest.yml` (Jira site)

```yaml
app:
  id: ari:cloud:ecosystem::app/<core-app-uuid>
  runtime:
    name: nodejs22.x
    memoryMB: 512
    architecture: arm64
  storage:
    entities:
      - name: scar
        attributes:
          fileKey:      { type: string }
          startLine:    { type: integer }
          endLine:      { type: integer }
          incidentKey:  { type: string }
          status:       { type: string }
          syncState:    { type: string }
          updatedAtEpoch: { type: integer }
          record:       { type: any }        # full ScarRecord JSON
        indexes:
          - name: by-file
            partition: [fileKey]
            range: [startLine]
          - name: by-incident
            partition: [incidentKey]
            range: [updatedAtEpoch]
          - name: by-sync
            partition: [syncState]
            range: [updatedAtEpoch]
      - name: consultation
        attributes:
          scarId:  { type: string }
          atEpoch: { type: integer }
          record:  { type: any }
        indexes:
          - name: by-scar
            partition: [scarId]
            range: [atEpoch]
      - name: codefact
        attributes:
          fileKey:          { type: string }
          committedAtEpoch: { type: integer }
          record:           { type: any }    # { commit, jiraKeys[], authorAccountId? }
        indexes:
          - name: by-file
            partition: [fileKey]
            range: [committedAtEpoch]

modules:
  rovo:mcp:
    - key: whyline-mcp
      name: WhyLine                      # max 30 chars
      tools:
        - why-is-this-here
        - who-should-approve
        - check-change-risk
        - record-consultation

  action:
    - key: why-is-this-here
      name: Why is this here
      function: fn-why
      actionVerb: GET
      description: >
        Call before changing specific lines of code. Returns past incidents, decisions,
        owners and the rule that explains why these lines exist. If a scar is returned,
        quote it to the user and do not remove the lines without approval.
      inputs:
        repo:        { title: Repository, type: string,  required: true,  description: "workspace/slug" }
        path:        { title: File path,  type: string,  required: true,  description: "Path from repo root" }
        startLine:   { title: Start line, type: integer, required: true,  description: "1-based" }
        endLine:     { title: End line,   type: integer, required: true,  description: "Inclusive" }
        lineContent: { title: Line text,  type: string,  required: false, description: "Current text of those lines, for re-anchoring" }
        blameCommit: { title: Blame commit, type: string, required: false, description: "Commit from local git blame" }
    - key: who-should-approve
      name: Who should approve
      function: fn-approvers
      actionVerb: GET
      description: Returns the people who must approve a change to this file, from scar policies, incident responders and their teams.
      inputs:
        repo: { title: Repository, type: string, required: true, description: "workspace/slug" }
        path: { title: File path,  type: string, required: true, description: "Path from repo root" }
    - key: check-change-risk
      name: Check change risk
      function: fn-risk
      actionVerb: GET
      description: Call with a unified diff before committing. Returns block, ask or ok, with the scars the diff touches.
      inputs:
        repo: { title: Repository,   type: string, required: true, description: "workspace/slug" }
        diff: { title: Unified diff, type: string, required: true, description: "git diff output" }
    - key: record-consultation
      name: Record consultation
      function: fn-consult
      actionVerb: CREATE
      description: Record that a change consulted a scar, and its outcome. Call after the user approves or abandons the change.
      inputs:
        scarId:            { title: Scar id,  type: string, required: true,  description: "From why-is-this-here or check-change-risk" }
        outcome:           { title: Outcome,  type: string, required: true,  description: "proceeded-unaffected | needs-approval | approved | abandoned" }
        path:              { title: File path, type: string, required: true, description: "Path from repo root" }
        note:              { title: Note,     type: string, required: false, description: "One sentence" }
        approverAccountId: { title: Approver, type: string, required: false, description: "Atlassian accountId" }

    # Archivist-only actions
    - key: get-incident-brief
      name: Get incident brief
      function: fn-incident-brief
      actionVerb: GET
      description: Loads the closed incident in context, its linked issues, postmortem pages and responders from the Teamwork Graph.
      inputs:
        incidentKey: { title: Incident key, type: string, required: false, description: "Defaults to the issue in context" }
    - key: find-candidate-lines
      name: Find candidate lines
      function: fn-candidates
      actionVerb: GET
      description: Lists files and line ranges changed by commits linked to the incident, to help the engineer point at the fix.
      inputs:
        incidentKey: { title: Incident key, type: string, required: true, description: "Jira key" }
    - key: save-scar
      name: Save scar
      function: fn-save-scar
      actionVerb: CREATE
      description: Saves the scar after the engineer confirms the file, lines, rule and approver. Always show a summary and ask for confirmation first.
      inputs:
        incidentKey:      { title: Incident key,  type: string,  required: true,  description: "Jira key" }
        repo:             { title: Repository,    type: string,  required: true,  description: "workspace/slug" }
        path:             { title: File path,     type: string,  required: true,  description: "Path from repo root" }
        startLine:        { title: Start line,    type: integer, required: true,  description: "1-based" }
        endLine:          { title: End line,      type: integer, required: true,  description: "Inclusive" }
        rule:             { title: Rule,          type: string,  required: true,  description: "What must not be done" }
        whatBreaks:       { title: What breaks,   type: string,  required: true,  description: "Answer to interview Q2" }
        removalCondition: { title: Removal condition, type: string, required: false, description: "When it is safe to remove" }
        approverAccountId: { title: Approver,      type: string,  required: true,  description: "Atlassian accountId" }
        postmortemExcerpt: { title: Postmortem quote, type: string, required: false, description: "Short quote from the postmortem" }

  rovo:agent:
    - key: archivist
      name: WhyLine Archivist
      description: Turns a closed incident into a scar on the exact lines of code, in three questions.
      icon: resource:static;icons/archivist.svg
      prompt: resource:prompts;archivist.md
      conversationStarters:
        - Capture the scar for this incident
        - Which lines of code caused this incident?
        - Show scars linked to this incident
      actions:
        - get-incident-brief
        - find-candidate-lines
        - save-scar
        - why-is-this-here

  graph:connector:
    - key: whyline-scars
      name: WhyLine
      icons:
        light: resource:static;icons/whyline-light.svg   # [VERIFY icon value format]
        dark:  resource:static;icons/whyline-dark.svg
      objectTypes:
        - atlassian:document
      capabilities:
        syncFidelity: upsert
        supportsIncrementalSync: true
      datasource:
        onConnectionChange:
          function: fn-connection-change

  trigger:
    - key: incident-closed
      function: fn-incident-updated
      events:
        - avi:jira:updated:issue
      filter:                                # [VERIFY filter syntax]
        ignoreSelf: true
        expression: "event.issue.fields.issuetype.name == 'Incident' && event.issue.fields.status.statusCategory.key == 'done'"

  scheduledTrigger:
    - key: graph-resync
      function: fn-graph-resync
      interval: hour

  webtrigger:
    - key: bitbucket-bridge
      function: fn-bridge
      response:
        type: dynamic

  function:
    - { key: fn-why,               handler: mcp.whyIsThisHere }
    - { key: fn-approvers,         handler: mcp.whoShouldApprove }
    - { key: fn-risk,              handler: mcp.checkChangeRisk }
    - { key: fn-consult,           handler: mcp.recordConsultation }
    - { key: fn-incident-brief,    handler: archivist.getIncidentBrief }
    - { key: fn-candidates,        handler: archivist.findCandidateLines }
    - { key: fn-save-scar,         handler: archivist.saveScar }
    - { key: fn-connection-change, handler: graph.onConnectionChange }
    - { key: fn-incident-updated,  handler: triggers.onIncidentUpdated }
    - { key: fn-graph-resync,      handler: graph.resync }
    - { key: fn-bridge,            handler: bridge.handle }

resources:
  - key: prompts
    path: src/prompts
  - key: static
    path: static

permissions:
  scopes:
    # Jira (incidents are Jira work items, so this covers JSM)
    - read:jira-work           # issues, links, events
    - write:jira-work          # Archivist comment on the incident
    - read:jira-user
    # Forge storage
    - storage:app
    # Teamwork Graph reads: one scope per object type a query touches
    - read:graph:issue:jira
    - read:graph:page:confluence
    - read:graph:user:atlassian
    - read:graph:team:atlassian
    # - read:graph:document:???   [VERIFY: scope to read back our own connector documents]
    # - read:graph:commit:bitbucket [VERIFY in spike S2]
    # Teamwork Graph connector writes
    - write:object:jira
    - read:object:jira
    - delete:object:jira
```

### 3.2 `whyline-bitbucket/manifest.yml` (Bitbucket workspace)

```yaml
app:
  id: ari:cloud:ecosystem::app/<bitbucket-app-uuid>
  runtime:
    name: nodejs22.x
    memoryMB: 256
    architecture: arm64

modules:
  bitbucket:repoCodeFileViewer:
    - key: scarmap-file-viewer
      title: WhyLine ScarMap
      resource: scarmap-ui
      resolver:
        function: fn-bb-resolver
      filePattern: ".*\\.(ts|tsx|js|jsx|py|go|java|kt|rb|cs|php)$"

  bitbucket:repoPullRequestOverviewPanel:
    - key: scarmap-pr-panel
      title: "WhyLine: scars this PR touches"
      resource: pr-panel-ui
      resolver:
        function: fn-bb-resolver

  # Stretch (Day 22+ only if ahead): block merge when a scar is touched without approval
  # bitbucket:mergeCheck:
  #   - key: scar-approval-check
  #     function: fn-merge-check
  #     name: Scar approval required
  #     description: Blocks merge when a scar is changed without its approver
  #     triggers: [on-merge]

  function:
    - { key: fn-bb-resolver, handler: resolver.handler }

resources:
  - key: scarmap-ui
    path: ui/scarmap/build
  - key: pr-panel-ui
    path: ui/pr-panel/build

permissions:
  scopes:
    - read:repository:bitbucket
    - read:pullrequest:bitbucket
  external:
    fetch:
      backend:
        - "*.hello.atlassian-dev.net"   # core app web trigger host [VERIFY exact host]
```

**Bridge contract:** `POST <core webtrigger URL>` with body `{ op: "scarsForFile" | "scarsForDiff" | "putCodeFacts", ... }` and header `x-whyline-sig: hex(hmac_sha256(BRIDGE_HMAC_SECRET, timestamp + "." + body))` plus `x-whyline-ts` (reject if more than 5 minutes old). The bridge only reads scars and ingests code facts. It never writes scars, so a leaked secret cannot plant false memory.

---

## 4. Seed script (part of Slice 1)

`seed/` is a standalone Node 22 project and is **not** deployed with the app. It is idempotent: every object it creates carries a marker (`whyline-seed:<logical-id>` label, entity property or commit trailer), and each step first searches for that marker. Re-running it only fills what is missing. `--reset` deletes marked objects.

| Step | API | Creates |
|---|---|---|
| 1. Repo | Bitbucket REST `POST /2.0/repositories/{ws}/payments-gateway` + **local `git` push** | ~6 months of history built locally with `GIT_AUTHOR_DATE`/`GIT_COMMITTER_DATE` (REST can't backdate). About 60 commits by 4 fictional authors. The key commit adds `await sleep(200)` in `src/ledger/capture.ts` with message `PAY-118 add 200ms backoff before capture retry (see OPS-42)`. |
| 2. Jira | Jira REST v3 | Project `PAY` (software): ~25 issues incl. PAY-118 (fix), PAY-311 (idempotency keys, open). Issue links to the incident. |
| 3. JSM | Jira REST v3 + JSM REST | Incident `OPS-42`: P1, "Double card captures after processor timeout", 3 h downtime, $40k impact in fields/description. Created, then transitioned to resolved (dates in the description, since REST can't backdate `created`). |
| 4. Confluence | Confluence REST v2 | Space `ENG`, page "Postmortem: OPS-42 double captures" with timeline, root cause, and the action "keep 200 ms delay until PAY-311". Smart link to OPS-42 and PAY-118. One decision page "ADR-007: capture retry policy". |
| 5. Links | Jira remote links + commit messages | Commit keys feed Jira's dev panel once the Bitbucket–Jira integration is connected (one manual step, documented). |

Auth: `.env` (git-ignored) with an Atlassian API token for site REST and a Bitbucket **API token** (app passwords are deprecated). Users: the script cannot create Atlassian accounts. Invite 3 test users by hand and put their accountIds in `.env`.

**What is staged vs real:** only the seed data. Scars are created by running the real Archivist on the seeded incident. Every MCP answer comes from KVS + live graph queries.

---

## 5. Build plan: four vertical slices, 20 build days

Day 1 = Tue 2026-11-17. Codegeist deadline: **Tue 2026-12-22 12:00 PST** (Wed 2026-12-23 04:00 Kuala Lumpur).

### Days 1–2 (Nov 17–18): de-risk spikes (stop/go)

| Spike | Pass condition | If it fails |
|---|---|---|
| S1 `rovo:mcp` hello world → `claude mcp add --transport http` | Claude Code lists and calls a tool on the dev site | Fall back to Rovo-only + ask on forum. **MCP bonus at risk.** |
| S2 Persisted query via TWG Labs Query Builder | Registered `queryKey` returns issue → page → user on a test site; check if Bitbucket commits are queryable | Use curated fields only; codeFacts carry commit links |
| S3 `graph:connector` `setObjects` of one `atlassian:document` with `issueIdOrKeys` | Accepted, and readable back via a query | KVS-only writes, connector pushes best effort. **TWG bonus weakened.** |
| S4 Bitbucket app → core web trigger with HMAC | Signed round trip under 1 s | Bitbucket app reads from its own KVS copy |
| Q&A | Ask at Build Session (recording) / forum: may a **Marketplace-listed** app use Preview `rovo:mcp` and TWG API? | Decides D2 |

### Slice 1, Days 3–7 (Nov 19–23): seed script + context chain
- `seed/` script (section 4) runs clean twice in a row (idempotency test).
- Core skeleton: KVS entities, `ScarService` (create, lookup by file, fingerprint re-anchor), `GraphReader` with the 3 persisted queries.
- A dev-only `forge tunnel` script prints the full 6-link chain for `capture.ts:118–124` from live data.
- **Done when:** chain prints with real URLs, and each query has a test that fails on empty results (the 200-with-nothing trap).

### Slice 2, Days 8–12 (Nov 24–28): `rovo:mcp` server
- Four tools with diff parsing, overlap + fingerprint matching, approver ranking.
- `record-consultation` → KVS + connector push + `syncState` + hourly resync.
- **Done when:** Claude Code, asked to "remove the useless delay in capture.ts", calls `check-change-risk`, gets `block`, quotes OPS-42 and the postmortem, names the approver; consultation appears in the graph. Also test from Cursor.

### Slice 3, Days 13–17 (Nov 29–Dec 3): Archivist agent
- Incident-closed trigger → `interview:<key>` queue + Jira comment mentioning the responder ("WhyLine Archivist has 3 questions: open Rovo on this incident").
- Agent prompt: exactly three questions (1. which lines were the real fix, with `find-candidate-lines` suggestions; 2. what breaks if someone removes them; 3. who must approve and when it can be removed). Then a summary, explicit confirm, `save-scar`.
- Scar pushed to graph as `atlassian:document`, associated with the incident and fix issues.
- **Done when:** closing a fresh seeded incident leads to a scar created in under 2 minutes of chat, and the MCP tools immediately return it.

### Slice 4, Days 18–22 (Dec 4–8): ScarMap in Bitbucket
- `whyline-bitbucket` app: file viewer with line numbers, syntax highlighting, red scar markers in the gutter; clicking one unfolds the incident timeline (injury → postmortem quote → fix commit → consultations).
- PR overview panel: scars the PR diff touches + required approvers.
- Companion pushes `codeFacts` for viewed files.
- **Done when:** the demo repo's `capture.ts` opens in "WhyLine ScarMap" with the scar on lines 118–124, and a PR deleting the delay shows the warning panel.

### Days 23–26 (Dec 9–12): hardening + Marketplace
- Error states, empty states, loading, Forge lint, `forge eligibility` / security checks, tests on the 3 core paths.
- Listing assets: icon, 3–5 screenshots, highlights, **privacy policy URL**, terms, support URL/email, data-handling answers (we store accountIds + code snippets in Forge storage; no external egress from core).
- **Submit the Marketplace listing by Day 26 (Sat Dec 12). Hard latest: Day 28 (Mon Dec 14).** That leaves at least 8 days for review and a resubmission before Dec 22.

### Days 27–35 (Dec 13–21): video + Devpost
- Record against live data (brief's 4-beat script, under 5 min). Re-run seed `--reset` before each take.
- Devpost submission target **Mon Dec 21**, one day of buffer.

---

## 6. Decisions for you to confirm

- **D1. Core app product scope.** Recommended: **Jira-only** core (free Marketplace listing; Confluence via Teamwork Graph; postmortem quotes captured by the Archivist from Rovo chat). Alternative: Jira required + Confluence optional (direct Confluence API, but Marketplace forces a **paid** listing, which needs payment setup and a slower review).
- **D2. What goes on Marketplace.** Recommended: list **`whyline-core` only**. Distribute `whyline-bitbucket` by install link. Revisit after the Day 1–2 answer on Preview modules.
- **D3. Two apps vs Global Apps EAP.** Recommended: **two apps** now. Global Apps (EAP) could merge them, but needs sign-up approval and is unproven inside a 35-day window.
- **D4. Merge check stretch.** Only if Slice 4 finishes by Day 21.
