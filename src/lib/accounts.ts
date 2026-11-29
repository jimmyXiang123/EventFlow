/* Demo accounts for the simulated sign-in. */

export interface DemoAccount {
  userId: string
  username: string
  password: string
  persona: { en: string; zh: string }
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    userId: 'u_jiawen',
    username: 'jiawen',
    password: 'flow2026',
    persona: { en: 'Coordinator', zh: '协调者' },
  },
  {
    userId: 'u_xinyu',
    username: 'xinyu',
    password: 'flow2026',
    persona: { en: 'Member', zh: '成员' },
  },
  {
    userId: 'u_nayun',
    username: 'nayun',
    password: 'flow2026',
    persona: { en: 'Task executor', zh: '任务执行者' },
  },
  {
    userId: 'u_jiale',
    username: 'jiale',
    password: 'flow2026',
    persona: { en: 'Workflow optimizer', zh: '流程优化者' },
  },
]

export function findAccount(username: string, password: string): DemoAccount | null {
  const name = username.trim().toLowerCase()
  return DEMO_ACCOUNTS.find((a) => a.username === name && a.password === password) ?? null
}
