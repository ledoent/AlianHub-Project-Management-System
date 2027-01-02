import { onBeforeUnmount, watch } from "vue";

const DECIDE_AT = 4;
const FAR_ENOUGH = 0.35;
const FLICK_SPEED = 0.5;
const FLICK_LEAST = 30;
const SLIDE_MS = 200;

const OWN_DRAG = "input, textarea, select, [contenteditable='true']";

const scrolledDown = (from, panel) => {
    for (let el = from; el; el = el.parentElement) {
        if (el.scrollTop > 0) return true;
        if (el === panel) return false;
    }
    return false;
};

/* A drawer (`left`) or sheet (`down`) that follows the finger and closes when it is let go far or fast enough. */
export function useSwipeClose(panel, { direction, close, enabled = () => true }) {
    const down = direction === "down";
    const shift = (distance) => (down ? `translateY(${distance}px)` : `translateX(${-distance}px)`);
    let drag = null;
    let timer = null;

    const slide = (el, transform, done) => {
        const ms = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : SLIDE_MS;
        el.style.transition = `transform ${ms}ms var(--ease)`;
        el.style.transform = transform;
        clearTimeout(timer);
        timer = setTimeout(() => {
            done?.();
            requestAnimationFrame(() => { el.style.transition = ""; el.style.transform = ""; });
        }, ms);
    };

    const start = (event) => {
        drag = null;
        if (event.touches.length !== 1 || !enabled() || event.target.closest?.(OWN_DRAG)) return;
        if (down && scrolledDown(event.target, event.currentTarget)) return;
        drag = { x: event.touches[0].clientX, y: event.touches[0].clientY, at: event.timeStamp, distance: 0, ours: false };
    };

    const move = (event) => {
        if (!drag) return;
        const dx = event.touches[0].clientX - drag.x;
        const dy = event.touches[0].clientY - drag.y;
        const along = down ? dy : -dx;
        if (!drag.ours) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) < DECIDE_AT) return;
            if (along <= Math.abs(down ? dx : dy)) {
                drag = null;
                return;
            }
            drag.ours = true;
        }
        if (event.cancelable) event.preventDefault();
        drag.distance = Math.max(0, along);
        event.currentTarget.style.transition = "none";
        event.currentTarget.style.transform = shift(drag.distance);
    };

    const end = (event) => {
        const el = event.currentTarget;
        const done = drag;
        drag = null;
        if (!done?.ours) return;
        const box = el.getBoundingClientRect();
        const size = down ? box.height : box.width;
        const flicked = done.distance > FLICK_LEAST && done.distance / Math.max(1, event.timeStamp - done.at) > FLICK_SPEED;
        if (event.type === "touchend" && (flicked || done.distance > size * FAR_ENOUGH)) slide(el, shift(size), close);
        else slide(el, shift(0));
    };

    const listen = (el, on) => {
        if (!el) return;
        const change = on ? "addEventListener" : "removeEventListener";
        el[change]("touchstart", start, { passive: true });
        el[change]("touchmove", move, { passive: false });
        el[change]("touchend", end);
        el[change]("touchcancel", end);
    };
    watch(panel, (el, before) => { listen(before, false); listen(el, true); }, { immediate: true, flush: "post" });
    onBeforeUnmount(() => { clearTimeout(timer); listen(panel.value, false); });
}
