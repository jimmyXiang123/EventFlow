# EventFlow: From Fragmented Requirements to Editable Plans

**CSI405 Interactive Systems — Individual Project**
Student ID: 2686164 · Name: Jiale Xiang · 1st Semester 2026/2027

---

## Acknowledgements

The coursework specification permits substantive use of AI in the design and brainstorming phases, and permits the system itself to be built on AI algorithms.

*Tool name, version and access date:* `<complete — e.g. "DeepSeek-V4, accessed 12 October 2026">`.
*Role:* used to brainstorm the four user groups and their entry points, to review interface labels for ambiguity, and to plan the module structure of the implementation. The interface text, and every plan the system generates, come from code written for this project and run on the user's own device; the pipeline is described in Section 4.5.

*`<The specification requires the tool name, version, access date and a detailed description of its role. Complete this truthfully and in your own words.>`*

---

## 1. Introduction

### 1.1 The problem

People rarely fail to plan because they lack goals. They fail because a goal arrives without the steps that make it achievable. A coursework brief states a deadline and a deliverable; an email asks for a report "by Friday". In each case the recipient holds an objective and a date, but not a sequence of actions. The gap between "what is required" and "what I will do on Tuesday at nine o'clock" is where plans are lost.

The gap widens for anyone carrying several unrelated commitments. A student writing a final-year report is also assembling a job application, preparing a group presentation and reading for a dissertation. Each commitment has its own source document, deadline and vocabulary. The information exists, but it is fragmented across formats that do not talk to one another, and the person holds the whole picture in their head.

### 1.2 Motivation and prior work

The group project preceding this one investigated how four kinds of user experience that fragmentation, and proposed an interactive system to address it. The four groups, identified from interviews, are used consistently throughout this report:

- **Individual Task Executor** — needs to know what to do today across everything they are committed to.
- **Individual Workflow Optimizer** — wants to avoid rebuilding a plan they have already built once.
- **Collaborative Member** — needs to know what they personally own, and what is holding them up.
- **Collaborative Coordinator** — needs to know whether the project will finish on time, and where the risks are.

These map onto four requirements, referred to throughout as **R1–R4**:

| | Requirement | Addressed to |
|---|---|---|
| **R1** | Turn a stated requirement into an editable plan of dated, time-slotted steps | Task Executor |
| **R2** | Reuse a plan from previous work instead of starting from blank | Workflow Optimizer |
| **R3** | Show team tasks, who owns what, and what depends on what | Collaborative Member |
| **R4** | Summarise progress and surface risks for the whole project | Coordinator |

The group project produced the low-fidelity paper prototype and the walk-through study described in Section 3. This individual project takes that design forward: it revises the design against established principles, implements it as a working system, and evaluates it.

### 1.3 The system

**EventFlow** converts a pasted requirement — a real email, brief or chat message — into an editable plan. The text is first cleaned of headers, quotations, signatures and rich-text markup; the built-in template library is always consulted; and an optional language model then drafts an **editable task framework**: a task goal, the main steps, expected results and the questions the message left open. The user reviews and edits that framework before any task exists. Only after confirmation are dated, time-slotted tasks generated, each still editable, with a sentence stating whether the plan fits the time available. Saving is the last decision, not the first — and a saved plan can leave the tool directly: the flow composes a shareable Word briefing from the tasks (Section 4.4). The project runs in two forms, a strictly local prototype and a hosted deployment whose access rules are enforced by the server (Section 4.1).

Four pages sit behind a persistent navigation column. **Home** shows one day as a time-slotted list drawing tasks from every project, because a day does not respect project boundaries. **Personal** holds the project cards and, for a chosen project, the plan beside an analysis panel. **Team** shows either a summary of a shared project or its dependency map. **History** is the archive from which earlier plans can be reused.

### 1.4 Representative users and tasks

Four representative users keep the requirements tied to a person doing a task. They are personas used throughout design and implementation, not evaluation participants.

| Persona | Their question | Where they start | What they read |
|---|---|---|---|
| **Jiawen** — Coordinator | Will this finish by the 24th, and what will go wrong? | Team → Overview | Five computed counts, a progress bar, a per-task status list, and a risk panel naming the blocked task and the number of tasks it holds up |
| **Xinyu** — Collaborative Member | What is mine, and can I start it? | Team → Tasks | His own tasks in one list, and which of them are waiting on an unfinished predecessor |
| **Nayun** — Task Executor | What am I doing today? | Home | A single day assembled from four different projects, ordered by start time |
| **Jiale** — Workflow Optimizer | Have I done something like this already? | Create-task dialog | The closest matching plan from his own archive, offered before he types anything else |

### 1.5 What this report covers

Section 2 sets out the design principles applied and where each is visible. Section 3 describes the paper prototype, the walk-through study and what it changed; that work belongs to the preceding group project and is reported here because this project builds on it. Section 4.0 states explicitly what the individual project revised, so the system description can be read as a set of decisions rather than as a first design. Section 4 then describes the implemented system, Section 5 presents the usability study, and Section 6 concludes.

---

## 2. Design

### 2.1 Visibility of system status

Nielsen's first heuristic was chosen as the primary principle because all four requirements are ultimately questions about status: where the project stands, whether a task can start, what is happening today. The design applies it by **computing** status rather than storing it. Every figure on the Team overview, the analysis panel and the sidebar is derived from the task list at render time, so no hand-maintained number exists that could drift out of agreement with the tasks beneath it. The paper prototype had hand-written figures in these boxes; deriving them was a deliberate revision.

### 2.2 Error prevention over error messages

Nielsen distinguishes preventing problems from reporting them well, and prioritises prevention. Four decisions follow from it.

**Dependency cycles.** A plan in which two tasks wait for each other can never start. Rather than permitting the state and reporting it afterwards, both editors disable any option that would close a loop and explain why. A checkbox that springs back after a click reads as a malfunction; an option that is visibly unavailable and explained reads as protection.

**Impossible dates.** JavaScript's `Date` constructor does not reject the 31st of February; it silently rolls the value into March, so a brief containing that date would produce a plan built on a wrong-but-plausible deadline that propagates into every time slot without surfacing. Candidate dates are validated against the real calendar, and rejected ones are reported rather than used.

