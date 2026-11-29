/* Demo data. */

import type { Project, Task, User } from '../domain/types'
import { fromToday, todayIso } from './sourceAnalyser'

export const TODAY = todayIso()

const d = (offset: number) => fromToday(offset)

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()

const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function longDate(offset: number): string {
  const [y, m, day] = d(offset).split('-').map(Number)
  return `${day} ${MONTHS_LONG[m - 1]} ${y}`
}

export const USERS: User[] = [
  { id: 'u_jiawen', name: 'Jiawen Cai', initials: 'JC', role: 'coordinator', group: 'collab_coordinator' },
  { id: 'u_xinyu', name: 'Xinyu Wan', initials: 'XW', role: 'member', group: 'collab_member' },
  { id: 'u_nayun', name: 'Nayun Feng', initials: 'NF', role: 'member', group: 'individual_executor' },
  { id: 'u_jiale', name: 'Jiale Xiang', initials: 'JX', role: 'member', group: 'individual_optimizer' },
]

interface SeedTask {
  id: string
  name: string
  details: string
  offset: number
  start: string
  end: string
  owner: string
  status: Task['status']
  dependsOn?: string[]
  requirement?: string
}

function buildTasks(projectId: string, seeds: SeedTask[]): Task[] {
  return seeds.map((s) => ({
    id: s.id,
    projectId,
    name: s.name,
    details: s.details,
    date: d(s.offset),
    startTime: s.start,
    endTime: s.end,
    ownerId: s.owner,
    status: s.status,
    dependsOn: s.dependsOn ?? [],
    link: 'end' as const,
    requirement: s.requirement,
  }))
}

const FYP: SeedTask[] = [
  {
    id: 't_fyp_1',
    name: 'Understand requirement',
    details: 'Read the project handbook and list every deliverable.',
    offset: -13,
    start: '09:00',
    end: '11:00',
    owner: 'u_jiale',
    status: 'done',
  },
  {
    id: 't_fyp_2',
    name: 'Literature review',
    details: 'Screen twenty papers and note the three closest.',
    offset: -11,
    start: '09:00',
    end: '12:00',
    owner: 'u_jiale',
    status: 'done',
    dependsOn: ['t_fyp_1'],
  },
  {
    id: 't_fyp_3',
    name: 'Build proposal structure',
    details: 'One claim per section, with the evidence beside it.',
    offset: -9,
    start: '13:00',
    end: '16:00',
    owner: 'u_jiale',
    status: 'in_progress',
    dependsOn: ['t_fyp_2'],
  },
  {
    id: 't_fyp_4',
    name: 'Write draft',
    details: 'Body sections first, introduction and conclusion last.',
    offset: 0,
    start: '09:00',
    end: '11:00',
    owner: 'u_jiale',
    status: 'in_progress',
    dependsOn: ['t_fyp_3'],
  },
  {
    id: 't_fyp_5',
    name: 'Check and submit',
    details: 'Check every claim against a source, then format references.',
    offset: 3,
    start: '09:00',
    end: '11:00',
    owner: 'u_jiale',
    status: 'todo',
    dependsOn: ['t_fyp_4'],
  },
]

const FMP: SeedTask[] = [
  {
    id: 't_fmp_1',
    name: 'Frame the problem',
    details: 'State the gap in one paragraph and why it matters.',
    offset: -2,
    start: '10:00',
    end: '12:00',
    owner: 'u_jiale',
    status: 'done',
  },
  {
    id: 't_fmp_2',
    name: 'Draft the brief',
    details: 'Two pages covering aim, method and timeline.',
    offset: 0,
    start: '15:00',
    end: '17:00',
    owner: 'u_jiale',
    status: 'at_risk',
    dependsOn: ['t_fmp_1'],
  },
  {
    id: 't_fmp_3',
    name: 'Cost table',
    details: 'Equipment, travel and consumables, with quotes.',
    offset: 4,
    start: '09:00',
    end: '11:00',
    owner: 'u_jiale',
    status: 'todo',
    dependsOn: ['t_fmp_2'],
  },
  {
    id: 't_fmp_4',
    name: 'Supervisor review',
    details: 'Send the draft a week before the deadline, not after.',
    offset: 7,
    start: '14:00',
    end: '15:00',
    owner: 'u_jiale',
    status: 'todo',
    dependsOn: ['t_fmp_3'],
  },
  {
    id: 't_fmp_5',
    name: 'Submit the brief',
    details: 'Upload the PDF and keep the receipt.',
    offset: 17,
    start: '09:00',
    end: '10:00',
    owner: 'u_jiale',
    status: 'todo',
    dependsOn: ['t_fmp_4'],
  },
]

