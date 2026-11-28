/** Shows one of `options` in the space of the widest one: every option sits in
 *  the same grid cell and only `show` is visible, so swapping "Copy" for
 *  "Copied" or one template name for another never moves what comes after it.
 *  The hidden options are `aria-hidden`; only the shown one is read. */
export default function StableText({ options, show, className = '' }: {
  options: readonly string[]
  show: string
  className?: string
}) {
  return (
    <span className={`inline-grid shrink-0 ${className}`}>
      {options.map((o) => (
        <span key={o} className={`col-start-1 row-start-1 ${o === show ? '' : 'invisible'}`} aria-hidden={o === show ? undefined : true}>
          {o}
        </span>
      ))}
    </span>
  )
}