**Time slots that run backwards.** This began as an error message and was changed. The task sheet accepted an end before the start and refused it on Save with a toast — a report, not a prevention — and the creation flow had no Save step to report at, so the guard was absent there entirely. The consequence was worse than a confusing row: feasibility sums each step's duration, so a backwards slot contributes a *negative* duration and makes an overloaded plan look as though it needs less time than it does. Both editors now offer only times that produce a valid slot, with the store-level check kept as a second line of defence. That the fix was needed came from testing the interface, not from reading it.

**Failed storage.** A browser can refuse to write to local storage. Silently losing a user's edits is the worst available outcome, so a refused write raises a persistent banner naming the likely causes. It is a banner rather than a toast because the condition lasts as long as the session.

**Four further instances** were added after an end-to-end walk-through of the implemented system. **A framework cannot be confirmed unread.** The fourth section of the framework sits below the fold, so four numbered anchors jump to the sections, an Intersection Observer records which have been seen, and the confirmation button stays disabled until all four have been reviewed. **Validation points at the field.** Clearing the task goal no longer produces only a banner at the top of a long page: the field is marked, scrolled into view and focused, and typing clears the error. **Restarting asks twice.** *Start over* discards the framework and every edited step, so a first click now states what will be lost and hides *Continue*; cancelling restores the plan untouched. **A refused input is explained.** A disabled button is accompanied by a visible, announced explanation rather than a faint line of grey text. Each is prevention rather than reporting: the state in which the mistake could occur is not reachable.

Two further gates were added as the system grew. **Deleting a project asks twice, and only its creator is asked at all.** Removal takes a project and its tasks with no undo; the control first restates what will be lost, and rather than showing the button and refusing the click, the row renders it only for the creator — with the same check repeated in the store and, in the hosted deployment, by the database itself (Section 4.7). **An export cannot outrun its data.** The briefing step merges its edited fields into the plan, saves, and only then offers the file: if the save is refused, the flow stays open with the storage banner and no document is downloaded. In each case the mistake is unreachable rather than merely reported.

### 2.3 The remaining principles

| Principle | Why it was chosen | Where it is applied |
|---|---|---|
| **Recognition rather than recall** | The Optimizer's difficulty is not building a plan; it is remembering that one already exists | The History table and its picker, and — more directly — the suggestion the system makes *from the pasted text* when a past project resembles it, so the user need not think of looking |
| **Match with the real world** | Users reason about days and hours, not abstract timelines | Home is ordered by time of day; slots follow a working day with a lunch break |
| **Consistency and standards** | A Coordinator who cannot tell whether two numbers mean the same thing can use neither | The same progress bar represents progress in the sidebar, on History and on the Team overview |
| **Aesthetic and minimalist design** | The group prototype was too sparse; the walk-through showed the emptiness read as unfinished | A header plus two or three blocks per page, the rest filled with computed information: what is due next, who carries the work, what is waiting |

### 2.4 An explicit principle: the system must be explainable

One principle is not from the standard lists. Because EventFlow's core action is *inferring* a framework from text, the user must be able to see why it proposed what it did. The interface names the reader that produced the framework — the offline reader, the model, or a labelled fallback — shows the template that was matched, reports the four stages of analysis with a live elapsed counter, and keeps the confirmed framework (goal, outcomes and open questions) in each task's stored requirement so the reasoning can be inspected after saving. A model reply in the wrong language raises an explicit warning rather than being silently shipped.

This also settles which parts of the pipeline are allowed to be opaque. A suggestion the user cannot interrogate is one they cannot sensibly accept or reject, so the similarity score is a transparent weighted sum of three named signals rather than an opaque embedding distance, even though the latter would be easier to write and would generalise better.

---

## 3. Prototypes and walk-through study

### 3.1 The prototype

The design was first realised as a paper prototype: seven hand-drawn screens, with the navigation drawn once and reused across all seven, and task cards written on separate pieces of paper so they could be physically moved between slots.

Physicalisation was chosen deliberately. The questions at this stage were about sequence and structure — whether a user understands the order of steps, whether a dependency is legible, whether a card belongs in this slot or that one — and a paper card can be picked up, argued over and moved by two people at once in a way a screen cannot. Drawing seven screens cost an afternoon; building them would have cost a week, and the walk-through showed several were wrong.

| Screen | Built to answer |
|---|---|
| Day timeline | What am I doing today, across everything? |
| Project list | Which projects do I have, and how far along are they? |
| Plan + analysis | What are the steps, and does the schedule hold? |
| Requirement → plan overlay | What did the system understand from what I pasted? |
| History table | What have I done before that resembles this? |
| Task editing sheet | What exactly is this step, and what does it wait for? |
| Team overview + map | Is the project on track, and what is blocking what? |

### 3.2 How the walk-through was conducted

The walk-through ran in three passes, each asking a different question.

**Pass 1 — group walk-through (four members).** One member acted as the user while the others observed and took notes. The participant performed a single sequence: move a task card from one day's slot to another, then read the dependency arrows and say what would now be delayed.

**Pass 2 — playback of the recording.** The session was filmed, then played back to viewers who had not taken part, who were asked to follow the sequence without commentary and to say afterwards which screen they had been on at each point.

**Pass 3 — design review against the four groups.** Each requirement R1–R4 was checked by asking, for each group, "where does this person start, and is that entry point visible from the first screen?"

### 3.3 What the prototype revealed, and what changed

**Dependencies were drawn on the base sheet.** In pass 1 the card move was understood easily, but once two cards had moved the arrows no longer described the state on the table: they had been drawn before the move and could not move with it. A dependency is a *relationship between tasks*, not a mark on a page. The implemented system computes the arrows from the task data each time the map is drawn, so the arrows cannot disagree with the cards.

**The full-page overlay lost the viewer's place.** In pass 2, viewers could follow the sequence but could not say which page they were on once an overlay covered the screen: the navigation column and page title were both hidden at the moment the user most needed to know where they were. Overlays were made smaller and offset so both remain visible.

**Reuse was buried for the group that needed it.** In pass 3, three groups had an obvious entry point from the first screen. The Workflow Optimizer did not, because reuse had been placed inside the create-task flow, after the user had begun typing — precisely the moment at which a Workflow Optimizer has already lost. The first fix was to move it beside Generate so it was at least visible before typing. The implemented system goes further and makes it the *output* of reading the requirement: the user is shown a matching past project, with reasons, without having decided in advance that they wanted one.