const INTERN: SeedTask[] = [
  {
    id: 't_int_1',
    name: 'Read the role description',
    details: 'Note the five things the reviewers ask for.',
    offset: -15,
    start: '09:00',
    end: '10:00',
    owner: 'u_jiale',
    status: 'done',
  },
  {
    id: 't_int_2',
    name: 'Update the CV',
    details: 'Cut anything that does not match this role.',
    offset: 0,
    start: '13:00',
    end: '15:00',
    owner: 'u_xinyu',
    status: 'todo',
    dependsOn: ['t_int_1'],
  },
  {
    id: 't_int_3',
    name: 'Write the statement',
    details: 'Answer the three questions in the order they are asked.',
    offset: 1,
    start: '09:00',
    end: '12:00',
    owner: 'u_jiale',
    status: 'todo',
    dependsOn: ['t_int_2'],
  },
  {
    id: 't_int_4',
    name: 'Ask for a reference',
    details: 'Ask two weeks early and send the deadline with the request.',
    offset: 5,
    start: '10:00',
    end: '11:00',
    owner: 'u_jiale',
    status: 'todo',
    dependsOn: ['t_int_3'],
  },
  {
    id: 't_int_5',
    name: 'Submit the application',
    details: 'Upload the CV and statement, then save the confirmation.',
    offset: 13,
    start: '09:00',
    end: '10:00',
    owner: 'u_jiale',
    status: 'todo',
    dependsOn: ['t_int_4'],
  },
]

const DISS: SeedTask[] = [
  {
    id: 't_dis_1',
    name: 'Collect twenty papers',
    details: 'Search two databases and export the results.',
    offset: -8,
    start: '09:00',
    end: '12:00',
    owner: 'u_jiale',
    status: 'done',
  },
  {
    id: 't_dis_2',
    name: 'Screen by abstract',
    details: 'Keep the ones that answer the question, note why the rest go.',
    offset: -4,
    start: '13:00',
    end: '15:00',
    owner: 'u_jiale',
    status: 'done',
    dependsOn: ['t_dis_1'],
  },
  {
    id: 't_dis_3',
    name: 'Review related work',
    details: 'Group the papers into three themes and find the gap.',
    offset: 0,
    start: '13:00',
    end: '15:00',
    owner: 'u_jiale',
    status: 'todo',
    dependsOn: ['t_dis_2'],
  },
  {
    id: 't_dis_4',
    name: 'Group notes into themes',
    details: 'One page per theme, with the strongest quote from each paper.',
    offset: 6,
    start: '10:00',
    end: '12:00',
    owner: 'u_jiale',
    status: 'todo',
    dependsOn: ['t_dis_3'],
  },
  {
    id: 't_dis_5',
    name: 'Write the outline',
    details: 'One claim per paragraph, with the evidence beside it.',
    offset: 12,
    start: '09:00',
    end: '12:00',
    owner: 'u_jiale',
    status: 'todo',
    dependsOn: ['t_dis_4'],
  },
]

