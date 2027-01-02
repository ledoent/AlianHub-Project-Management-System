import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { createStore } from 'vuex';
import { createMemoryHistory, createRouter } from 'vue-router';
import { defineComponent, h, nextTick, ref } from 'vue';

const composable = vi.hoisted(() => ({
    useCustomComposable: () => ({ checkPermission: () => true }),
    useGetterFunctions: () => ({ getUser: () => ({ Employee_Name: 'Pat', Employee_Email: 'pat@example.test' }) })
}));
vi.mock('@/composable', () => composable);
vi.mock('@/composable/index', () => composable);
vi.mock('@/composable/index.js', () => composable);
vi.mock('@/composable/aiAvailability', () => ({ aiUsable: ref(true), aiReachable: ref(true), canUseAi: () => true }));
vi.mock('@/services', () => ({
    useAuth: () => ({ logOut: vi.fn() }),
    apiRequest: vi.fn(() => Promise.resolve({ data: { status: false } })),
    apiRequestWithoutCompnay: vi.fn(() => Promise.resolve({ data: { status: false } }))
}));

import ContextSidebar from '@/components/organisms/Shell/ContextSidebar.vue';
import HomeSidebar from '@/components/molecules/Home/HomeSidebar.vue';
import MobileTabBar from '@/components/organisms/Shell/MobileTabBar.vue';
import ReportExportMenu from '@/views/Timesheet/report/ReportExportMenu.vue';
import { homeState } from '@/components/molecules/Home/homeState';
import { installMenuDismissTap } from '@/components/organisms/Shell/menuDismissTap';
import { shellState } from '@/components/organisms/Shell/shellState';
import { useSwipeClose } from '@/composable/useSwipeClose';
import { menuViewport, placeMenu } from '@/views/Projects/composables/menuPlacement';
import { taskMenuItems } from '@/views/Projects/composables/taskMenu';

const blank = { render: () => null };
const boxed = (el, box) => { el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, ...box }); return el; };
const shownAs = (el) => { el.getClientRects = () => [{}]; return el; };

const touch = (el, type, x, y, at = 0) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    event.touches = type === 'touchend' ? [] : [{ clientX: x, clientY: y }];
    Object.defineProperty(event, 'timeStamp', { value: at });
    el.dispatchEvent(event);
    return event;
};
const drag = (el, [fromX, fromY], [toX, toY], ms = 1000) => {
    touch(el, 'touchstart', fromX, fromY, 0);
    for (let step = 1; step <= 5; step += 1) touch(el, 'touchmove', fromX + ((toX - fromX) * step) / 5, fromY + ((toY - fromY) * step) / 5, (ms * step) / 5);
    touch(el, 'touchend', toX, toY, ms);
};

beforeEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
    homeState.sidebarOpen = false;
    shellState.nav = { pinned: [], hidden: [] };
});

describe('a menu above the phone\'s tab bar', () => {
    const size = { width: 214, height: 514 };

    it('ends before the bar, not at the window\'s edge', () => {
        expect(placeMenu({ top: 230, bottom: 256, right: 366 }, size, { width: 393, height: 793, end: 737 })).toMatchObject({ top: '215px' });
    });

    it('opens upwards from the button even though the bar takes the end of the window', () => {
        expect(placeMenu({ top: 640, bottom: 666, right: 366 }, size, { width: 393, height: 793, end: 737 })).toMatchObject({ bottom: '157px' });
    });

    it('scrolls inside what is left when it is taller than that', () => {
        expect(placeMenu({ top: 100, bottom: 126, right: 366 }, size, { width: 393, height: 480, end: 424 })).toMatchObject({ top: '8px', maxHeight: '408px' });
    });

    it('reads where the bar starts, and ignores one that is not drawn', () => {
        const bar = document.body.appendChild(document.createElement('nav'));
        bar.className = 'ah-tabbar';
        boxed(bar, { top: 0, height: 0 });
        expect(menuViewport().end).toBe(window.innerHeight);
        boxed(bar, { top: 700, height: 56 });
        expect(menuViewport().end).toBe(700);
    });
});

describe('the report\'s export menu', () => {
    const openAt = async (left) => {
        const wrapper = mount(ReportExportMenu, { attachTo: document.body, global: { stubs: { ShellIcon: true } } });
        const original = Element.prototype.getBoundingClientRect;
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function box() {
            return this.classList.contains('rpt__export-pop') ? { left, right: left + 214 } : original.call(this);
        });
        await wrapper.find('[data-test="report-export"]').trigger('click');
        await nextTick();
        return wrapper.find('.rpt__export-pop').classes();
    };
    afterEach(() => vi.restoreAllMocks());

    it('starts at its button when the other side would put it off the screen', async () => {
        expect(await openAt(-109)).toContain('is-start');
    });

    it('stays at the button\'s end where there is room', async () => {
        expect(await openAt(300)).not.toContain('is-start');
    });
});

