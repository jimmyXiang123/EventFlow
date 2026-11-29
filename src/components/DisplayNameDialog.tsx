/*
 * Display name dialog.
 *
 * Two doors, one component: right after a first email sign-up the app is
 * `setup` mode — the name is mandatory and the dialog cannot be dismissed;
 * from the sidebar it is `edit` mode — the person is renaming themselves and
 * may cancel. Both run the same rules: trim-and-collapse validation from
 * displayName.ts, a debounced check against the live directory for the
 * "already taken" warning, and the authoritative unique write on submit.
 */

import { useRef, useState } from 'react'
import { useStore } from '../state/projectStore'
import { useT } from '../i18n/useT'
import { validateDisplayName } from '../lib/displayName'
import { CLOUD_MODE } from '../lib/cloudConfig'
import { Dialog, Field } from './ui'

export function DisplayNameDialog({ mode }: { mode: 'setup' | 'edit' }) {
  const { t } = useT()
  const open = useStore((s) => (mode === 'setup' ? s.nameSetupOpen : s.renameOpen))
  const saving = useStore((s) => s.nameSetupSaving)
  const setDisplayName = useStore((s) => s.setDisplayName)
  const checkNameTaken = useStore((s) => s.checkNameTaken)
  const closeRename = useStore((s) => s.closeRename)
  const meName = useStore((s) => {
    const u = s.users.find((x) => x.id === s.currentUserId)
    return u?.name ?? ''
  })

  const [value, setValue] = useState(meName)
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const timer = useRef(0)

  /* Close is only meaningful in edit mode; setup cannot be dismissed. */
  const onClose = mode === 'setup' ? () => undefined : closeRename

  if (!open) return null

  const runCheck = (raw: string) => {
    const checked = validateDisplayName(raw)
    if (!checked.ok) {
      setError(t(checked.error))
      setChecking(false)
      return
    }
    setError(null)
    /* local prototype has no directory to collude with; skip the async warn */
    if (!CLOUD_MODE) return
    setChecking(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      void checkNameTaken(checked.name).then((taken) => {
        setChecking(false)
        if (taken) setError(t('name.taken'))
      })
    }, 350)
  }

  const change = (next: string) => {
    setValue(next)
    runCheck(next)
  }

  const submit = async () => {
    const failure = await setDisplayName(value)
    if (failure) setError(t(failure))
    /* on success the store flips the open flags and this unmounts */
  }

  const ok = validateDisplayName(value).ok && !checking && error !== t('name.taken')

  return (
    <Dialog
      title={mode === 'setup' ? t('name.titleChoose') : t('name.titleEdit')}
      onClose={onClose}
      dismissable={mode !== 'setup'}
      guide={mode === 'setup' ? 'name-setup' : 'name-edit'}
      footer={
        <>
          {mode !== 'setup' && (
            <button className="btn" type="button" onClick={closeRename} data-guide="name-cancel">
              {t('common.cancel')}
            </button>
          )}
          <button
            className="btn primary"
            type="button"
            disabled={!ok || saving}
            onClick={() => void submit()}
            data-guide="name-save"
          >
            {saving ? t('name.saving') : t('name.save')}
          </button>
        </>
      }
    >
      <p className="hint" data-guide="name-intro">
        {mode === 'setup' ? t('name.introSetup') : t('name.introEdit')}
      </p>
      <Field label={t('name.label')}>
        <input
          value={value}
          onChange={(e) => change(e.target.value)}
          placeholder={t('name.placeholder')}
          autoComplete="off"
          autoFocus
          data-guide="name-input"
        />
      </Field>
      <p className="hint" data-guide="name-rule">
        {checking ? t('name.checking') : t('name.rule')}
      </p>
      {error && (
        <p className="form-error" role="alert" data-guide="name-error">
          {error}
        </p>
      )}
    </Dialog>
  )
}
