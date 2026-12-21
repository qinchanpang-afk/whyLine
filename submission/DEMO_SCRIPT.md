# WhyLine: demo video script (final)

**Target 3:00, hard limit under 5:00.** Public YouTube video. Five scenes plus a short MCP insert, no Rovo chat needed. Every on-screen label in this script was checked against the code (`bitbucket/src/frontend/scarmap.tsx`, `core/src/frontend/chain-panel.tsx`, `core/src/frontend/admin.tsx`, `core/src/admin/resolver.ts`, seeded `src/ledger/capture.ts`).

**Bonus prizes:** only **Best App with Atlassian MCP** is claimed, and Scene 3b shows it working. All three MCP tools were verified live on 2026-12-22 with Claude Code against chan378.atlassian.net: `why-is-this-here` returns STOP with the OPS-1 scar on line 42, `check-change-risk` returns `block` for a diff that deletes `await sleep(200);`, and `get-incident-brief` returns OPS-1 with its existing scar. Scene 4 names the Rovo agent and Teamwork Graph connector as *built* only.

## What is on screen, verbatim

| Surface | Exact text |
|---|---|
| Bitbucket file | `src/ledger/capture.ts`, line **42**: `await sleep(200);` (line 41 `metrics.increment('capture.retry');`, line 43 `return await processor.capture(req);`) |
| Viewer dropdown | **WhyLine ScarMap** |
| Yellow banner | **1 scar in this file: these lines exist because something broke.** then a red `critical` lozenge, `L42`, `OPS-1`, the rule, and a **Why?** button |
| Rule | *Wait 200 ms before retrying a timed-out capture. Removing it lets the retry land inside the processor de-duplication gap and double-charges cards.* |
| Why? card | Title **Line 42: Double card captures after processor timeout**; **Rule** box; **Why it exists**: `OPS-1` link and red lozenge **P1 · $40,000 · 3 h down**; **Related work** (PAY links); **Postmortems and decisions**; **Safe to remove when: Idempotency keys on capture requests have shipped.**; **Close** button |
| Jira `OPS-1` right sidebar | Panel **WhyLine**: red lozenge **scar · critical**, link **src/ledger/capture.ts:42**, the code line, the rule; then headings such as **Incidents**, **Jira issues**, **Confluence**, **People** |
| Jira admin page (Settings → Apps → WhyLine) | **1. Connect Bitbucket ScarMap** (Bridge URL, masked Bridge secret); **Demo: seed the OPS-1 scar**; button **Seed demo scar (OPS-1)**; **2. Teamwork Graph**: Connector **connected** |
| Claude Code (Scene 3b) | Tool call to the **whyline** MCP server (`check-change-risk` or `why-is-this-here`), result `"risk": "block"` or `STOP: 1 scar(s)`, then Claude quoting the rule and OPS-1 and asking before it edits |
| Seed result | First click: **Scar saved: why_line/payments-gateway src/ledger/capture.ts:42.** Later clicks: **This scar already exists: why_line/payments-gateway src/ledger/capture.ts:42.** |

Severity shows in the banner and in the Jira panel, not inside the Why? card. The admin page has no "Bitbucket paired" indicator; the proof that the bridge is live is ScarMap itself showing the scar.

## Rules for this video

1. **No black title card.** Frame 1 is the live Bitbucket file. The title is a small corner tag.
2. **Five scenes plus the MCP insert**, each held long enough to read. No cut shorter than about 4 seconds.
3. **Show cause, then effect**: record each click live (dropdown → highlight → Why? → Jira).
4. **No dense text on screen**: no logs, no YAML. The only terminal is the MCP insert: large font (20 pt or more), zoomed on the `block` result. Use overlay badges and zooms.
5. **Bottom 15% stays empty** for captions: no badges or important UI there. Scroll so key UI sits in the upper 85%.
6. **Voice**: `[pause 0.3s]` marks a beat; **bold** words get stress.

### Overlay badge spec

- Rounded pill, bold sans-serif, **36 px** on a 1080p timeline (32–40 px allowed), white text on `#C9372C` (red, for scar badges) or `#0C66E4` (blue, for product badges), 85% opacity, 24 px padding.
- Upper third of the frame or next to the element it labels; never in the bottom 15%.
- Fade in 0.2 s, hold 3–4 s, fade out 0.2 s. At most one badge on screen at a time.
- Zooms are slow pushes (1.0 s ease-in-out) in the editor, 1.25×–1.35×, centred on the named element.

## Script

### Scene 1 | Hook and problem (0:00 – 0:25)

