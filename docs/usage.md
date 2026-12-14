# Agent Usage

Open **Agent Usage** from the command palette, click the widget above Spaces or press Cmd+Shift+U (Alt+Shift+U with the Windows keymap). By default, the dashboard shows how long your limits may last and which projects used tokens on this computer and connected machines.

[Setup by agent](#what-works-out-of-the-box) · [Settings](#settings) · [Forecasts](#will-it-last) · [Sidebar](#the-sidebar-widget) · [Keys](#keys) · [Data sources](#where-the-figures-come-from)

![The Usage dialog: a forecast and ruler for each agent, two weekly charts and the Copilot monthly chart, then projects, models, sessions and a year calendar](images/usage-whole.webp)

*The Usage dialog. Every project, session and figure in the picture is made up.*

## What works out of the box

Install Node.js 18 or later on each machine you want to read. Open the dashboard and press `r` to refresh. **Session tracking works without a quota reading.** A provider can report tokens and costs without telling you how much of your subscription is left.

| App | Session usage | Where limits come from |
|---|---|---|
| Claude Code | Transcripts and reported costs | [Statusline cache](#set-up-claude-code) for weekly and five-hour limits. A helper is included. |
| Codex | Session files and estimated costs | Account limits from sessions or an optional [online check](#online-quota-checks) with Codex CLI. |
| GitHub Copilot CLI | Session files and credits or premium requests | Cached monthly quota or Free balances. An [online check](#online-quota-checks) is optional. |
| Antigravity CLI | Local planner replies, without prices | Weekly and five-hour limits require an [online check](#online-quota-checks). |
| OpenCode | Database records and reported costs ([SQLite required](#where-the-figures-come-from)) | No built-in quota source. |
| Pi | No session import | The [optional extension](#set-up-pi) saves Claude or Codex limits included in replies. |

Using another app? It can [write a local quota file](#add-a-local-quota-source) without a separate monitoring service. Agent Usage reads these files on this computer only.

## Settings

To stop Agent Usage checks in every layout, turn off **Agent Usage** in **[Power Tools Settings](powertools-settings.md) → Features**. The widget disappears and the dashboard closes. Shortcuts and the command palette cannot restart collection. This includes local quota files, online checks and remote scans. A command already running can finish. Your history and preferences stay saved. Helpers you configured separately in Claude Code or Pi still run there.

Click **Settings** in Agent Usage or open [Power Tools Settings](powertools-settings.md) → **Agent Usage** from the command palette. If Power Tools Settings is absent or lacks the new panel, Agent Usage opens the same three tabs in a standalone dialog. The steps below work in either dialog.

**Upgrading?** Update both packages if you have both installed. Your agent switches, devcontainer preference, model rules, custom prices and history carry over. Keep a working Claude statusline. Agent Usage includes local Antigravity transcripts by default when present. Codex, Copilot and Antigravity online checks stay off unless you enable them separately. An older Copilot link without a recorded cache and machine needs [confirmation](#online-quota-checks) before the readings combine.

| Tab | What you can change |
|---|---|
| **Subscriptions** | Show or hide limits, link accounts, set up Claude Code and Pi, or allow online quota checks. |
| **Collection** | Turn on [Simple mode](#simple-mode). Choose which agents to read and whether to look for sessions in devcontainers. |
| **Models** | Change model classifications and set prices for third-party models. |

### Subscriptions

![Power Tools Settings showing separate Claude and Pi readings with online checks off](images/providers.webp)

- **Show** controls the sidebar and both views of Agent Usage. Hidden readings still update. If you hide every available limit, **Manage subscriptions** takes you back here. In the full dashboard, usage totals stay visible.
- **Check online** allows an enabled CLI to contact its provider [here and on connected machines](#online-quota-checks). Hiding a limit leaves this permission unchanged.
- **Additional sources** lists quota files and readings from Codex CLI and Copilot CLI found by the dashboard or sidebar. If a source is missing, press `r` in Agent Usage. For Pi, send a message first. Some replies contain no limits.

#### Link two readings

1. Verify that both apps use the same subscription. Leave them **Unlinked** if you’re unsure.
2. Choose **Link…** beside the additional source. The confirmation page lists eligible destinations. A file can link to another independent file for the same provider, or to the built-in Claude or Codex reading for that provider.
3. Choose **Same account** beside the destination. For a hidden destination, **Same account · link and show** also makes the combined reading visible. **Back to subscriptions** cancels the change.

The destination lists its sources. Its **Show** switch controls the combined reading. If a file’s old destination is unavailable, you can choose that file as a destination for another reading. Confirmation removes the unavailable link so it won’t return later. **Unlink** restores separate visibility settings and also works when a source is unavailable.

For example, Claude Code reports 38% and Pi reports 42% a minute later. Once linked, the dashboard shows 42%. It chooses the newest live reading independently for each window. If only Claude Code reported a five-hour limit, that reading stays. When a reading expires, another live reading for the same window takes its place. Codex limits of other lengths, such as a day, stay visible alongside a five-hour limit.

A reading linked to the built-in Claude, Codex or Copilot row adds to that row. It doesn’t replace it:

- **The chart keeps its history.** The linked reading becomes one more point on the built-in line, and the percentage, ruler and forecast follow it. Project shares, **Burning now** and “1% ≈” stay.
- **Use from other apps shows under your projects.** The chart shares each rise among the projects active here at the time, and draws a rise with nothing running here as “other”. The ruler splits the whole percentage by each project’s share of the window’s use: its cost for Claude and Codex (its tokens when no cost is known), and what its calls were charged for Copilot. The built-in reading already works this way.
- **A lower reading isn’t believed at once.** The built-in reading is compared with the newest linked reading of the same weekly or monthly window. A reading less than 3 points under the other is noise, and the higher one stays. A newer reading 3 points or more under the older one is held until it is at least 10 minutes newer. Then it counts as a reset of the limit, and the chart falls there.
- **Another window starts fresh.** A linked reading whose reset is more than 3 hours from the built-in one belongs to another window. When it is the newest live reading, the chart starts that window from it, with the projects that ran since its start. Otherwise the built-in reading stays alone.

A reading that isn’t linked to a built-in row has no project shares or **Burning now**, because none of its sessions are on record. The project list below still counts the sessions Agent Usage can read.

### Set up Claude Code

**If Claude limits already appear, keep your current setup.** Claude Code session history works without a statusline. The built-in quota reader needs a compatible cache. You can use the included helper without writing a script.

Open **Subscriptions → Set up Claude**. The dashboard also offers **Set up Claude** when it detects Claude Code projects without a reading. Check the settings file shown, normally `~/.claude/settings.json`, for an existing `statusLine` entry before choosing a path below.

- **No statusline yet?** Choose **Copy JSON**. Merge just the `statusLine` entry into your settings, keeping your other entries. Leave the helper at the installed path shown. It displays the weekly percentage, or the five-hour percentage when only that window is available.
- **Already have a custom display?** If it writes the [compatible cache](#limits-from-a-statusline-of-your-own), leave it in place. Otherwise save your existing command and choose **Custom statusline → Copy example**. Replace `node /path/to/previous.mjs` with your executable and arguments. Keep the helper path and the ` -- ` separator in the copied command, then update the existing `statusLine` entry.

For example, a command that keeps a display script in a folder with spaces could look like this.

```sh
node "/path/to/agent-usage/claude-statusline.mjs" -- node "/path/to/My Scripts/status.mjs"
```

When wrapping a command, the helper saves the quota fields and passes the original input to your command. Your command controls the display. For pipes, redirects or shell functions, put the original command in its own script and pass that script’s interpreter and path after `--`. On Windows, pass a native executable or `node` followed by the script path. The wrapper cannot start `.cmd` or `.bat` launchers directly. Agent Usage never edits your Claude settings. To undo the change, restore your previous `statusLine` entry or remove the entry you added.

**Verify either setup.** Restart Claude Code, send a message, then press `r` in Agent Usage. The helper writes `~/.claude/statusline/.usage-cache.json` only when [Claude Code’s statusline input](https://code.claude.com/docs/en/statusline) supplies a valid limit. If neither window is present, it leaves the previous cache alone.

![Custom statusline instructions and cache format in Power Tools Settings](images/claude-statusline.webp)

### Set up Pi

For Pi running on this computer, open **Subscriptions → Set up Pi**. The first path is the file included with Agent Usage. The second is where Pi looks for the copy. The paths in this picture belong to the demo. Use the ones shown on your computer.

![Pi setup showing the source file, destination and reload command](images/pi-setup.webp)

1. Locate the file shown under **Copy this file**. With the default Herdr home, it’s `~/.config/herdr-app/mods/agent-usage/pi-quotas.js`.
2. Copy the file to `~/.pi/agent/extensions/pi-quotas.js`. Create the folder if needed. **Copy source path** and **Copy destination path** put the addresses on the clipboard. You still need to copy the file. With Hide Names on, the screen conceals private folders and the buttons copy the complete paths.
3. **Multiple profiles only.** Set the environment variable `PI_HERDR_ACCOUNT` before launching Pi. Give each profile its own label, such as `work` or `personal`. In a shell like Bash or Zsh, `PI_HERDR_ACCOUNT=work pi` sets it for that launch. Use 1–24 lowercase letters, digits or dashes, beginning with a letter or digit. An invalid label stops the extension from saving. Two profiles with the same label, including no label, overwrite each other’s readings and share links for the same provider and source.
4. Restart Pi if you set a label. Otherwise run `/reload` in Pi. Send a message. Open Agent Usage, press `r`, then check **Subscriptions → Additional sources**. A separate row appears when a reply supplies a supported Claude or Codex limit. After updating the helper, copy the new file and reload Pi again.

**Where to check.** The extension writes to `~/.local/state/herdr-usage/quotas/`. A profile labeled `work` can produce `pi-claude-work.json`, `pi-bridge-claude-work.json` or `pi-codex-work.json`. Direct Claude and Claude Bridge stay separate even with the same label. If no file appears, check the label and whether the reply contained limits.

**Using ChatGPT through Pi?** The extension accepts both `openai` and `openai-codex`. Some replies contain no quota headers or events. If the Codex windows are missing or look old, sign in to Codex CLI with the same ChatGPT subscription, then turn on **Subscriptions → Codex → Check online**. Press `r` in Agent Usage and look for **Codex CLI** under **Additional sources**. You can [link it](#link-two-readings) to Codex after confirming the accounts match. The [online check](#online-quota-checks) works without a Codex conversation or a Pi extension.

The extension only observes quota fields already present in responses. It makes no requests, saves no credentials and needs no Claude Code statusline. Availability depends on the provider and transport. A normal API key may supply no subscription reading. This integration does not import Pi sessions, tokens or costs.

### Online quota checks

**Online checks are off by default.** To allow a provider check, enable the agent in **Collection** and turn on its **Check online** switch in **Subscriptions**. This can trigger a check immediately. No extra quota utility is required. Each command uses the installed CLI and its current sign-in on the machine where it runs.

| What triggers a check | Where it runs |
|---|---|
| Open the full dashboard, press `r` there or let it refresh | This computer and connected machines |
| Refresh the widget or compact dialog, or let them poll every five minutes while Herdr is active | This computer only |
| Open Power Tools Settings | No check. Settings displays the latest results. |

The switch shows permission. The text below the provider shows the outcome for each machine. A check with no completion report changes to **Check interrupted** after 2½ minutes. This includes a remote check left unfinished when the local scan fails, or when its machine doesn’t answer the dashboard within 120 seconds. If a check fails, you may still see an older reading and the time of the last success. Check that the CLI is installed and signed in on the named machine, then press `r` on the dashboard to retry.

Turn off **Check online** to prevent new checks. A running command may finish. Turning off the agent in **Collection** pauses checks and keeps the permission for later.

On Windows the optional online checks use Windows PowerShell to keep each command and its child processes together. If the system prevents that setup, Agent Usage skips the command. Local usage collection still works.

**Codex.** Each machine uses its own Codex CLI sign-in to ask for five-hour and weekly account limits through [Codex app-server](https://developers.openai.com/codex/app-server/). This requires a ChatGPT login. Agent Usage starts no conversation and reads no credentials. It keeps the latest readings separate from session history and Pi files.

- Each machine appears as a separate **Codex CLI** source. Remote rows include the machine name. Link a source to the built-in Codex row or an independent Codex file only if both use the same subscription.
- A link is specific to the machine and a digest of the account ID. A different ID requires a new confirmation. If the CLI supplies no ID, the reading stays separate. You can hide an old session reading with **Show**.
- A failed check leaves the previous reading at its original age. A partial reply for the same account updates only the window it contains. Signing out clears that machine’s online reading on the next check. Disabling checks hides CLI readings and leaves session and Pi readings available.

**Copilot.** The built-in row identifies the machine with the newest cache or session reading. The online check asks Copilot CLI for its account quota without starting a chat. Each machine’s **Copilot CLI** reading starts separately because the reply has no verified account ID.

- Confirm a [link](#link-two-readings) only after checking both accounts. A link pairs one machine’s CLI with one cache entry on the machine shown. A session reading alone can’t be linked.
- If the selected cache entry or machine changes, the CLI reading stays separate. Choose **Review link…** to confirm the new source. **Unlink before changing the CLI login** on the same machine. Agent Usage cannot detect that change from the CLI response.
- Chat, Completions and premium requests update independently. After linking, a premium update keeps each cached Free balance visible until it resets or a newer balance arrives. Each balance shows its own age. The [offline cache](#copilot-quota-and-charges) still works if a check fails or you switch it off.

**Antigravity.** Agent Usage runs `agy usage --json` and takes the most used live model group for each window on each machine. It chooses the newest live weekly and five-hour readings independently, so a partial reply on one machine keeps the other machine’s remaining window visible. Switching off online checks hides the built-in limits. Transcript collection works offline.

**Using different accounts across machines?** The built-in readers still choose readings across machines by agent. That selection cannot verify that every machine uses the same account. Explicit links apply to additional sources.

### Add a local quota source

An app can write a small JSON file in `~/.local/state/herdr-usage/quotas/` on this computer. Use one file per source, provider and account. Write a temporary file and rename it over the previous one after each reply. The following example illustrates the format. Replace the sample times with the observation time and actual reset times before testing it.

```json
{
  "v": 1,
  "provider": "example",
  "source": "client",
  "account": "work",
  "at": 1800000000000,
  "week": { "pct": 42, "resets": 1800259200000 },
  "fiveHour": { "pct": 11, "resets": 1800007200000 }
}
```

- Use Unix milliseconds for `at` and `resets`. The observation time cannot be in the future. Each reset must be later than `at` and within the window’s length plus five minutes.
- Supply `week`, `fiveHour` or both. Use the percentage **used** for `pct`, a number from 0 to 100. Zero is valid. Omit a missing window. An expired window waits for a new reading.
- Use 1–24 lowercase letters, digits or dashes for each identifier. Start `provider` and `source` with a letter. The optional `account` can also start with a digit. Use distinct, non-sensitive labels. Leave out credentials, access tokens and raw headers.
- Use a regular, non-hidden `.json` file of at most 8 KiB. Agent Usage checks up to 256 directory entries and reads up to 32 files. It ignores symbolic links. For matching provider, source and account labels, the newest valid observation wins.

Press `r` on the dashboard and look in **Subscriptions → Additional sources**. Removing the file removes that reading on the next successful refresh. Saved links can be removed with **Unlink**.

### Collection

#### Simple mode

Turn on **Agent Usage → Collection → Simple mode** if you only need quotas and forecasts. The sidebar still shows the most urgent limit for each subscription. Click it or use the usual shortcut to see **all** current windows, including weekly and five-hour limits for the same account. Each bar shows the percentage used and the short vertical mark shows an even pace. Below it you’ll see the projection or expected run-out time and when the limit resets.

![Compact Agent Usage dialog with weekly, monthly and five-hour limits](images/usage-simple.webp)

Simple mode uses the [widget’s local checks](#the-sidebar-widget). Codex still reads the end of the latest session for rate limits. Optional online checks run on this computer only. Without a widget in your layout, checks run while the compact dialog is open. Remote readings can age out.

Agent Usage skips full session, project, cost and devcontainer scans on all machines. A command already running can finish. Saved history, prices and preferences stay in place. Switching modes closes the current usage view and leaves Settings open. Turn Simple mode off and reopen Agent Usage to resume the dashboard and its scans.

#### Agents and devcontainers

Under **Agents**, choose which apps Agent Usage reads on this computer and connected machines. All five agents are on by default. Turning off an agent skips its files and online checks and preserves its history. Imported subscriptions still work. The dashboard refreshes immediately. The sidebar also checks again when you change an agent with a quota.

**Collect devcontainer usage** is on by default for Claude Code and Codex. If you only run agents on the host, turn it off to skip Docker on every machine at the next refresh. Turning it back on restores saved container usage. A Docker warning’s **Open settings** link takes you straight to this switch.

### Models

The **Other models** list includes third-party models found through Claude Code or Codex, plus models with rules or prices. **Show all** includes the rest. Leave a model on **Auto** to use [automatic classification](#how-automatic-model-classification-works), or choose **Other**, **Claude** or **Codex** to correct its classification. OpenCode and Antigravity stay in their own groups. Copilot calls on your own key count as Other without a custom price.

Choose **Set price…** beside an unpriced third-party model on the dashboard, or **Price…** in **Models**. Enter input and output prices in USD per million tokens. If you leave cached input blank, it uses the input price. Press Enter or **Save**. Switching to another price keeps your unfinished entries under **Resume draft** until you close Settings. **Cancel** discards the current draft. Estimates are marked ≈. A saved price applies only while a model counts as Other.

**Patterns** apply a choice, a price or both to multiple names. Use `*` for any characters, as in `qwen*`. Choose **Other**, **Claude or Codex** or **Price…**. Matching ignores case. An exact name wins over a pattern, then the pattern with the most non-wildcard characters wins. The × removes a pattern and its price. Changes refresh the open dashboard.

## Will it last

**Forecasts** show expected usage at reset, when you may hit the limit or when an exhausted limit resets. Each weekly or monthly forecast has a colored risk indicator. The second line shows the daily budget or a recent surge. The ruler, chart and sidebar round the projected run-out time to the same half hour.

**Why can I be over pace but still have enough left?** The pace line shows how much you’d have used by now if you spread usage evenly. The projection counts at least one full usable day. Early on day one, 8% used projects to 56% for the week even if you’ve already passed the pace line.

- **Rulers** group each subscription’s week or month with shorter limits, such as five hours. Two fit on a row when there’s room. Colored segments estimate project shares where available. Hatching shows projected additional usage. Ticks mark midnights, or hours for a short window. Copilot’s monthly ruler marks Mondays and shows the age of the reading.
- **Charts** compare recorded usage, even pace and the projection. Weekly averages count 08:00 to midnight as usable time. Nights are shaded. Copilot’s monthly chart uses one step per day. Two charts fit side by side from 900 px, three from 1200 px. When they don’t fit or there are four or more, forecasts stack and you can switch charts using their names or the arrows. Press Tab to focus a chart control, then Enter or Space to activate it.
- **Recent surges** appear as a second dashed projection when usage rises by at least two percentage points over at least 20 minutes and that rate would use up the weekly limit within eight hours of the latest reading and before reset.
- **Burning now** shows the projects active in the last hour, including sessions outside Herdr. Where project data is available, it estimates hourly usage and the cost of 1% of the limit. Copilot uses credits or premium requests.

## Where it went

- **Range** compares the last 24 hours, 7 days, 30 days or all history (`1` to `4`) with the previous period where available. It shows tokens, their split and costs.
- The **Projects** list shows tokens, cost and share alongside a sparkline. Click a row to filter the dashboard, or an open project’s name to visit its space. The same color identifies a project throughout. Parent folders or machine names distinguish projects with the same name.
- **Bars and biggest sessions.** The bars stack usage by project for each hour, day or week. The sessions list includes sessions at or above the range’s average.
- **Models and machines.** Compare tokens and costs by agent, model and machine. Expand a machine to see devcontainers and plugin evals. Copilot’s group includes its Claude and GPT calls. **Other models** includes third-party models used through Claude Code or Codex and Copilot calls on your own key, marked **Copilot (BYOK)**.

## The year

The calendar shows the last twelve months, busiest day, active days and longest streak. Separate bars show peak usage in earlier weeks and up to twelve earlier Copilot months. Bars turn amber at 85% and red at 100%.

If Codex briefly reports a later reset and then returns to the original window, the temporary window is omitted. A dashed outline marks a week that ended early. Hover to see how long it lasted and how early it reset.

## The sidebar widget

Each subscription gets a row for its most urgent limit. Click the readings to open the dashboard or the compact list in [Simple mode](#simple-mode). The widget starts at 62 px, grows to 84 px for three rows and reaches 144 px for six. Extra rows scroll. A custom height stays in place.

- **Forecast.** The footer highlights the limit expected to run out first. Exhausted limits keep their 100% bars. If all are exhausted the forecast stays blank. When all readings are fresh with room to spare and no recent surge, it says “both will last” or “all will last”.
- **Hover.** Point at a row to preview its forecast or reset time. Move away to restore the summary. In the collapsed sidebar, hover a logo or percentage.
- **Freshness.** Claude, Copilot, Antigravity, Codex CLI and imported readings older than six hours appear dimmed. The footer prioritizes fresh forecasts. After the last known window resets, **Awaiting reading** appears until the next report. An agent that has never reported a quota has no limit row. A fresh 0% is a valid reading.
- **Refresh.** Click the refresh icon for an immediate local poll. While Herdr is active, the widget checks Claude and Copilot caches and imported files every minute, Codex every five minutes. It also receives dashboard results. The widget skips agents disabled in **Collection**. Imported files remain independent. [Online checks](#online-quota-checks) have separate switches.

## Keys

- **Simple mode** — `r` refreshes local limits, `h` toggles Hide Names and Escape closes the list.
- **Dashboard** — `1` to `4` select the range, `r` refreshes, and `h` [hides names](hide-names.md). Escape clears a project filter first, then closes the dashboard.
- **Settings** — Tab and Shift-Tab move between controls. Enter or Space activates a focused button or switch. Escape goes back from setup or link confirmation before closing Settings. The × closes Settings directly.

The default `keys.json` binds `cmd-shift-u` to `mod.open:agent-usage` in `global`. You can also bind `agent-usage.refresh`, `agent-usage.day`, `agent-usage.week`, `agent-usage.month`, `agent-usage.all`, `agent-usage.names`, `agent-usage.claude`, `agent-usage.codex`, `agent-usage.copilot`, `agent-usage.agy` and `agent-usage.settings` (also available as `agent-usage.providers`).

## Where the figures come from

By default the collector reads files on each machine. Only [online quota checks](#online-quota-checks) ask an enabled CLI to contact its provider.

Tokens include input, output, cache writes and cache reads. Claude Code and OpenCode report costs. Agent Usage estimates Codex costs from its price table and other model costs from your [custom prices](#models). The ≈ symbol marks an estimate. Copilot charges appear in [credits or requests](#copilot-quota-and-charges).

- **Claude Code and Codex.** The [collector](../packages/agent-usage/mods/agent-usage/collect.mjs) reads Claude Code transcripts and cost records in `~/.claude/projects` and Codex sessions in `~/.codex/sessions`. It uses ripgrep when available.
- **GitHub Copilot CLI.** The collector reads `~/.copilot/session-state/<session>/events.jsonl` or the corresponding folder under `COPILOT_HOME`. [Quota and charge details](#copilot-quota-and-charges) explain why project usage can differ from the account balance.
- **Antigravity CLI.** The collector reads planner responses in `~/.gemini/antigravity-cli/brain/<id>/.system_generated/logs/transcript.jsonl`, once per step. Session titles, projects and subagent details come from `conversation_summaries.db` when available. The project can also come from `history.jsonl`. Agy models stay in their own group, with no price.
- **OpenCode.** The collector reads `~/.local/share/opencode/opencode.db` read-only through Node’s built-in `node:sqlite`, or the `sqlite3` command when Node lacks read-only SQLite support. It honors `XDG_DATA_HOME` and `OPENCODE_DB`. If the database is locked or unreadable, or neither SQLite reader is available, Agent Usage skips the OpenCode scan and still collects the other agents. OpenCode 2 assistant replies and compaction usage count toward tokens and reported dollars. Older databases and sessions awaiting migration are supported. A zero or missing cost shows as “no price”. OpenCode has no quota reading of its own. If you use a Claude or ChatGPT subscription through OpenCode, those calls consume the subscription’s quota. The built-in quota breakdown can only attribute that usage to projects recorded by Claude Code or Codex.
- **Codex session limits.** The collector skips copies of a parent session’s readings in subagents and model-specific limits such as Spark. A drop of at least three percentage points within the same window needs a second low reading at least ten minutes later to confirm a reset.
- **Claude limits.** The built-in reader uses [the statusline cache](#set-up-claude-code) at `~/.claude/statusline/.usage-cache.json`. An idle session can write an older reading over a newer one. A custom statusline that tracks the last reading per session (`week.seen`) can report a reset immediately. Otherwise the reader waits for a second low reading at least ten minutes later, with no intervening higher reading.
- **Plugin evals.** Each `claude plugin eval` session has its own config folder. Agent Usage reads results from `evals/results` or the folder the plugin manifest specifies. It counts costs under the plugin’s project. Tokens require a retained trace (`--keep-temp`) and stay in history once read. Look under **Machines → Plugin evals**. Results written elsewhere with `--output-dir` are outside the scan.
- **Other machines.** Herdr runs the same collector with `sh` and `node` on each connected machine, reusing a copy in `~/.cache/herdr-agent-usage`. A machine that fails, lacks Node.js or takes longer than 120 seconds appears as **unreachable**. The timeout includes copying the collector.
- **Devcontainers.** Docker discovery is on by default for Claude Code and Codex. The project includes its containers’ usage. If Docker fails, **Machines** shows the error. Change discovery in [Collection](#collection).
- **History.** Each machine keeps daily totals and window readings in `~/.local/state/herdr-usage/` so usage can outlive the transcripts. Copilot months are in `copilot.json`. Antigravity totals in `agy.json` use conversation IDs so a project identified later counts only once. If part of a transcript disappears, Agent Usage keeps the saved daily total for that conversation and model. Older totals without IDs are preserved. Agent Usage can’t reliably repair duplicates in those totals.
- **Codex prices.** Each refresh applies the dated `CODEX_PRICES` table in `collect.mjs` to saved usage, including past GPT-6.3 Astra sessions. A missing model shows “no price”.

On the first scan, the dashboard shows local figures as soon as they are ready and adds other machines as they reply. **Partial** means the totals can still change. Look under **Machines** to see which ones are still reading. If this computer fails to answer within 120 seconds, use **Try again**.

On refresh, the previous complete figures stay visible until the scan finishes. If those figures no longer match your agent selection, the dashboard shows partial results as on the first scan. The dashboard keeps your project filter while waiting for replies, with its **×** to clear it, and clears it if the finished scan no longer includes that project. The full dashboard refreshes every five minutes while open and Herdr is active, or every two minutes while an agent is working.

### How automatic model classification works

Claude Code and Codex can run third-party models through a gateway or a local service such as Ollama. Some records report the default Claude model’s price for an unfamiliar model. Agent Usage excludes that price when it recognizes a third-party model.

- **Claude Code.** A model counts as Other if it appeared only in sessions with an unknown model price. Names containing `claude` stay in the Claude group to allow for newer Claude models.
- **Codex.** A model counts as Other if it ran only through providers other than OpenAI and has no price in the built-in table.

Each machine remembers its findings in `~/.local/state/herdr-usage/models.json`. A gateway can disguise a model behind a different name, and a custom price list can affect automatic detection. Correct these cases in [Models](#models).

**Other models** count toward usage totals, projects, bars and the calendar. A session that mostly used them shows the group’s icon in **Biggest sessions**. Their costs require a custom price. Classifying a model as Other removes its tokens from the subscription’s project breakdown. The provider’s reported quota percentage stays unchanged.

### Copilot quota and charges

**How fresh is the balance?** By default Agent Usage uses the newest saved quota across machines, including snapshots in older session files. Each cache entry keeps a separate monthly history, even when two accounts reset at the same time. Sending a message can add tokens without updating that balance. To refresh the cache manually, run `/usage` in Copilot CLI, then press `r` on the dashboard. Agent Usage reads the saved file and never parses the command’s screen output.

Copilot CLI and VS Code’s Copilot can update `copilot-user-cache.json`. Older CLI versions may keep the response in memory only. The collector looks in `COPILOT_CACHE_HOME` if set, otherwise in the platform’s cache folder.

| Platform | Default folder |
|---|---|
| macOS | `~/Library/Caches/copilot` |
| Linux | `$XDG_CACHE_HOME/copilot` or `~/.cache/copilot` |
| Windows | `%LOCALAPPDATA%\copilot` |

**What counts toward the limit?** The monthly balance (`premium_interactions`) covers all clients, including VS Code and github.com. Agent Usage can only attribute charges to the CLI sessions it reads. It estimates the built-in ruler’s project segments from those sessions, so work done in other clients can appear under CLI projects. A CLI reading [linked](#link-two-readings) to the cache keeps that split. A CLI reading that isn’t linked has none.

Copilot Free shows **Chat** and **Completions** separately with the amount remaining and the age of each reading. The sidebar prefers live Chat, then Completions, then the premium reading. An unlimited or zero premium allowance has no premium chart. Session usage still appears. Calls billed to your own key appear under **Other models** and stay outside Copilot’s limit.

**Which unit is shown?** Agent Usage uses one unit across machines for the entire collection.

- **AI Credits** appear when the newest built-in reading indicates token-based billing (`token_based_billing`) and at least one call records credits. Each unit of `usage.copilotUsage.totalNanoAiu` is a billionth of a credit. Calls missing this field have no credit figure, so the total can be incomplete.
- **Premium requests** use the call’s multiplier (`usage.cost`) in all other cases. If the plan lists its allowance in credits but no call records credits, the allowance stays in credits. **Burning now** omits the rate because the units differ.

Older CLI versions may record only output tokens on a reply. Agent Usage adds input, cache tokens and the request charge when a one-call shutdown summary matches that reply. Otherwise it counts the output tokens alone. Copilot sessions in devcontainers are outside the scan.

### Limits from a statusline of your own

The [bundled helper](../packages/agent-usage/mods/agent-usage/claude-statusline.mjs) is a working example. To use your own writer, read [Claude Code’s JSON input](https://code.claude.com/docs/en/statusline) once from stdin. Keep printing your display to stdout. Save only the quota fields in `~/.claude/statusline/.usage-cache.json`. The same instructions are available under **Custom statusline → Copy format guide**.

| Input field | Cache key | Value |
|---|---|---|
| `rate_limits.seven_day.used_percentage` | `sevenDay` | Percentage used, 0–100 |
| `rate_limits.seven_day.resets_at` | `sevenDayResets` | Unix seconds × 1,000 |
| `rate_limits.five_hour.used_percentage` | `fiveHour` | Percentage used, 0–100 |
| `rate_limits.five_hour.resets_at` | `fiveHourResets` | Unix seconds × 1,000 |

Example cache with illustrative timestamps in Unix milliseconds

```json
{
  "sevenDay": 42,
  "sevenDayResets": 1800259200000,
  "fiveHour": 11,
  "fiveHourResets": 1800007200000
}
```

Use the actual reset times. The Claude cache and the [local quota file](#add-a-local-quota-source) have different formats. Only include a Claude window when both fields are present. Zero is valid. If neither window is present, leave the file untouched. Replace the file atomically and keep it private. Agent Usage uses the file’s modification time for the age of the reading. Existing scripts using ISO reset dates or the optional `week` history can keep writing them. The bundled helper writes that history too, and a `fiveHourWindow` of the same shape: it keeps each Claude Code session's last reading, so an idle session redrawing an older reading can't lower the cache, while a reset of the limit inside the window still shows at once.

---

[Back to the README](../README.md)