**Labels were read as the wrong kind of word.** The settings entry was read as a verb rather than a destination, and the initials on task cards were not read as owners at all. The entry became a plural noun naming a place, and ownership is carried by a consistent avatar treatment rather than two letters in a corner.

**There was no way back.** No viewer in pass 1 found a way to return from a project to the list. The project name itself became the control that returns, so the way back is the thing the user is already looking at.

### 3.4 Why physicalisation mattered here

The dependency failure in pass 1 was *caused* by the prototype being physical: the arrows were drawn on a sheet that stayed still while the cards moved. A digital prototype would have redrawn them automatically and the flaw would have stayed hidden. The paper prototype failed in a way that taught us something precisely because it could not fix itself, and it made discarding a decision cheap — moving reuse out of the create-task flow was decided and re-tested within one session. Placing it well then took two further revisions in code.

### 3.5 A second walk-through, against the implemented system

A structured walk-through of the deployed build was run on 2 December 2026 (desktop, 1920 px, first-contact reviewer) along a scripted route — sign in, home, personal, a complete five-step creation from a dated requirement, team overview, briefing, history, language switch — and recorded as a trial report held at `docs/course/eventflow-trial-report-2026-12-02.pdf`. It is reported here in the same spirit as the paper passes: what it confirmed, what it found, what was changed the same day, and what was deliberately not claimed.

**What it confirmed.** Six behaviours held up under a fresh user: the five creation steps each announce what happens next; the framework arrived in about fifteen seconds with goal, steps, outcomes and open questions that matched the pasted text; the member read-only state explained itself and named the Request-a-change route; the cycle guard and the empty-title save were both actually refused; status changes saved instantly and recomputed the visible numbers; and the Word briefing downloaded and opened. The claim of Section 4 that the core engine is sound is therefore an observed one, not just an asserted one.

**What it found, and what was fixed on the spot.** The walk-through's most serious confirmed class of finding was self-contradiction between panels that compute the same fact twice. Three separate causes produced five reported instances. (1) The overview's *at risk* count tallied a status label while the Risks list computed lateness from dates, so a project displayed "0 at risk" beside a list naming three late tasks; the count is now derived from the same predicate the list uses — unfinished, past its date, blocked excluded because the card counts it separately — and a logic test asserts that the count and the list agree. (2) The Coming-up and Next-deadlines windows filtered to `date ≥ today`, which silently dropped overdue work: the home page could say "Nothing in the next few days" while Needs Attention listed five late tasks two columns away. Both windows now include overdue tasks and label them by days late. (3) Roughly thirty interface toasts were hard-coded in English, and the walk-through reproduced the leak on the Chinese interface (`Task saved.`, `Deleted …`); every store-side toast now passes through the same translation table as the rest of the interface, and the sidebar's task-count label takes the singular form (`1 task`). Each fix was re-checked against the deployed build: on a project with three late tasks, the count, the list and both deadline panels now all say three.

**What was checked and not repeated.** The report's account was audited against the code before any of it entered this document, and three cited observations could not be reproduced: two of the five reported count mismatches (a history footer of 2 + 7 against 8 rows, and a sidebar arithmetic of 3 → 4 → 1) cannot be produced by the current computation — both counters partition the same list and cannot disagree — and one quoted interface string ("Showing 1 to 8 of 8 entries") exists nowhere in the bundle. Those observations may belong to an earlier build; they are recorded here as unreproduced rather than recycled as findings. A walk-through of a digital tool has its own failure mode, and citing a number the code cannot generate is one of them.

**What it challenged, and what remains open.** One finding disputes a design decision rather than a defect: the walk-through asks for a visible *New project* entry, and Section 4.6 answers that a project is what a plan becomes. The answer stands — an empty, untitled, task-less project is what the earlier build produced and what the user then had to repair — but the walk-through's discoverability cost is real, and the tension is carried to Section 6.2 rather than argued away. Three further findings became the first items of the improvement list: the share link is platform-level and the application never acknowledges it, so a "collaboration" invitation arrives silently (the same audit shows no invite, member-list or join surface exists in the product at all); there is no first-run orientation of any kind; and generation packs every step from today rather than anchoring to the deadline the user supplied — a stated 10 December produced a plan entirely dated the day of creation. Scheduling received its own paragraph in Section 6.2 for this reason.

**How this pass is being reused.** The walk-through fixes one rule the study in Section 5 must follow: the same route, the same requirement text and the same two comparison screens will be run again after the P0 fixes, and any pair of panels that reports the same fact must report the same number. Where a finding cannot be reproduced, that is recorded instead of being softened.

---

## 4. System

### 4.0 What changed from the group project

The group project supplied the paper prototype, the walk-through study, the four requirements R1–R4 and a first implementation of the requirement-to-plan pipeline. This individual project keeps the four-page structure and the requirements, and revises the parts that the walk-through and later testing showed to be weak. Table 4.1 is the explicit account of those revisions; each is discussed in the section named in the last column.

