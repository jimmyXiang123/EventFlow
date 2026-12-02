/* Application state. */

import { create } from 'zustand'
import type {
  Page,
  Project,
  ProjectKind,
  Task,
  TaskStatus,
  TeamTab,
  User,
  ChangeRequest,
} from '../domain/types'
import { TODAY, USERS, seedProjects } from '../lib/seed'
import { canEditTask, canUpdateStatus, projectsFor, projectsWithMyTasks, relationOf } from '../lib/access'
import { diffTask } from '../lib/requests'
import { findAccount } from '../lib/accounts'
import { analyseToFramework, isReadableText, frameworkHasCycle, removeFrameworkStepAt, reorderFrameworkSteps, resolveStepOwner, type AnalysisProgress, type EmailReading, type TaskFramework } from '../lib/emailAnalysis'
import {
  analyseDependencies,
  generatePlan,
  matchTemplate,
  projectStats,
  rebaseFromProject,
  risksAndAdvice,
  taskAnalysis,
  wouldCreateCycle,
  type GeneratedPlan,
  type ProjectStats,
  type Risk,
  type TaskAnalysis,
  type TaskInsight,
} from '../lib/planner'
import { findSimilarProjects, type HistoryMatch } from '../lib/similarity'
import { briefTasksFrom, type BriefTask } from '../lib/briefComposer'
import { addDays, isRealIsoDate, parseDeadline, type RejectedDate } from '../lib/sourceAnalyser'
import type { Lang } from '../i18n/labels'
import { translate } from '../i18n/labels'
import { cloud, CLOUD_MODE } from '../lib/cloudConfig'
import {
  deleteCloudProject,
  ensureProfile,
  insertCloudProject,
  insertCloudRequest,
  loadCloudProjects,
  loadCloudRequests,
  loadCloudUsers,
  setCloudFavourite,
  setCloudTaskStatus,
  setProfileName,
  toUser,
  updateCloudProject,
  updateCloudRequestRow,
} from '../lib/cloudSync'
import { isNameTaken, isPlaceholderName, validateDisplayName } from '../lib/displayName'
import { initialsOf as initialsOfName } from '../lib/cloudSync'

/* Storage key. */
const STORAGE_KEY = 'eventflow.v4'

interface PersistedShape {
  users: User[]
  projects: Project[]
  currentUserId: string
  sessionUserId: string | null
  lang: Lang
  requests: ChangeRequest[]
}

