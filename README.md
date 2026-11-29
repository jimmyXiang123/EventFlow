# EventFlow — interactive planning prototype

A working browser version of the paper prototype the group filmed for **CSI405 CW2**.
The paper version has seven hand-drawn screens behind one sidebar; this version keeps
that structure and makes it interactive, so the reported interactions can be tried
rather than only described: paste a requirement or an email, get an editable task
framework, turn it into a dated, owned, dependency-aware plan, share it as a Word
briefing, and track it on a team board.

The same code runs in **two modes**. Deployed at
<https://eventflow.app.workbuddy.host/?sharecode=NBYC4WAAMH> it uses the WorkBuddy cloud
service — real email/password accounts, a Postgres store with row-level security, and a
platform-hosted model — so team visibility, task-status rights and project deletion are
enforced on the server, not just in the client. Run locally it falls back to the
simulated sign-in, `localStorage`, and the offline reader described below. Both modes
share one store, one flow and one test suite.

Course and design documents are under `docs/`: the user manual in `docs/manual/`
(`user-manual.md` and the matching `.docx`), the evaluation plan, the usability-test
instrument set and the feature plans in `docs/planning/`, and the CW2/IP reports, demo
scripts and audits in `docs/course/`.

---

## 1. Run it

```bash
pnpm install    # or npm install
pnpm dev        # http://127.0.0.1:5199
```

Use **127.0.0.1, not `localhost`**: this machine's hosts file resolves `localhost` to
`::1` as well as `127.0.0.1`, and the server listens on IPv4 only, so the IPv6 attempt
can fail first. `start.cmd` in this folder builds and serves in one step, and prints the
address. The server is not a service — it stops when the process that started it does.
**After a rebuild, reload the browser tab** (`Ctrl+F5`): the preview server has no hot
reload, so a tab opened before the build keeps running the old JavaScript.

Production build:

```bash
pnpm build      # typecheck, then bundle into dist/
pnpm preview    # serve the built bundle
```

**Cloud mode is chosen by the deployed hostname** (`eventflow.app.workbuddy.host`): it
registers and signs in through the WorkBuddy auth service, stores projects in a cloud
database guarded by row-level security, and calls the platform's hosted model with no
key. Nothing extra is needed to run locally — the same code simply stays in the demo
mode described below.

**Sign in first (local demo).** The prototype ships a simulated login with four
built-in accounts (no authentication server in this mode). The list is on the login
screen under "Demo accounts", and it is reproduced here for the handover:

| Username | Password | Persona (CW1 label, not an authorization role) |
| --- | --- | --- |
| `jiawen` | `flow2026` | Coordinator |
| `xinyu` | `flow2026` | Member |
| `nayun` | `flow2026` | Task executor |
| `jiale` | `flow2026` | Workflow optimizer |

A person's actual powers are still decided per project — who created it, and who has
a task in it — so the persona above is only a label for the demo. Sign out (the small
button beside the name in the sidebar) to try another account.

### Deep links

The app accepts `?page=` and `?tab=`, which is what the demonstration, the screenshots
and the UI checks all use:

```
/?page=home      /?page=personal      /?page=team      /?page=history
/?page=team&tab=tasks
```

---

## 2. What the four pages are

Four pages sit behind a persistent left sidebar, exactly as in the paper prototype. The
sidebar itself carries today's date and task count, the project list with progress, and
the signed-in person — so it is a working column rather than a menu with a gap under it.

| Page | What it shows | Requirement |
| --- | --- | --- |
| **Home** | One day as a time-slotted list, drawing tasks from every project. A side rail summarises the day (hours by project), the next three days, the projects in play, and what is overdue or at risk. | R1 |
| **Personal** | A summary strip, then "Choose project" cards; opening one shows the plan and its analysis panel. Two panels under the cards cover next deadlines and hours per project. | R1 |
| **Team** | Two tabs. **Overview**: five counts, progress, task status, risks, workload by person, next deadlines. **Tasks**: the dependency map, "My task", what is waiting and why, and the longest dependency chain. | R3, R4 |
| **History** | The reuse table: start, end, name, type, favourites, search, and a totals footer. Below it, recently opened and ending soon. | R2 |

Every panel is computed from the task list. None is a static illustration: the workload
bars, the risk list, the longest chain and the rail figures all move when a task
changes, and the UI checks recompute them from storage to confirm it.

