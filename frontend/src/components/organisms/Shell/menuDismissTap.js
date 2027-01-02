const MENUS = ".ah-pop, .lvs__panel, .vcc__panel, .dp__menu";
const SURFACES = `${MENUS}, [role="dialog"], [role="menu"], [role="listbox"], .drop-down-menu`;
const TEXT_FIELD = "input, textarea, [contenteditable='true']";

const drawn = (el) => el.getClientRects().length > 0;

function menuBeside(target) {
    const menu = [...document.querySelectorAll(MENUS)].filter(drawn).pop();
    if (!menu || menu.contains(target) || target.closest('[aria-expanded="true"]')) return null;
    const surface = target.closest(SURFACES);
    if (surface && !surface.contains(menu)) return null;
    const typing = document.activeElement?.closest(TEXT_FIELD);
    return typing && !menu.contains(typing) ? null : menu;
}

/* On a touch screen a tap beside an open menu only closes it, and does not also press what lies under the finger.
 * Each menu still closes itself: it gets the tap as one on the page. */
export function installMenuDismissTap() {
    let beside = false;
    const press = (event) => { beside = event.pointerType === "touch" && event.target instanceof Element && Boolean(menuBeside(event.target)); };
    const tap = (event) => {
        if (!beside) return;
        beside = false;
        event.preventDefault();
        event.stopImmediatePropagation();
        document.body.click();
    };
    window.addEventListener("pointerdown", press, true);
    window.addEventListener("click", tap, true);
    return () => {
        window.removeEventListener("pointerdown", press, true);
        window.removeEventListener("click", tap, true);
    };
}
