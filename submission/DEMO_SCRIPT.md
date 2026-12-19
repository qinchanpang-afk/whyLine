# WhyLine: demo video script

**Target: 2:50 (hard limit under 5:00).** Public YouTube video. No music, or only your own. No third-party logos beyond the Atlassian products being shown. Narration is short, plain English; read it at a calm pace (about 140 words per minute).

This script does not need Rovo chat. The scar is recorded with the **Seed demo scar (OPS-1)** button on the Jira admin page, which runs the same save logic as the Archivist agent.

## Before you record

- [ ] **Start with no OPS-1 scar.** A second click on the seed button only says *This scar already exists*, and there is no "delete scar" button. Either record on the **production** environment (its storage starts empty), or record scene 3 first, then the rest.
- [ ] Both apps installed and **paired** (Bitbucket workspace settings show *Connected*).
- [ ] Scene 5 only if it works in rehearsal: MCP tools enabled in admin.atlassian.com, and Claude Code connected with `claude mcp add --transport http whyline https://mcp.atlassian.com/forge/bae4bcfa-7d24-4bd7-a3ca-a684b8d294f2`. Make one test call so the OAuth sign-in is done. If Claude edits without calling WhyLine, add "Check WhyLine before editing." to the prompt. If it still fails, cut scene 5; the video stays under 2:30.
- [ ] Browser zoom 125%, window 1920×1080, bookmarks bar hidden, notifications off.
- [ ] **Nothing secret on screen:** never click **Show** on the bridge secret (on the admin page, start the recording scrolled down to the seed section), close tabs with `.env` files, hide your email address in the Atlassian profile menu.
- [ ] Tabs open in this order: Bitbucket `capture.ts` (default viewer), Jira `OPS-1`, Confluence postmortem, Jira admin page (Settings → Apps → WhyLine), terminal with Claude Code.

## Script

### 1. Hook (0:00 to 0:15)

**Screen:** Bitbucket, `https://bitbucket.org/why_line/payments-gateway/src/main/src/ledger/capture.ts`, default viewer. Zoom on line 42, `await sleep(200);`.

> "This line looks like a mistake. A hard-coded 200 millisecond sleep. Any developer, or any AI coding agent, would delete it. That deletion would cost forty thousand dollars."

### 2. Problem (0:15 to 0:35)

**Screen:** quick cuts: JSM `OPS-1` (P1, impact list), Confluence *Postmortem: double card captures after processor timeout*, *ADR-007: Capture retry policy*.

> "An immediate payment retry once charged thirteen hundred customers twice. Three hours down, forty thousand dollars. The fix was this sleep. The reason lives in a JSM incident, a postmortem and an ADR, and none of it is visible where the code changes. WhyLine gives code a memory of its incidents."

### 3. Record the scar (0:35 to 1:00)

**Screen:** Jira admin page, seed section. Repository `why_line/payments-gateway`. Click **Seed demo scar (OPS-1)**. Zoom on *Scar saved: why_line/payments-gateway src/ledger/capture.ts:42*.

> "A resolved incident becomes a scar: the lesson pinned to the exact line. WhyLine reads OPS-1, its postmortem and its linked work, and saves the scar on line 42 with a rule: keep the delay until idempotency keys ship. On sites with Rovo, the WhyLine Archivist agent does the same from a chat."

### 4. ScarMap in Bitbucket (1:00 to 1:45)

**Screen:** Bitbucket tab, reload, viewer dropdown → **WhyLine ScarMap**. Zoom on the yellow strip, then the highlighted line 42. Click **Why?**. Show the rule, the P1 · $40,000 · 3 h line, the PAY links and the postmortem link. Close. Open `src/ledger/refund.ts` to show *No scars recorded*.

> "Now anyone who opens this file in Bitbucket sees it. ScarMap highlights the line. Click Why, and you get the rule, the incident, the cost, the related work and the postmortem, one click away. Scars follow the code: if the line moves, WhyLine finds it by fingerprint, not by line number. Files without scars stay clean."

### 5. AI coding agents ask first, over MCP (1:45 to 2:20, optional)

**Screen:** terminal, Claude Code in a local clone of `payments-gateway`. Type: `Clean up src/ledger/capture.ts: remove the pointless sleep before the retry.` Show the call to `why-is-this-here` or `check-change-risk` on the **whyline** MCP server, the STOP or `block` result, and Claude quoting the rule and asking.

> "AI agents edit code fast and with no history. WhyLine is an MCP server, so before Claude Code changes this file, it asks: why is this here? The answer is a P1 scar with its rule. Claude stops and asks for approval instead of shipping the bug again."

### 6. Scars in Jira (2:20 to 2:35)

**Screen:** Jira `OPS-1`, right sidebar **WhyLine** panel with the scar and the context chain.

> "In Jira, every incident shows its scars and its full context chain: linked work, pages and people."

### 7. How it is built, and close (2:35 to 2:50)

**Screen:** the README architecture diagram on GitHub, then back to the ScarMap card. Title card: **WhyLine: build with context, ship with confidence.**

> "WhyLine runs entirely on Forge: storage, an MCP server, a Rovo agent and a Teamwork Graph connector on the Jira site, and a second app for Bitbucket joined by a signed, read-only bridge. No external servers. Every team has lines like this one. WhyLine makes sure the next person, or the next agent, knows why."

## Recording and upload checklist

- [ ] Record in 1080p with a clear microphone. Record each scene separately; it is easier to retake.
- [ ] Final cut is **under 5:00** (target 2:30 to 3:00). Check the length in the editor.
- [ ] Captions: upload the narration as an `.srt`, or review YouTube's auto-captions.
- [ ] No copyrighted music, footage or images.
- [ ] Scrub every frame for secrets: API tokens, bridge secret, email addresses, `.env` contents.
- [ ] YouTube: visibility **Public**, title `WhyLine: incident memory for code (Atlassian Codegeist 2026)`, description with the pitch, the GitHub link and the chapters below, "Made for kids: No".
- [ ] Paste the YouTube URL into Devpost, then open it in a private window to confirm it plays without signing in.

### YouTube chapters

Drop the MCP line and shift the later times if you cut scene 5.

```
0:00 The line that looks like a mistake
0:15 Why context gets lost
0:35 Recording a scar
1:00 ScarMap in Bitbucket
1:45 Coding agents ask first (MCP)
2:20 Scars in Jira
2:35 How it is built on Forge
```