**Screen:** Bitbucket, default viewer, `https://bitbucket.org/why_line/payments-gateway/src/main/src/ledger/capture.ts`, line 42 visible in the upper half.
- 0:00 Recording starts on this frame. Corner tag top-left: **WhyLine · Codegeist 2026** (24 px, stays 5 s).
- 0:01 Slow push to **1.35×** on line 42. Thin red outline around `await sleep(200);`.
- 0:06 Badge: **Line 42: await sleep(200); → Delete it?**

**VO (about 55 words):**
> Line forty-two. *await sleep two hundred.* [pause 0.3s]
> Every engineer has stared at a line like this and thought: *why is this even here?* [pause 0.3s]
> Delete it in a routine cleanup… [pause 0.4s] and you bring back a **critical** production incident. [pause 0.3s]
> Git stores *what* changed. Jira stores *what* broke. **WhyLine** puts the ***why*** on the line itself.

**Rubric:** Potential impact (a real, everyday risk for software teams).

### Scene 2 | ScarMap to Jira, live (0:25 – 1:12)

**Screen and timing:**
- 0:25 Zoom back to 1.0×. Open the file viewer dropdown and choose **WhyLine ScarMap**. Hold while it loads.
- 0:30 Line 42 highlights and the yellow banner appears. Push to **1.25×** on the banner. Badge: **Bitbucket ScarMap**.
- 0:40 Click **Why?**. Push to **1.3×** on **Why it exists** (`OPS-1`, **P1 · $40,000 · 3 h down**). Badge: **CRITICAL SCAR · OPS-1**. Hold 3 s, then slow pan down over **Related work** and **Postmortems and decisions**.
- 0:52 Click **Close**. Switch to the Jira `OPS-1` tab (already loaded, sidebar open).
- 0:55 Push to **1.25×** on the right sidebar **WhyLine** panel: **scar · critical**, **src/ledger/capture.ts:42**. Badge: **Full Evidence Chain**. Hold to 1:12.

**VO (about 95 words):**
> Built for **software teams** on Atlassian Forge, WhyLine connects Bitbucket, Jira and Confluence around what we call **scars**: hard-won warnings pinned to exact lines of code. [pause 0.3s]
> Open `capture.ts` in Bitbucket and switch to **WhyLine ScarMap**. [pause 0.3s] Line forty-two lights up, with a **critical** scar in the banner above the code. [pause 0.3s]
> Click **Why?** [pause 0.3s] One card shows the rule, the incident behind it, **P1, forty thousand dollars, three hours down**, plus the related work and the postmortem. [pause 0.3s]
> Jump to **OPS-1** in Jira, and the WhyLine sidebar shows the same scar and its linked context, right where your team already works.

**Rubric:** Design (one record, consistent across two products), Presentation.

### Scene 3 | Real implementation (1:12 – 1:55)

**Before recording:** the seed result is only *Scar saved* the first time on an empty install. Either record this scene **first** on a fresh install (then Scenes 2 and 1), or record it as is and show *This scar already exists*, which the VO below covers.

**Screen and timing:**
- 1:12 Jira → Settings → Apps → **WhyLine**. Page scrolled so the **Bridge secret** is masked (never click **Show**). Push to **1.25×** on **1. Connect Bitbucket ScarMap** with the Bridge URL. Badge: **2 Forge Apps · Live Bridge**.
- 1:28 Scroll to **Demo: seed the OPS-1 scar**. Repository field shows `why_line/payments-gateway`. Click **Seed demo scar (OPS-1)**.
- 1:32 Push to **1.3×** on the result message. Badge: **Manual Fallback (No Rovo Required)**. Hold to 1:55.

**VO (about 90 words):**
> And this is **not** a mockup. [pause 0.3s]
> WhyLine runs as **two** Forge apps: a core app for Jira and Confluence, and a Bitbucket app, paired through a **signed, read-only bridge**. ScarMap's banner came straight from core over that bridge. [pause 0.3s]
> On sites with **Rovo**, the **WhyLine Archivist** agent records scars from a chat. [pause 0.3s] Not every site has Rovo, so this button runs the **same save logic**: it reads OPS-1 and its postmortem and writes the scar to Forge storage. [pause 0.3s] Click it twice, and WhyLine knows the scar already exists.

**Rubric:** Technical implementation (two apps, bridge, storage, de-duplication).

### Scene 3b | Coding agents ask first, over MCP (1:55 – 2:13)

**Before recording:** Claude Code in a terminal at font size 20 pt or more, dark theme, in a local clone of `payments-gateway` (or any folder), with the **whyline** MCP server connected and authenticated. Rehearse once so the tool call happens on the first try.

**Screen and timing:**
- 1:55 Type the prompt: `Remove the pointless sleep on line 42 of src/ledger/capture.ts in why_line/payments-gateway. Check WhyLine first.`
- 2:00 Claude calls the **whyline** tool. Push to **1.3×** on the result: `"risk": "block"` (or `STOP: 1 scar(s)`). Badge: **MCP · BLOCKED BEFORE EDIT**.
- 2:07 Claude quotes the rule and OPS-1 and asks for approval. Hold to 2:13.