| Group project | Individual project | Why it changed | Section |
| --- | --- | --- | --- |
| Rule-based extraction and retrieval over the archive; no third-party model | Denoising, template matching and reading as three separate layers, plus an optional understanding layer (a configured endpoint locally, the platform's hosted model in the deployed form — selected by cost and family from the live model list rather than hard-coded) returning a strict JSON framework, with automatic fallback | Sentence splitting cannot infer a goal or a deliverable; a model must be optional, inspectable and replaceable rather than a dependency | 4.5 |
| Step 2 *Review* reported the extracted deadline and matched template | Step 2 is an editable *Framework* (goal, main steps, expected outcomes, open questions) with a four-section review gate; the legacy Review route is still reachable | Execution must not begin before the user has confirmed what the system understood | 4.3 |
| A model reply could be written in the wrong language | The detected language is passed to the model as a hard constraint, and a mismatch raises a warning | A framework the user cannot read cannot be reviewed | 4.5 |
| Waiting showed only a changed button label | Four real progress stages, an elapsed counter, the matched template and an explicit degradation note | A slow model must not look like a frozen screen | 4.3, 4.4 |
| Status changed inside a four-section task sheet (four or more actions) | A status control on each plan row: one action, with a toast, a completion count and recomputed progress | The most frequent action was hidden behind the least frequent one | 4.4 |
| No confirmation on *Start over*; errors reported at the top of the page | Second-tap confirmation, field-level marking and focus, and a visible input gate | Preventing an irreversible loss is worth more than reporting it afterwards | 2.2, 4.4 |
| Static controls | Six interaction effects driven by reproducible damped-spring parameters | State changes should be visible rather than inferred | 4.4 |
| Strictly local browser application; no text left the machine | An optional same-origin model proxy in the development and preview servers; the offline path remains the default | The group project's boundary was a starting point, not a constraint on the individual project | 4.1, 4.7 |
| *(new in this project)* Client-only state; visibility and rights simulated in the browser | A second, hosted form on a backend-as-a-service: real accounts, projects in a database with row-level security, and a server-side rule for task-status writes and creator-only deletes — one codebase, selected by where it runs | A planned team's access rules are only as trustworthy as their enforcement point; the deployed form makes "who may change this" a server fact rather than a client claim | 4.1, 4.7 |
| *(new in this project)* A saved plan ended at the application | A fifth, optional step that composes a **shareable Word briefing** (formal email or natural paragraph) from the plan, and a matching entry over any saved project | The plan's audience includes people who will receive it by email, not only the person who built it | 4.4 |

The revision is not a change of problem. The same four users, the same four requirements and the same four pages remain; what changed is how a pasted requirement becomes something the user can trust and act on.

### 4.1 Overview

The system is a browser application written in TypeScript with React 19 and built with Vite. All application state lives in one store, and the store is written once for two deployment forms, selected at load:

**Local prototype form.** State persists to the browser's local storage; there is no application server and no authentication service. Collaboration is simulated by switching the signed-in account within one browser, and the four built-in accounts are separated by client-side access rules. This is the form the walk-through and the development-time checks run against, and the form in which "team" means one browser.

**Hosted form.** The same build, served from a deployment that adds a backend-as-a-service: real registration and sign-in, projects stored in a database whose **row-level security policies** restate the same rules the store enforces — a team project is readable by everyone who may see it, a personal project only by its creator and its assignees, a project may be deleted only by the row's owner — plus a server-side function that lets the organiser *or the assignee* of one task change that task's status without granting either of them write access to the whole row. A refused delete therefore cannot happen quietly: the client refreshes from the server after every cloud write, so state the backend rejected reappears rather than lying locally. Because every mutation passes through the store's single commit function in both forms, the two deployments cannot disagree about what a rule means.

A second, optional component exists only in the Vite development and preview servers: a same-origin proxy at `/api/analyse-email`. When a key is configured in `.env.local`, the proxy injects it on the Node side and forwards an OpenAI-compatible `chat/completions` request to a third-party model endpoint. The key never reaches the browser bundle, and the proxy overwrites the `model` field so a page cannot request a billable model by editing its own request. In the hosted form there is no key at all: the platform exposes its own model list, and the client scores it — free first, then the family the prompts were tuned against, then non-reasoning variants for latency — and names the model it chose on the framework card. With no key, a static deployment, a timeout, a rate limit or a reply that is not JSON, the application takes its offline path and the interface names the reader that produced the result. Three states are therefore visible to the user: offline reading, model-assisted reading, and a labelled fallback.

This architecture is a deliberate revision of the group project's strictly local design rather than a contradiction of it: the coursework asks the individual project to develop the earlier design, and the optional model layer and the hosted form are two of the developments. Both model gateways remain prototype-grade — no retries, no usage accounting, no rate limiting beyond what the platform applies — and a purely static deployment falls back to offline reading.

### 4.2 Interface structure

Four pages sit behind a navigation column that never changes — the structure the paper prototype used, which survived the walk-through unchanged. **Home** is one day as a time-slotted list drawing from every project. **Personal** is the project cards, then a chosen project's plan with its analysis panel. **Team** is a shared project as either an overview or a dependency map. **History** is the archive of past projects.

The navigation column also carries today's date and task count, the project list with per-project progress, and the signed-in person. This was a deliberate revision: in the group prototype the column was a menu with most of its height empty, and the walk-through showed that the emptiness read as incompleteness. It now answers "what is today" and "what do I have" from any page. The column and the top bar also carry the language switch, so the interface can be reviewed in English and Chinese without changing stored values.

### 4.3 The core interaction

Creation runs in four steps plus one optional, and the order is the design decision. An earlier build asked for the *destination* before the user had seen anything, offered reuse as a button competing with Generate, and reported the deadline only after the plan existed — so the two decisions that need information were asked for before it arrived, and the one piece of feedback that would change the user's mind arrived after they had committed to it. The four-step structure survived; what changed is the content of step 2, and step 5 was added later without disturbing the order — it is reached from a second button on Save, so a session that does not need a briefing never sees it.

| Step | What the user does | What the system does |
| --- | --- | --- |
| **1 Describe** | Pastes a real email, brief or message, or selects a worked example | Collects the text and nothing else. No destination, no route. A pasted greeting is refused with a visible explanation. |
| **2 Framework** (or **Review** on the legacy route) | Reads and edits an editable framework: a task goal, the main steps, expected results and open questions | Names the reader that produced it, shows the matched template, and reports the four analysis stages. All four sections must be reviewed before confirmation is enabled. |
| **3 Plan** | Edits the generated steps, or returns to the framework without losing edits | Generates dated, time-slotted tasks **from the edited framework**; gives the feasibility judgement; keeps the confirmed framework with each task. |
| **4 Save** | Names the project and chooses where it goes — or takes the optional fifth step | Creates a project with N tasks, or appends N tasks to an existing one. The button states exactly what it will create. |
| **5 Brief** *(optional)* | Adjusts each task's owner and deadline in a preview-then-fields panel, then confirms | Merges those fields into the plan, saves it, and downloads a **Word briefing** — a formal email or a natural paragraph — composed from the same data. |

Two consequences are worth stating plainly. First, **no task exists before step 2 is confirmed**: the framework is understanding made editable, not a list of split sentences. Second, the legacy *Review* route — which reports the extracted deadline and the phrase it came from, the matched process and its keywords, any date in the text that does not exist, and past projects worth starting from with the reason each matched — is still reachable from step 1 and shares the second position in the step indicator. The two routes are alternatives, not consecutive stages.

Because step 2 can involve a network call, the wait is reported rather than hidden. A progress bar marks four stages the reader actually performs: cleaning the pasted text, matching the built-in template library, deterministic offline reading, and model understanding. The completion is real rather than timed: the fill stays at 75% while the model works, accompanied by an elapsed counter, a moving highlight and a note that the model usually takes five to fifteen seconds. If no key is configured, the proxy is absent, the call times out or the reply is not JSON, the run still completes at 100% and the framework is labelled as an offline fallback. A 500 ms minimum display time keeps this feedback visible when the offline path finishes in a few milliseconds.

### 4.4 Interaction techniques

**The dependency map.** Each task is a card and each dependency an arrow, laid out in columns by dependency depth. Clicking a task traces its whole chain — what it waits for and what it holds up — and dims everything else; double-clicking opens it for editing. The map is plain SVG with a computed layout rather than a graph library, because these projects have five or six nodes and a fixed reading order, and controlling the layout directly keeps the labels legible.

**Two editors, for two different jobs.** The task sheet is a modal used from the project pages, where the user has opened one task and wants to change it; it holds a working copy and commits on Save, so Cancel really cancels. The creation flow uses inline expansion instead, because there the list *is* the plan — a sheet on top of the dialog would hide the very steps being compared. Both enforce the same constraints.

**Feasibility as a sentence, not a colour.** The plan step compares the hours the steps ask for against those estimated to be available before the deadline, and reports three figures — needed, available, gap — followed by a sentence stating which of three states applies and *why*. It carries its own caveat: six hours a day assumed, weekends and other commitments ignored. It is an estimate that catches a plan which obviously does not fit, and is presented as nothing more.

**Status where the work happens.** Each row of the project plan carries its own status control, so marking a task done is one action rather than opening a four-section sheet, finding the status field and saving. The control is disabled with a reason when the signed-in person is neither the organiser nor the assignee, and a click on it does not open the task sheet. Completion has visible consequences: a toast names the task, the plan header shows *n/total done*, the sidebar percentage recomputes, and both the bottleneck and the ready-to-start list exclude finished tasks. Only status is inline; fields that need thought stay in the editor. The four prevention mechanisms described in Section 2.2 are implemented in the same flow: the four-section review gate, field-level marking and focus, the second tap on *Start over*, and the explained input gate.

**Motion as feedback.** Six interaction effects were added to the controls. A damped spring sampled at 120 Hz from `-k(x - target) - cv` drives the animations rather than a tuned easing curve, so the parameters are reproducible: press bounce (scale 0.94, *k* = 260, *c* = 12), an elastic switch (thumb stretched to 1.35 width, *k* = 200, *c* = 14, track turning theme green over 280 ms), a click-centred ripple expanding to 2.4 times the button width in 450 ms from an initial opacity of 0.28, a like burst (eight particles, *k* = 300, *c* = 10, a rolling counter), checkboxes that spring from 0.8 and draw their tick over 300 ms, and a magnetic primary button following the pointer within 120 px at 0.35 strength (*k* = 150, *c* = 15). All are disabled under `prefers-reduced-motion`. Their purpose is visibility: a press confirms the click was received, a ripple shows where it landed, and a drawn tick makes the state change observable.

**The briefing panel: a read-only preview, two editable fields.** The fifth step (and an equivalent dialog on the Team page, over an already-saved project) composes a shareable briefing from the plan: a left-hand preview of the prose — either a formal email, subject line and greeting included, or one natural paragraph — and a right-hand list giving each task exactly two controls: owner and deadline. The prose is deliberately *not* a text box. Because the only facts a brief needs are who, when and in what order, the preview can be a pure function of the task data: edit a field and the paragraph rewrites itself, and the document that downloads can never disagree with the screen. Making the text freely editable would have meant synchronising two sources of truth — prose and data — for no gain a reviewer could see. The file is a Word-openable document generated in the browser (a Word-HTML container, so no document library was added to a 300 kB bundle), and the wizard path saves before it downloads: a refused write aborts the file rather than shipping a brief the data does not back. The Team-page path is download-only — exporting a briefing is not an edit, and a browser check asserts the stored project is byte-identical afterwards.

**Creator-only deletion, checked three times.** Each row of the History table shows a delete control only when the signed-in person created that project; the button is absent from the DOM otherwise, not hidden. A click opens an inline confirmation naming the task count that will go with it. The same rule is enforced twice more — the store refuses a non-creator's call, and in the hosted form the database's own delete policy is "the row's owner" — because one of the three layers can always be bypassed but all three at once cannot be. Deleting also drops that project's open change requests, so no approval can later be granted against a project that no longer exists.

### 4.5 Generating a plan from a requirement

This is what the group project specified as an "AI analysis" of the pasted text. Three routes are implemented, and two layers run before all of them.

**Denoising and template matching — always.** `cleanedLines` strips HTML tags and entities, zero-width characters and full-width spaces; removes header lines, quoted history, signature blocks, disclaimers, greetings and isolated sign-off names; joins hard-wrapped lines into paragraphs before sentences are split; removes duplicate fragments; and refuses text with too little payload. Without it, a normal Chinese mail produced one task named `-` (the signature divider was read as a list marker) and a normal English mail produced eight fragments including the greeting and the sender's name. The same cleaned text is given to the model and to past-task similarity. `matchTemplate` from the in-repo library then runs on every message: its id and hit keywords travel with the reading, are shown on the framework page, are injected into the model prompt as a prior, and supply fallback steps when neither reader finds anything usable. Enabling the model never switches either layer off.

**Route 1 — retrieval over the user's own archive.** A weighted heuristic compares the pasted text against every saved project. Three signals are combined: how much of the requirement's vocabulary appears in the project, whether both match the same process template, and whether the project has steps worth reusing. The result is offered as a suggestion the user accepts or ignores. It costs nothing, needs no download, and improves as the user saves more — which is the point of R2: the Optimizer's difficulty is not building a plan, it is remembering one already exists.

The threshold is **calibrated against the corpus rather than asserted**, and the calibration changed the design. A first version scored an unrelated brief ("buy a birthday present…") at 0.475 against a lab-safety project, above the 0.45 cut-off, because one shared word plus a flat bonus for having structure cleared the bar. The score now requires two shared content words and treats structure as a tiebreaker only, after which the unrelated brief finds nothing and the genuine matches survive. The tests assert this *separation*, not the number, because the number is a property of this corpus rather than a general accuracy figure.

**Route 2 — offline structural reading.** The guaranteed engine, and the only one needing no archive and no network. It segments the cleaned text into sentences, classifies each into a role (deliverable, deadline, format and scale, audience, administrative constraint), extracts quantities such as word counts and headcounts, lifts step names from verb phrases, detects the language of the mail, and matches against six process templates. The template supplies the order and fills in steps the text did not mention; the text supplies the content. Its result is also the framework the user sees when the model is unavailable: real steps and a real template match, with expected outcomes and open questions left empty on purpose, because a rule-based reader cannot know what the sender omitted and inventing it would defeat the point of asking the user to confirm.

**Route 3 — model understanding (optional).** The cleaned text, the matched template and its hits, the offline steps and the detected language are sent to the model transport: locally, the same-origin proxy, which forwards an OpenAI-compatible request to whatever endpoint `.env.local` names (the tuned default is GLM-4-Flash, Zhipu's free tier); in the hosted form, the platform's own model service, whose model is chosen by scoring the live catalog — free before paid, the GLM family before others (the prompts were tuned against it), non-reasoning variants first for latency — with the chosen model named on the framework card. The prompt asks for a strict JSON framework — goal, a natural-language process description, steps, outcomes and open questions — written in the same language as the mail. Each step carries its owner, due date, predecessor indices and any stated condition, so the output is a dependency chain: parallel work, join points, gating conditions and exception branches are described rather than inferred from a numbered list. It forbids tasks the text does not state or strictly imply, and restricts open questions to items genuinely missing and specific to this task. A code-fenced reply is still parsed. Each field is validated before the framework is assembled; a step that points at itself is repaired to its predecessor, and a reply with neither a goal, a flow nor steps is rejected in favour of the offline one. A deterministic guard also replaces a model deadline that is earlier than the latest future date in the mail, because a small model tends to choose the last internal milestone instead of the final acceptance date; the correction is labelled in the interface. Owner names in a step are resolved against the known users when the framework becomes a plan — case and spacing tolerant — so the division of work the user read in the mail survives into the tasks, and any real calendar date the user typed or picked is kept verbatim, including a deliberate past date. The merged result is shown as editable, never as an executed plan.

**Boundaries of the model layer.** A fully local on-device model was considered and rejected: candidate models are hundreds of megabytes, usability would depend on the user's GPU, and the estimated latency was not measured. More importantly the gateway is prototype-grade — no retries, no usage accounting, no server-side rate limiting — and it exists only in the Vite development and preview servers. A purely static deployment takes the offline path. Shipping a route that cannot be relied on would make the system's behaviour depend on hardware the user cannot see.

### 4.6 Implementation notes

**State and persistence.** One store holds projects, users, the current page and the in-progress plan. Writes go through a single function that records whether the write succeeded, which is what makes the persistent storage banner in Section 2.2 possible. Repeated transient-state resets are centralised in one constant, so closing, cancelling and restarting cannot disagree about what "clean" means.

**Dates.** All demonstration data is stored as an offset in days from the current date and expanded on load, so the system always opens on the real date and its relative counts ("in 4 days", "8 days overdue") are always correct. An earlier version pinned the date for reproducibility; that was removed because it made every displayed interval wrong.

**Reuse keeps the shape, not the dates.** The first version copied a past project's stored dates verbatim, so reusing a plan from three months ago produced one entirely in the past with every step already overdue. Reuse now preserves the steps, their order, durations and dependencies, re-anchors the chain to today, and resets the fields describing *last time* rather than *this time*: completion status and the previous owner. A deadline stated in the new requirement takes precedence, and the source project is only ever read.

**Two faults found by testing rather than by looking.** Neither was visible in a screenshot, and both are recorded because an evaluation would otherwise attribute them to the design. The step list inside the creation dialog was a flex item that shrank to fit its container, so opening one step's editor compressed the list and the remaining steps were clipped out of view instead of scrolling. Separately, a rule making text inputs fill their field also matched radio buttons, because `:not()` carries the specificity of its argument; each radio stretched across the full row, drew its circle in the middle of it, and squeezed its label to the narrowest word. Both are now asserted by the browser checks.

**Verification and code baseline.** 108 pure-logic assertions import the real TypeScript sources through Node's type stripping, so the tests cannot drift from the shipped logic; twelve browser check groups drive the rendered application over the Chrome DevTools Protocol and assert on stored state as well as on the screen. The browser groups cover the whole flow the report claims — a generated plan becomes a project with the same number of steps; a briefing preview follows an owner edit and the saved data carries it; a non-creator's History row contains no delete control at all; a cancelled flow leaves storage byte-identical — and the runner fails if a group reports a problem or contradicts itself. Most explanatory comments were removed from the source and the remainder are English only; render-time constants are held at module scope. No behaviour was changed by that cleanup, and the full suite passes after it.

### 4.7 What the system deliberately does not do

The claim is bounded by the deployment form. In the **local prototype form** there is no application server: "team" means one browser, collaboration is demonstrated by switching the signed-in person, and the access rules live in the client — a prototype boundary, not a security claim. The **hosted form** moves visibility, task-status rights and project deletion into database row-level policies, but it does not add concurrency control: two people editing the same project write whole rows, so the later save wins outright. Enforcing who may act is solved; arbitrating two simultaneous acts is not.

Neither form is a full back end for the model: the gateway has no retries, no usage accounting and no rate limiting beyond what the platform itself applies (hosted calls spend the owner's platform credits at the selected model's multiplier), and the local proxy exists only in the development and preview servers, so a purely static deployment falls back to the offline reader.

There is no real archive: History is seeded data, not the result of months of use. There is no empty-project creation, because a project is what a plan becomes. Accessibility has not been audited with a screen reader, and the dependency map has no non-visual equivalent. These are boundaries of the prototype rather than of the design, and the evaluation in Section 5 must be read against them.

---

## 5. Evaluation

*Section 5 carries the largest share of the marks (17 of 50). The study design below is complete; the results subsections are to be completed from the data actually collected.*

### 5.1 Study goal

The study asks whether the implemented system lets each of the four representative users answer the question their requirement came from, and whether the system's inferences from pasted text are trusted and corrected in practice.

### 5.2 Research questions

- **RQ1.** Can a Task Executor determine what they are doing on a given day, across several projects, without opening any individual project?
- **RQ2.** Can a Workflow Optimizer recognise that a past plan resembles a new requirement, and reuse it, without being told where to look?
- **RQ3.** Can a Collaborative Member identify what they own and whether it can be started?
- **RQ4.** Can a Coordinator judge whether a project is on track and identify what is at risk?
- **RQ5.** When the system drafts an editable framework from pasted text, do users check what it understood, and do they correct it?
- **RQ6.** Do users notice and understand the two error-prevention behaviours — the disabled dependency option and the rejected impossible date?

### 5.3 Method

A **mixed-method within-subjects** design. Each participant completes four task scenarios, one per requirement, in a single session. Quantitative measures are recorded per task; qualitative data comes from concurrent think-aloud and a short semi-structured interview.

A within-subjects design was chosen because the four requirements map to four personas, so the comparison of interest is between requirements rather than between participants. Task order is counterbalanced to control for learning effects.

### 5.4 Participants

*`<Complete: number of participants, age range, whether students, prior exposure to the system, recruitment method, and whether any had used a comparable planning tool. State the ethics position: voluntary participation, consent obtained, and how data was anonymised. A minimum of eight participants is suggested for a study of this size.>`*

### 5.5 Apparatus

The system ran in a desktop browser served by the Vite development server, so the optional model layer was available. Where a key was configured, the interface named the reader that produced each framework; the offline fallback was available whenever the call failed, and was demonstrated separately so that a network failure could not invalidate a session. Interaction was recorded by screen capture and think-aloud audio separately; task times were measured from the recording. The post-task questionnaire and interview schedule were administered on paper. The evaluator sat beside the participant but did not intervene except to keep the participant talking, and answered direct questions about the interface only after the task was completed.

### 5.6 Tasks

Four scenarios, one per requirement, each written as a goal rather than a sequence of instructions, so the route the participant takes is itself data.

| # | Req. | Scenario given to the participant |
|---|---|---|
| T1 | R1 | "You have just received an email about a coursework presentation. Turn it into a plan you could start tomorrow morning." |
| T2 | R2 | "You applied for a similar internship last term. Produce a plan for this one without building it from scratch." |
| T3 | R3 | "You are a member of the presentation team. Find out what you own and whether you can start it today." |
| T4 | R4 | "You are coordinating that team. Decide whether the project will finish on time, and name the biggest risk." |

### 5.7 Measures

**Performance.** Task completion (completed / completed with help / not completed), time on task, and wrong turns, defined as a navigation action that had to be reversed.

**Accuracy.** For T1 and T2, whether the extracted deadline was correct, and whether the participant noticed the extraction statement before generating.

**Perception.** A post-task questionnaire on ease of use, confidence in the result, and felt control over the generated plan. The System Usability Scale is administered once at the end of the session rather than after each task.

**Behaviour.** For RQ5, whether the participant reviewed all four framework sections before confirming, whether they edited at least one part of the framework, and what they changed. For RQ6, whether they attempted the disabled dependency option and what they did when the impossible date was reported.

**Qualitative.** Think-aloud transcripts, coded for the point at which each participant found, or failed to find, their requirement's entry point.

*Instruments.* The two questionnaires used at the end of a session (the participant-facing one, and the design-team counterpart that records expectations before data collection so the two can be compared) are held in the project repository at `docs/planning/dual-survey.md`; the full session protocol, the recruitment screen and the success thresholds sit in `docs/planning/usability-test-plan.md` and `docs/planning/evaluation-plan.md`. The structured walk-through of Section 3.5 (`docs/course/eventflow-trial-report-2026-12-02.pdf`) served as the study's pilot: its confirmed findings shaped the route (self-consistent panels are now checked explicitly) and the instruments (the participant form asks about nothing the pilot had already answered). The section below is the study as those documents define it.

### 5.8 Procedure

1. Welcome, information sheet, consent.
2. A two-minute introduction to the system's purpose only, with no walkthrough of the interface.
3. Think-aloud practice on an unrelated task.
4. Four task scenarios, counterbalanced, each followed by the post-task questionnaire.
5. System Usability Scale.
6. Semi-structured interview: which page they would go to first for each requirement; what they expected the system to do with pasted text; anything they did not trust.
7. Debrief and thanks.

Each session was planned for 45 minutes.

### 5.9 Analysis

Task completion and error counts are reported as frequencies. Time on task is reported as a median with interquartile range, because the sample is small and normality is not assumed. Questionnaire responses are reported as frequencies, and the System Usability Scale as one score per participant with the median reported. Think-aloud transcripts are analysed thematically, with codes derived from the four requirements plus an open category for anything unexpected.

*`<Complete: the analysis actually performed, including any statistical test used and its assumptions. If no inferential test is appropriate at this sample size, say so and report descriptive statistics.>`*

### 5.10 Results

*`<Complete after data collection. Report at minimum: participant demographics in a table; completion and time on task per scenario, with medians and interquartile ranges; wrong turns and where they occurred; whether the framework's goal, steps and outcomes were checked and corrected in T1 and T2; how many participants edited at least one part of the framework, and what they changed; whether anyone tried the disabled dependency option and what they did next; SUS scores; and themes from the think-aloud, each with an anonymised quotation. Report no result that was not observed — if a measure produced nothing useful, say so.>`*

### 5.11 Discussion of the results

*`<Complete after the results. Take the six research questions in turn: what was found, whether it supports the design decision it was meant to test, and — where negative — what should change. Then the two comparisons that matter most: which requirement was hardest to satisfy, and whether RQ5 was answered. State the limitations: sample size and composition; that "team" means one browser, so collaboration was simulated rather than observed; observer effects; and that the archive was seeded, which may have made reuse easier to demonstrate than it would be in practice.>`*

---

## 6. Results and Discussion

### 6.1 What has been done

The group project established that four kinds of user share one underlying problem: a requirement arrives without the steps that would make it achievable. It produced a paper prototype of seven screens and a walk-through study that found five specific faults — dependencies that could not move with the cards, overlays that hid the user's location, reuse buried where the user who needed it would never look, labels read as the wrong kind of word, and no way back to the project list.

This individual project kept the four requirements and the four-page structure, and revised the parts that testing showed to be weak; Table 4.1 in Section 4.0 lists those revisions. It now cleans a real pasted message before anything reads it, keeps template matching active on every path, and adds an optional model layer that drafts an editable framework rather than a list of split sentences. No task is created until the user has reviewed all four parts of that framework and confirmed it. The confirmed framework is retained with the saved tasks, so the reasoning can be inspected afterwards. The wait is reported in four real stages; a missing or failing model degrades to an offline reading that the interface names; and a reply in the wrong language is flagged rather than shipped.

Elsewhere the highest-frequency action was simplified: marking a task done is one control on the plan row, with a toast, a completion count and recomputed progress. Irreversible actions ask twice, validation marks and focuses the offending field, and six spring-driven effects make state changes visible. The button that saves states exactly what it will create. Two capabilities extend the plan beyond the application: a Word briefing composed from the plan's own data (Section 4.4), and a hosted form in which the access rules that the interface displays are enforced by the database rather than claimed by the client (Section 4.1). The principles in Section 2 are visible in the artefact rather than asserted about it: status is computed so it cannot drift, preventable errors are prevented and explained, reuse is offered where recognition happens, and the system states what it inferred and why.

### 6.2 What can be improved

**Collaboration is enforced, not arbitrated.** The local form remains one browser, and the study below is conducted against it, so collaboration in the evaluation is simulated by switching the signed-in person. The hosted form settled the question the group project left open — *who is allowed to do this* — by moving that decision into row-level database policies. It did not settle the next one: two people editing the same project write whole rows, so the later save silently wins the race. The design does not prevent the fix, because every mutation already passes through one commit function, where a version check and a field-level merge would sit; concurrency is now the natural next architectural step rather than persistence, which exists. Implemented fully, the offline path would become a local draft held until the connection returns.

**The archive is seeded rather than earned.** Reuse is demonstrated against projects placed in the archive rather than accumulated over months, so the central claim of the retrieval route — that recommendations improve as the user saves more — could not be tested within this project. It also means the similarity threshold was calibrated on a corpus of eight, which is enough to separate the cases in the tests and not enough to trust the exact value.

**The similarity heuristic is a heuristic.** It compares vocabulary, process and structure, so it will miss a genuinely similar project that happens to be described in different words, and it has no notion of meaning. An embedding-based comparison would generalise better; it was not used because the score has to be explainable to the user who is deciding whether to accept the suggestion.

**Scheduling is naive, and the walk-through names the sharpest case.** Plans are laid out over calendar days in a fixed working window, ignoring public holidays, commitments not in the system, and the possibility that one person has been assigned two tasks at once. A user can be double-booked by their own plan. Most concretely, the packer works forward from today and never anchors on the deadline the user supplied: a requirement stating 10 December produced a plan whose steps all fell on the day of creation. A deadline should pull the schedule backwards from itself; here it only sets the feasibility window. The feasibility estimate inherits all of this: it divides the window by a fixed six-hour day and never looks at what is already in it, which is why it is presented as a check on whether a plan obviously does not fit rather than as a forecast.

**The model layer is prototype-grade.** Neither transport has retries or usage accounting, and neither applies its own rate limiting beyond what the vendor or platform does; the local proxy exists only in the development and preview servers. The current study therefore measures a configuration rather than a deployable service; a production version would need those controls before the model's contribution could be evaluated independently of network conditions.

**Accessibility has not been audited.** Dialogs handle Escape and move focus on open, but the system has not been tested with a screen reader, and the dependency map has no non-visual equivalent.

**The way in is undeveloped ground.** The walk-through of Section 3.5 found the two entry points the engineering never had to face: a share link that the application neither acknowledges nor explains — the link is a platform artifact, and the product has no invite surface, member list or join flow of its own — and a first run with no orientation of any kind, which forces a new user to learn the words *framework* and *brief* by guessing. Both are honest scope statements rather than oversights (accounts and links came from choosing the hosted platform; the guided creation flow is the orientation, but only once the user is inside), yet the collaboration claim of Section 1 does not survive them: if the route from "received a link" to "working on the shared project" is silent, the product is individually usable and collaboratively unproven. A join acknowledgement, an in-project member view and a sixty-second first-run tour are the highest-value work remaining, and they are named as such in the walk-through's own priority list.

**One design tension the walk-through reopened.** The reviewer asked for a visible *New project* button; Section 4.6 declines it because a project without a plan is what an earlier build produced and testers then had to repair. The tension is recorded rather than closed: the current answer protects users from empty artefacts at the price of a discoverable entry point, and only the study in Section 5 can say which side users hit harder.

Four improvements follow from these limitations. First, an explicit time-conflict check that refuses a slot in which the owner is already booked — the gap the feasibility estimate visibly papers over — together with deadline-anchored packing, so a plan for 10 December does not arrive dated today. Second, a keyboard-reachable list view of the dependency map, so the relationships it encodes are available without reading the graph. Third, the concurrency control described above — a version check and a field-level merge on the hosted form — together with a retry and usage policy for both model transports. Fourth, the entry work: an acknowledged join route for shared links, a member list on the project itself, and a short first-run orientation that introduces the vocabulary at the moment each term first appears.

---

## References

*APA style. This list is carried forward from the group project. Verify every entry, and add the sources used for the design principles and the evaluation method, before submission.*

Bellotti, V., Ducheneaut, N., Howard, M., Smith, I., & Grinter, R. E. (2007). Quality versus quantity: E-mail-centric task management and its relation with overload. *Human–Computer Interaction*, 20(1), 89–138.

Buxton, B. (2007). *Sketching user experiences: Getting the design right and the right design*. Morgan Kaufmann.

González, V. M., & Mark, G. (2004). "Constant, constant, multi-tasking craziness": Managing multiple working spheres. In *Proceedings of the SIGCHI Conference on Human Factors in Computing Systems* (pp. 113–120). ACM.

Kaptelinin, V. (2013). Activity theory. In *The encyclopedia of human–computer interaction* (2nd ed.). Interaction Design Foundation.

Nielsen, J. (1994). *Usability engineering*. Morgan Kaufmann.

Norman, D. A. (2013). *The design of everyday things* (Rev. ed.). Basic Books.

Preece, J., Sharp, H., & Rogers, Y. (2015). *Interaction design: Beyond human–computer interaction* (4th ed.). Wiley.

Rettig, M. (1994). Prototyping for tiny fingers. *Communications of the ACM*, 37(4), 21–27.

Snyder, C. (2003). *Paper prototyping: The fast and easy way to design and refine user interfaces*. Morgan Kaufmann.