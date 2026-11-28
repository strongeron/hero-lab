import { useEffect, useRef } from 'react'
import DitherPanel, { DitherPanelActions } from '../heroes/dither/DitherPanel'


/** The docked Design Panel: a header with the hero's actions (Shuffle, Copy,
 *  Reset) and a close button (no visible title: the toolbar's Design button
 *  names it), then the scrolling panel body. The header sits
 *  outside the scroll, so the actions are always in reach. Full width on phones (it overlays there; HeroLab drops the
 *  layout offset below `sm`), 320px from `sm` up (HeroLab's PANEL_WIDTH). */
export default function DesignPanel({ onClose, focusOnMount = false }: {
  onClose: () => void
  /** Move focus into the panel: set when the person opened it, not on page load. */
  focusOnMount?: boolean
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (focusOnMount) closeRef.current?.focus()
    // Mount only: focus moves in once, when the panel opens.
  }, [])
  return (
    <aside
      aria-label="Design Panel"
      data-design-panel
      className="fixed top-0 right-0 bottom-0 z-[1000] w-full sm:w-80 border-l bg-lab-panel border-lab-border flex flex-col overflow-hidden"
    >
      {/* No visible title: the toolbar's pressed "Design" button already names
          the panel next to it. The header is the actions and the close. The
          heading stays for screen readers. */}
      <div className="h-lab-bar flex items-center justify-between gap-2 pl-3 pr-3 border-b border-lab-border shrink-0">
        <h2 className="sr-only">Design Panel</h2>
        <DitherPanelActions />
        {/* 24px box, 44px hit area: on phones this is the way out of the overlay. */}
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close design panel"
          title="Close design panel (⌘/Ctrl + Shift + E)"
          className="relative before:absolute before:-inset-2.5 w-6 h-6 rounded-md flex items-center justify-center cursor-pointer bg-transparent border-0 text-lab-fg-subtle hover:text-lab-fg hover:bg-lab-fill-hover transition-colors lab-focus"
        >
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      {/* overscroll-contain: the page behind a full-width phone panel does not
          scroll along. max-sm:pb-24 clears the view bar and perf strip, which
          cover the panel's bottom on phones. */}
      <div className="flex-1 overflow-y-auto overscroll-contain min-h-0 max-sm:pb-24">
        <DitherPanel />
      </div>
    </aside>
  )
}