Each account sees only the projects it created or takes part in. There is no member
switcher: changing person means signing out and back in. The four CW1 research groups
are still recorded in `GROUP_HOME` for the report, but they do not grant access.

---

## 3. The main interaction

Creation runs in four steps plus one, in an order chosen so that no decision is asked
for before the information needed to make it is on screen:

| Step | What happens | Why it is here |
|---|---|---|
| **1 Describe** | Paste the requirement, or pick one of six samples. **Nothing else is asked.** | The destination and the method used to be asked for here, before anything had been produced. |
| **2 Review** | The deadline **and the phrase it came from**, the matched process, any date in the text that does not exist — and up to two past projects worth starting from. | The deadline used to appear only *after* generating. Reuse was a button competing with Generate, so the user had to choose a route before seeing either. |
| **3 Plan** | Steps with dates and time slots, editable **inline**. Add, delete and re-order. The **does-it-fit** check sits here. | Feasibility used to be visible only after saving, by which point the user had committed. |
| **4 Save** | Name the plan, choose personal / team / append to an existing project. | This is the last question, not the first. |
| **5 Brief** *(optional)* | From the same plan, compose a **Word briefing** — a formal email or a natural paragraph — then download it. See "Briefing" below. | Not every save needs a handout, so it is a second primary button (`Generate brief and save`), never a forced step. |

### Briefing (the optional fifth step)

The brief panel shows a **read-only preview** composed from the tasks on the left and,
on the right, exactly two editable fields per task: **owner** and **deadline**. The prose
cannot be typed into directly — that constraint is what makes "the preview follows the
data" a pure function rather than a two-way text-binding problem. Editing an owner or a
date re-renders the preview immediately; on confirm, those two fields are merged back
into the plan **before** it saves, then a Word-openable `.doc` (a Word-HTML container,
so no document library is added) downloads in the same click.

Two entry points share the one panel component:

- **Wizard step 5** — reached from the Save screen; the edits are saved with the project,
  and a refused write aborts the download so a brief never outruns its data.
- **Team page → "Generate brief"** — opens the panel over a **saved** project and
  downloads only; it writes nothing, so exporting a briefing is never a silent edit.

The same fix that made the panel useful also fixed a readability bug: the member-workload
bar on the team overview used to be scaled by *open* tasks (the busiest person always
showed a full bar), which read as "they finished everything". It now shows completed ÷
total, matching the `n/total` badge beside it.

Editing happens inline in the step list rather than in a sheet stacked on the dialog: the
walk-through had already shown that stacked overlays lose the user's place, and this is the
screen where the user is comparing steps.

**Reuse keeps the shape, not the dates.** Reusing a project copied its stored dates
verbatim, so a plan from three months ago arrived entirely in the past with every step
overdue. `rebaseFromProject` now preserves the steps, their order, their durations and
their dependencies, re-anchors them to today, and resets what describes *last time* rather
than *this time* — completion status and the previous owner. A deadline stated in the new
requirement wins over the old one.

**Projects come from plans.** The separate "Create a new project" button is gone: it
produced a project with no tasks, a placeholder name and no next step.

### Creating from a real pasted message

The flow is unchanged: paste a message → the reader suggests a task flow (or a
past task) → edit the steps → **Save as a new task**. What changed is the input:
it is meant to be a real email or chat message the user pastes, not one of the
example texts. Denoising, template matching and reading are three separate layers,
so that connecting a model does not switch the other two off.

**1. Denoising — always, before anything reads the text.** `cleanedLines` in
`lib/emailAnalysis.ts` strips HTML tags/entities, zero-width characters and
full-width spaces; drops header lines, quoted history, signature blocks after
`--`, disclaimers, greetings and isolated sign-off names; joins hard-wrapped
lines into paragraphs before splitting sentences; removes duplicate fragments;
and refuses text with too little payload. The same cleaned text is given to the
model and used for past-task similarity. Without this, a normal Chinese mail
produced one task named `-` (the signature divider was read as a list marker) and
a normal English mail produced eight fragments including "Hi team," and the
sender's name.

**2. Template matching — always.** `matchTemplate` from the in-repo template
library runs on every message. Its id and hit keywords travel with the reading,
are shown on the Build screen, are injected into the model prompt as a prior,
and supply fallback steps when neither the offline reader nor the model finds
anything usable. Enabling a model never turns this off; the legacy four-step
template path is also still reachable from the first step.

