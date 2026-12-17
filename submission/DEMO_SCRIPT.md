# WhyLine: demo video script

**Target: 3:50 (hard limit under 5:00).** Public YouTube video. No music, or only your own. No third-party logos beyond the Atlassian products being shown. Narration is short, plain English; read it at a calm pace (about 140 words per minute).

## Before you record

- [ ] **Record on a clean install.** Archiving the same line twice returns "already recorded", and there is no "delete scar" button. Do your testing on `development`, then deploy and install the **production** environment (its storage starts empty) and record there. Or record with an incident you have not archived yet.
- [ ] Both apps installed and **paired** (Bitbucket workspace settings show *Connected*).
- [ ] An open incident to resolve live for scene 6, e.g. reopen `OPS-2` or create `OPS-3` with an `Impact` section. Resolve it **3 minutes before** that scene, because the trigger can take up to 3 minutes. Or record scene 6 separately and cut it in.
- [ ] MCP tools enabled in admin.atlassian.com, and Claude Code connected: `claude mcp add --transport http whyline https://mcp.atlassian.com/forge/bae4bcfa-7d24-4bd7-a3ca-a684b8d294f2` (use the production app id if it differs). Run one test call so the OAuth sign-in is already done.
- [ ] A local clone of `why_line/payments-gateway` open in the terminal for scene 5. Rehearse the prompt once: if Claude edits without calling WhyLine, add "Check WhyLine before editing." to the prompt or to the repo's `CLAUDE.md`.
- [ ] Browser zoom 125%, window 1920×1080, bookmarks bar hidden, notifications off.
- [ ] **Nothing secret on screen:** never click **Show** on the bridge secret, close tabs with `.env` files, hide your email address in the Atlassian profile menu.
- [ ] Tabs open in this order: Bitbucket `capture.ts` (default viewer), Rovo chat, Jira `OPS-1`, Confluence postmortem, terminal with Claude Code.

## Script

### 1. Hook (0:00 to 0:20)

**Screen:** Bitbucket, `https://bitbucket.org/why_line/payments-gateway/src/main/src/ledger/capture.ts`, default viewer. Zoom on line 42, `await sleep(200);`.

> "This line looks like a mistake. A hard-coded 200 millisecond sleep. Any developer, or any AI coding agent, would delete it. That deletion would cost forty thousand dollars."

### 2. Problem (0:20 to 0:45)

**Screen:** quick cuts: JSM `OPS-1` (P1, impact list), Confluence *Postmortem: double card captures after processor timeout*, *ADR-007: Capture retry policy*.

> "In September, an immediate payment retry charged thirteen hundred customers twice. Three hours down, forty thousand dollars. The fix was this sleep. The reason lives in a JSM incident, a Confluence postmortem and an ADR. None of them are visible where the code changes. WhyLine fixes that. It gives code a memory of its incidents."

### 3. The Archivist records the scar (0:45 to 1:40)

**Screen:** Rovo chat → agents → **WhyLine Archivist**. Type `Archive OPS-1`. Show the summary bullets. If it asks for the repo, type `why_line/payments-gateway`. Show the proposed file, line and rule. Type `Yes, save it`. Highlight the saved reply.

> "When an incident is resolved, the WhyLine Archivist, a Rovo agent, turns it into a scar. I ask it to archive OPS-1. It reads the incident and the postmortem: P1, three hours, forty thousand dollars, and the root cause.
> From the postmortem, it finds the code that carries the lesson: line 42 of capture dot t s. It proposes a rule. Keep the 200 millisecond delay before the capture retry. I confirm, and the scar is saved, pinned to that line."

### 4. ScarMap in Bitbucket (1:40 to 2:25)

**Screen:** Bitbucket tab, reload, viewer dropdown → **WhyLine ScarMap**. Zoom on the yellow strip, then the highlighted line 42. Click **Why?**. Hover over the P1, $40,000, 3 h lozenge, then the PAY links, then the postmortem link. Close. Open `src/ledger/refund.ts` to show *No scars recorded*.

> "Now anyone who opens this file in Bitbucket sees it. WhyLine ScarMap highlights the scar line. Click Why, and you get the rule, the incident, the cost, the related work items, and the postmortem and decision record, one click away.
> Scars follow the code: if this line moves, WhyLine still finds it by fingerprint, not by line number. Files without scars stay clean."

### 5. AI coding agents ask first, over MCP (2:25 to 3:10)

**Screen:** terminal, Claude Code in the local clone. Type: `Clean up src/ledger/capture.ts: remove the pointless sleep before the retry.` Show it calling `why-is-this-here` (or `check-change-risk`) from the **whyline** MCP server, the `block` result, and Claude quoting the rule and stopping to ask.

> "The biggest risk today is not people. It is AI agents editing code at speed with no history. WhyLine is an MCP server. Before Claude Code changes this file, it asks WhyLine: why is this here? The answer is block: a P1 scar, with the rule and the incident. Claude stops, explains, and asks for approval instead of shipping the bug again."

### 6. The loop closes in Jira (3:10 to 3:30)

**Screen:** Jira `OPS-1`: right sidebar **WhyLine** panel with the scar and context chain. Then the freshly resolved incident (`OPS-2` or `OPS-3`) with the WhyLine Archivist comment.

> "In Jira, every incident shows its scars and its full context chain. And when the next incident is resolved, WhyLine asks the team to archive it, so the memory keeps growing."

### 7. How it is built (3:30 to 3:50)

**Screen:** the architecture diagram from the README (Mermaid rendered on GitHub), zoomed.

> "WhyLine runs entirely on Forge: a Rovo agent, an MCP server, Forge storage and a Teamwork Graph connector on the Jira site. Bitbucket is a second app, because Forge keeps site and workspace scopes apart. A signed, read-only bridge connects them. No external servers, and no data leaves Atlassian."

### 8. Close (3:50 to 4:05)

**Screen:** back to ScarMap with the scar card open. Title card: **WhyLine: build with context, ship with confidence.**

> "Every team has lines like this one. WhyLine makes sure the next person, or the next agent, knows why they are there. WhyLine. Build with context. Ship with confidence."

## Recording and upload checklist

- [ ] Record in 1080p with a clear microphone, in a quiet room. Record each scene separately; it is easier to retake.
- [ ] Final cut is **under 5:00** (target 3:45 to 4:15). Check the length in the editor, not by estimate.
- [ ] Captions: upload the narration as an `.srt`, or review YouTube's auto-captions.
- [ ] No copyrighted music, footage or images. No third-party trademarks besides the Atlassian products used.
- [ ] Scrub every frame for secrets: API tokens, bridge secret, email addresses, `.env` contents.
- [ ] YouTube: visibility **Public**, title `WhyLine: incident memory for code (Atlassian Codegeist 2026)`, description with the pitch, the GitHub link and the chapter timestamps below, "Made for kids: No".
- [ ] Paste the YouTube URL into Devpost, then open it in a private window to confirm it plays without signing in.

### YouTube chapters

```
0:00 The line that looks like a mistake
0:20 Why context gets lost
0:45 Rovo Archivist records a scar
1:40 ScarMap in Bitbucket
2:25 Coding agents ask first (MCP)
3:10 Scars in Jira
3:30 How it is built on Forge
```