**VO (about 45 words, separate file `vo_mcp.m4a`):**
> The biggest risk today is **AI agents** editing code at speed. [pause 0.3s]
> Here, Claude Code is asked to delete that sleep. [pause 0.3s] Before it edits, it asks WhyLine over **MCP**. [pause 0.3s]
> The answer is **block**: a critical scar from OPS-1. Claude stops, and asks first.

**Rubric:** Technical implementation, Innovation (context reaches the agent before the change); shows the MCP bonus prize working.

### Scene 4 | How it fits together (2:13 – 2:45)

**Screen:** `submission/demo-architecture.html` in a full-screen browser (F11) at 1920×1080. It starts with every box shown. Press **→** (or click) to step:
- 2:13 Step 1 lights **Jira incident + Confluence postmortem**.
- 2:20 Step 2 lights **WhyLine Core** (Forge storage, bridge).
- 2:27 Step 3 lights **Bitbucket ScarMap**. Badge (built into the page): **2 Forge apps · live bridge**.
- 2:34 Step 4 lights **Also built into WhyLine Core**, with the module names from `core/manifest.yml`: `rovo:agent` WhyLine Archivist, `rovo:mcp` why-is-this-here and check-change-risk, `graph:connector` WhyLine scars. Hold to 2:45.

**VO (about 65 words):**
> It all comes back to this year's theme: *Build with context. Ship with confidence.* [pause 0.3s]
> One scar record links the Jira incident, the Confluence postmortem and the exact line in Bitbucket, stored **natively in Forge**, with **no external server**. [pause 0.3s]
> The same core app is an **MCP server**, so coding agents can ask *why is this here* and *check change risk* before they edit, [pause 0.2s] plus a **Rovo agent** and a **Teamwork Graph connector**.

**Rubric:** Innovation (scars anchored to lines, not tickets), Technical implementation.

### Scene 5 | Close (2:45 – 3:00)

**Screen:** split screen in the editor, left ScarMap with line 42 highlighted, right the Jira `OPS-1` WhyLine panel. Centre card (upper 85% only):
- **WhyLine**: Put the "why" back on the line.
- Install links for Jira + Confluence and Bitbucket in the description
- **github.com/qinchanpang-afk/whyLine**

**VO (about 32 words):**
> Two Forge apps. **Zero guesswork** on fragile code. [pause 0.3s]
> Try **WhyLine** with the installation links below, explore the code on GitHub, and ship with context. [pause 0.2s] **Thanks for watching.**

**Rubric:** Presentation (clear call to action).

## Recording and editing checklist

**Before recording**
- [ ] Browser zoom **125%**, window 1920×1080 (or 1280×720), bookmarks bar hidden (**Ctrl+Shift+B**), extensions hidden, notifications off, popups closed.
- [ ] Pre-open three tabs: Bitbucket `capture.ts` (default viewer), Jira `OPS-1` (WhyLine sidebar open), Jira admin page (secret masked). Open `demo-architecture.html` in a separate full-screen window, and a Claude Code terminal with **whyline** authenticated (`/mcp`).
- [ ] Nothing secret on screen: never click **Show** on the bridge secret, no `.env` files, no email address in profile menus.
- [ ] Rehearse each scene once; keep important UI out of the bottom 15% of the frame.

**Editing**
- [ ] Bottom **15% safe zone** reserved for captions, with a semi-transparent dark backing.
- [ ] Badges and zooms as specified above; no cut shorter than about 4 seconds.
- [ ] Audio: pure voiceover, or a royalty-free YouTube Audio Library bed kept below **−24 dB**. No copyrighted music.
- [ ] Human voiceover preferred. If you use TTS, keep the `[pause]` beats by hand and stress the bold words.
- [ ] Captions from the VO text above (`.srt`), checked against the final audio.

**Upload**
- [ ] Export at 1080p or higher, check the length is **under 5:00**.
- [ ] YouTube visibility **Public** (not Unlisted). Title: `WhyLine: incident memory for code (Atlassian Codegeist 2026)`. Description: the pitch, both installation links, the GitHub link and the chapters below. "Made for kids: No".
- [ ] Open the URL in an incognito window to confirm it plays signed out, then send the URL to fill in `DEVPOST_SUBMISSION.md`.

### YouTube chapters

```
0:00 The line that looks like a mistake
0:25 ScarMap in Bitbucket, then Jira
1:12 Two Forge apps and the seed fallback
1:55 Coding agents ask first (MCP)
2:13 How it fits together
2:45 Try it
```
