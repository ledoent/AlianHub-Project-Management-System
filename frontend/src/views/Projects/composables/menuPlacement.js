const EDGE = 8;
const GAP = 4;

/* The window a menu may use. A phone's tab bar lies over the page, so `end` is where it starts. */
export function menuViewport() {
    const bar = document.querySelector(".ah-tabbar")?.getBoundingClientRect();
    return { width: window.innerWidth, height: window.innerHeight, end: bar?.height ? bar.top : window.innerHeight };
}

/* Fixed-position coordinates for a menu hanging off a button: below it when the whole menu
 * fits there, above it when that fits, otherwise against the end of the window so no
 * item is cut off. */
export function placeMenu(anchor, size, viewport) {
    const end = viewport.end ?? viewport.height;
    const horizontal = anchor.right - size.width < EDGE
        ? { left: `${EDGE}px` }
        : { right: `${Math.max(EDGE, viewport.width - anchor.right)}px` };
    if (anchor.bottom + GAP + size.height <= end - EDGE) return { top: `${anchor.bottom + GAP}px`, ...horizontal };
    if (anchor.top - GAP - size.height >= EDGE) return { bottom: `${viewport.height - anchor.top + GAP}px`, ...horizontal };
    const room = end - 2 * EDGE;
    return { top: `${Math.max(EDGE, end - EDGE - size.height)}px`, ...horizontal, ...(end < viewport.height && size.height > room && { maxHeight: `${room}px` }) };
}

/* For a menu that stays in the flow of its row instead of being fixed to the window: below its button when the
 * whole menu fits between there and the end of `bounds`, above when only that fits, otherwise the roomier side
 * with the height that side has. */
export function menuSide(anchor, height, bounds) {
    const below = bounds.bottom - EDGE - (anchor.bottom + GAP);
    const above = anchor.top - GAP - (bounds.top + EDGE);
    if (height <= below) return { up: false, maxHeight: null };
    if (height <= above) return { up: true, maxHeight: null };
    const up = above > below;
    return { up, maxHeight: Math.max(0, Math.floor(up ? above : below)) };
}
