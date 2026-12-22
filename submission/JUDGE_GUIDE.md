# WhyLine: judge testing guide

WhyLine is two Forge apps because Forge does not allow Jira/Confluence site scopes and Bitbucket workspace scopes in one app. Install both, pair them once (2 minutes), then record and view a scar.

## 1. Install

| App | Install on | Link |
|---|---|---|
| **WhyLine** (`whyline-core`) | Your Jira site, then Confluence on the same site | [Install on Jira and Confluence](https://developer.atlassian.com/console/install/bae4bcfa-7d24-4bd7-a3ca-a684b8d294f2?signature=AYABeLPZOs8ZJL%2BWURwupiLGV0MAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBm9WTDyAQsO%2FlRzG0kQQR8wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDL8z6TqGlSYvlGIqAQIBEIA7DShhYZ5LE7jxGnVhZ7FJS1dnl4GORH2oLwxdpdtFJlx7BXC8hfZxUCnW3UtKa6nQeWTauqAlNaTEdysAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEaTdBlpMEYSxn6J3wouk5FAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMuyKU%2FvfPIXIopsYmAgEQgDu2qsHUdDjx5BO2GpSXzQDmwXL4GF2Z7iA1tWjhCeTbMpi2BNJBn4lbUwdDvde2QjbANq8yddZ6iP%2F3jwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYg5kBnmDV7NmZHljWR9NuMAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwG8lRItYhQeP%2BA55sCARCAO7BLO7X2R9uH85fVcujMeOK6cf%2B9Q49BTFOVi62xhUUj5GbCn8pJj%2FpIRfDoIpb40SV5nlXw2zBKHCxJAgAAAAAMAAAQAAAAAAAAAAAAAAAAAMtyswZgiSzBR%2Ffi4cgCx7f%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKSOvNTof0fvkYS1WBRLXuCV46vvtzc80P07MKBYx%2B%2F9ipJzTIRqHvptk51hvwvYuudtyLUNJZhaftdNpdH3e3OVU0%3D&product=jira&product=confluence) |
| **WhyLine for Bitbucket** (`whyline-bitbucket`) | Your Bitbucket Cloud workspace | [Install on Bitbucket](https://developer.atlassian.com/console/install/7d450a47-ab89-436a-b5b0-541cb9632605?signature=AYABePGiHn6f56Q87S2mUqQvyDUAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBCiWV%2BxYaMJq%2BfDsKSBAGbAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDJwMzeG8ssUc7uxwaQIBEIA7HS7p3Dfc%2FFYi%2F5AxerHnEmTJD15h0YxhyeheF4iLZL0FUMVeTqSQdLFeIjRot%2BKvqw0RrQM4wtuw75kAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHOklCKaj%2FfnqhnnYDHUihDAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM1ReVfS3BGymHtzpSAgEQgDuuCebp2gSsZkJQjoETuqcaiAsR9CUwDgg1dJy1Uht8wECfuu%2BXlf%2BTQnglClnRVrgMPJfrVYgLGLU4QQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAc9gEOj7vLBQmdZR9YXnSQcAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzv4rbFxROkNjLNjV0CARCAO0NRHaWBB%2FsCRL70dWe0FOXkRCBVykmzB7w6li%2FRAlG8JG6NpqpM%2BqnsH9KVNAYSN%2B4XsnoA%2BatyUX1xAgAAAAAMAAAQAAAAAAAAAAAAAAAAALSICiisCI%2FPxd%2Fv%2FX30OBj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLDxggfU4uR%2BuvNWBIaPB5ygKZem6BK5qtu8eyd%2FXD%2F0Hyvs0YfBYFr0WOiIiXoRMOksevQKw5rWloMrxLGeJLNi1U%3D&product=bitbucket) |

Requirements: Jira Service Management (for an incident work type), Confluence, and Rovo enabled on the site (without Rovo, see the manual fallback in 4A). You need admin rights on the site and the workspace.

## 2. Pair Bitbucket with your site

1. Jira → **Settings (gear) → Apps → WhyLine**. Copy the **Bridge URL**, click **Show** and copy the **Bridge secret**.
2. Bitbucket → **Workspace settings → Forge apps → WhyLine**. Paste both and click **Test and save**. You should see *Connected*.

## 3. Test data

**Option A, demo data (recommended, about 5 minutes).** From the repository: `cd seed`, copy `.env.example` to `.env`, fill in your sandbox site, email, an [API token](https://id.atlassian.com/manage-profile/security/api-tokens) and your workspace, then `npm run seed` (Node 22 or later, no dependencies). It creates Jira project `PAY`, JSM project `OPS` with incident `OPS-1` (a P1 costing $40,000), Confluence space `ENG` with the postmortem and ADR-007, and the Bitbucket repo `payments-gateway`.

**Option B, your own data.** Any JSM incident whose description has an `Impact` section (for example `Duration: 2 hours`, `Cost: $5,000`), linked Confluence pages, and any code file in a Bitbucket repository of the paired workspace.

## 4. What to try

**A. Archive an incident (Rovo agent).**
1. Open Rovo chat → agents → **WhyLine Archivist**.
2. Say `Archive OPS-1`. It summarises the incident (P1, 3 hours, $40,000, root cause) and proposes `src/ledger/capture.ts`, `await sleep(200);`, and a rule.
3. If it asks for the repository, answer `<your-workspace>/payments-gateway`. Confirm. It replies with the saved scar.

**No Rovo chat on your site? Use the manual fallback.** Jira → **Settings (gear) → Apps → WhyLine** → **Demo: seed the OPS-1 scar**. Set the repository to `<your-workspace>/payments-gateway` and click **Seed demo scar (OPS-1)**. It runs the same save logic as the Archivist and saves the same scar: line 42 of `src/ledger/capture.ts`, `await sleep(200);`, linked to OPS-1 and its PAY work items, postmortem and ADR. You see *Scar saved*; a second click shows *This scar already exists*. Jira admins only. Then continue with B.

**B. See it in Bitbucket (ScarMap).**
1. Open `payments-gateway` → `src/ledger/capture.ts`.
2. In the file viewer dropdown above the code, choose **WhyLine ScarMap**.
3. Line 42 is highlighted and a yellow strip lists the scar. Click **Why?** for the incident, cost, related PAY work items, postmortem and ADR.
4. Open any other file: *No scars recorded for this file*.

**C. See it in Jira.** Open `OPS-1`. The right sidebar has a **WhyLine** panel with the scar and the incident's context chain.

**D. Incident-resolved prompt.** Create a new incident in `OPS`, give it an `Impact` section and resolve it. Within about 3 minutes WhyLine comments once: *"WhyLine Archivist: OPS-n is resolved…"*. Incidents that already have a scar are skipped.

**E. Coding agent over MCP (needs a site admin).**
1. admin.atlassian.com → Apps → your site → Connected apps → **WhyLine** → enable the MCP tools.
2. In an MCP client, add `https://mcp.atlassian.com/forge/bae4bcfa-7d24-4bd7-a3ca-a684b8d294f2` (OAuth sign-in). For Claude Code:
   `claude mcp add --transport http whyline https://mcp.atlassian.com/forge/bae4bcfa-7d24-4bd7-a3ca-a684b8d294f2`
3. Ask *"Before you edit it, why is line 42 of src/ledger/capture.ts in why_line/payments-gateway here?"* (use your workspace name). The `why-is-this-here` tool returns the scar with a STOP verdict.
4. Ask the agent to delete that line and check the diff with `check-change-risk`: it returns `block`.

**F. Teamwork Graph (needs an org admin).** admin.atlassian.com → Apps → your site → Connected apps → WhyLine → **Connections** → connect **WhyLine scars**. Archive another incident. The Jira admin page shows *connected*, and the scar is pushed to the Teamwork Graph as a document associated with the incident.

**Three graph labels mean different things.** You may see them disagree, as in the demo video:
- **Jira panel `Graph: off`**: the panel's optional Teamwork Graph *read* step (a one-hop neighbour lookup) is not configured. It runs only when the `TWG_Q_NEIGHBORS` variable is set (`core/src/wiring.ts`, README section 6); without it the panel builds the chain from Jira REST and Forge storage and lists the gap.
- **MCP `graphSync: "synced"`**: the result of this scar's last *write* to Teamwork Graph through the connector (`core/src/graph/writer.ts`). It is stored with the scar and is not recomputed when the connection later changes.
- **Admin page `Connector: connected / not connected`**: whether a connector connection is stored *right now* (`core/src/admin/resolver.ts`).

## Troubleshooting

| You see | Do this |
|---|---|
| ScarMap: *Connect WhyLine core to see scars* | Do section 2. |
| ScarMap: *Bad bridge secret* | The secret was rotated in Jira. Paste the new one in Bitbucket. |
| Archivist: *does not exist or you cannot see it* | Check the key and that your user can open the incident. |
| Archivist: *is not an incident* | Scars come from incidents; use a JSM incident work type. |
| No Rovo agent | Rovo must be enabled on the site, or use the manual fallback under 4A. |
| No incident-resolved comment (4D) | The app needs **Browse projects** and **Add comments** in the OPS project: Project settings → Permissions, add project role `atlassian-addons-project-access`. Forge sends no events for issues the app can't browse. |
