/*
 * Brief composer — pure functions that turn a task list into a readable
 * briefing (email or paragraph) and into a Word-openable document.
 *
 * Everything here is deterministic string work over a Brief shape plus an
 * injected context (name/date resolvers and already-translated labels), so
 * the module imports no React, touches no DOM, and is fully unit-testable.
 * The UI owns state; this file owns the words.
 */

import type { Task } from '../domain/types'

export type BriefTone = 'formal' | 'natural'

export interface BriefTask {
  id: string
  name: string
  details: string
  ownerId: string
  date: string
  dependsOn: string[]
}

export interface Brief {
  source: 'plan' | 'project'
  projectId: string | null
  projectName: string
  tone: BriefTone
  tasks: BriefTask[]
}

export interface BriefLabels {
  subject: string /* "Subject" */
  greeting: string /* email opening line */
  closing: string /* email sign-off line */
  owner: string /* "owner" */
  due: string /* "due" */
  depends: string /* "after" */
  joiner: string /* separator between inline clauses */
}

export interface BriefContext {
  ownerName: (ownerId: string) => string
  dateLabel: (iso: string) => string
  labels: BriefLabels
}

export function briefTasksFrom(tasks: Task[]): BriefTask[] {
  return tasks.map((t) => ({
    id: t.id,
    name: t.name,
    details: t.details,
    ownerId: t.ownerId,
    date: t.date,
    dependsOn: [...t.dependsOn],
  }))
}

function line(task: BriefTask, index: number, ctx: BriefContext, brief: Brief): string {
  const owner = ctx.ownerName(task.ownerId)
  const due = ctx.dateLabel(task.date)
  const deps = task.dependsOn
    .map((id) => brief.tasks.find((t) => t.id === id)?.name)
    .filter((n): n is string => Boolean(n))
    .map((n) => `${ctx.labels.depends} "${n}"`)
    .join(', ')
  const head = `${index + 1}. ${task.name}`
  const meta = [owner ? `${ctx.labels.owner} ${owner}` : '', ` ${ctx.labels.due} ${due}`, deps].filter(Boolean)
  const body = task.details ? ` ${task.details}` : ''
  return `${head} — ${meta.join(', ')}.${body}`
}

/* One paragraph per task, wrapped in email furniture for the formal tone. */
export function buildBriefParagraphs(brief: Brief, ctx: BriefContext): string[] {
  const lines = brief.tasks.map((task, i) => line(task, i, ctx, brief))
  if (brief.tone === 'formal') {
    return [
      `${ctx.labels.subject}: ${brief.projectName}`,
      ctx.labels.greeting,
      ...lines,
      ctx.labels.closing,
    ]
  }
  return [`${brief.projectName}: ${lines.join(ctx.labels.joiner)}`]
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

/*
 * A Word-HTML container: Word and WPS open .doc files whose body is HTML,
 * which keeps the app dependency-free. Fonts declare an east-asian + latin
 * pair so both engines pick a real face; headings carry explicit sizes.
 */
export function buildBriefDocument(brief: Brief, ctx: BriefContext): string {
  const paragraphs = buildBriefParagraphs(brief, ctx)
  const title = escapeHtml(brief.projectName)
  const bodyHtml = paragraphs
    .map((p, i) => {
      const text = escapeHtml(p)
      if (brief.tone === 'formal' && i === 0) return `<h3 style="mso-style-textfill-flag: false;">${text}</h3>`
      return `<p style="font-size:12.0pt;">${text}</p>`
    })
    .join('\n')
  return [
    '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">',
    '<head><meta charset="utf-8"><title>' + title + '</title>',
    '<!--[if gte mso 9]><xml><o:WordDocument><o:View>Print</o:View></o:WordDocument></xml><![endif]-->',
    '<style>body{font-family:"SimSun","宋体",Calibri,serif;} h2{font-family:"Microsoft YaHei","微软雅黑",Calibri,sans-serif;font-size:16.0pt;} h3{font-size:13.0pt;} p{margin:6pt 0; line-height:1.5;}</style>',
    '</head><body>',
    `<h2>${title}</h2>`,
    bodyHtml,
    '</body></html>',
  ].join('\n')
}

/* Windows-legal file name: strip reserved characters, cap the length. */
export function briefFileName(projectName: string, day: string): string {
  const clean = projectName.replace(/[\\/:*?"<>|]/g, '-').trim().slice(0, 48)
  const stem = clean ? `${clean}-brief` : 'brief'
  return `${stem}-${day.replace(/-/g, '')}.doc`
}