**3. Understanding → an editable framework, then execution.** This is the key
difference from plain sentence splitting: before any task exists, the model reads
the cleaned text and drafts a framework with **a task goal, the main steps,
expected results and open questions**. The prompt also asks for a natural-language
**process description** (parallel work, join points, gating conditions, exception
branches) and structured step metadata — owner, due date, predecessor indices and
conditions — so the result is a dependency chain rather than a paraphrased list. A new "Framework" step shows all four as
editable blocks; the user can rewrite the goal, rename/reorder/remove steps, add
or delete outcomes and questions. Nothing is created until **Use this framework**
is pressed. Validation (goal present, every step named) runs both in the step and
again in the store. The confirmed framework is then turned into tasks, and its
goal/outcomes/questions are kept in each task's `requirement` so the reasoning
survives the save. The Build screen offers **Edit framework** to go back without
losing edits. A deterministic guard replaces a model deadline that is earlier than
the latest future date in the mail, and labels the correction on screen. Without a model the offline reader supplies the goal and steps and
leaves outcomes/questions blank — a rule-based reader must not invent them.

**Model connection (two transports, one interface).** In cloud mode the app asks the
WorkBuddy platform for its model catalog and **scores it** rather than hard-coding an
id: a declared-free model (`x0.00`) wins, then the GLM family (the prompts were tuned
against GLM), then non-reasoning models (latency), then known multipliers over unknown.
As of late November 2026 the deployed catalog resolves to **glm-5.3-flash** (x0.08
credits per call, billed against the owner's WorkBuddy credits); if a free tier enters
the catalog the same rule picks it with no code change. The framework card names the
model that actually produced the result.

Locally, `vite.config.ts` serves a same-origin `/api/analyse-email` proxy in both `dev`
and `preview`. Copy `.env.example` to `.env.local` and set `EVENTFLOW_LLM_API_KEY`
(default vendor: Zhipu **GLM-4-Flash** free tier at `open.bigmodel.cn`; override
`EVENTFLOW_LLM_BASE_URL` / `EVENTFLOW_LLM_MODEL` / `EVENTFLOW_LLM_TIMEOUT_MS` to switch
vendors — SiliconFlow and Doubao examples are in `.env.example`). The key is injected
Node-side only; it never reaches the browser bundle or the static deploy. With no key,
or on timeout/429/non-JSON replies, the flow degrades to the offline framework with a
visible caveat. The real endpoint was verified end to end: a Chinese mail produced an
all-Chinese goal/steps/outcomes/questions framework, and a normal English mail
(headers, hard wraps, signature, disclaimer, two dates) produced an all-English one
with no signature or greeting leaking through. The detected language is passed to the
model as a hard constraint, and a mismatched reply shows an explicit warning in the
Framework step.

**What denoising cannot fix.** It removes structural noise, not semantic noise.
With a model connected, grouping related requests, inferring the goal and naming
deliverables now happen in the framework step; without one, the offline reader
still splits sentences. Either way the Framework step always names the reader and
asks the user to review before anything is created.

### Four usability fixes after an end-to-end walkthrough

A full simulated run (sign in → paste a real mail → framework → plan → save →
mark a task done) exposed four friction points. All four were fixed without
changing the underlying data model:

1. **The save button now says what it creates.** `Create project with N tasks`
   (or `Add N tasks to project` when the destination is an existing project),
   with a singular form for one task. The success toast and the confirm summary
   say "tasks", matching the list the user just reviewed.
2. **The framework cannot be confirmed unread.** Four numbered anchor chips jump
   to the goal / steps / outcomes / to-confirm blocks. Intersection tracking marks
   which ones have been seen, the footer shows `Review all 4 sections to continue
   (3/4)`, and **Use this framework** stays disabled until all four are reviewed.
   Reaching the bottom, or clicking the fourth chip, is enough to unlock it.
3. **Marking a task done takes one action.** Each row in the project plan carries
   its own status select, so there is no need to open the four-section task sheet,
   jump to "People and status" and press Save. The control is disabled with a
   reason when the signed-in person is neither the organizer nor the assignee;
   clicks on it never open the task sheet by accident.
4. **Completion has visible feedback.** A status change raises a toast
   (`Marked "…" as done.`), the plan header shows `n/total done`, the sidebar
   percentage recomputes, and both the bottleneck and "ready to start" lists
   exclude finished tasks.

### Who can see a project, in this window and in the next

- A **team** project is visible to every signed-in account the moment it is
  saved, even while it has no task assignments — the relation badge shows
  *Team member* for people who are neither the creator nor an assignee.
- A **personal** project stays with its creator and the people assigned inside
  it; strangers do not see it in Home, Team, History or the "add to an existing
  project" picker.
- All windows on this origin share one localStorage record, so the store also
  listens for `storage` events: a project saved in one tab appears in the other
  tabs without a reload, while each tab keeps its own signed-in identity.
  Verified by `qa/check-sync.js`.

**Deleting a project is creator-only, and the check is triple.** The History row renders
no delete control for anyone but the creator (the button does not exist in the DOM, it
is not hidden); the store action refuses a non-creator even when called directly; and in
cloud mode the database's `DELETE` policy is `owner_id = auth.uid()`, with a full refresh
after the write — if the server refuses, the row reappears instead of lying locally.
The row asks for confirmation before anything happens, and a confirmed delete also drops
that project's open change requests and re-points any view that was looking at it.
Verified by `qa/check-hdelete.js` (19 assertions).

### Progress feedback while the message is being understood

There used to be no progress indication at all: clicking **Understand & build a
framework** only changed the button to `Analysing…`, so a slow model looked like a
frozen screen. The wait now shows a real staged progress panel:

- Four stages that map to work the reader actually performs — **clean text →
  template match → offline reading → model understanding**. `analyseToFramework`
  reports each one through an `onProgress` sink; nothing is driven by a timer
  pretending to know the model's latency.
- A `role="progressbar"` track whose value is `completed / 4` (0/25/50/75/100).
  During the one unbounded stage the solid fill honestly stays at 75%, while a
  moving sheen, a live elapsed counter and `The model usually takes 5–15 seconds`
  say that work is still happening.
- A four-item stage list with three distinct states (done / active / pending),
  the matched template id, and an explicit degraded note if the model is missing
  or fails. The primary button gets a spinner and the textarea is frozen so the
  input cannot change under a running analysis.
- A 500 ms minimum display time: a purely offline run finishes in milliseconds,
  and without a floor the bar would flash and the screen would appear to jump.
  Real model calls already take seconds, so this adds no perceived waiting.

The panel disappears as soon as the editable framework is ready. Verified against
the live GLM-4-Flash endpoint (75% / model stage / 1s elapsed / template matched)
and against a stubbed `503 no_key` reply (100% / framework ready / offline
warnings), plus three pure-logic assertions covering the stage sequence and both
degradation paths.

### Two blocking issues fixed after the usability review

The walkthrough produced 13 findings. Four were fixed in the first pass, the
analysis wait gained a progress bar, and the remainder were triaged against one
rule: **only fix what stops a task being completed, destroys work, or causes a
wrong result to be saved**. Comfort issues — wording, information density,
learning curve — were deliberately left alone.

1. **Start over now asks for a second tap.** It sits next to `Continue` and used
   to wipe the framework, every edited step and the plan name with no undo. It
   now uses the same inline confirmation as the task sheet's delete button: one
   click shows what will be lost and hides `Continue`, cancel restores the plan
   untouched, and confirming returns to the input step while keeping the pasted
   message (which `startOver` never cleared).
2. **Validation errors point at the field.** The framework page is long and its
   banner sits at the top, so confirming from the "To confirm" section looked
   like a dead button. The offending field now gets a red border and
   `aria-invalid`, is scrolled into view and focused; typing clears the error
   immediately. The disabled-button explanation on the first step is a visible
   callout with `role="status"` rather than a faint grey line.

Left unchanged on purpose: save-landing guidance, the two Understand buttons,
login/Home information density, technical wording in the source card, step
indicator naming, and the two different task editors. None of them blocks a task
or loses work.

### Editing the framework: dragging, the calendar and Condition

The "Main steps" block of the Framework step is now a set of cards rather than a
fixed list of inputs.

- **Order.** Each card has a grip next to its number. Dragging a grip onto another
  card moves it there: the dragged card fades, the drop target gets an accent
  outline, and a live line reads `Moving step 4 to position 1`. Number badges
  renumber immediately, and the generated plan follows the new order (time slots
  and dates are assigned by position). `↑` / `↓` on a focused grip do the same
  move for keyboard users. `After step #` values are remapped **by identity**,
  so a step still waits for the same other step after the drag; display order and
  execution order are independent, and a manual edit that would create a
  dependency loop is rejected with an inline error.
- **Due date.** The `YYYY-MM-DD` text box is replaced by a button that opens a
  month grid (previous/next month, today highlighted, past dates disabled,
  `Today` / `Clear`). Only real ISO dates can be produced, the chosen date is
  shown on the button and becomes that task's date when the framework is
  confirmed. `Escape` closes the calendar without closing the dialog. The field
  still means "this step's own due date"; the calendar is portalled outside the
  scrolling dialog so it is never clipped.
- **Condition.** A free-text note attached to one step, written as "if … then …":
  a gate, a branch or an exception found in the message (e.g. "if the test report
  shows a blocking issue, notify the developer the same day and reserve one extra
  day"). It exists because a plan is not always a straight line; conditions record
  what the message says should happen *otherwise*. It is **not executable logic**:
  the app does not evaluate it, and it has no effect on step order, dependencies
  or due dates. It is copied verbatim into the generated task's details as
  `Condition: …` so the caveat travels with the task. Leave it empty when the
  step is unconditional; otherwise write the trigger and the action it causes.

---

## 4. How it is built

React 19 + TypeScript + Vite, one Zustand store. No UI kit — the four pages are plain
components, and the dependency map is hand-laid SVG. Storage and model transport are
two implementations behind one interface: cloud mode (Postgres + RLS + hosted LLM via
`@tencent-ai/workbuddy-cloud-sdk`) or local demo mode (`localStorage` + optional
same-origin model proxy in the Vite dev/preview server only).

```
src/
  domain/types.ts          the model: Project, Task, User, the four user groups
  lib/sourceAnalyser.ts    deadline parsing + calendar-safe date helpers
  lib/planner.ts           template match, plan generation, feasibility, reuse, stats
  lib/similarity.ts        which past projects are worth offering, and why
  lib/emailAnalysis.ts     denoising + framework shaping + owner-name resolution
  lib/modelClient.ts       both transports + the model-catalog scoring rule
  lib/briefComposer.ts     brief paragraphs, Word-HTML document, file names (pure)
  lib/cloudConfig.ts       cloud-mode detection, database shape for the SDK
  lib/cloudSync.ts         project/request/favourite/user reads and writes
  lib/llmAdapter.ts        the seam where a model replaces rule-based extraction
  lib/accounts.ts          built-in demo accounts for the simulated sign-in
  lib/access.ts            who is organizer/executor/member, and what they may change
  lib/requests.ts          diffing a proposed edit; spotting a stale approval
  lib/displayName.ts       placeholder-name detection for cloud profiles
  lib/taskRecommendations.ts  similar past tasks to start a new one from
  lib/spring.ts            the spring integrator behind the motion effects
  lib/seed.ts              demo data taken from the paper prototype
  state/projectStore.ts    one store: navigation, the five-step flow, brief, persistence
  components/              primitives, login, task sheet, creation flow, brief panel
  views/                   Home, Personal, Team, History
  i18n/                    the English and Chinese label tables
docs/
  manual/                  user manual (md + docx)
  planning/                evaluation plan, usability-test plan, surveys, feature plans
  course/                  CW2/IP reports, demo scripts, audits
qa/
  logic.test.mjs           108 pure-logic assertions over the real .ts sources
  check-*.js + cdp.mjs     12 browser check groups over the Chrome DevTools Protocol
  run-ui-checks.mjs        starts the server if needed; fails on any problem
.env.example               local model endpoint and key configuration (copy to .env.local)
```

### Three decisions worth knowing

**Generation has a rule-based core with an optional model on top.** `generatePlan`
still scores keywords against a small template library and packs time slots; the
email entry adds denoising, an always-on template signal, and — when configured —
a GLM-4-Flash call. Every layer degrades gracefully to the one below it, so a
missing or failing model never blocks saving a plan.

**Dates are validated against the calendar, not the numeric range.** `new Date(2026, 1,
31)` does not fail; it rolls over to 3 March. So "31 February" would become a
wrong-but-plausible deadline that propagates into every time slot. Every candidate is
round-tripped through `isRealDate`, and impossible ones are reported to the user.

**The dependency cycle guard is prevention, not an error message.** An option that would
make two tasks wait for each other is disabled and explains itself on hover, because a
checkbox that springs back after a click reads as a bug rather than as protection. The
store keeps an equivalent guard as a second line of defence.

---

### Interaction motion

Six effects are implemented in `lib/spring.ts` and `components/motion.tsx`. The
spring sampler integrates `-k(x - target) - cv` at 120 Hz, so the numbers below
are the literal physics parameters rather than tuned CSS easing:

| Effect | Parameters | Where it appears |
| --- | --- | --- |
| Press bounce | scale 0.94, softened shadow, back with k=260 c=12 | every `.btn` |
| Elastic switch | thumb stretches to 1.35×, returns with k=200 c=14; track → theme green in 280 ms | top-bar language switch |
| Coordinate ripple | radius 2.4× button width, opacity 0.28 → 0 in 450 ms | every button click |
| Like feedback | heart 1.3× then k=300 c=10, eight particles, rolling +1 counter | bottom of the project plan card |
| Checkbox | box springs from 0.8, tick drawn in 300 ms, label struck through and dimmed | dependency checkboxes |
| Magnetic pull | 120 px radius, 0.35 strength, k=150 c=15 on leave | `Create a new task` |

`prefers-reduced-motion` disables the new animations and transitions.

### Code baseline

Most explanatory comments were removed and the remainder (137 lines across
`src/` and `vite.config.ts`) are English only. Repeated transient-state resets
are centralised in `CLEAR_FLOW`, and render-time constants are hoisted to module
scope. No structure or behaviour was changed by that pass; today the same gates —
`pnpm build`, 108 logic assertions and all twelve browser check groups — pass.

## 5. Verification

Two layers, both runnable offline.

```bash
pnpm test        # 108 pure-logic assertions
pnpm check:ui    # 12 browser check groups against the built app
pnpm check       # both
```

**`qa/logic.test.mjs`** imports the real `.ts` sources through Node's type stripping, so
the tests cannot drift from the shipped logic. It covers deadline extraction (English and
Chinese, including impossible dates), the working-day packer, dependency analysis and its
transitive cascade, cycle refusal, project statistics, the risks list, the analysis panel,
the feasibility estimate, re-dating a reused plan, owner-name resolution, the model
catalog scoring rule, and the brief composer (paragraphs per tone, HTML escaping,
file-name sanitising).
`qa/ts-resolve.mjs` is the small resolve hook that lets plain Node follow the extensionless
imports the bundler resolves for us.

The similarity threshold is **calibrated, not asserted**: the tests check the separation
rather than the number — the internship brief finds the internship project, and a
deliberately unrelated brief finds nothing. A first calibration scored an unrelated brief
at 0.475 against "Lab Safety Induction" because one shared word ("book") plus a flat
structure bonus cleared the bar; the score now requires two shared content words and
treats structure as a tiebreaker only.

**`qa/check-*.js` + `qa/cdp.mjs`** drive the real app over the Chrome DevTools Protocol
and assert on rendered state. They check that a generated plan becomes a project with the
same number of steps, that the analysis figures agree with the list beside them, that the
overview numbers match a recount from storage, that a reused plan leaves its source
untouched, that a disabled dependency option cannot be ticked, and that the language
switch translates the page without changing stored values.

The app has to be reachable first; `pnpm check:ui` starts a dev server itself if port 5199
is free.

---

## 6. What the prototype does not do

These are the same limits the report lists, kept here so the code does not overclaim:

- **Local demo mode has no server.** Its "team" is one browser tab and its access rules
  live in the client — do not read that as security. Cloud mode is the opposite case:
  accounts, project visibility, the `set_task_status` rule and creator-only deletes are
  enforced by Postgres row-level policies, which is why the local and deployed
  behaviours can differ when a rule is misread.
- **Prototype-grade model integration.** One 30-second timeout and one graceful degrade:
  no retries, no usage accounting, no server-side rate limiting of the analysis endpoint
  beyond what the platform itself applies (cloud calls spend the owner's credits at the
  selected model's multiplier; local calls spend whatever the key in `.env.local` is
  worth). The local proxy exists only in the Vite dev/preview server, so a purely static
  deploy falls back to the offline reader.
- **No real archive.** In demo mode, History is seeded data, not a search over past work;
  in cloud mode it is only as full as the accounts that have been used.
- **Seeded, but live, demo data.** Eight projects and 42 tasks, stored as offsets from
  today and expanded at load, so the timeline is populated on any date. The *content* is
  invented; the *dates* are real.
- **No accessibility audit.** Dialogs handle Escape and move focus, workload bars and
  status controls carry aria values, but no screen-reader testing has been done.

---

## 7. Dependencies

MIT or Apache-2.0 only: React, Zustand, Vite, TypeScript, and the WorkBuddy cloud SDK.
No component, chart or graph library — the dependency map is hand-laid SVG, which keeps
the bundle at about 300 kB and the layout under direct control.