let counter = 0
function uid(prefix: string): string {
  counter += 1
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}`
}

function firstTeamProject(userId: string, projects: Project[]): string | null {
  return (projectsWithMyTasks(userId, projects)[0] ?? projectsFor(userId, projects)[0])?.id ?? null
}

export type PlanTarget =
  | { kind: 'new'; projectKind: ProjectKind }
  | { kind: 'existing'; projectId: string }

/* The four steps of the creation flow. */
export type FlowStep = 'capture' | 'understand' | 'framework' | 'build' | 'confirm' | 'brief'

/*
 * The briefing draft shown after a plan is ready (flow step) or opened from
 * a saved team project (dialog). Only owner and date are editable here; the
 * prose preview is derived. `source` separates the two entry points so the
 * confirm action can merge back into the unsaved plan (A) or write to the
 * project (B) without guessing.
 */
export interface BriefState {
  open: boolean
  source: 'plan' | 'project'
  projectId: string | null
  projectName: string
  tone: 'formal' | 'natural'
  tasks: BriefTask[]
}

export interface RequirementAnalysis {
  templateId: string
  hits: string[]
  deadline: string
  deadlinePhrase: string | null
  deadlineInferred: boolean
  invalidDates: RejectedDate[]
  suggestions: HistoryMatch[]
}

export type PlanSource = 'generated' | 'reused'

export interface AppState extends PersistedShape {
  loginError: string | null

  page: Page
  teamTab: TeamTab
  teamProjectId: string | null
  personalProjectId: string | null
  day: string
  toast: string | null
  /* The verdict beside the toast text: picked where the toast is raised. */
  toastKind: 'success' | 'danger' | 'info'

  creationSource: 'template' | 'ai' | 'history' | null
  emailReading: EmailReading | null
  framework: TaskFramework | null
  frameworkError: string | null
  analysing: boolean
  analysisProgress: AnalysisProgress | null
/* Why the last analysis could not produce a plan; shown inline, never a toast. */
  flowError: string | null
  newTaskOpen: boolean
  flowStep: FlowStep
  requirement: string
/* Cleared whenever the requirement changes, so a stale reading is never reused. */
  reading: RequirementAnalysis | null
  planTarget: PlanTarget
  planName: string
  plan: GeneratedPlan | null
  planSource: PlanSource
  planSourceProjectId: string | null
  brief: BriefState
/* True while a save is in flight, so the button cannot be pressed twice. */
  saving: boolean
  editingTaskId: string | null
  editingDraft: Task | null
  inlineEditId: string | null

  importOpen: boolean
  importQuery: string

  historyQuery: string

  storageFailed: boolean

/* Cloud mode only: the first load has run, and the last sync error if any. */
  booted: boolean
  syncError: string | null

/* Cloud mode only: the account has never chosen a display name, so the app
   asks for one right after sign-in. */
  nameSetupOpen: boolean
  nameSetupSaving: boolean

/* The sidebar rename dialog. Not persisted — it is transient UI. */
  renameOpen: boolean
}

export interface AppActions {
  setPage: (page: Page) => void
  setTeamTab: (tab: TeamTab) => void
  setTeamProject: (projectId: string) => void
  setPersonalProject: (projectId: string | null) => void
  setDay: (day: string) => void
  stepDay: (delta: number) => void

  setLang: (lang: Lang) => void
  login: (username: string, password: string) => boolean
  /* Real accounts, cloud mode only. */
  boot: () => Promise<void>
  sendEmailCode: (email: string) => Promise<{ verificationId: string; isExistingUser: boolean } | string>
  verifyEmailCode: (
    email: string,
    token: string,
    verificationId: string,
    isExistingUser: boolean,
    password?: string,
  ) => Promise<string | null>
  loginWithPassword: (email: string, password: string) => Promise<string | null>
  signInWithWorkBuddy: () => Promise<string | null>
  refresh: () => Promise<void>
  clearSyncError: () => void

  /* Display name actions (cloud mode). */
  checkNameTaken: (name: string, exceptId?: string) => Promise<boolean>
  setDisplayName: (name: string) => Promise<string | null>
  openRename: () => void
  closeRename: () => void
  logout: () => void
  reset: () => void
  clearToast: () => void

  /* Raise a verdict toast from the UI layer (login failures, mostly). */
  raiseToast: (message: string, kind: 'success' | 'danger' | 'info') => void
  dismissStorageWarning: () => void

  openNewTask: () => void
  closeNewTask: () => void
  setRequirement: (text: string) => void
  analyseRequirement: () => void
  backToCapture: () => void
  generatePlan: () => void
  analyseEmailAndPlan: () => Promise<void>
  updateFramework: (patch: Partial<TaskFramework>) => void
  updateFrameworkStep: (index: number, patch: Partial<TaskFramework['steps'][number]>) => void
  addFrameworkStep: () => void
  removeFrameworkStep: (index: number) => void
  reorderFrameworkStep: (from: number, to: number) => void
  updateFrameworkItem: (field: 'outcomes' | 'openQuestions', index: number, value: string) => void
  addFrameworkItem: (field: 'outcomes' | 'openQuestions') => void
  removeFrameworkItem: (field: 'outcomes' | 'openQuestions', index: number) => void
  confirmFramework: () => void
  backToFramework: () => void
  startFromHistoryTask: (taskId: string) => void
  useHistoryPlan: (projectId: string) => void
  goToConfirm: () => void

  /* ---- briefing (step after confirm, or a dialog over a saved project) ---- */
  openBriefFromPlan: () => void
  openBriefForProject: (projectId: string) => void
  closeBrief: () => void
  setBriefTone: (tone: 'formal' | 'natural') => void
  briefEdit: (taskId: string, patch: Partial<Pick<BriefTask, 'ownerId' | 'date'>>) => void
  /* Apply panel edits back into the draft plan, then run the normal save. */
  applyBriefIntoPlan: () => void
  backToBuild: () => void
  setPlanName: (name: string) => void
  setPlanTarget: (target: PlanTarget) => void
  addDraftTask: () => void
  removeDraftTask: (taskId: string) => void
  updatePlanTask: (taskId: string, patch: Partial<Task>) => void
  setInlineEdit: (taskId: string | null) => void
  savePlan: () => void
  startOver: () => void

  openImport: () => void
  closeImport: () => void
  setImportQuery: (q: string) => void
/* Load a past project's structure into the draft, re-dated. */
  importProject: (projectId: string) => void

  openTaskEditor: (taskId: string) => void
  updateDraft: (patch: Partial<Task>) => void
  saveDraft: () => void
  cancelEdit: () => void
  setTaskStatus: (taskId: string, status: TaskStatus) => void

  sendChangeRequest: (draft: Task) => void
  approveRequest: (requestId: string) => void
  rejectRequest: (requestId: string) => void

  toggleFavourite: (projectId: string) => void
  setHistoryQuery: (q: string) => void
  deleteTask: (taskId: string) => void
  /* Creator-only project removal, mirrored by the backend row policy. */
  deleteProject: (projectId: string) => void

  currentUser: () => User
  project: (id: string) => Project | null
  tasksOn: (day: string) => Array<{ task: Task; project: Project }>
  insights: (projectId: string) => Map<string, TaskInsight>
  stats: (projectId: string) => ProjectStats
  risks: (projectId: string) => Risk[]
  analysis: (projectId: string) => TaskAnalysis
  wouldLoop: (projectId: string, taskId: string, dependsOnId: string) => boolean
}

export type Store = AppState & AppActions

function persist(state: PersistedShape): boolean {
  /*
   * In cloud mode the browser record is not the source of truth, so nothing
   * is written locally. This keeps another account's data out of this
   * machine's storage and makes a stale cache impossible after a sign-out.
   */
  if (CLOUD_MODE) return true
  try {
    const shape: PersistedShape = {
      users: state.users,
      projects: state.projects,
      currentUserId: state.currentUserId,
      sessionUserId: state.sessionUserId,
      lang: state.lang,
      requests: state.requests,
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(shape))
    return true
  } catch {
    return false
  }
}

/* Persist and record the outcome, so a refused write is never silent. */
function commit(next: Store): Store {
  const ok = persist(next)
  if (!ok && !next.storageFailed) return { ...next, storageFailed: true }
  return next
}

function load(): PersistedShape | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PersistedShape>
    if (!Array.isArray(parsed.projects) || !Array.isArray(parsed.users)) return null

    const seededCreators = new Map(seedProjects().map((p) => [p.id, p.createdBy]))
    const currentUserId = parsed.currentUserId ?? parsed.users[0]?.id ?? 'u_jiawen'

    return {
      users: parsed.users,
      projects: parsed.projects.map((p) => ({
        ...p,
        createdBy: (p as Partial<Project>).createdBy ?? seededCreators.get(p.id) ?? currentUserId,
      })),
      currentUserId,
// Old saves have no session, and a stale session for an unknown user is treated as signed out rather than silently trusting it.
      sessionUserId:
        typeof parsed.sessionUserId === 'string' && parsed.users.some((u) => u.id === parsed.sessionUserId)
          ? parsed.sessionUserId
          : null,
      lang: parsed.lang === 'zh' ? 'zh' : 'en',
      requests: Array.isArray(parsed.requests) ? parsed.requests : [],
    }
  } catch {
    return null
  }
}

const freshPersisted = (): PersistedShape => ({
  users: USERS,
  projects: seedProjects(),
  currentUserId: 'u_jiawen',
  sessionUserId: null,
  lang: 'en',
  requests: [],
})

function timeKey(task: Task): string {
  return `${task.date} ${task.startTime}`
}

function nameFromRequirement(requirement: string): string {
  const firstClause = requirement.trim().split(/[\n.]/)[0]?.trim() ?? ''
  if (firstClause.length === 0) return 'Untitled plan'
  return firstClause.length > 48 ? `${firstClause.slice(0, 45).trimEnd()}…` : firstClause
}

function readingFromFramework(framework: TaskFramework): EmailReading {
  return {
    steps: framework.steps.map((step) => ({ ...step })),
    deadline: framework.deadline,
    deadlinePhrase: framework.deadlineSource || null,
    language: 'en',
    warnings: framework.warnings,
    analyserId: framework.source,
    analyserLabel: framework.analyserLabel,
    templateId: framework.templateId,
    templateHit: framework.templateHit,
    source: framework.source === 'model' ? 'model' : framework.source === 'template' ? 'template' : 'offline',
    modelFallback: framework.modelFallback,
  }
}

function fallbackDeadline(day: string): string {
  return addDays(day, 14)
}

/*
 * The opening data.
 *
 * Cloud mode starts from an empty, signed-out slate: another person's cached
 * record on this machine must never render before the session is known, and
 * the truth comes from loadCloudState() after the auth check.
 */
const seedData = CLOUD_MODE
  ? {
      users: [/* replaced by the directory once signed in */] as User[],
      projects: [],
      currentUserId: 'u_jiawen',
      sessionUserId: null,
      lang: ((): Lang => {
        try {
          return localStorage.getItem(`${STORAGE_KEY}.lang`) === 'zh' ? 'zh' : 'en'
        } catch {
          return 'en'
        }
      })(),
      requests: [],
    } satisfies PersistedShape
  : load() ?? freshPersisted()

const PAGES: Page[] = ['home', 'personal', 'team', 'history']
function initialPage(): Page {
  try {
    const requested = new URLSearchParams(window.location.search).get('page')
    return PAGES.includes(requested as Page) ? (requested as Page) : 'home'
  } catch {
    return 'home'
  }
}

function initialTeamTab(): TeamTab {
  try {
    return new URLSearchParams(window.location.search).get('tab') === 'tasks' ? 'tasks' : 'overview'
  } catch {
    return 'overview'
  }
}

/** Shared transient-state reset for every path that closes or restarts the flow. */
const CLEAR_FLOW = {
  framework: null,
  frameworkError: null,
  analysing: false,
  analysisProgress: null,
  flowError: null,
} satisfies Partial<Store>

const EMPTY_BRIEF: BriefState = {
  open: false,
  source: 'plan',
  projectId: null,
  projectName: '',
  tone: 'formal',
  tasks: [],
}

export const useStore = create<Store>((set, get) => {
  /*
   * Cloud write-back helpers.
   *
   * The UI mutates local state first (it must stay instant), then the change
   * is pushed to the cloud in the background. A refused or failed write is
   * surfaced through `syncError` — never silent. In local prototype mode all
   * of these are no-ops and the old localStorage path applies.
   */
  const messageOf = (e: unknown): string =>
    e instanceof Error ? e.message : typeof e === 'string' ? e : 'The cloud refused the change.'

  const channel: BroadcastChannel | null = (() => {
    if (!CLOUD_MODE) return null
    try {
      return new BroadcastChannel('eventflow.sync')
    } catch {
      return null
    }
  })()

  const pingOtherWindows = () => {
    try {
      channel?.postMessage('changed')
    } catch {
      /* broadcast is a nicety; losing it loses nothing */
    }
  }

  if (channel) {
    channel.onmessage = () => {
      void get().refresh()
    }
  }

  const cloudWrite = (label: string, fn: () => Promise<unknown>) => {
    if (!CLOUD_MODE || !cloud) return
    fn().then(
      () => {
        pingOtherWindows()
        if (get().syncError?.startsWith(`cloud.fail.${label}`)) {
          set((s) => ({ ...s, syncError: null }))
        }
      },
      (e) => set((s) => ({ ...s, syncError: `cloud.fail.${label}: ${messageOf(e)}` })),
    )
  }

  /* Re-pull everything visible to the current account (refresh, cross-window). */
  const pullCloudState = async () => {
    const s = get()
    if (!CLOUD_MODE || !cloud || !s.sessionUserId) return
    try {
      const me = s.users.find((u) => u.id === s.currentUserId) ?? toUser(s.currentUserId)
      const [projects, requests, users] = await Promise.all([
        loadCloudProjects(),
        loadCloudRequests(),
        loadCloudUsers(me),
      ])
      set((state) => ({
        ...state,
        projects,
        requests,
        users,
        teamProjectId:
          state.teamProjectId && projects.some((p) => p.id === state.teamProjectId)
            ? state.teamProjectId
            : firstTeamProject(state.currentUserId, projects),
        personalProjectId:
          state.personalProjectId && projects.some((p) => p.id === state.personalProjectId)
            ? state.personalProjectId
            : null,
        syncError: null,
      }))
    } catch (e) {
      set((state) => ({ ...state, syncError: messageOf(e) }))
    }
  }

  /*
   * One-shot migration of the prototype's local record.
   *
   * Anything the browser still holds from the localStorage era is pushed to
   * the cloud on the first signed-in load, under the current identity. Ids
   * are kept, so a duplicate insert (23505) simply means it is already there.
   * The flag is set even on partial failure — per-row errors already went
   * through the same unique path on an earlier run.
   */
  const migrateLocalRecord = async () => {
    if (!CLOUD_MODE || !cloud) return
    try {
      if (localStorage.getItem(`${STORAGE_KEY}.migrated`)) return
      const legacy = load()
      if (!legacy || legacy.projects.length === 0) {
        localStorage.setItem(`${STORAGE_KEY}.migrated`, new Date().toISOString())
        return
      }
      const { data: session } = await cloud.auth.getSession()
      const meId = session?.user.id
      if (!meId) return
      for (const project of legacy.projects) {
        if (project.createdBy !== meId && !project.tasks.some((t) => t.ownerId === meId)) continue
        try {
          await insertCloudProject(project, project.id)
        } catch (e) {
          if (!/23505|duplicate/i.test(messageOf(e))) {
            set((s) => ({ ...s, syncError: `cloud.fail.migrate: ${messageOf(e)}` }))
          }
        }
      }
      localStorage.setItem(`${STORAGE_KEY}.migrated`, new Date().toISOString())
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* a broken storage API must not block the app: migration can wait */
    }
  }

  const applySession = async (userId: string, name: string | undefined, toastKey?: string | null) => {
    const me = toUser(userId, name)
    try {
      await ensureProfile(me)
    } catch {
      /* the directory entry is best-effort; identity already holds */
    }
    await migrateLocalRecord()
    try {
      const [projects, requests, users] = await Promise.all([
        loadCloudProjects(),
        loadCloudRequests(),
        loadCloudUsers(me),
      ])
      /* The directory row is authoritative for the name we show and prompt on. */
      const self = users.find((u) => u.id === me.id) ?? me
      set((s) => ({
        ...s,
        users,
        projects,
        requests,
        currentUserId: me.id,
        sessionUserId: me.id,
        loginError: null,
        booted: true,
        syncError: null,
        nameSetupOpen: isPlaceholderName(self.name, self.id),
        teamProjectId: firstTeamProject(me.id, projects),
        personalProjectId: null,
        editingTaskId: null,
        editingDraft: null,
        newTaskOpen: false,
        flowStep: 'capture',
        /* A submitted sign-in says hello; a silent session restore stays quiet. */
        toast: toastKey ? translate(s.lang, toastKey) : null,
        toastKind: 'success',
      }))
      return null
    } catch (e) {
      set((s) => ({ ...s, booted: true, syncError: messageOf(e) }))
      return messageOf(e)
    }
  }

  return {
    ...seedData,

    loginError: null,
    creationSource: null,
    emailReading: null,
    ...CLEAR_FLOW,
    page: initialPage(),
    teamTab: initialTeamTab(),
    teamProjectId: firstTeamProject(seedData.currentUserId, seedData.projects),
    personalProjectId: null,
    day: TODAY,
    toast: null,
    toastKind: 'success',

  newTaskOpen: false,
  flowStep: 'capture',
  requirement: '',
  reading: null,
  planTarget: { kind: 'new', projectKind: 'personal' },
  planName: '',
  plan: null,
  planSource: 'generated',
  planSourceProjectId: null,
  brief: { open: false, source: 'plan', projectId: null, projectName: '', tone: 'formal', tasks: [] },
  saving: false,
  editingTaskId: null,
  editingDraft: null,
  inlineEditId: null,

  importOpen: false,
  importQuery: '',
  historyQuery: '',

  storageFailed: false,
  booted: !CLOUD_MODE,
  syncError: null,
  nameSetupOpen: false,
  nameSetupSaving: false,
  renameOpen: false,

  setPage: (page) => set((s) => ({ ...s, page })),
  setTeamTab: (teamTab) => set((s) => ({ ...s, teamTab })),
  setTeamProject: (teamProjectId) => set((s) => ({ ...s, teamProjectId })),
  setPersonalProject: (personalProjectId) => set((s) => ({ ...s, personalProjectId })),
  setDay: (day) => set((s) => ({ ...s, day: isRealIsoDate(day) ? day : s.day })),
  stepDay: (delta) => set((s) => ({ ...s, day: addDays(s.day, delta) })),

  setLang: (lang) => {
    set((s) => commit({ ...s, lang }))
    try {
      localStorage.setItem(`${STORAGE_KEY}.lang`, lang)
    } catch {
      /* nothing writable: the choice simply does not survive a reload */
    }
  },
  login: (username, password) => {
    const account = findAccount(username, password)
    if (!account) {
      set((s) => ({ ...s, loginError: 'account.invalid', toast: translate(s.lang, 'auth.toastDemoFailed'), toastKind: 'danger' }))
      return false
    }
    set((s) =>
      commit({
        ...s,
        currentUserId: account.userId,
        sessionUserId: account.userId,
        loginError: null,
// Keep the page, but never inherit the previous person's open project.
        teamProjectId: firstTeamProject(account.userId, s.projects),
        personalProjectId: null,
        editingTaskId: null,
        editingDraft: null,
        newTaskOpen: false,
        flowStep: 'capture',
        toast: translate(s.lang, 'auth.toastSignedIn'),
        toastKind: 'success',
      }),
    )
    return true
  },

  logout: () => {
    if (CLOUD_MODE && cloud) {
      void cloud.auth.signOut()
      set((s) => ({
        ...s,
        sessionUserId: null,
        projects: [],
        requests: [],
        loginError: null,
        editingTaskId: null,
        editingDraft: null,
        newTaskOpen: false,
        toast: null,
      }))
      return
    }
    set((s) =>
      commit({
        ...s,
        sessionUserId: null,
        loginError: null,
        editingTaskId: null,
        editingDraft: null,
        newTaskOpen: false,
        toast: null,
      }),
    )
  },

  /* ---------------- real accounts (cloud mode only) ---------------- */

  boot: async () => {
    if (!CLOUD_MODE || !cloud) {
      set((s) => ({ ...s, booted: true }))
      return
    }

    /* A WorkBuddy or WeChat callback lands here with ?code= — exchange it first. */
    try {
      const url = new URL(location.href)
      if (url.searchParams.has('code') || url.searchParams.has('error')) {
        const provider = url.searchParams.get('provider')
        const handled = await cloud.auth.handleWorkBuddyCallback()
        if (handled.error) {
          set((s) => ({ ...s, booted: true, loginError: handled.error.message }))
          return
        }
        for (const key of ['code', 'state', 'provider']) url.searchParams.delete(key)
        history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
        void provider
        if (handled.data) {
          /* A WorkBuddy sign-in just completed here: say hello. */
          await applySession(handled.data.user.id, handled.data.user.name, 'auth.toastSignedIn')
          return
        }
      }
    } catch {
      /* a broken URL cannot sign anyone in; fall through to the plain session check */
    }

    try {
      const { data: session, error } = await cloud.auth.getSession()
      if (error) {
        set((s) => ({ ...s, booted: true, syncError: error.message }))
        return
      }
      if (session) {
        await applySession(session.user.id, session.user.name)
        return
      }
    } catch {
      /* treated as signed out below */
    }
    set((s) => ({ ...s, booted: true }))
  },

  sendEmailCode: async (email) => {
    if (!cloud) return 'cloud.notActive'
    const clean = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return 'account.badEmail'
    try {
      const sent = await cloud.auth.sendOtp({ email: clean })
      if (sent.error) return sent.error.message
      const d = sent.data
      return { verificationId: d.verificationId, isExistingUser: d.isExistingUser }
    } catch (e) {
      return messageOf(e)
    }
  },

  verifyEmailCode: async (email, token, verificationId, isExistingUser, password) => {
    if (!cloud) return 'cloud.notActive'
    try {
      const done = await cloud.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        verificationId,
        isExistingUser,
        token: token.trim(),
        ...(password && password.length >= 6 ? { password } : {}),
      })
      if (done.error) return done.error.message
      if (!done.data) return 'cloud.noSession'
      await applySession(done.data.user.id, done.data.user.name, isExistingUser ? 'auth.toastSignedIn' : 'auth.toastRegistered')
      return null
    } catch (e) {
      return messageOf(e)
    }
  },

  loginWithPassword: async (email, password) => {
    if (!cloud) return 'cloud.notActive'
    try {
      const done = await cloud.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      })
      if (done.error) return done.error.message
      if (!done.data) return 'cloud.noSession'
      await applySession(done.data.user.id, done.data.user.name, 'auth.toastSignedIn')
      return null
    } catch (e) {
      return messageOf(e)
    }
  },

  signInWithWorkBuddy: async () => {
    if (!cloud) return 'cloud.notActive'
    try {
      const back = new URL(location.href)
      back.pathname = '/'
      for (const key of ['code', 'state', 'provider']) back.searchParams.delete(key)
      const started = await cloud.auth.signInWithOAuth({
        provider: 'workbuddy',
        redirectTo: back.toString(),
      })
      if (started.error) return started.error.message
      location.assign(started.data.url)
      return null
    } catch (e) {
      return messageOf(e)
    }
  },

  refresh: () => pullCloudState(),
  clearSyncError: () => set((s) => ({ ...s, syncError: null })),

  /*
   * Display name actions (cloud mode).
   *
   * checkNameTaken re-reads the directory so the rule is directory-wide and
   * current, not just what this tab happens to have cached. setDisplayName
   * validates, checks, writes, and only then updates the local view.
   */
  checkNameTaken: async (raw, exceptId) => {
    const s = get()
    if (!CLOUD_MODE || !cloud) {
      return isNameTaken(s.users.map((u) => ({ id: u.id, name: u.name })), raw, exceptId)
    }
    try {
      const me = s.users.find((u) => u.id === s.currentUserId) ?? toUser(s.currentUserId)
      const rows = await loadCloudUsers(me)
      return isNameTaken(rows.map((u) => ({ id: u.id, name: u.name })), raw, exceptId)
    } catch {
      /* if the directory cannot be read, fall back to the local view */
      return isNameTaken(s.users.map((u) => ({ id: u.id, name: u.name })), raw, exceptId)
    }
  },

  setDisplayName: async (raw) => {
    const s = get()
    const checked = validateDisplayName(raw)
    if (!checked.ok) return checked.error
    if (await get().checkNameTaken(checked.name, s.currentUserId)) return 'name.taken'
    if (!CLOUD_MODE || !cloud) {
      /* local mode: update the in-memory directory the same way the cloud would */
      set((state) => ({
        ...state,
        users: state.users.map((u) =>
          u.id === state.currentUserId ? { ...u, name: checked.name, initials: initialsOfName(checked.name) } : u,
        ),
        nameSetupOpen: false,
        renameOpen: false,
        toast: translate(state.lang, 'name.saved', { name: checked.name }),
      }))
      return null
    }
    set((state) => ({ ...state, nameSetupSaving: true }))
    try {
      await setProfileName(s.currentUserId, checked.name)
    } catch (e) {
      const message = messageOf(e)
      set((state) => ({ ...state, nameSetupSaving: false }))
      return message === 'name.taken' ? 'name.taken' : message
    }
    set((state) => ({
      ...state,
      nameSetupSaving: false,
      nameSetupOpen: false,
      renameOpen: false,
      users: state.users.map((u) =>
        u.id === state.currentUserId ? { ...u, name: checked.name, initials: initialsOfName(checked.name) } : u,
      ),
      /* the row header and avatar ride on users, so no project rewrite is needed */
      toast: translate(state.lang, 'name.saved', { name: checked.name }),
    }))
    pingOtherWindows()
    return null
  },

  /*
   * The sidebar rename door opens only when there is a session to rename.
   * Local prototype mode has no directory, so the check there is just the
   * in-memory name list; the same component and rules apply either way.
   */
  openRename: () => set((s) => (s.sessionUserId ? { ...s, renameOpen: true } : s)),
  closeRename: () => set((s) => ({ ...s, renameOpen: false })),

  reset: () => {
    const base = freshPersisted()
    set((s) => {
      const next: Store = {
        ...s,
        ...base,
        page: 'home',
        teamTab: 'overview',
        teamProjectId: firstTeamProject(base.currentUserId, base.projects),
        loginError: null,
        personalProjectId: null,
        day: TODAY,
        toast: null,
        newTaskOpen: false,
        creationSource: null,
        emailReading: null,
        ...CLEAR_FLOW,
        requirement: '',
        plan: null,
        editingTaskId: null,
        editingDraft: null,
        importOpen: false,
        importQuery: '',
        historyQuery: '',
      }
      return commit(next)
    })
  },

  clearToast: () => set((s) => ({ ...s, toast: null })),

  raiseToast: (message, kind) => set((s) => ({ ...s, toast: message, toastKind: kind })),
  dismissStorageWarning: () => set((s) => ({ ...s, storageFailed: false })),

  openNewTask: () =>
    set((s) => ({
      ...s,
      newTaskOpen: true,
      flowStep: 'capture',
      creationSource: null,
      emailReading: null,
      ...CLEAR_FLOW,
      requirement: '',
      reading: null,
      plan: null,
      planSource: 'generated',
      planSourceProjectId: null,
      planName: '',
      planTarget: { kind: 'new', projectKind: 'personal' },
      saving: false,
      inlineEditId: null,
      editingTaskId: null,
      editingDraft: null,
    })),

  closeNewTask: () =>
    set((s) => ({
      ...s,
      newTaskOpen: false,
      flowStep: 'capture',
      creationSource: null,
      emailReading: null,
      ...CLEAR_FLOW,
      requirement: '',
      reading: null,
      plan: null,
      planSourceProjectId: null,
      planName: '',
      brief: EMPTY_BRIEF,
      saving: false,
      inlineEditId: null,
      editingTaskId: null,
      editingDraft: null,
    })),

/* Changing the text invalidates the reading. */
  setRequirement: (requirement) => set((s) => ({ ...s, requirement, reading: null })),

  setPlanTarget: (planTarget) => set((s) => ({ ...s, planTarget })),
  setPlanName: (planName) => set((s) => ({ ...s, planName })),
  setInlineEdit: (inlineEditId) => set((s) => ({ ...s, inlineEditId })),

/* Edit a step of the plan being built, in place. */
  updatePlanTask: (taskId, patch) =>
    set((s) => {
      if (!s.plan) return s
      const target = s.plan.tasks.find((t) => t.id === taskId)
      if (!target) return s

      const next: Task = { ...target, ...patch }
      if (next.name.trim().length === 0) {
        return { ...s, toast: translate(s.lang, 'toast.stepName'), toastKind: 'danger' }
      }
      if (next.endTime <= next.startTime) {
        return { ...s, toast: translate(s.lang, 'toast.stepTimeOrder'), toastKind: 'danger' }
      }
      if (!isRealIsoDate(next.date)) {
        return { ...s, toast: translate(s.lang, 'toast.dateInvalid', { date: next.date }), toastKind: 'danger' }
      }

      return {
        ...s,
        plan: { ...s.plan, tasks: s.plan.tasks.map((t) => (t.id === taskId ? next : t)) },
      }
    }),

  analyseRequirement: () =>
    set((s) => {
      const text = s.requirement.trim()
      if (text.length === 0) return { ...s, toast: translate(s.lang, 'toast.pasteFirst'), toastKind: 'danger' }

      const { template, hit } = matchTemplate(text)
      const parsed = parseDeadline(text, new Date(`${s.day}T09:00:00`))

      const reading: RequirementAnalysis = {
        templateId: template.id,
        hits: hit.slice(0, 3),
        deadline: parsed.date ?? fallbackDeadline(s.day),
        deadlinePhrase: parsed.phrase,
        deadlineInferred: parsed.date === null,
        invalidDates: parsed.rejected,
        suggestions: findSimilarProjects(text, projectsFor(s.currentUserId, s.projects)),
      }
      return { ...s, flowStep: 'understand', reading }
    }),

  backToCapture: () =>
    set((s) => ({ ...s, flowStep: 'capture', reading: null, framework: null, frameworkError: null })),

  generatePlan: () =>
    set((s) => {
      const text = s.requirement.trim()
      if (text.length === 0) return { ...s, toast: translate(s.lang, 'toast.pasteFirst'), toastKind: 'danger' }

      const plan = generatePlan(
        {
          requirement: text,
          projectId: s.planTarget.kind === 'existing' ? s.planTarget.projectId : 'pending',
          ownerId: s.currentUserId,
          startDate: s.day,
          startTime: '09:00',
          fallbackDeadline: fallbackDeadline(s.day),
        },
        uid,
      )
      const reading = s.reading
      const withDeadline = reading ? { ...plan, deadline: reading.deadline } : plan
      return {
        ...s,
        flowStep: 'build',
        creationSource: 'template',
        emailReading: null,
        plan: withDeadline,
        planSource: 'generated',
        planSourceProjectId: null,
        planName: nameFromRequirement(text),
        inlineEditId: null,
      }
    }),

  analyseEmailAndPlan: async () => {
    const text = get().requirement.trim()
    if (!isReadableText(text)) {
      set((s) => ({ ...s, flowError: 'flow.error.tooShort' }))
      return
    }
    set((s) => ({
      ...s,
      analysing: true,
      analysisProgress: { completed: 0, total: 4, stage: 'clean', degraded: false },
      flowError: null,
      frameworkError: null,
    }))

    const startedAt = Date.now()
    const framework = await analyseToFramework(text, get().day, (progress) => {
// A late callback from a run whose dialog was closed must not resurrect a progress bar on top of some other screen.
      if (get().analysing) set((s) => ({ ...s, analysisProgress: progress }))
    })
// A purely offline run finishes in a few milliseconds: without a short floor the bar would flash and vanish, and the screen would appear to jump.
    const MIN_PROGRESS_MS = 500
    const remaining = MIN_PROGRESS_MS - (Date.now() - startedAt)
    if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining))
    if (!get().newTaskOpen) {
      set((s) => ({ ...s, analysing: false, analysisProgress: null }))
      return
    }
    if (framework.steps.length === 0) {
      set((s) => ({ ...s, analysing: false, analysisProgress: null, flowError: 'flow.error.noSteps' }))
      return
    }

    set((s) => ({
      ...s,
      flowStep: 'framework',
      framework,
      frameworkError: null,
      emailReading: readingFromFramework(framework),
      creationSource: 'ai',
      analysing: false,
      analysisProgress: null,
      flowError: null,
      plan: null,
      inlineEditId: null,
    }))
  },

  updateFramework: (patch) =>
    set((s) => (s.framework ? { ...s, framework: { ...s.framework, ...patch }, frameworkError: null } : s)),

  updateFrameworkStep: (index, patch) =>
    set((s) => {
      if (!s.framework) return s
      const steps = s.framework.steps.map((step, i) => (i === index ? { ...step, ...patch } : step))
      if (patch.dependsOn && frameworkHasCycle(steps)) {
        return { ...s, frameworkError: 'framework.error.cycle' }
      }
      return { ...s, framework: { ...s.framework, steps }, frameworkError: null }
    }),

  addFrameworkStep: () =>
    set((s) => {
      if (!s.framework || s.framework.steps.length >= 8) return s
      const steps = [
        ...s.framework.steps,
        { name: '', details: '', hours: 2, owner: '', due: null, dependsOn: [], branch: '' },
      ]
      return { ...s, framework: { ...s.framework, steps }, frameworkError: null }
    }),

  removeFrameworkStep: (index) =>
    set((s) => {
      if (!s.framework) return s
      const steps = removeFrameworkStepAt(s.framework.steps, index)
      return { ...s, framework: { ...s.framework, steps }, frameworkError: null }
    }),

/* Dragging a card changes its position, not the step its dependencies point at. */
  reorderFrameworkStep: (from, to) =>
    set((s) => {
      if (!s.framework) return s
      const steps = reorderFrameworkSteps(s.framework.steps, from, to)
      if (steps === s.framework.steps) return s
      return { ...s, framework: { ...s.framework, steps }, frameworkError: null }
    }),

  updateFrameworkItem: (field, index, value) =>
    set((s) => {
      if (!s.framework) return s
      const list = s.framework[field].map((item, i) => (i === index ? value : item))
      return { ...s, framework: { ...s.framework, [field]: list } }
    }),

  addFrameworkItem: (field) =>
    set((s) => {
      if (!s.framework || s.framework[field].length >= 6) return s
      return { ...s, framework: { ...s.framework, [field]: [...s.framework[field], ''] } }
    }),

  removeFrameworkItem: (field, index) =>
    set((s) => {
      if (!s.framework) return s
      const list = s.framework[field].filter((_, i) => i !== index)
      return { ...s, framework: { ...s.framework, [field]: list } }
    }),

/* Framework -> Build. */
  confirmFramework: () =>
    set((s) => {
      const f = s.framework
      if (!f) return s
      if (f.goal.trim().length === 0) return { ...s, frameworkError: 'framework.error.goal' }
      if (f.steps.length === 0 || f.steps.some((step) => step.name.trim().length === 0)) {
        return { ...s, frameworkError: 'framework.error.steps' }
      }
      if (frameworkHasCycle(f.steps)) {
        return { ...s, frameworkError: 'framework.error.cycle' }
      }

      const snapshot = s
      const deadline = f.deadline ?? fallbackDeadline(snapshot.day)
      const starts = ['09:00', '11:00', '14:00', '16:00']
      const ends = ['11:00', '13:00', '16:00', '18:00']

// Keep the confirmed framework readable afterwards: it is part of the project's provenance, and the user edited it deliberately.
      const requirement = [
        snapshot.requirement.trim(),
        '',
        `GOAL: ${f.goal.trim()}`,
        `FLOW: ${f.flow.trim() || '—'}`,
        `FINAL DEADLINE SOURCE: ${f.deadlineSource.trim() || '—'}`,
        `OUTCOMES: ${f.outcomes.filter((x) => x.trim()).join(' | ') || '—'}`,
        `TO CONFIRM: ${f.openQuestions.filter((x) => x.trim()).join(' | ') || '—'}`,
        `OWNERS IN SOURCE: ${f.steps.map((x) => x.owner).filter(Boolean).join(' / ') || '—'}`,
      ].join('\n')

      const ids = f.steps.map(() => uid('t'))
      const hasDependencies = f.steps.some((step) => step.dependsOn.length > 0)
      /*
       * The user filled owner and due for every step in the framework editor.
       * Those edits carry into the plan: an owner name that matches a known
       * user (case-insensitive) resolves to their id, and any real date the
       * person typed or picked is kept as-is — a deliberate past deadline in
       * a plan is information, not an error to silently overwrite. Only a
       * genuinely empty field falls back to the current user / spread dates.
       */
      const ownerByName = (name: string) => resolveStepOwner(name, snapshot.users, snapshot.currentUserId)
      const tasks: Task[] = f.steps.map((step, i) => {
        const meta = [
          step.owner ? `Owner: ${step.owner}` : '',
          step.due ? `Due: ${step.due}` : '',
          step.dependsOn.length ? `After: ${step.dependsOn.map((n) => n + 1).join(', ')}` : '',
          step.branch ? `Condition: ${step.branch}` : '',
        ].filter(Boolean).join(' · ')
        const dateKept = step.due && isRealIsoDate(step.due) ? step.due : null
        const task: Task = {
          id: ids[i],
          projectId: 'pending',
          name: step.name.trim(),
          details: [step.details.trim() || step.name.trim(), meta].filter(Boolean).join('\n'),
          date: dateKept ?? addDays(snapshot.day, Math.floor(i / starts.length)),
          startTime: starts[i % starts.length],
          endTime: ends[i % starts.length],
          ownerId: ownerByName(step.owner),
          status: 'todo',
          dependsOn: hasDependencies
            ? step.dependsOn
                .filter((n) => Number.isInteger(n) && n >= 0 && n < ids.length && n !== i)
                .map((n) => ids[n])
            : i > 0 ? [ids[i - 1]] : [],
          link: 'end',
          requirement,
        }
        return task
      })

      const plan: GeneratedPlan = {
        tasks,
        templateId: f.templateId,
        requirement,
        deadline,
        deadlinePhrase: null,
        invalidDates: [],
        unscheduledHours: 0,
        deadlineInferred: f.deadline === null,
      }

      return {
        ...s,
        flowStep: 'build',
        frameworkError: null,
        plan,
        planSource: 'generated',
        planSourceProjectId: null,
        planTarget: { kind: 'new', projectKind: 'personal' },
        planName: f.goal.trim().length > 48 ? `${f.goal.trim().slice(0, 45)}…` : f.goal.trim(),
        inlineEditId: null,
      }
    }),

  backToFramework: () =>
    set((s) => (s.framework ? { ...s, flowStep: 'framework', frameworkError: null } : s)),

  startFromHistoryTask: (taskId) =>
    set((s) => {
      const source = s.projects
        .flatMap((project) => project.tasks.map((task) => ({ task, project })))
        .find((entry) => entry.task.id === taskId)
      if (!source) return { ...s, toast: translate(s.lang, 'toast.historyGone'), toastKind: 'danger' }
      if (relationOf(s.currentUserId, source.project) === null) {
        return { ...s, toast: translate(s.lang, 'toast.otherAccount'), toastKind: 'danger' }
      }

      const id = uid('t')
      const task: Task = {
        ...source.task,
        id,
        projectId: 'pending',
        date: s.day,
        status: 'todo',
        dependsOn: [],
        requirement: source.task.requirement ?? `${source.task.name} (from ${source.project.name})`,
      }
      const plan: GeneratedPlan = {
        tasks: [task],
        templateId: 'from-history',
        requirement: task.requirement ?? '',
        deadline: fallbackDeadline(s.day),
        deadlinePhrase: null,
        invalidDates: [],
        unscheduledHours: 0,
        deadlineInferred: true,
      }

      return {
        ...s,
        flowStep: 'build',
        creationSource: 'history',
        emailReading: null,
        plan,
        planSource: 'reused',
        planSourceProjectId: source.project.id,
        planTarget: { kind: 'new', projectKind: 'personal' },
        planName: `${source.task.name} (copy)`,
        inlineEditId: null,
      }
    }),

  useHistoryPlan: (projectId) =>
    set((s) => {
      const source = s.projects.find((p) => p.id === projectId)
      if (!source) return s
      const text = s.requirement.trim()

      const plan = rebaseFromProject(source, {
        requirement: text,
        ownerId: s.currentUserId,
        anchorDate: s.day,
        newId: uid,
      })
      const reading = s.reading
      const withDeadline = reading ? { ...plan, deadline: reading.deadline } : plan

      return {
        ...s,
        flowStep: 'build',
        plan: withDeadline,
        planSource: 'reused',
        planSourceProjectId: projectId,
        planName: nameFromRequirement(text || source.name),
        inlineEditId: null,
      }
    }),

  goToConfirm: () =>
    set((s) => {
      if (!s.plan || s.plan.tasks.length === 0) {
        return { ...s, toast: translate(s.lang, 'toast.stepsEmpty'), toastKind: 'danger' }
      }
      return { ...s, flowStep: 'confirm', inlineEditId: null }
    }),

  backToBuild: () => set((s) => ({ ...s, flowStep: 'build' })),

  /* ---- briefing ---- */

  /* Entry A: snapshot the unsaved plan into the panel. The flow stays open. */
  openBriefFromPlan: () =>
    set((s) => {
      if (!s.plan || s.plan.tasks.length === 0) return s
      return {
        ...s,
        flowStep: 'brief',
        brief: {
          open: true,
          source: 'plan',
          projectId: null,
          projectName: s.planName.trim() || nameFromRequirement(s.plan.requirement),
          tone: s.brief.tone,
          tasks: briefTasksFrom(s.plan.tasks),
        },
        inlineEditId: null,
      }
    }),

  /* Entry B: read a saved team project. Never touches the wizard state. */
  openBriefForProject: (projectId) =>
    set((s) => {
      const project = s.projects.find((p) => p.id === projectId)
      if (!project) return s
      return {
        ...s,
        brief: {
          open: true,
          source: 'project',
          projectId: project.id,
          projectName: project.name,
          tone: s.brief.tone,
          tasks: briefTasksFrom(project.tasks),
        },
      }
    }),

  closeBrief: () =>
    set((s) => ({
      ...s,
      /* A returns to confirm with the plan untouched; B just closes. */
      flowStep: s.brief.source === 'plan' ? 'confirm' : s.flowStep,
      brief: { ...s.brief, open: false, projectId: null, tasks: [] },
    })),

  setBriefTone: (tone) => set((s) => ({ ...s, brief: { ...s.brief, tone } })),

  /* Panel edits: only the owner and the date, and only real dates. */
  briefEdit: (taskId, patch) =>
    set((s) => {
      if (patch.date !== undefined && !isRealIsoDate(patch.date)) return s
      return {
        ...s,
        brief: {
          ...s.brief,
          tasks: s.brief.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
        },
      }
    }),

  /* Merge the two editable fields back into the draft plan before saving,
     so the brief that was sent and the data that was stored always agree. */
  applyBriefIntoPlan: () =>
    set((s) => {
      if (!s.plan || s.brief.source !== 'plan') return s
      const byId = new Map(s.brief.tasks.map((b) => [b.id, b]))
      return {
        ...s,
        plan: {
          ...s.plan,
          tasks: s.plan.tasks.map((t) => {
            const b = byId.get(t.id)
            return b ? { ...t, ownerId: b.ownerId, date: b.date } : t
          }),
        },
      }
    }),

  addDraftTask: () =>
    set((s) => {
      if (!s.plan) return s
      const last = s.plan.tasks[s.plan.tasks.length - 1]
      const id = uid('t')
      const task: Task = {
        id,
        projectId: last?.projectId ?? 'pending',
        name: 'New step',
        details: '',
        date: last?.date ?? s.day,
        startTime: last?.startTime ?? '09:00',
        endTime: last?.endTime ?? '11:00',
        ownerId: s.currentUserId,
        status: 'todo',
        dependsOn: [],
        link: 'end',
        requirement: s.plan.requirement,
      }
      return { ...s, plan: { ...s.plan, tasks: [...s.plan.tasks, task] }, inlineEditId: id }
    }),

/* Remove a step, and clean up the dependencies that pointed at it. */
  removeDraftTask: (taskId) =>
    set((s) => {
      if (!s.plan) return s
      const tasks = s.plan.tasks
        .filter((t) => t.id !== taskId)
        .map((t) => ({ ...t, dependsOn: t.dependsOn.filter((d) => d !== taskId) }))
      return {
        ...s,
        plan: { ...s.plan, tasks },
        inlineEditId: s.inlineEditId === taskId ? null : s.inlineEditId,
      }
    }),

  startOver: () =>
    set((s) => ({
      ...s,
      flowStep: 'capture',
      creationSource: null,
      emailReading: null,
      ...CLEAR_FLOW,
      plan: null,
      reading: null,
      planSourceProjectId: null,
      planName: '',
      brief: EMPTY_BRIEF,
      inlineEditId: null,
      editingTaskId: null,
      editingDraft: null,
    })),

  savePlan: () =>
    set((s) => {
      const plan = s.plan
      if (!plan || plan.tasks.length === 0) return s
// Guard against a double submit creating two projects.
      if (s.saving) return s
      const target = s.planTarget
      const name = s.planName.trim() || nameFromRequirement(plan.requirement)

      if (target.kind === 'existing') {
        const targetId = target.projectId
        const projects = s.projects.map((p) =>
          p.id === targetId
            ? {
                ...p,
                tasks: [...p.tasks, ...plan.tasks.map((t) => ({ ...t, projectId: targetId }))],
                endDate: plan.tasks.reduce((max, t) => (t.date > max ? t.date : max), p.endDate),
                lastOpened: new Date().toISOString(),
              }
            : p,
        )
        const committed = commit({
          ...s,
          projects,
          newTaskOpen: false,
          flowStep: 'capture',
          ...CLEAR_FLOW,
          requirement: '',
          reading: null,
          plan: null,
          planSourceProjectId: null,
          planName: '',
          saving: false,
          toast: translate(s.lang, 'toast.appended', { n: plan.tasks.length, name: projects.find((p) => p.id === targetId)?.name ?? translate(s.lang, 'toast.theProject') }),
          toastKind: 'success',
          brief: EMPTY_BRIEF,
        })
// A refused write must not close the dialog and lose the draft.
        if (committed.storageFailed && !s.storageFailed) return { ...s, storageFailed: true }
        const touched = projects.find((p) => p.id === targetId)
        if (touched) cloudWrite('savePlan.append', () => updateCloudProject(touched))
        return committed
      }

      const kind = target.projectKind
      const id = uid('p')
/* Duplicate project names are ambiguous in History and the sidebar. */
      const taken = new Set(s.projects.map((p) => p.name))
      let unique = name
      for (let n = 2; taken.has(unique); n += 1) unique = `${name} (${n})`
      const project: Project = {
        id,
        name: unique,
        kind,
        createdBy: s.currentUserId,
        startDate: plan.tasks.reduce((min, t) => (t.date < min ? t.date : min), plan.tasks[0].date),
        endDate: plan.tasks.reduce((max, t) => (t.date > max ? t.date : max), plan.tasks[0].date),
        favourite: false,
        lastOpened: new Date().toISOString(),
        tasks: plan.tasks.map((t) => ({ ...t, projectId: id })),
      }

      const committed = commit({
        ...s,
        projects: [project, ...s.projects],
        page: kind === 'personal' ? 'personal' : 'team',
        personalProjectId: kind === 'personal' ? id : s.personalProjectId,
        teamProjectId: kind === 'team' ? id : s.teamProjectId,
        newTaskOpen: false,
        flowStep: 'capture',
        requirement: '',
        reading: null,
        plan: null,
        planSourceProjectId: null,
        planName: '',
        saving: false,
        toast: translate(s.lang, project.tasks.length === 1 ? 'toast.createdOne' : 'toast.created', { name: project.name, n: project.tasks.length }),
        toastKind: 'success',
        brief: EMPTY_BRIEF,
      })
      cloudWrite('savePlan', () => insertCloudProject(project, id))
      return committed
    }),

  openImport: () => set((s) => ({ ...s, importOpen: true, importQuery: '' })),
  closeImport: () => set((s) => ({ ...s, importOpen: false, importQuery: '' })),
  setImportQuery: (importQuery) => set((s) => ({ ...s, importQuery })),

  importProject: (projectId) =>
    set((s) => {
      const source = s.projects.find((p) => p.id === projectId)
      if (!source) return s

      const text = s.requirement.trim()
      const plan = rebaseFromProject(source, {
        requirement: text || `Reused from "${source.name}".`,
        ownerId: s.currentUserId,
        anchorDate: s.day,
        newId: uid,
      })

      return {
        ...s,
        importOpen: false,
        newTaskOpen: true,
        flowStep: 'build',
        requirement: text,
        plan,
        planSource: 'reused',
        planSourceProjectId: projectId,
        planName: nameFromRequirement(text || source.name),
        reading: null,
        inlineEditId: null,
      }
    }),

  openTaskEditor: (taskId) => {
    const s = get()
    const fromPlan = s.plan?.tasks.find((t) => t.id === taskId)
    const fromProject = s.projects.flatMap((p) => p.tasks).find((t) => t.id === taskId)
    const found = fromPlan ?? fromProject
    if (!found) return
    set({ ...s, editingTaskId: taskId, editingDraft: { ...found } })
  },

  updateDraft: (patch) =>
    set((s) => (s.editingDraft ? { ...s, editingDraft: { ...s.editingDraft, ...patch } } : s)),

  saveDraft: () =>
    set((s) => {
      const draft = s.editingDraft
      if (!draft) return s
      if (draft.name.trim().length === 0) return { ...s, toast: translate(s.lang, 'toast.taskName'), toastKind: 'danger' }
      if (draft.endTime <= draft.startTime) {
        return { ...s, toast: translate(s.lang, 'toast.timeOrder'), toastKind: 'danger' }
      }
      if (!isRealIsoDate(draft.date)) {
        return { ...s, toast: translate(s.lang, 'toast.dateInvalid', { date: draft.date }), toastKind: 'danger' }
      }

      const clean: Task = { ...draft, name: draft.name.trim() }

      /* Only the organizer of the home project may save edits. */
      const home = s.projects.find((p) => p.tasks.some((t) => t.id === clean.id))
      if (home && !canEditTask(s.currentUserId, home)) {
        return { ...s, toast: translate(s.lang, 'toast.onlyOrganizerEdit'), toastKind: 'danger' }
      }

      if (s.plan) {
        return {
          ...s,
          plan: { ...s.plan, tasks: s.plan.tasks.map((t) => (t.id === clean.id ? clean : t)) },
          editingTaskId: null,
          editingDraft: null,
        }
      }

      const projects = s.projects.map((p) =>
        p.tasks.some((t) => t.id === clean.id)
          ? {
              ...p,
              tasks: p.tasks.map((t) => (t.id === clean.id ? clean : t)),
              lastOpened: new Date().toISOString(),
            }
          : p,
      )
      const editedHome = projects.find((p) => p.tasks.some((t) => t.id === clean.id))
      if (editedHome) cloudWrite('saveDraft', () => updateCloudProject(editedHome))
      return commit({ ...s, projects, editingTaskId: null, editingDraft: null })
    }),

  cancelEdit: () => set((s) => ({ ...s, editingTaskId: null, editingDraft: null })),

  setTaskStatus: (taskId, status) =>
    set((s) => {
      const home = s.projects.find((p) => p.tasks.some((t) => t.id === taskId))
      const task = home?.tasks.find((t) => t.id === taskId)
      if (!home || !task) return s
      if (!canUpdateStatus(s.currentUserId, home, task)) {
        return { ...s, toast: translate(s.lang, 'toast.onlyOwnerStatus'), toastKind: 'danger' }
      }

      const projects = s.projects.map((p) =>
        p.tasks.some((t) => t.id === taskId)
          ? {
              ...p,
              tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
              lastOpened: new Date().toISOString(),
            }
          : p,
      )
      const labelKey: Record<TaskStatus, string> = {
        todo: 'status.todo', in_progress: 'status.in_progress', at_risk: 'status.at_risk',
        blocked: 'status.blocked', done: 'status.done',
      }
      const toast = status === 'done'
        ? translate(s.lang, 'toast.markedDone', { name: task.name })
        : translate(s.lang, 'toast.statusChanged', { label: translate(s.lang, labelKey[status]) })
      const after = projects.find((p) => p.id === home.id)
      if (after) {
        /*
         * The assignee is usually not the row owner, so a whole-row write
         * would be refused by RLS. The RPC updates just this task's status
         * for organizer or assignee; only when it declines do we try the
         * owner path.
         */
        cloudWrite('setTaskStatus', async () => {
          const rpcOk = await setCloudTaskStatus(home.id, taskId, status)
          if (!rpcOk) await updateCloudProject(after)
        })
      }
      return commit({ ...s, projects, toast })
    }),

/* Send the sheet's copy of a task to the organizer instead of saving it. */
  sendChangeRequest: (draft) =>
    set((s) => {
      const project = s.projects.find((p) => p.tasks.some((t) => t.id === draft.id))
      const task = project?.tasks.find((t) => t.id === draft.id)
      if (!project || !task) {
        return { ...s, toast: translate(s.lang, 'toast.unsavedTask'), toastKind: 'danger' }
      }
      if (relationOf(s.currentUserId, project) === null) {
        return { ...s, toast: translate(s.lang, 'toast.notMember'), toastKind: 'danger' }
      }
      const change = diffTask(task, draft)
      if (!change) return { ...s, toast: translate(s.lang, 'toast.noChange'), toastKind: 'danger' }

      const request: ChangeRequest = {
        id: uid('req'),
        taskId: task.id,
        projectId: project.id,
        authorId: s.currentUserId,
        patch: change.patch,
        base: change.base,
        createdAt: new Date().toISOString(),
        status: 'pending',
      }

      cloudWrite('sendChangeRequest', () => insertCloudRequest(request))
      return commit({
        ...s,
        requests: [request, ...s.requests],
        editingTaskId: null,
        editingDraft: null,
        toast: translate(s.lang, 'toast.requestSent'),
        toastKind: 'success',
      })
    }),

  approveRequest: (requestId) =>
    set((s) => {
      const request = s.requests.find((r) => r.id === requestId)
      if (!request || request.status !== 'pending') return s
      const project = s.projects.find((p) => p.id === request.projectId)
      if (!project) return s
      if (!canEditTask(s.currentUserId, project)) {
        return { ...s, toast: translate(s.lang, 'toast.onlyOrganizerApprove'), toastKind: 'danger' }
      }

      const projects = s.projects.map((p) =>
        p.id === project.id
          ? {
              ...p,
              tasks: p.tasks.map((t) => (t.id === request.taskId ? { ...t, ...request.patch } : t)),
              lastOpened: new Date().toISOString(),
            }
          : p,
      )
      const requests = s.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'approved' as const,
              reviewedBy: s.currentUserId,
              reviewedAt: new Date().toISOString(),
            }
          : r,
      )
      const approved = requests.find((r) => r.id === requestId)
      const applied = projects.find((p) => p.id === project.id)
      if (approved) cloudWrite('approveRequest', () => updateCloudRequestRow(approved))
      if (applied) cloudWrite('approveRequest.apply', () => updateCloudProject(applied))
      return commit({ ...s, projects, requests, toast: translate(s.lang, 'toast.approved'), toastKind: 'info' })
    }),

  rejectRequest: (requestId) =>
    set((s) => {
      const request = s.requests.find((r) => r.id === requestId)
      if (!request || request.status !== 'pending') return s
      const project = s.projects.find((p) => p.id === request.projectId)
      if (!project) return s
      if (!canEditTask(s.currentUserId, project)) {
        return { ...s, toast: translate(s.lang, 'toast.onlyOrganizerDecline'), toastKind: 'danger' }
      }

      const requests = s.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'rejected' as const,
              reviewedBy: s.currentUserId,
              reviewedAt: new Date().toISOString(),
            }
          : r,
      )
      const declined = requests.find((r) => r.id === requestId)
      if (declined) cloudWrite('rejectRequest', () => updateCloudRequestRow(declined))
      return commit({ ...s, requests, toast: translate(s.lang, 'toast.declined'), toastKind: 'danger' })
    }),

  toggleFavourite: (projectId) =>
    set((s) => {
      const projects = s.projects.map((p) =>
        p.id === projectId ? { ...p, favourite: !p.favourite } : p,
      )
      const target = projects.find((p) => p.id === projectId)
      if (target) cloudWrite('toggleFavourite', () => setCloudFavourite(projectId, target.favourite))
      return commit({ ...s, projects })
    }),

  setHistoryQuery: (historyQuery) => set((s) => ({ ...s, historyQuery })),

  deleteTask: (taskId) =>
    set((s) => {
      const home = s.projects.find((p) => p.tasks.some((t) => t.id === taskId))
      if (home && !canEditTask(s.currentUserId, home)) {
        return { ...s, toast: translate(s.lang, 'toast.onlyOrganizerDelete'), toastKind: 'danger' }
      }

      const projects = s.projects.map((p) =>
        p.tasks.some((t) => t.id === taskId)
          ? {
              ...p,
// Drop the task and every dependency that pointed at it, or the graph would keep an edge to a node that no longer exists.
              tasks: p.tasks
                .filter((t) => t.id !== taskId)
                .map((t) => ({ ...t, dependsOn: t.dependsOn.filter((d) => d !== taskId) })),
            }
          : p,
      )
      const surviving = projects.find((p) => p.id === home?.id)
      if (surviving) cloudWrite('deleteTask', () => updateCloudProject(surviving))
      return commit({ ...s, projects, editingTaskId: null, editingDraft: null })
    }),

  /*
   * Removing a whole project. Three gates:
   *  1. the row only renders the button for the creator (HistoryView),
   *  2. this action refuses anyone else even if called directly,
   *  3. the backend DELETE policy is `owner_id = auth.uid()`, and the cloud
   *     refresh after the write rebuilds the list from the server, so a
   *     refused delete reappears rather than lying locally.
   */
  deleteProject: (projectId) =>
    set((s) => {
      const project = s.projects.find((p) => p.id === projectId)
      if (!project) return s
      if (project.createdBy !== s.currentUserId) {
        return { ...s, toast: translate(s.lang, 'toast.onlyCreatorDelete'), toastKind: 'danger' }
      }
      const projects = s.projects.filter((p) => p.id !== projectId)
      const requests = s.requests.filter((r) => r.projectId !== projectId)
      const next = commit({
        ...s,
        projects,
        requests,
        teamProjectId:
          s.teamProjectId === projectId ? firstTeamProject(s.currentUserId, projects) : s.teamProjectId,
        personalProjectId: s.personalProjectId === projectId ? null : s.personalProjectId,
        toast: translate(s.lang, project.tasks.length === 1 ? 'toast.deletedOne' : 'toast.deleted', { name: project.name, n: project.tasks.length }),
        toastKind: 'success',
      })
      if (CLOUD_MODE) {
        cloudWrite('deleteProject', async () => {
          const gone = await deleteCloudProject(projectId)
          if (!gone) throw new Error('the server refused the delete')
          await pullCloudState()
        })
      }
      return next
    }),

  currentUser: () => {
    const s = get()
    return s.users.find((u) => u.id === s.currentUserId) ?? s.users[0]
  },

  project: (id) => get().projects.find((p) => p.id === id) ?? null,

  tasksOn: (day) => {
    const out: Array<{ task: Task; project: Project }> = []
    for (const project of get().projects) {
      for (const task of project.tasks) {
        if (task.date === day) out.push({ task, project })
      }
    }
    return out.sort((a, b) => timeKey(a.task).localeCompare(timeKey(b.task)))
  },

  insights: (projectId) => {
    const project = get().projects.find((p) => p.id === projectId)
    return project ? analyseDependencies(project.tasks, get().day) : new Map()
  },

  stats: (projectId) => {
    const project = get().projects.find((p) => p.id === projectId)
    return project
      ? projectStats(project, get().day)
      : {
          total: 0,
          done: 0,
          inProgress: 0,
          atRisk: 0,
          blocked: 0,
          todo: 0,
          working: 0,
          daysRemaining: 0,
          progressPct: 0,
        }
  },

  risks: (projectId) => {
    const project = get().projects.find((p) => p.id === projectId)
    return project ? risksAndAdvice(project, get().day) : []
  },

  analysis: (projectId) => {
    const project = get().projects.find((p) => p.id === projectId)
    return project
      ? taskAnalysis(project)
      : {
          taskCount: 0,
          totalHours: 0,
          spanDays: 0,
          bottleneck: null,
          slackHours: 0,
          summaryKey: 'analysis.roomy',
          summaryParams: {},
        }
  },

  wouldLoop: (projectId, taskId, dependsOnId) => {
    const project = get().projects.find((p) => p.id === projectId)
    if (project) return wouldCreateCycle(project.tasks, taskId, dependsOnId)
    const plan = get().plan
    return plan ? wouldCreateCycle(plan.tasks, taskId, dependsOnId) : taskId === dependsOnId
  },
  }
})

declare global {
  interface Window {
/* Exposed only in dev builds; the UI checks must not depend on it. */
    __EF?: { getState: () => Store }
  }
}

if (import.meta.env?.DEV) {
  window.__EF = { getState: () => useStore.getState() }
}

/*
 * Cross-window sync.
 *
 * Every window on this origin shares one localStorage record, but each window
 * keeps its own in-memory store, so a project saved in window A stayed invisible
 * in the already-open window B until it reloaded. The browser fires a `storage`
 * event in every *other* window when one writes, and that is the signal to pull
 * the shared records back in.
 *
 * Only the shared records merge. The signed-in identity, page and language are
 * per-window: another window signing in must not move this window's session.
 * The open project ids are re-checked so a window viewing a project that another
 * window deleted falls back the same way the selectors already do.
 */
try {
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key !== null && e.key !== STORAGE_KEY) return
    const shape = load()
    if (!shape) return
    useStore.setState((s) => {
      const teamGone = !shape.projects.some((p) => p.id === s.teamProjectId)
      const personalGone = s.personalProjectId !== null
        && !shape.projects.some((p) => p.id === s.personalProjectId)
      return {
        projects: shape.projects,
        users: shape.users,
        requests: shape.requests,
        teamProjectId: teamGone
          ? firstTeamProject(s.currentUserId, shape.projects)
          : s.teamProjectId,
        personalProjectId: personalGone ? null : s.personalProjectId,
      }
    })
  })
} catch {
  /* No window (node tests): the checks never rely on live sync here. */
}
