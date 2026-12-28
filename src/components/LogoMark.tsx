/** EquiSkill's own mark: an E whose bars grow like steps. Decorative, because the name is always beside it. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <rect width="48" height="48" fill="#ffffff" />
      <rect x="9" y="9" width="7" height="30" fill="#0b2a5b" />
      <rect x="19" y="9" width="20" height="7" fill="#f58220" />
      <rect x="19" y="20.5" width="14" height="7" fill="#0b2a5b" />
      <rect x="19" y="32" width="8" height="7" fill="#0b2a5b" />
    </svg>
  );
}