describe('the left menu on a narrow screen', () => {
    const open = async () => {
        const router = createRouter({
            history: createMemoryHistory(),
            routes: [['home', 'Home'], ['inbox', 'inbox'], ['personal', 'PersonalList'], ['chat', 'chats']].map(([path, name]) => ({ path: `/:cid/${path}`, name, component: blank }))
        });
        await router.push({ name: 'Home', params: { cid: 'c1' } });
        await router.isReady();
        const store = createStore({ modules: { projectData: { namespaced: true, getters: { projects: () => ({ data: [] }), personalProject: () => null } } } });
        homeState.sidebarOpen = true;
        const wrapper = mount(HomeSidebar, { attachTo: document.body, global: { plugins: [store, router] } });
        await flushPromises();
        return wrapper;
    };
    const choose = async (wrapper, text) => {
        await wrapper.findAll('a.hs-item').find((link) => link.text().includes(text)).trigger('click');
        await flushPromises();
    };

    it('closes when a place is chosen', async () => {
        await choose(await open(), 'Home.assigned_to_me');
        expect(homeState.sidebarOpen).toBe(false);
    });

    it('closes when the place on screen is chosen again', async () => {
        await choose(await open(), 'Home.today_overdue');
        expect(homeState.sidebarOpen).toBe(false);
    });

    it('is closed on the next visit when the page was left with it open', async () => {
        (await open()).unmount();
        expect(homeState.sidebarOpen).toBe(false);
    });

    it('has a close button, and only while it is open', async () => {
        const wrapper = mount(ContextSidebar, { props: { open: true }, global: { stubs: { ShellIcon: true } } });
        await wrapper.find('.ah-sidebar__close').trigger('click');
        expect(wrapper.emitted('close')).toHaveLength(1);
        await wrapper.setProps({ open: false });
        expect(wrapper.find('.ah-sidebar__close').exists()).toBe(false);
    });
});

describe('closing with a swipe', () => {
    const host = async (options) => {
        const close = vi.fn();
        const wrapper = mount(defineComponent({
            setup() {
                const panel = ref(null);
                useSwipeClose(panel, { close, ...options });
                return () => h('div', { ref: panel, class: 'panel' }, [h('input'), h('p', 'text')]);
            }
        }), { attachTo: document.body });
        await nextTick();
        boxed(wrapper.element, { width: 300, height: 600 });
        return { panel: wrapper.element, close };
    };
    beforeEach(() => vi.useFakeTimers());

    it('takes a drawer away to the left', async () => {
        const { panel, close } = await host({ direction: 'left' });
        drag(panel, [250, 300], [60, 310]);
        vi.runAllTimers();
        expect(close).toHaveBeenCalledTimes(1);
    });

    it('takes a sheet away downwards, and a short flick is enough', async () => {
        const { panel, close } = await host({ direction: 'down' });
        drag(panel, [150, 20], [155, 110], 100);
        vi.runAllTimers();
        expect(close).toHaveBeenCalledTimes(1);
    });

    it('follows the finger and springs back from a short, slow pull', async () => {
        const { panel, close } = await host({ direction: 'down' });
        touch(panel, 'touchstart', 150, 20, 0);
        touch(panel, 'touchmove', 150, 70, 900);
        expect(panel.style.transform).toBe('translateY(50px)');
        touch(panel, 'touchend', 150, 70, 1000);
        vi.runAllTimers();
        expect(close).not.toHaveBeenCalled();
        expect(panel.style.transform).toBe('');
    });

    it('leaves scrolling alone', async () => {
        const { panel, close } = await host({ direction: 'left' });
        drag(panel, [250, 300], [230, 100]);
        expect(touch(panel, 'touchmove', 200, 90).defaultPrevented).toBe(false);
        const sheet = await host({ direction: 'down' });
        sheet.panel.scrollTop = 40;
        drag(sheet.panel, [150, 20], [150, 400]);
        vi.runAllTimers();
        expect(close).not.toHaveBeenCalled();
        expect(sheet.close).not.toHaveBeenCalled();
    });

    it('works across a row that can be dragged, which takes a long press first', async () => {
        const { panel, close } = await host({ direction: 'left' });
        panel.querySelector('p').setAttribute('draggable', 'true');
        drag(panel.querySelector('p'), [250, 300], [20, 300]);
        vi.runAllTimers();
        expect(close).toHaveBeenCalledTimes(1);
    });

    it('leaves a text field alone, where a drag moves the cursor', async () => {
        const { panel, close } = await host({ direction: 'left' });
        drag(panel.querySelector('input'), [250, 300], [20, 300]);
        vi.runAllTimers();
        expect(close).not.toHaveBeenCalled();
    });
});

