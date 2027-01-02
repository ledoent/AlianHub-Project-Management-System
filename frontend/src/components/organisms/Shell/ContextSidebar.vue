<template>
    <aside ref="drawer" class="ah-sidebar" :class="{ 'is-open': open, 'is-collapsed': shellState.sidebarCollapsed }" :style="{ '--ah-sidebar-w': width }" :aria-label="label" @keydown.esc="open && emit('close')">
        <button v-if="open" type="button" class="ah-sidebar__close" :aria-label="$t('Shell.close_sidebar')" :title="$t('Shell.close_sidebar')" @click="emit('close')">
            <ShellIcon name="x" :size="16" />
        </button>
        <slot />
    </aside>
    <div v-if="open" class="ah-sidebar__scrim" @click="emit('close')"></div>
</template>

<script setup>
import { defineEmits, defineProps, onBeforeUnmount, ref } from "vue";
import ShellIcon from "./ShellIcon.vue";
import { useSwipeClose } from "@/composable/useSwipeClose";
import { shellState } from "./shellState";

defineOptions({ name: "ContextSidebar" });
const props = defineProps({
    width: { type: String, default: "var(--sidebar-w)" },
    open: { type: Boolean, default: false },
    label: { type: String, default: "Sidebar" }
});
const emit = defineEmits(["close"]);

const drawer = ref(null);
const close = () => { if (props.open) emit("close"); };
useSwipeClose(drawer, { direction: "left", close, enabled: () => props.open });
onBeforeUnmount(close);
</script>

<style>
.ah-sidebar {
    width: var(--ah-sidebar-w, var(--sidebar-w));
    flex: none;
    height: 100%;
    background: var(--surface);
    border-right: 1px solid var(--hairline);
    padding: 14px 10px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    font: 400 13px/1.4 var(--font-ui);
    color: var(--ink);
    overflow-y: auto;
    overflow-x: hidden;
    box-sizing: border-box;
    scrollbar-width: thin;
}
.ah-sidebar.is-collapsed { display: none; }
.ah-sidebar__scrim, .ah-sidebar__close { display: none; }
@media (max-width: 1279px) {
    .ah-sidebar {
        position: absolute;
        left: 0; top: 0; bottom: 0;
        z-index: 30;
        transform: translateX(-100%);
        transition: transform var(--t-panel) var(--ease);
        box-shadow: none;
    }
    .ah-sidebar.is-open { display: flex; transform: none; box-shadow: var(--shadow-pop); }
    .ah-sidebar__close {
        display: inline-flex; align-items: center; justify-content: center; flex: none; align-self: flex-end;
        width: 44px; height: 44px; margin: -8px -4px -12px 0; border: 0; border-radius: var(--r-input); background: transparent; color: var(--ink-2); cursor: pointer;
    }
    .ah-sidebar__close:hover { background: var(--surface-hover); color: var(--ink); }
    .ah-sidebar__close:focus-visible { outline: none; box-shadow: var(--focus); }
    .ah-sidebar__scrim { display: block; position: absolute; inset: 0; z-index: 29; background: var(--scrim); }
}
@media (max-width: 767px) {
    .ah-sidebar { width: min(320px, 88vw); }
}
</style>
