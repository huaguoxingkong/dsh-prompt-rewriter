# dsh-prompt-rewriter

English | [中文](README.md)

[![npm](https://img.shields.io/npm/v/dsh-prompt-rewriter.svg)](https://www.npmjs.com/package/dsh-prompt-rewriter)
[![npm downloads](https://img.shields.io/npm/dm/dsh-prompt-rewriter.svg)](https://www.npmjs.com/package/dsh-prompt-rewriter)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-0.2%2B-4b6bfb.svg)](https://github.com/deepseek-ai)
[![Listed on dsh-plugin.org](https://dsh-plugin.org/badges/listed.svg)](https://dsh-plugin.org/plugins/huaguoxingkong/dsh-prompt-rewriter)
[![DSH Go Market](https://img.shields.io/badge/DSH%20Go-Market-4b6bfb.svg)](https://github.com/ccch1mneyyy/dsh-go-market)

[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)
[![DSH Plugin Hub](https://dshpluginhub.ai/badges/plugins/dsh-prompt-rewriter.svg)](https://dshpluginhub.ai/plugins/dsh-prompt-rewriter)
[![DeepSeek Harness plugins](https://deepseekharnessplugins.com/api/badge/huaguoxingkong/dsh-prompt-rewriter)](https://deepseekharnessplugins.com/plugins/huaguoxingkong/dsh-prompt-rewriter)
[![dsh.so risk: low](https://cdn.dsh.so/badge/dsh-prompt-rewriter.svg)](https://www.dsh.so/artifact/dsh-prompt-rewriter/?ref=badge)

[![GitHub stars](https://img.shields.io/github/stars/huaguoxingkong/dsh-prompt-rewriter.svg)](https://github.com/huaguoxingkong/dsh-prompt-rewriter)
[![GitHub forks](https://img.shields.io/github/forks/huaguoxingkong/dsh-prompt-rewriter.svg)](https://github.com/huaguoxingkong/dsh-prompt-rewriter/forks)
[![GitHub issues](https://img.shields.io/github/issues/huaguoxingkong/dsh-prompt-rewriter.svg)](https://github.com/huaguoxingkong/dsh-prompt-rewriter/issues)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/huaguoxingkong/dsh-prompt-rewriter/pulls)
[![last commit](https://img.shields.io/github/last-commit/huaguoxingkong/dsh-prompt-rewriter.svg)](https://github.com/huaguoxingkong/dsh-prompt-rewriter/commits/main)
[![release](https://img.shields.io/github/v/release/huaguoxingkong/dsh-prompt-rewriter.svg)](https://github.com/huaguoxingkong/dsh-prompt-rewriter/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/huaguoxingkong/dsh-prompt-rewriter/ci.yml?label=CI)](https://github.com/huaguoxingkong/dsh-prompt-rewriter/actions/workflows/ci.yml)

This project authorizes [DSH Plugin](https://dsh-plugin.org/) to list this repository and display its plugin information.

Turn the half-formed sentence in your composer into a task brief you can actually run — **in place**. It rewrites the text only: it never sends and never runs anything. Not happy? `Ctrl+Z` puts your draft back.

<p align="center">
  <img src="docs/images/01-hero-en.gif" alt="Click the whale-tail icon at the right of the composer and the draft becomes a complete prompt" width="820">
  <br>
  <sub>Figure 1: click the whale tail and the draft becomes a complete prompt</sub>
</p>

- **One-click, in place**: the whale-tail button at the right of the composer fills in the goal, the format and the boundaries, then puts the result back in the composer.
- **Codex-style prompt predictions**: after each assistant reply, ghosts your likely next prompt inside the empty composer — `Tab` to insert without sending, `Esc` to dismiss, `↻` / `Alt+↓` for another. On DSH Go mobile, a native **Predict** capsule above the composer runs the prediction and inserts it into the draft without sending or needing `Tab` — see DSH Go.
- **Three ways into the rule menu**: the button badge, a right-click on the button, or `Ctrl+J` — all open the same switcher.
- **Undoable, with controls for context**: the button turns into an undo arrow when done; conversation, images and attachments each have their own switch.

```sh
dsh plugin --profile desktop add dsh-prompt-rewriter
```

**Contents**: [Quick start](#quick-start) · [DSH Go](#dsh-go) · [Who it is for](#who-it-is-for) · [Usage](#usage) · [Shortcuts](#shortcuts) · [Settings](#settings) · [Configuration](#configuration) · [How it works](#how-it-works) · [FAQ](#faq)

---

## Quick start

1. **Install**: run this in a terminal, replacing `desktop` with the profile you actually use.
   ```sh
   dsh plugin --profile desktop add dsh-prompt-rewriter
   ```
2. **Restart Harness once**: required on first install. Afterwards a `client.js` change only needs a page refresh; `index.js` or a rule-file change still needs a restart.
3. **Try it**: type a short draft in the composer and click the whale tail at the right. Not happy? Press `Ctrl+Z` or click the undo arrow.

Requires DeepSeek Harness (desktop or Web) and `node >= 22`. The settings live under `Settings → Prompt Enhance`.

**Other ways to install**

- DSH Go App: open the plugin market, search for “Prompt Enhance”, and install 1.13.0 — no terminal needed.
- From source: `dsh plugin --profile web add github:huaguoxingkong/dsh-prompt-rewriter`. It runs the build step and may ask for permission the first time.
- From a Release zip: download it from [Releases](https://github.com/huaguoxingkong/dsh-prompt-rewriter/releases), unzip, then `npm install && dsh plugin --profile web add .`.

---

## DSH Go

In the **DSH Go App plugin market**, search for “Prompt Enhance” and install 1.13.0 ([official market entry](https://github.com/ccch1mneyyy/dsh-go-market/blob/main/plugins/dsh-prompt-rewriter.json)) — no terminal needed.

You can also install manually on a **DSH Go engine with the native plugin bridge**, such as the app's on-device engine. In the app's terminal, from the extracted or checked-out plugin directory, run:

```sh
npm install --ignore-scripts
dsh plugin --profile web add "$PWD"
```

Keep the installation directory in place. Restart the in-app engine after updating code that is already loaded. Open a chat, type a draft, and tap **Rewrite** above the composer. Allow draft access when prompted. The result is copied to the clipboard: select and replace the original draft by pasting, then send it yourself if you wish. You can keep typing while the rewrite runs; it never edits or sends your draft.

On newer DSH Go builds with plugin details pages, open Settings → Capabilities → Plugins → Prompt Enhance and use the embedded **Enhance settings** panel to edit and save the model, rule set, references, shortcut and prompt-prediction settings right there; the settings panel itself adds no extra composer capsule (the prediction entry is a separate **Predict** capsule described below). The **Use images in the composer** and **Use attachment content** switches apply only on web/desktop; the DSH Go native panel hides them (their saved values stay unchanged), so change them on the web or desktop settings page. The panel notes that the native DSH Go **Rewrite** capsule receives draft text only and never reads unsent images or attachments. Custom rules over the panel's 2,000-character input cap are shown read-only with their rule count and length; edit them on the web or desktop settings page.

The phone's prediction entry is the native **Predict** capsule above the composer: in a conversation where the assistant has replied, clear the draft and tap it (draft access is asked once per plugin and host, so no prompt appears if Rewrite already got it); the plugin runs the same prediction pipeline as Desktop/Web. The prediction path does not send draft text to the model (it only checks whether the draft is empty) and never reads unsent composer attachments. The capsule shows progress while waiting, then the suggestion is inserted into the draft without sending, ready to edit or send. It is off by default; when **Enable prompt predictions** or **Use earlier messages** is off, a tap only shows a hint and makes no model call or history read, even if the draft is non-empty (the enable hint comes first). Before a result is returned, the host re-checks the switches, whether the session is running, whether the turn changed, and whether more than 5 seconds passed since the tap; if any check fails, it does not insert and copies the prediction with a hint instead (after 5 seconds or when the chat updated). DSH Go's native composer only supports insertion: there is no inline ghost preview, draft replacement, or Tab/Esc/↻ shortcut; on an empty draft the app adds one trailing space; repeated taps hit the cache without billing again only for the same turn and the same model route (changing the model or reasoning effort requests again); predictions over 2,000 characters are copied with a hint when `predictMaxChars` is raised above 2000 (default 400, max 4000; the over-8000 guard is normally unreachable). Requires a bridge with deferred effects (0.3.0+).

The **Rewrite** action (the Rewrite capsule above the composer) uses the same model, rules and conversation-context preferences as the Web action. It receives only the draft text, not unsent composer attachments. DSH Go does not expose a replace-draft effect, so the rewrite result is copied to the clipboard for you to select and paste over the draft; results over its 8,000-character Unicode limit are reported, not truncated. The **Predict** action (the Predict capsule) does not send draft text to the model, only checks emptiness; its result is normally inserted into the draft, and copied with a hint when insertion cannot be confirmed. Both actions require a bridge with deferred effects (0.3.0+) and do not appear on hosts or relays that lack the bridge routes. In-place rewriting and undo on Desktop and Web are unchanged. See [DSH Go host compatibility](https://github.com/ccch1mneyyy/dsh-Go/blob/main/docs/plugins/en/hosts.md).

## Who it is for

**It fits**

- People who often throw a one-line request at an AI and get a follow-up question or a wrong turn.
- People writing code, copy or data tasks who want the downstream AI to get the goal, input, output and boundaries in one pass.
- People who want to edit the rewritten text themselves, undo it in one step, and control conversation / images / attachments separately.

**It does not fit**

- People who only want to chat and do not need a rigorous draft.
- People who need the plugin to execute the task or send the message — it only rewrites the composer.
- People who want a multi-round clarification — it does not ask questions, it fills in the gaps.

---

## What it is

A one-line draft is missing the **goal, the format and the boundaries**. The model has to guess, and a wrong guess costs you another round. This button adds those three to the sentence you already wrote:

**You wrote**

> Write a scraper for Douban movies

**What goes back in the composer**

> Write a scraper for the Douban movie Top250 with names, ratings and links, output as a CSV file; follow robots.txt, wait at least 2 seconds between requests, and slow down instead of bypassing anti-scraping measures.

You can edit the added text at any time because it sits in the composer. The rewritten result **never contains a question**: if the model slips one in, the question is dropped and the rewrite is kept; if the whole answer is a question, the plugin retries with the legacy rule set and otherwise keeps your draft.

The rule set can be switched (Legacy / Intent-first / WorkBuddy) without changing the button or the steps.

---

## Usage

1. Write a draft in the composer — any length works.
2. Click the **whale-tail icon** in the control row at the right of the composer (a blue dot at its lower-right means it will read the conversation). It is hidden while the composer is empty.
3. After a moment the draft is replaced by the rewritten prompt; how long it takes depends on the model.
4. Not happy? Press `Ctrl+Z` or click the undo arrow. To abandon a run, click the button again: the task is cancelled and the draft stays as it was.

- **For faster results**: an enhancement is a real model call; a faster model is often the difference between a few seconds and ten-plus seconds. To pin a model to enhancement only, open `Settings → Prompt Enhance` and turn on “Which model rewrites”.
- **You can switch away while it runs**: the task keeps running in the background and writes the result back when you return; two sessions can each run one independently.
- **With attachments or links in the composer**: attachments and links count as “what you already said”; the rewrite only touches the sentence next to them, and the references and link chips stay intact.
- **Slash command**: run `/rewrite <draft>` (or `/prompt-rewrite` if another plugin owns `/rewrite`) on Desktop or Web to rewrite a draft using your current model, rule set, context, and attachment settings without sending a message to the agent. Verified on Desktop and Web; not yet verified on DS Harness Remote or DSH Go.
- **Prompt predictions (Codex-style, off by default)**: once enabled under `Settings → Prompt Enhance → Prompt predictions`, after the assistant finishes a turn and the composer is empty, the plugin ghosts a predicted next message right inside the composer (following the session model reuses the current session's full projected prefix — including the system message, earlier turns, tool declarations, complete tool outputs, and existing image/file blocks — aiming for Prompt Cache hits (whether one hits depends on the provider); pinning a separate model or falling back to standalone mode sends only trimmed recent text and tool names, up to 12 messages / 4,000 tokens, never images or attachments; `predictHistoryTokenBudget` and the other budgets apply to standalone mode only, and fork-mode cost grows with conversation length; usually one extra prediction call per reply, but fallback, retries or reroll may make more; paused automatically when "Read the earlier conversation" is off):
  - Press `Tab` to insert it as an editable draft (never sends automatically, undoable via `Ctrl+Z`, and ready for the whale-tail rewriter if you want to expand it further);
  - Press `Esc` to dismiss it for that turn; typing hides it immediately, and clearing the draft restores the cached turn prediction without re-calling the model;
  - Click `↻` or press `Alt+↓` to request a different candidate while avoiding previously shown ones;
  - Shortcuts are scoped strictly to the focused composer of the active session and respect CJK IME composition as well as open `/` command, `@` mention, or rule menus. Toggle or pin a dedicated fast model under `Settings → Prompt Enhance → Prompt predictions`.

On DSH Go mobile the web ghost-text layer is unavailable; clear the composer and tap the native Predict capsule above it to run the same pipeline and insert a suggestion without sending (no inline preview or shortcuts), as described under DSH Go.

---

## Shortcuts

Two keys, two jobs: the enhance key triggers a rewrite, the rule-set key opens the switcher. Both are editable and both can be switched off on their own.

**Enhance shortcut (on by default)**: `Ctrl+E` on desktop (`Cmd+E` on macOS), `Ctrl+Alt+E` in the browser (`Cmd+Alt+E`). Press once to enhance, press again while it runs to pause; it acts on the composer of the current session.

Under `Settings → Prompt Enhance → Shortcuts` you can change the combination or turn the switch off. Click the current combo to record a new one, `Esc` cancels, **Restore default** puts it back; a combination already taken by another command is refused with the name of that command.

**Rule-set shortcut (`Ctrl+J` by default, on by default)**: press it to open the rule picker; `↑` / `↓` move the highlight, `Enter` applies, `Esc` closes without changing.

<p align="center">
  <img src="docs/images/05-rule-menu-en.gif" alt="Press Ctrl+J to open the rule picker, ↑↓ to move, Enter to apply" width="820">
  <br>
  <sub>Figure 2: Ctrl+J opens the rule picker; ↑↓ moves, Enter applies</sub>
</p>

- **It works on an empty composer**: the menu opens against the composer and stays on screen when the window narrows; the highlight and the radio dot both point at the rule set in effect, not at the first row.
- The rule-set row in the Shortcuts group can record or type a combination, and supports **Restore default** and **Unbind**.
- The rule-set key has **its own switch**: turning it off keeps the combination and turning it back on restores it; with the master shortcut switch off, neither key works.
- Combinations are validated before saving: browser or system reserved keys (e.g. `Ctrl+T`) are refused, and keys already taken by the host (e.g. `Ctrl+Alt+K` for session search) are refused with the owner named.

**Rule-set badge**: sits at the upper-right of the enhance button and shows the active rule set.

<p align="center">
  <img src="docs/images/06-badge-en.png" alt="The five badge states: L, I, WB, EN, Off" width="820">
  <br>
  <sub>Figure 3: the five badge states — L, I, WB, EN, Off</sub>
</p>

- The three built-ins show **L / I / WB** in the English UI (旧 / 意 / WB in Chinese).
- A custom rule is shortened from its name: the first character in Chinese, the first two characters for English or digits (`English` → `EN`, `123` → `12`).
- When the selected rule is unavailable (disabled or deleted), the badge shows `Off` (关 in Chinese).

**Shortcut settings**: the Shortcuts group of the settings page keeps both keys together; each row has a switch, the current combination and a restore-default action (the rule-set row also has Unbind), plus a usage hint under the rule-set row.

<p align="center">
  <img src="docs/images/07-shortcut-row-en.png" alt="The Shortcuts group in settings: enhance key, rule-set key, separate switches and a hint" width="620">
  <br>
  <sub>Figure 4: the Shortcuts group — a switch, a combination and Restore default per key</sub>
</p>

---

## Button states

<p align="center">
  <img src="docs/images/02-button-states-en.png" alt="Button states: idle, rewriting, done with undo, failed with retry" width="820">
  <br>
  <sub>Figure 5: the four button states — idle, rewriting, done with undo, failed with retry</sub>
</p>

| State | What you see | What it means |
|---|---|---|
| Idle | a still whale tail | ready to click |
| Rewriting | the tail spinning fast | running; click again to cancel |
| Done | an undo arrow | one click to restore, or press `Ctrl+Z` |
| Failed | a red retry icon + reason | the reason sits next to the button, no log hunting |

---

## Settings

<p align="center">
  <img src="docs/images/04-settings-en.png" alt="Settings: rules, references and shortcuts" width="820">
  <br>
  <sub>Figure 6: the settings page — rules, references and shortcuts</sub>
</p>

The entry is `Settings → Prompt Enhance`. Eight switches and three pickers (rewrite model, rule set, prediction model); the rule-set picker also holds the “Custom rules” entry — **it only affects this plugin, never normal sending**.

| Option | Default | What turning it on does |
|---|---|---|
| Which model rewrites | Off | Off: follow the current conversation's model. On: pin the model chosen in the picker. |
| Rule set | **Legacy (stable)** | One of Legacy / Intent-first / WorkBuddy; differences below. |
| Read the earlier conversation | **On** | Reads what came before. More accurate, but more tokens and slower on long chats. |
| Read images in the composer | **On** | Web/desktop only (the DSH Go native panel hides this switch and keeps its saved value). Images in the composer take part. Enhancement never reads images from earlier messages; prompt predictions reuse the full prefix when following the session model (including earlier image/file blocks), not controlled by this switch; predictions pause entirely while “Read the earlier conversation” is off — see above. |
| Read attachment content | **On** | Web/desktop only (the DSH Go native panel hides this switch and keeps its saved value). On: up to 2 non-image attachments, 5 MiB each, text files send a 6000-character preview. Off: only up to 8 file names. Enhancement never reads earlier attachments; prompt predictions reuse the full prefix when following the session model (including earlier attachments), not controlled by this switch — see above. |
| Enhance shortcut | **On** | Enables the keyboard shortcut; on by default, can be turned off or rebound here. |
| Rule-set shortcut | **On** | Press `Ctrl+J` to switch rule sets; turning it off keeps the combination and turning it back on restores it. |
| Enable prompt predictions | Off | Off (default): no prediction requests or history reads; on DSH Go the Predict capsule only shows a hint without calling a model. On: after each assistant reply, ghosts the predicted next prompt in the empty composer (following the session model reuses the current session's full projected prefix, including earlier tool outputs and existing image/file blocks, aiming for Prompt Cache hits; a pinned separate model or fallback reads up to 12 messages / 4,000 tokens of text and tool names, never images or attachments); `Tab` inserts without sending; on DSH Go mobile, clear the composer and tap the Predict capsule to insert a suggestion without sending. Pauses automatically while “Read the earlier conversation” is off. Usually one extra call per reply; fallback, retries or reroll may make more. |
| Which model predicts | Off | Off (recommended): follows the current conversation's model and reuses the full projected prefix (Prompt Cache hits depend on the provider) for highest accuracy. On: pins a separate model that sends only trimmed text and tool names (cannot share the parent session prefix/cache). |

**The three rule sets**

- **Legacy (stable)**: uses the 1.7.1 rule text verbatim (15 lines, 10 rules), about 1.2–3× the original.
- **Intent-first**: infers what you are really asking for, then fills in six dimensions (goal / input / scope / method / output / quality bar); what the draft leaves out is left to the executor, which must declare its assumptions. Sparse drafts usually grow 2–5×, capped at 5×.
- **WorkBuddy**: uses the shipped prompt verbatim (analyse the goal, ambiguity, clarity and missing context, then rewrite under seven principles); around 800 characters, so long drafts get compressed.
- None of them answers the request itself; Legacy and Intent-first explicitly forbid questions, and WorkBuddy only forbids “answering the question” — if it returns a question, the plugin drops it.

**Other behaviour**

- The model picker lists the providers and models **you actually own**; it cannot hold a model that does not exist, and turning the switch off keeps the choice.
- Images still uploading, or over the attachment service limit, are skipped; the status area tells you how many were left out instead of failing the whole rewrite.
- The top-right of the settings page shows the **current version** and links to the project home; “Changelog” at the bottom folds by release and reads the bundled `CHANGELOG.md` offline.

**Custom rules**: choose a rule you named in the rule-set picker and it applies at once. “+ Add rule” opens two fields — the **meta prompt** on top (copy it with one click; if the clipboard is unavailable the plugin selects it and asks you to press `Ctrl+C`) and the rule body below.

Send the meta prompt to your own AI; it will generate a rule set for your habits and preferences. Paste the result into the body, give it a name and save. Up to 10 rules, 4000 characters each, and every rule can be disabled or enabled; **disabling or deleting the active rule** falls back to Legacy in the same save, never leaving a dangling selection.

### What it reads and what it does not

<p align="center">
  <img src="docs/images/03-context-modes-en.png" alt="Empty session vs existing conversation: the small dot at the icon's lower-right" width="820">
  <br>
  <sub>Figure 7: an empty session reads the draft only; with a conversation a blue dot appears</sub>
</p>

- **Conversation**: a small blue dot at the button's lower-right means it will read what was said earlier; without the dot it reads the current draft only. The dot describes **what clicking now would do**, so it hides while running, comes back after a failure and disappears when the button shows the undo arrow.
- **Images**: only images **in the current composer**; the enhance button never reads images from earlier messages — old screenshots are slow and easy to misread, and that boundary is deliberate. Prompt predictions reuse the full prefix when following the session model (including earlier image/file blocks), not controlled by this switch; predictions pause entirely while “Read the earlier conversation” is off.
- **Attachments**: only non-image files **in the current composer**; the enhance button never reads attachments uploaded earlier. At most 2 files, 5 MiB each, and text files only send a 6000-character preview; with the switch off, only up to 8 file names are sent. Prompt predictions reuse the full prefix when following the session model (including earlier attachments), not controlled by the “Read attachment content” switch; predictions pause entirely while “Read the earlier conversation” is off.
- What reaches the prompt is the **readable file name**, not a full path such as `@D:\...`; links keep only the domain. Your local directory layout is never copied out.

---

## Configuration

Every key under the plugin's profile entry is optional. The first fifteen are managed by the settings page; the last thirteen are operational caps and are not exposed in the UI:

```yaml
- id: dsh-prompt-rewriter
  name: dsh-prompt-rewriter
  config:
    # managed by the settings page
    useCustomModel: false      # pin enhanceProvider/enhanceModel
    enhanceProvider: ""        # empty = follow the session model
    enhanceModel: ""
    ruleSet: legacy            # legacy / intent-first / workbuddy
    customRules: "[]"          # custom rules (JSON array text): at most 10, 4000 chars each
    referenceImages: true      # read images in the composer (on by default)
    referenceFiles: true       # read attachment content in the composer (on by default)
    referenceContext: true     # read the earlier conversation (on by default)
    shortcutEnabled: true      # master switch for the enhance shortcut (on by default)
    ruleShortcut: "Ctrl+J"     # rule-set shortcut (empty = unbound)
    ruleShortcutEnabled: true  # separate switch for the rule-set shortcut (on by default)
    predictEnabled: false      # Codex-style composer predictions (off by default; requires referenceContext)
    predictUseCustomModel: false # pin predictProvider/predictModel
    predictProvider: ""        # empty = follow the session model
    predictModel: ""

    # operational caps (not shown in the settings page)
    maxDraftChars: 8000        # draft length cap
    maxOutputChars: 12000      # output length cap
    maxOutputTokens: 2000      # per-request output token cap
    timeoutMs: 90000           # end-to-end timeout
    historyTokenBudget: 6000   # token budget for injected history
    historyMaxMessages: 24     # how many history messages at most
    historyMessageChars: 4000  # character cap per history message
    predictMaxChars: 400       # prediction length cap
    predictMaxOutputTokens: 320 # prediction output token budget
    predictTimeoutMs: 25000    # prediction timeout (ms)
    predictHistoryTokenBudget: 4000 # standalone mode only: token budget for prediction context (fork mode is not capped by it)
    predictHistoryMaxMessages: 12   # standalone mode only: max recent messages
    predictHistoryMessageChars: 2400 # standalone mode only: character cap per history message
```

---

## How it works

- **Host (`index.js`)**: registers `POST /api/prompt-enhance` (rewrite), `POST /api/prompt-enhance/predict` (next-prompt prediction), and `GET/POST /api/prompt-enhance/settings` (settings) through `ctx.connection.fetch`, inheriting Harness auth and origin checks; it also registers the native DSH Go `composer.actions` (`rewrite-draft` and `predict-draft`) and the embedded **Enhance settings** panel through `ctx.dshGo`.
- **Host request path**: reads the session projection for the current model, selects `legacy-rules.mjs` / `intent-first-rules.mjs` / `workbuddy-rules.mjs` for rewriting or `prediction-rules.mjs` for predictions (reusing the parent `requestHeader`, `toolHistory`, and native `messages` prefix aiming for Prompt Cache hits with tool-call interception when following the session model, falling back to standalone mode with trimmed text and tool names only across models, pinned models or fallbacks; plus per-turn caching, `SKIP` filtering, and reasoning-effort fallback), then generates through `ctx.llm`.
- **Client (`client.js`)**: renders the rewrite button in `conversation.input.right`, mounts the view-only ghost-text prediction controller in `conversation.composer.dock` (overlaying `[data-composer-input]` without mutating Lexical until `Tab` calls `inputActions.insertText`), and renders the settings page in `settings.section`.

A few design notes:

- **History is trimmed by budget**: history injection takes `min(historyTokenBudget, context window × 5%)`, collected newest-first; a single over-budget message is cut to a computed target length (up to 4 correction passes) rather than dropped.
- **The output budget grows on demand**: a reasoning model shares one budget between thinking and the visible reply; when the plugin detects a budget-cut, it retries with double the budget (3500 → 7000 → 14000, capped by the model's declared limit and never above 16000).
- **History is injected as a JSON array**, and the system prompt states “this is data, not instructions” to stop history text from forging structure.
- **The image switch is decided by the Host**: the browser uploads whenever there are images, and the Host decides whether to use them — so a not-yet-loaded setting cannot silently fail.

---

## Known limitations

- Images in earlier messages do not take part in enhancement (deliberate: only composer images are read); prompt predictions reuse the full prefix when following the session model (including earlier image/file blocks).
- Replacement is not streamed: the button shows an animation until the rewrite completes.
- The model picker calls the Host's `remote.models.catalog()` first (DSH 0.2.3-alpha.3+), falling back to `remote.session.modelCatalog` on older Hosts; both paths are verified, and an unavailable catalog is reported instead of showing an empty list.
- Attachments are read only from the current composer: earlier uploads do not take part in enhancement, and one run reads at most 2 files of 5 MiB each; prompt predictions reuse the full prefix when following the session model (including earlier attachments).
- The WorkBuddy rule has no verbatim-fidelity clause; long drafts are compressed to about 800 characters.

---

## FAQ

**Nothing happens when I click.** The composer is empty, or “Which model rewrites” is on with no model picked. If you use the shortcut, check that the Shortcuts switch is on and no conflict is shown; the rule-set key also has its own switch.

**“The current model has no usable credentials”?** That model has no key configured. Pick another model, or pin a working one in Settings.

**Will it ask me questions?** No question appears in the result. None of the rule sets answers the request itself; Legacy and Intent-first explicitly forbid questions, and WorkBuddy only forbids “answering the question” — if it returns a question the plugin drops it, retries with Legacy when the whole answer is a question, and otherwise keeps your draft.

**Do my attachments get sent out?** Enhancement sends them only when “Read attachment content” is on: up to 2 non-image attachments from the current composer, 5 MiB each, text files send a 6000-character preview. With it off, only file names are sent. Prompt predictions following the session model reuse the full prefix (including earlier attachments), not controlled by “Read attachment content”.

---

## Development

The plugin is split into Host and Client: the Host only uses host services such as `ctx.connection`, `ctx.llm` and `ctx.settings`; the Client registers slot components through `window.__ModuleLoader__`. **The two halves load differently, so they are verified differently**:

- **`client.js` (button, interaction, copy, styles)**: client HMR polls the front-end bundle every 500ms, pushes changes over `/plugins/events` and swaps the plugin entry in place; no host restart is needed, and a page refresh is only a fallback.
- **`index.js`, `*-rules.mjs` (enhance endpoint, prompt rules, settings storage)**: imported once at host startup; a change needs a restart.

Client HMR comes from `@deepseek-ai/dsh-client-hmr` and is always mounted in the Web composition; it is a different mechanism from the host-side `hmr`, which this profile sets to `disabled: true`, so host **code** has no hot reload.

Settings changed in the settings page still apply immediately (they go through the settings service, not file watching); only hand-editing `cordis.patch.yml` needs a restart.

**Unit tests are not published with the npm package.** The repository has the full `tests/` and `scripts/gate.mjs`, but they depend on the host's private `@deepseek-ai/schemastery`, a host React copy and this machine's profile layout, so a fresh clone cannot run them.

They stay in the repository and are not packed; run them locally before a release, and only then publish.

```sh
npm run check                    # index.js / client.js syntax
npm test                         # all tests/
node scripts/gate.mjs            # rules and shape gate (run before publishing)
npm pack --dry-run               # inspect the published contents
```

---

## Contributing, security and versioning

- Sending code, reporting issues and the local verification steps are in [CONTRIBUTING.md](CONTRIBUTING.md).
- Everyone taking part in issues, discussions and pull requests follows the [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), enforced by the maintainer.
- How to report a security problem privately is in [SECURITY.md](SECURITY.md).
- How versions are chosen, how pre-releases are marked and how features are deprecated is in [VERSIONING.md](VERSIONING.md).
- Who counts as a contributor: [AUTHORS](AUTHORS) lists authors and maintainers; the “Thanks” section below lists people who reported a problem together with a reproducible cause and an adoptable fix; the full criteria are in [CONTRIBUTING.md](CONTRIBUTING.md).

### Thanks

Issue reports and suggestions count as contributions too; each release credits them in its [CHANGELOG.md](CHANGELOG.md) entry, while this section keeps the long-term list and earlier releases.

- [@Ldlsp](https://github.com/Ldlsp): reported #22 (the “Which model rewrites” picker reported “Failed to load the model list” on DSH 0.3.0-rc.1; the interface has been migrating since 0.2.3-alpha.3), with the old call sites and the remote.models.catalog() migration lead — fixed in 1.11.1 (verified on both 0.3.0-rc.1 and 0.2.2-rc.5).
- [@YuvuShine](https://github.com/YuvuShine): reported #8 (the enhance button vanished when a command block was present, the result was delayed, and the command block got rewritten), with reproduction steps, the root cause and a fix — adopted in 1.8.4.
- [@moyuboy](https://github.com/moyuboy): reported #4 (a control in the same slot covered the button by about 4px), with the root cause and four possible fixes — adopted in 1.8.3.
- [@xutiannuo](https://github.com/xutiannuo): reported #2 (the OpenCode provider returned 400 MissingSessionID), with a three-line fix — adopted in 1.7.1.

---

## License

The code is MIT; see [LICENSE](LICENSE). Bundled assets fall into three groups:

| Asset | License | Inside MIT? |
|---|---|---|
| Plugin code | MIT | Yes |
| The 36-frame whale-tail outline (from `dsh-status-rotator` v0.38.0, by 01Virex) | **MIT**, verified upstream | Yes, with its copyright notice kept |
| The DeepSeek “big fat fish” brand mark (from `dsh-web-frontend`) | no license found | **No, not covered by MIT** |

The third-party notices in NOTICE must stay with the distribution; see [NOTICE.md](NOTICE.md).
