export const NAME = 'Kaps Reporting'

/** A solid K whose stem ends like a speech bubble: someone telling you the news. scripts/icons.mjs draws the same shape. */
export const Mark = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 2h6v15.5H7.4L3 22z" fill="var(--ink)" />
    <path d="M10.5 9 15.4 2h6.4l-6.2 7.75z" fill="var(--mark)" />
    <path d="m10.5 10.5 5.1-.75 6.2 7.75h-6.4z" fill="var(--mark)" opacity=".62" />
  </svg>
)