const ADS: SeedTask[] = [
  {
    id: 't_ads_1',
    name: 'Agree the narrative',
    details: 'Decide the order of the sections before anyone writes slides.',
    offset: -10,
    start: '09:00',
    end: '11:00',
    owner: 'u_jiawen',
    status: 'done',
  },
  {
    id: 't_ads_2',
    name: 'Collect the case study data',
    details: 'Interview notes and the two datasets from the pilot study.',
    offset: -8,
    start: '13:00',
    end: '16:00',
    owner: 'u_xinyu',
    status: 'blocked',
    dependsOn: ['t_ads_1'],
  },
  {
    id: 't_ads_3',
    name: 'Draft the slide outline',
    details: 'One line per slide, with the speaker for each section.',
    offset: -7,
    start: '09:00',
    end: '11:00',
    owner: 'u_nayun',
    status: 'done',
    dependsOn: ['t_ads_1'],
  },
  {
    id: 't_ads_4',
    name: 'Build the slides',
    details: 'Shared visual style, one point per slide.',
    offset: 0,
    start: '12:00',
    end: '14:00',
    owner: 'u_nayun',
    status: 'in_progress',
    dependsOn: ['t_ads_2', 't_ads_3'],
  },
  {
    id: 't_ads_5',
    name: 'Rehearse end to end',
    details: 'Run through with a timer and practise the hand-overs.',
    offset: 4,
    start: '14:00',
    end: '16:00',
    owner: 'u_jiawen',
    status: 'todo',
    dependsOn: ['t_ads_4'],
  },
  {
    id: 't_ads_6',
    name: 'Deliver and collect feedback',
    details: 'Present to the group, then note what to reuse next time.',
    offset: 7,
    start: '09:00',
    end: '10:00',
    owner: 'u_jiawen',
    status: 'todo',
    dependsOn: ['t_ads_5'],
  },
]

const CSI: SeedTask[] = [
  {
    id: 't_csi_1',
    name: 'Build the paper prototype',
    details: 'Seven screens, hand-drawn, with movable cards and overlays.',
    offset: -6,
    start: '09:00',
    end: '13:00',
    owner: 'u_jiawen',
    status: 'done',
  },
  {
    id: 't_csi_2',
    name: 'Record the walkthrough video',
    details: 'Script the sequence first, then film the seven screens in order.',
    offset: -3,
    start: '14:00',
    end: '17:00',
    owner: 'u_nayun',
    status: 'in_progress',
    dependsOn: ['t_csi_1'],
  },
  {
    id: 't_csi_3',
    name: 'Write the report',
    details: 'Fit the seven sections into fifteen pages, APA style.',
    offset: -1,
    start: '09:00',
    end: '12:00',
    owner: 'u_xinyu',
    status: 'at_risk',
    dependsOn: ['t_csi_1'],
  },
  {
    id: 't_csi_4',
    name: 'Check against the marking criteria',
    details: 'Read the template questions again and mark what is missing.',
    offset: 1,
    start: '09:00',
    end: '11:00',
    owner: 'u_jiale',
    status: 'todo',
    dependsOn: ['t_csi_3'],
  },
  {
    id: 't_csi_5',
    name: 'Submit report and video',
    details: 'Both files by 23:59 the same evening.',
    offset: 2,
    start: '15:00',
    end: '16:00',
    owner: 'u_jiawen',
    status: 'todo',
    dependsOn: ['t_csi_2', 't_csi_4'],
  },
]

