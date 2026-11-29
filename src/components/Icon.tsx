/* One icon set. */

import type { ReactNode } from 'react'

export type IconName =
  | 'home'
  | 'folder'
  | 'users'
  | 'clock'
  | 'star'
  | 'star-filled'
  | 'alert'
  | 'octagon'
  | 'check'
  | 'info'
  | 'x'
  | 'chevron-left'
  | 'chevron-right'
  | 'plus'
  | 'refresh'
  | 'link'
  | 'mark'
  | 'log-out'
  | 'grip'
  | 'pencil'
  | 'calendar'
  | 'trash'
  | 'chevron-up'
  | 'chevron-down'

const PATHS: Record<IconName, ReactNode> = {
  home: (
    <>
      <path d="M3.5 10.6 12 4l8.5 6.6V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-6.2H9.2v6.2H5A1.5 1.5 0 0 1 3.5 19z" />
    </>
  ),
  folder: (
    <path d="M3.5 7.6A1.6 1.6 0 0 1 5.1 6h3.4l2 2.4h8.4A1.6 1.6 0 0 1 20.5 10v7.4a1.6 1.6 0 0 1-1.6 1.6H5.1a1.6 1.6 0 0 1-1.6-1.6z" />
  ),
  users: (
    <>
      <path d="M14.5 19.5v-1.6a3.4 3.4 0 0 0-3.4-3.4H7a3.4 3.4 0 0 0-3.4 3.4v1.6" />
      <circle cx="9" cy="8.2" r="3.2" />
      <path d="M16.6 5.4a3.2 3.2 0 0 1 0 6M20.5 19.5v-1.6a3.4 3.4 0 0 0-2.5-3.3" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 7.4V12l3.1 2" />
    </>
  ),
  star: <path d="M12 3.8l2.55 5.2 5.7.83-4.13 4.02.98 5.68L12 16.85l-5.1 2.68.98-5.68-4.13-4.02 5.7-.83z" />,
  'star-filled': (
    <path
      d="M12 3.8l2.55 5.2 5.7.83-4.13 4.02.98 5.68L12 16.85l-5.1 2.68.98-5.68-4.13-4.02 5.7-.83z"
      fill="currentColor"
      stroke="none"
    />
  ),
  alert: (
    <>
      <path d="M10.3 5.3 2.9 18a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 5.3a2 2 0 0 0-3.4 0z" />
      <path d="M12 9.6v4M12 16.8h.01" />
    </>
  ),
  octagon: (
    <>
      <path d="M8.7 3.5h6.6l5.2 5.2v6.6l-5.2 5.2H8.7l-5.2-5.2V8.7z" />
      <path d="M9.6 9.6l4.8 4.8M14.4 9.6l-4.8 4.8" />
    </>
  ),
  check: <path d="M4.6 12.6l4.9 4.9L19.4 7.6" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 11.2v5M12 8h.01" />
    </>
  ),
  x: <path d="M6.4 6.4l11.2 11.2M17.6 6.4 6.4 17.6" />,
  'chevron-left': <path d="M14.4 5.6 8 12l6.4 6.4" />,
  'chevron-right': <path d="M9.6 5.6 16 12l-6.4 6.4" />,
  plus: <path d="M12 5.4v13.2M5.4 12h13.2" />,
  refresh: (
    <>
      <path d="M19.6 12a7.6 7.6 0 1 1-2.4-5.5" />
      <path d="M19.9 4.6v4.2h-4.2" />
    </>
  ),
  link: (
    <>
      <path d="M9.8 14.2 14.2 9.8" />
      <path d="M11.4 6.9 13 5.3a4.2 4.2 0 0 1 5.9 5.9l-1.6 1.6" />
      <path d="M12.6 17.1 11 18.7a4.2 4.2 0 0 1-5.9-5.9l1.6-1.6" />
    </>
  ),
  mark: <path d="M4.8 8h14.4M4.8 12h9.6M4.8 16h14.4" strokeWidth="2.2" />,

  'log-out': (
    <>
      <path d="M13 4H6.5A1.5 1.5 0 0 0 5 5.5v13A1.5 1.5 0 0 0 6.5 20H13" />
      <path d="M16 8l4 4-4 4M20 12H10" />
    </>
  ),
  grip: (
    <>
      <circle cx="9" cy="6" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="15" cy="6" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="9" cy="18" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="15" cy="18" r="1.15" fill="currentColor" stroke="none" />
    </>
  ),
  pencil: (
    <>
      <path d="M4.5 19.5h3.2l9.4-9.4-3.2-3.2-9.4 9.4z" />
      <path d="M14 5.6l3.2 3.2 1.9-1.9a1.5 1.5 0 0 0 0-2.2l-1-1a1.5 1.5 0 0 0-2.2 0z" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.6" y="5.4" width="16.8" height="15" rx="2" />
      <path d="M3.6 10h16.8M8 3.6v3.6M16 3.6v3.6" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 6.6h15M9.8 3.6h4.4M6.6 6.6l.9 12.2a1.6 1.6 0 0 0 1.6 1.5h5.8a1.6 1.6 0 0 0 1.6-1.5l.9-12.2" />
      <path d="M10.3 10.4v6.4M13.7 10.4v6.4" />
    </>
  ),
  'chevron-up': <path d="M5.6 14.4 12 8l6.4 6.4" />,
  'chevron-down': <path d="M5.6 9.6 12 16l6.4-6.4" />,
}

export function Icon({
  name,
  size = 16,
  strokeWidth = 1.75,
  className,
}: {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
}) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  )
}