describe('the More sheet', () => {
    const openSheet = async () => {
        const store = createStore({
            modules: {
                settings: { namespaced: true, getters: { rules: () => ({ ready: true }), companyUserDetail: () => ({ roleType: 1 }) } },
                users: { namespaced: true, getters: { myCounts: () => ({ data: {} }) } },
                brandSettingTab: { namespaced: true, getters: { brandSettings: () => ({}) } }
            }
        });
        const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:all(.*)', name: 'Home', component: blank }] });
        const wrapper = mount(MobileTabBar, {
            attachTo: document.body,
            global: { plugins: [store, router], provide: { $companyId: ref('c1'), $userId: ref('u1') }, stubs: { RouterLink: RouterLinkStub, ShellIcon: true, UserProfile: true, InstallAppItem: true, teleport: true } }
        });
        await flushPromises();
        await wrapper.find('[data-test="tab-more"]').trigger('click');
        return wrapper;
    };

    it('offers Settings once, next to the name', async () => {
        const wrapper = await openSheet();
        expect(wrapper.find('.ah-sheet__me [data-test="sheet-settings"]').exists()).toBe(true);
        expect(wrapper.findAll('.ah-sheet .ah-pop__item').filter((item) => item.text() === 'settingslider.Settings')).toHaveLength(0);
    });

    it('closes when it is pulled down', async () => {
        const wrapper = await openSheet();
        vi.useFakeTimers();
        const sheet = boxed(wrapper.find('.ah-sheet').element, { width: 393, height: 600 });
        drag(sheet, [190, 130], [190, 480]);
        vi.runAllTimers();
        await nextTick();
        expect(wrapper.find('.ah-sheet').exists()).toBe(false);
    });
});

describe('a tap beside an open menu', () => {
    let remove;
    let row;
    let opened;
    const press = (el, pointerType = 'touch') => {
        const down = new Event('pointerdown', { bubbles: true });
        down.pointerType = pointerType;
        el.dispatchEvent(down);
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    };
    const add = (html) => {
        const el = document.createElement('div');
        el.innerHTML = html;
        document.body.appendChild(el.firstElementChild);
        return shownAs(document.body.lastElementChild);
    };

    beforeEach(() => {
        opened = vi.fn();
        row = add('<div class="row"><button aria-expanded="true">More</button></div>');
        row.addEventListener('click', opened);
        remove = installMenuDismissTap();
    });
    afterEach(() => remove());

    it('closes the menu and does nothing else', () => {
        const close = vi.fn();
        add('<div class="ah-pop"><button>Rename</button></div>');
        document.addEventListener('click', close, { once: true });
        press(row);
        expect(close).toHaveBeenCalledTimes(1);
        expect(opened).not.toHaveBeenCalled();
        press(add('<p>later</p>'));
    });

    it('works as always with no menu open, with a mouse, and on the menu\'s own button', () => {
        press(row);
        expect(opened).toHaveBeenCalledTimes(1);
        add('<div class="ah-pop"><button>Rename</button></div>');
        press(row, 'mouse');
        expect(opened).toHaveBeenCalledTimes(2);
        press(row.querySelector('button'));
        expect(opened).toHaveBeenCalledTimes(3);
    });

    it('reaches the menu itself and a picker opened from it', () => {
        const chosen = vi.fn();
        add('<div class="ah-pop"><button>Rename</button></div>').querySelector('button').addEventListener('click', chosen);
        add('<div class="dp__menu"><button>12</button></div>').querySelector('button').addEventListener('click', chosen);
        press(document.querySelector('.ah-pop button'));
        press(document.querySelector('.dp__menu button'));
        expect(chosen).toHaveBeenCalledTimes(2);
    });

    it('leaves suggestions under a text field alone', () => {
        const field = add('<input>');
        add('<div class="ah-pop"><button>Suggestion</button></div>');
        field.focus();
        press(row);
        expect(opened).toHaveBeenCalledTimes(1);
    });
});

describe('sharing a task', () => {
    const ids = () => taskMenuItems({ _id: 't1', TaskKey: 'P1-1' }, {}).map((item) => item.id);
    const onTouch = (matches) => vi.stubGlobal('matchMedia', () => ({ matches, addEventListener: () => {}, removeEventListener: () => {} }));
    afterEach(() => { vi.unstubAllGlobals(); delete navigator.share; });

    it('comes after Copy link on a touch device that can share', () => {
        onTouch(true);
        navigator.share = vi.fn();
        expect(ids().slice(0, 2)).toEqual(['copy-link', 'share']);
    });

    it('is left out with a mouse, and where the browser can\'t share', () => {
        onTouch(true);
        expect(ids()).not.toContain('share');
        onTouch(false);
        navigator.share = vi.fn();
        expect(ids()).not.toContain('share');
    });
});
