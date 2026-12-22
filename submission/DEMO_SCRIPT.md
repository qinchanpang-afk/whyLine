# WhyLine: demo video script (final, as recorded)

**Length 3:22** (limit under 5:00). Public YouTube video, 1080p, the author's own voice, captions burned in, no music. Story order: hook → an AI agent is blocked → rewind to *why* → proof it is live → architecture → close.

**Bonus prizes:** only **Best App with Atlassian MCP** is claimed, and Scene 2 shows it working: a real Claude Code CLI 2.1.354 session (recorded 2026-12-22) calls the `whyline` MCP server's `check-change-risk` tool on a diff that deletes `await sleep(200);` and gets `"risk": "block"` with the OPS-1 scar, then changes nothing. Scene 5 names the Rovo agent and the Teamwork Graph connector as built but **not demoed live**.

Every screen is the live app on chan378.atlassian.net and the `why_line` Bitbucket workspace. The bridge secret stays masked and the bridge URL token is pixelated.

## Visual style

- No black title card: frame 1 is the live Bitbucket file, with a small corner tag.
- No cut shorter than about 4 seconds; cross-fades between screens.
- Cause, then effect: each click is followed by what it does.
- Slow eased zooms (1.2–1.8×) onto the element being named, with a coloured focus box on it.
- One badge at a time, 38 px, upper part of the frame. Red = incident and risk, blue = product, green = the safe path.
- Chapter label (1/5 … 5/5) top right and a thin progress bar on top.
- Bottom 15% kept for captions. Caption key words are coloured to match the badges.

## Script

### Scene 1 | The line nobody explains (0:00 – 0:27)

**Screen:** Bitbucket default viewer, `src/ledger/capture.ts`, zoom onto line 42 `await sleep(200);` with a red box. At "pins the why" it cross-fades to the ScarMap banner.
**Overlays:** corner tag **Codegeist 2026 · Apps for Software Teams**; badges **await sleep(200) → delete it?** and **Last time it was deleted: $40,000 outage**.

> Line forty-two. Await sleep, two hundred milliseconds. Every engineer reviewing code sees a line like this and thinks: looks pointless—why is it even here? Deleting it takes one second. The last time it disappeared, it cost forty thousand dollars. That warning already lives in Jira and Confluence—just never on the line you're about to cut. WhyLine pins the why right there.

**Rubric:** Potential impact.

### Scene 2 | An AI agent tries it (0:27 – 0:55)

**Screen:** screen recording of Claude Code. The prompt asks it to use `check-change-risk` on the diff that removes line 42. "Calling whyline…" runs while the voice explains. The result lands on "hits a wall". Then the camera zooms onto `{"risk":"block"`, the rule, `OPS-1` and `requiredApprovers` are highlighted in turn, and finally Claude's reply: *"The verdict is block… I changed nothing."*
**Overlays:** corner tag **Atlassian MCP · Forge rovo:mcp**; badges **Real run · Claude Code CLI → WhyLine MCP**, **MCP · BLOCKED BEFORE EDIT** and **Claude stops and asks an approver**. The block result stays on screen for the last 12 seconds of the scene.

> Today, humans aren't the only ones cleaning up code at speed. Watch what happens when we ask Claude Code to delete that sleep. Before touching a single character, it calls WhyLine's check-change-risk tool over Atlassian MCP. And hits a wall: block. It quotes the OPS-1 rule, names the required approver, and stops to ask first. So—why did WhyLine stop it?

**Rubric:** Innovation, Technical implementation; shows the MCP bonus prize working.

### Scene 3 | Why it is there (0:55 – 1:47)

**Screen:**
1. The file viewer dropdown with **WhyLine ScarMap** boxed.
2. ScarMap with line 42 highlighted.
3. The **Why?** card: the PAY-9 story boxed, then **OPS-1 · P1 · $40,000 · 3 h down**.
4. The bottom of the card: **Safe to remove when: Idempotency keys on capture requests have shipped.**
5. Jira `OPS-1` with the **WhyLine** sidebar panel boxed.

**Overlays:** **Bitbucket ScarMap**, **CRITICAL SCAR · OPS-1**, **1,312 double charges · $40,000 · 3 h down**, **Safe to remove when PAY-18 ships**, **Same scar in Jira · zero tab-hunting**.

