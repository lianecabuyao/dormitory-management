/** DormiSync logo: a small dormitory building on the brand-green tile. */
export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <BuildingShape />
      </svg>
    </span>
  )
}

/** The building drawn in a 24×24 box (shared with public/favicon.svg). */
function BuildingShape() {
  return (
    <>
      <path d="M12 3.2 21.5 10v1.4H2.5V10z" fill="#fff" />
      <rect x="4.5" y="11" width="15" height="9.8" rx="0.6" fill="#fff" />
      <circle cx="12" cy="8.2" r="1.25" fill="var(--primary)" />
      <rect x="6.6" y="12.8" width="2.8" height="2.6" rx="0.4" fill="var(--primary)" />
      <rect x="14.6" y="12.8" width="2.8" height="2.6" rx="0.4" fill="var(--primary)" />
      <rect x="6.6" y="16.6" width="2.8" height="2.6" rx="0.4" fill="var(--primary)" />
      <rect x="14.6" y="16.6" width="2.8" height="2.6" rx="0.4" fill="var(--primary)" />
      <path d="M10.4 20.8v-4.6a1.6 1.6 0 0 1 3.2 0v4.6z" fill="var(--primary)" />
    </>
  )
}
