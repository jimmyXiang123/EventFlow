/* The sign-in screen: real accounts in cloud mode, the demo picker locally. */

import { useState } from 'react'
import type { FormEvent } from 'react'
import { useStore } from '../state/projectStore'
import { useT } from '../i18n/useT'
import { Icon } from './Icon'
import { DEMO_ACCOUNTS } from '../lib/accounts'
import { CLOUD_MODE } from '../lib/cloudConfig'

export function LoginView() {
  return CLOUD_MODE ? <CloudLogin /> : <DemoLogin />
}

/* The original prototype door: four built-in accounts. */
function DemoLogin() {
  const login = useStore((s) => s.login)
  const loginError = useStore((s) => s.loginError)
  const { t, lang } = useT()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    login(username, password)
  }

  return (
    <div className="login-screen" data-guide="login-screen">
      <div className="login-card">
        <div className="login-brand">
          <span className="brand-mark" aria-hidden="true">
            <Icon name="mark" size={16} />
          </span>
          <span className="brand-name">EventFlow</span>
        </div>

        <h1>{t('account.welcome')}</h1>
        <p className="login-intro">{t('account.intro')}</p>

        <form className="login-form" onSubmit={submit}>
          <label className="field">
            <span className="label">{t('account.username')}</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              data-guide="login-user"
            />
          </label>
          <label className="field">
            <span className="label">{t('account.password')}</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              data-guide="login-pass"
            />
          </label>

          {loginError && (
            <div className="alert alert-danger" role="alert" data-guide="login-error">
              <span className="alert-icon" aria-hidden="true">
                <Icon name="alert" size={15} />
              </span>
              <span className="alert-body">{t(loginError)}</span>
            </div>
          )}

          <button className="btn primary login-submit" type="submit" data-guide="login-submit">
            {t('account.submit')}
          </button>
        </form>

        <details className="login-accounts" data-guide="login-accounts">
          <summary>{t('account.demo')}</summary>
          <p className="hint">{t('account.demoHint')}</p>
          <table>
            <thead>
              <tr>
                <th>{t('account.username')}</th>
                <th>{t('account.password')}</th>
                <th>{t('history.relation')}</th>
              </tr>
            </thead>
            <tbody>
              {DEMO_ACCOUNTS.map((a) => (
                <tr key={a.userId}>
                  <td className="mono">{a.username}</td>
                  <td className="mono">{a.password}</td>
                  <td>{a.persona[lang]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
    </div>
  )
}

/*
 * Real accounts.
 *
 * Two doors, both standard: a WorkBuddy account (one click, OAuth), or an
 * email that receives a verification code. The code signs existing users in
 * directly and registers new ones; a new user may also set a password in the
 * same step, which then unlocks the password form on later visits.
 */
function CloudLogin() {
  const { t } = useT()
  const sendEmailCode = useStore((s) => s.sendEmailCode)
  const verifyEmailCode = useStore((s) => s.verifyEmailCode)
  const loginWithPassword = useStore((s) => s.loginWithPassword)
  const signInWithWorkBuddy = useStore((s) => s.signInWithWorkBuddy)
  const loginError = useStore((s) => s.loginError)
  const raiseToast = useStore((s) => s.raiseToast)

  const [email, setEmail] = useState('')
  const [pending, setPending] = useState<{ verificationId: string; isExistingUser: boolean } | null>(null)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  /* Known keys translate; anything the provider said shows as it arrived. */
  const known = (value: string): string => {
    if (value === 'account.badEmail') return t('account.badEmail')
    if (value === 'cloud.notActive') return t('cloud.notActive')
    if (value === 'cloud.noSession') return t('cloud.noSession')
    /* the provider's two loudest failures deserve localized words too */
    if (/incorrect password|password incorrect/i.test(value)) return t('auth.toastSignInFailed')
    if (/invalid|expired/i.test(value) && /code|otp/i.test(value)) return t('auth.toastCodeFailed')
    return value
  }

  const show = (value: string | null): value is string => {
    if (typeof value === 'string') {
      const text = known(value)
      setError(text)
      /* the pill answers even the paths that never reach a red banner */
      raiseToast(text, 'danger')
      return true
    }
    return false
  }

  const send = async () => {
    setError(null)
    setBusy(true)
    const result = await sendEmailCode(email)
    setBusy(false)
    if (typeof result === 'string') {
      setError(known(result))
      return
    }
    setPending(result)
  }

  const verify = async (e: FormEvent) => {
    e.preventDefault()
    if (!pending) {
      setError(t('account.emailFirst'))
      return
    }
    setBusy(true)
    const failure = await verifyEmailCode(
      email,
      code,
      pending.verificationId,
      pending.isExistingUser,
      password,
    )
    setBusy(false)
    if (show(failure)) return
    /* on success the store holds the session and App renders the work view */
  }

  const byPassword = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const failure = await loginWithPassword(email, password)
    setBusy(false)
    show(failure)
  }

  const byWorkBuddy = async () => {
    setError(null)
    setBusy(true)
    const failure = await signInWithWorkBuddy()
    /* on success this tab navigates away; busy simply stays true */
    if (failure !== null) setBusy(false)
    show(failure)
  }

  const editEmail = () => {
    setPending(null)
    setCode('')
    setError(null)
  }

  const shownError = error ?? (loginError ? t(loginError) : null)

  return (
    <div className="login-screen" data-guide="login-screen">
      <div className="login-card">
        <div className="login-brand">
          <span className="brand-mark" aria-hidden="true">
            <Icon name="mark" size={16} />
          </span>
          <span className="brand-name">EventFlow</span>
        </div>

        <h1>{t('account.welcome')}</h1>
        <p className="login-intro">{t('account.intro')}</p>

        <button
          className="btn primary login-workbuddy"
          type="button"
          onClick={byWorkBuddy}
          disabled={busy}
          data-guide="login-workbuddy"
        >
          {t('account.workbuddy')}
        </button>

        <div className="login-or" aria-hidden="true">
          <span>{t('account.or')}</span>
        </div>

        {!pending ? (
          <>
            <div className="login-form">
              <label className="field">
                <span className="label">{t('account.email')}</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setError(null)
                  }}
                  autoComplete="email"
                  autoFocus
                  data-guide="login-email"
                />
              </label>
              <button
                className="btn primary"
                type="button"
                onClick={send}
                disabled={busy || email.trim().length === 0}
                data-guide="login-send-code"
              >
                {busy ? t('account.sending') : t('account.sendCode')}
              </button>
            </div>

            <form className="login-form" onSubmit={byPassword}>
              <label className="field">
                <span className="label">{t('account.password')}</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  data-guide="login-pass"
                />
              </label>
              <button
                className="btn"
                type="submit"
                disabled={busy || email.trim().length === 0 || password.length === 0}
                data-guide="login-password-submit"
              >
                {t('account.passwordLogin')}
              </button>
            </form>
          </>
        ) : (
          <form className="login-form" onSubmit={verify}>
            <p className="hint" data-guide="login-code-sent">
              {t('account.codeSent')}{' '}
              <button className="btn link" type="button" onClick={editEmail} data-guide="login-edit-email">
                {t('common.edit')}
              </button>
            </p>
            <label className="field">
              <span className="label">{t('account.code')}</span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                data-guide="login-code"
              />
            </label>
            {!pending.isExistingUser && (
              <label className="field">
                <span className="label">{t('account.setPassword')}</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  data-guide="login-new-password"
                />
              </label>
            )}
            <button
              className="btn primary"
              type="submit"
              disabled={busy || code.trim().length === 0}
              data-guide="login-verify"
            >
              {busy ? t('account.verifying') : t('account.verify')}
            </button>
          </form>
        )}

        {shownError && (
          <div className="alert alert-danger" role="alert" data-guide="login-error">
            <span className="alert-icon" aria-hidden="true">
              <Icon name="alert" size={15} />
            </span>
            <span className="alert-body">{shownError}</span>
          </div>
        )}

        <p className="hint" data-guide="login-cloud-hint">{t('account.cloudHint')}</p>
      </div>
    </div>
  )
}