> Open capture dot T S in Bitbucket and switch to WhyLine ScarMap. Line forty-two lights up with a critical scar—a hard-won rule pinned to the exact line of code. Click Why. Here's the chain reaction you'd otherwise miss: During a latency spike, the retry from PAY-nine fired while the first capture was still running—so both charged the card. That triggered OPS-one: thirteen hundred and twelve customers charged twice, forty thousand dollars, three hours down. And scars aren't permanent dead weight. This card states when line forty-two can safely come out: once idempotency keys ship in PAY-eighteen. Jump to OPS-one in Jira, and the sidebar shows the exact same scar and postmortem—zero tab-hunting.

**Rubric:** Design, Presentation.

### Scene 4 | Live, not a mockup (1:47 – 2:27)

**Screen:** the Jira admin page (Settings → Apps → WhyLine).
1. **1. Connect Bitbucket ScarMap** is boxed: bridge URL with the token pixelated, secret masked.
2. The **Demo: seed the OPS-1 scar** section and the **Seed demo scar (OPS-1)** button.
3. The result of a second click: **This scar already exists: why_line/payments-gateway src/ledger/capture.ts:42.**

**Overlays:** **2 Forge apps · signed, read-only bridge**, **No external server · No extra database · No new vendor bill**, **Same save pipeline · works without Rovo**, **Clicked twice → "already exists"**.

> Everything you just saw is live—not a mockup. WhyLine runs as two Forge apps: one for Jira and Confluence, and one for Bitbucket, paired through a signed, read-only bridge. For engineering leaders, that means no external server, no extra database, and no new vendor bill to deploy inside existing Atlassian seats. Teams log scars through our WhyLine Archivist Rovo agent in chat. This admin button runs the exact same save pipeline—even on sites without Rovo: it pulls OPS-one and its Confluence postmortem live, saves to Forge storage, and ignores duplicates if clicked twice.

**Rubric:** Technical implementation.

### Scene 5 | The full picture (2:27 – 3:00)

**Screen:** `submission/demo-architecture.html`, stepped through:
1. Jira + Confluence.
2. WhyLine Core.
3. Bitbucket ScarMap.
4. **Also built into WhyLine Core**. Here `rovo:mcp` is boxed green; `rovo:agent` and `graph:connector` are boxed yellow.

**Overlays:** **3 live MCP tools for humans and AI agents**, **Built in, not demoed live: Rovo agent · Teamwork Graph**.

> Zoom out, and one scar record ties together the Jira incident, the Confluence postmortem, and the exact Bitbucket line—stored natively inside Forge. That same core app runs a rovo M-C-P server with three live tools: why-is-this-here, check-change-risk, and get-incident-brief—so governance works for both humans and AI agents. Also built into the repo—though not demoed live here—are the Rovo agent for chat capture and a Teamwork Graph connector for org-wide context.

**Rubric:** Innovation, Technical implementation.

### Close (3:00 – 3:22)

**Screen:** ScarMap and the Jira panel side by side. The end card fades in:
- **WhyLine**
- **Build with context. Ship with confidence.**
- Install links + testing guide in the description
- **github.com/qinchanpang-afk/whyLine**

**Overlay:** **Delete: 1 second. Forget why: $40,000.**

> Deleting a line takes one second. Forgetting why it exists cost forty thousand dollars. Two Forge apps. One shared memory—for engineers, reviewers, and AI agents. Try WhyLine with the install links and testing guide below, explore the code on GitHub, and ship with context. Thanks for watching.

**Rubric:** Presentation (clear call to action).

## Upload checklist

- [ ] Watch the whole video once with sound.
- [ ] YouTube visibility **Public** (not Unlisted). "Made for kids: No".
  - Title: `WhyLine: incident memory for code (Atlassian Codegeist 2026)`.
  - Description: the pitch, both installation links, the testing guide, the GitHub link and the chapters below.
- [ ] Captions are burned in. Do not add `captions-transcript.srt` as a YouTube CC track, or captions show twice when CC is on.
- [ ] Open the URL in an incognito window to confirm it plays signed out, then put it in `DEVPOST_SUBMISSION.md`.

### YouTube chapters

```
0:00 The line nobody explains
0:27 An AI agent tries to delete it (Atlassian MCP)
0:55 Why it is there: ScarMap, the Why? card, Jira
1:47 Live, not a mockup: two Forge apps
2:27 The full picture
3:00 Try it
```
