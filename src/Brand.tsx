export const NAME = 'Kaps Reporting'

/** A K whose arms are the red track from the diagrams. */
export const Mark = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18.5 3.5 7.5 12l11 8.5" stroke="var(--mark)" /><path d="M5 3.5v17" stroke="var(--ink)" />
  </svg>
)