const LAB: SeedTask[] = [
  {
    id: 't_lab_1',
    name: 'Book the induction room',
    details: 'Two hours, twelve seats, projector working.',
    offset: -4,
    start: '09:00',
    end: '10:00',
    owner: 'u_jiawen',
    status: 'done',
  },
  {
    id: 't_lab_2',
    name: 'Read the safety handbook',
    details: 'Note the three rules that the quiz will test.',
    offset: -2,
    start: '10:00',
    end: '12:00',
    owner: 'u_xinyu',
    status: 'done',
    dependsOn: ['t_lab_1'],
  },
  {
    id: 't_lab_3',
    name: 'Prepare the induction quiz',
    details: 'Ten questions, answers on a separate sheet.',
    offset: 0,
    start: '09:00',
    end: '10:30',
    owner: 'u_xinyu',
    status: 'todo',
    dependsOn: ['t_lab_2'],
  },
  {
    id: 't_lab_4',
    name: 'Run the induction session',
    details: 'Walk through the handbook, then run the quiz.',
    offset: 2,
    start: '09:00',
    end: '12:00',
    owner: 'u_jiawen',
    status: 'todo',
    dependsOn: ['t_lab_3'],
  },
  {
    id: 't_lab_5',
    name: 'File the signed forms',
    details: 'Scan the forms and send them to the safety office.',
    offset: 5,
    start: '14:00',
    end: '15:00',
    owner: 'u_jiawen',
    status: 'todo',
    dependsOn: ['t_lab_4'],
  },
]

const ROBOT: SeedTask[] = [
  {
    id: 't_rob_1',
    name: 'Read the competition rules',
    details: 'Size limits, weight limits and the scoring table.',
    offset: -11,
    start: '09:00',
    end: '11:00',
    owner: 'u_nayun',
    status: 'done',
  },
  {
    id: 't_rob_2',
    name: 'Split the build into subsystems',
    details: 'Drive base, arm, sensors and power, one owner each.',
    offset: -7,
    start: '10:00',
    end: '12:00',
    owner: 'u_nayun',
    status: 'done',
    dependsOn: ['t_rob_1'],
  },
  {
    id: 't_rob_3',
    name: 'Draft the sponsor email',
    details: 'One page: what we are building, what we need, when we need it.',
    offset: 0,
    start: '10:00',
    end: '11:30',
    owner: 'u_nayun',
    status: 'in_progress',
    dependsOn: ['t_rob_2'],
  },
  {
    id: 't_rob_4',
    name: 'Check the battery packs',
    details: 'Cycle test each pack and mark the weak ones.',
    offset: 0,
    start: '16:00',
    end: '17:30',
    owner: 'u_nayun',
    status: 'todo',
    dependsOn: ['t_rob_3'],
  },
  {
    id: 't_rob_5',
    name: 'Assemble the drive base',
    details: 'Frame, motors and wiring, then a short test run.',
    offset: 8,
    start: '09:00',
    end: '13:00',
    owner: 'u_jiale',
    status: 'todo',
    dependsOn: ['t_rob_2'],
  },
  {
    id: 't_rob_6',
    name: 'Test the full run',
    details: 'Time three runs and fix what fails.',
    offset: 22,
    start: '09:00',
    end: '12:00',
    owner: 'u_jiawen',
    status: 'todo',
    dependsOn: ['t_rob_5'],
  },
]

/* Who created each demo project. */
export function seedProjects(): Project[] {
  return [
    {
      id: 'p_fyp',
      name: 'FYP 2026',
      kind: 'personal',
      createdBy: 'u_jiawen',
      startDate: d(-13),
      endDate: d(4),
      favourite: false,
      lastOpened: hoursAgo(2),
      tasks: buildTasks('p_fyp', FYP),
    },
    {
      id: 'p_fmp',
      name: 'FMP 2027',
      kind: 'personal',
      createdBy: 'u_jiawen',
      startDate: d(-2),
      endDate: d(21),
      favourite: false,
      lastOpened: hoursAgo(21),
      tasks: buildTasks('p_fmp', FMP),
    },
    {
      id: 'p_intern',
      name: 'Summer Internship Application',
      kind: 'personal',
      createdBy: 'u_jiawen',
      startDate: d(-15),
      endDate: d(14),
      favourite: true,
      lastOpened: hoursAgo(3),
      tasks: buildTasks('p_intern', INTERN),
    },
    {
      id: 'p_diss',
      name: 'Dissertation Reading Plan',
      kind: 'personal',
      createdBy: 'u_jiawen',
      startDate: d(-8),
      endDate: d(35),
      favourite: false,
      lastOpened: hoursAgo(50),
      tasks: buildTasks('p_diss', DISS),
    },
    {
      id: 'p_ads401',
      name: 'ADS401 Presentation',
      kind: 'team',
      createdBy: 'u_nayun',
      startDate: d(-10),
      endDate: d(8),
      favourite: false,
      lastOpened: hoursAgo(32),
      tasks: buildTasks('p_ads401', ADS),
    },
    {
      id: 'p_csi405',
      name: 'CSI405 CW2',
      kind: 'team',
      createdBy: 'u_jiawen',
      startDate: d(-6),
      endDate: d(2),
      favourite: true,
      lastOpened: hoursAgo(1),
      tasks: buildTasks('p_csi405', CSI),
    },
    {
      id: 'p_lab',
      name: 'Lab Safety Induction',
      kind: 'team',
      createdBy: 'u_xinyu',
      startDate: d(-4),
      endDate: d(6),
      favourite: false,
      lastOpened: hoursAgo(47),
      tasks: buildTasks('p_lab', LAB),
    },
    {
      id: 'p_robot',
      name: 'Robotics Competition',
      kind: 'team',
      createdBy: 'u_jiale',
      startDate: d(-11),
      endDate: d(29),
      favourite: false,
      lastOpened: hoursAgo(44),
      tasks: buildTasks('p_robot', ROBOT),
    },
  ]
}

