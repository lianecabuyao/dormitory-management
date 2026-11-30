/**
 * Occupied (dark green), held (light green) and free (pale track) beds as one thin bar.
 * Always shown next to written numbers, so the colors are never the only cue.
 */
export function BedMeter({ occupied, held, total }: { occupied: number; held: number; total: number }) {
  const pct = (n: number) => (total > 0 ? (n / total) * 100 : 0)
  const free = Math.max(0, total - occupied - held)
  return (
    <span className="bed-meter" role="img" aria-label={`${occupied} occupied, ${held} held, ${free} free of ${total} beds`}>
      {occupied > 0 && <span className="bed-meter-occupied" style={{ width: `${pct(occupied)}%` }} />}
      {held > 0 && <span className="bed-meter-held" style={{ width: `${pct(held)}%` }} />}
    </span>
  )
}