/* Requirement examples offered in the create-task dialog. */
export const SAMPLE_REQUIREMENTS: Array<{ label: { en: string; zh: string }; text: string }> = [
  {
    label: { en: 'Coursework brief', zh: '课程任务书' },
    text: `Deliver a 12-minute presentation plus 5 minutes of questions. Submit the slide deck as PDF by ${longDate(11)} before 17:00. The presentation should cover the motivation, the related work, the target users and a walkthrough of the design. Marks are awarded for clarity, evidence and how well each member contributes.`,
  },
  {
    label: { en: 'Literature review', zh: '文献综述' },
    text: `Write a 2500-word literature review on attention in collaborative interfaces. Cite at least fifteen sources in APA style and submit the essay by ${longDate(57)}.`,
  },
  {
    label: { en: 'Research proposal', zh: '开题任务' },
    text: `Write a 3000-word research proposal. It must state the research gap, review related work, describe the method, and give a plan for eight months. Submit by ${longDate(65)}.`,
  },
  {
    label: { en: 'Event notice', zh: '活动通知' },
    text: `We are running the department open day on ${longDate(23)}. Book a venue for 120 people, agree the budget with the office, invite two alumni speakers, and open registration two weeks before the event.`,
  },
  {
    label: { en: 'Internship application', zh: '实习申请' },
    text: `Apply for the summer research internship. Submit a CV, a one-page statement answering the three questions in the advert, and one academic reference. The deadline is ${longDate(14)}.`,
  },
  {
    label: { en: 'Chat message (Chinese)', zh: '聊天消息（中文）' },
    text: `这周五之前要把实验室的报销材料整理好交到财务。需要先收集每个人的发票，再按项目分类，最后填报销单扫描上传。截止时间是 ${longDate(3)}。`,
  },
  {
    label: { en: 'Messy email', zh: '格式不规整的邮件' },
    text: `From: ops@example.org
To: team@example.org
Subject: Re: venue handover

> On Monday the facilities office wrote:
> the room list is still being checked.

Hi all, a few loose ends before the handover:
1) Confirm the room booking and the projector.
- Send the updated floor plan to the volunteers
* Ask two speakers to confirm their slots
Please send the final pack before ${longDate(9)}. Thanks!`,
  },
  {
    label: { en: 'Mixed-language email', zh: '多语种混排邮件' },
    text: `件名：共同発表の準備について

皆さん、以下をお願いします。
・会場の予約を確定してください / 予約確認をお願いします
- Prepare the slide deck and send it to the reviewers
1) Recoger los formularios de consentimiento antes de la reunión
締切は ${longDate(12)} です。Please double-check the list before submission.`,
  },
]
