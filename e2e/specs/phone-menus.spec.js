/* eslint-env browser */
const { test, expect, asRole } = require('../support/test');
const { createProject, createTask, loginAs, readState, uniqueSuffix } = require('../support/fixtures');
const { skipFirstRun } = require('../support/pages');

const PHONE = { width: 393, height: 793 };
const TASKS = 5;

const tabBar = (page) => page.locator('.ah-tabbar');
const leftMenu = (page) => page.locator('.ah-sidebar.is-open');
const moreSheet = (page) => page.locator('.ah-sheet');
const rowMenu = (page) => page.locator('.lv2__menu');
const rowButtons = (page) => page.getByRole('button', { name: /^More actions for/ });

/* What a finger finds at the middle of each control: itself, or the thing that covers it. */
const blocked = (menu) => menu.evaluate((root) => [...root.querySelectorAll('a, button, [role="menuitem"]')].flatMap((el) => {
    el.scrollIntoView({ block: 'nearest' });
    const box = el.getBoundingClientRect();
    if (!box.width) return [];
    const found = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (found && (el.contains(found) || found.contains(el))) return [];
    return [`${(el.innerText || el.getAttribute('aria-label')).trim()} is ${found ? `under .${found.closest('[class]').classList[0]}` : 'off the screen'}`];
}));

async function expectOnScreen(locator) {
    const box = await locator.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width);
}

async function swipe(page, from, to) {
    const touch = await page.context().newCDPSession(page);
    const send = (type, touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
    const steps = 12;
    await send('touchStart', [{ x: from[0], y: from[1] }]);
    for (let i = 1; i <= steps; i++) {
        await send('touchMove', [{ x: from[0] + ((to[0] - from[0]) * i) / steps, y: from[1] + ((to[1] - from[1]) * i) / steps }]);
    }
    await send('touchEnd', []);
}

test.describe('menus on a phone', () => {
    test.use({ ...asRole('owner'), viewport: PHONE, hasTouch: true, isMobile: true });
    let c;

    test.beforeAll(async () => {
        const state = readState();
        const owner = await loginAs('owner', { state });
        const project = await createProject(owner.api, { name: `PHONE MENUS ${uniqueSuffix()}`, assigneeIds: [owner.uid], createdBy: owner.uid });
        for (let i = 1; i <= TASKS; i++) {
            await createTask(owner.api, { project, name: `Phone task ${i}`, user: state.users.owner, companyOwnerId: owner.uid });
        }
        // Approvals has something to export once a week was handed in.
        const today = Date.now();
        const week = { periodStart: new Date(today - 6 * 86400000).toISOString(), periodEnd: new Date(today).toISOString() };
        const sent = await owner.api.post('/api/v2/timesheet-approval/submit', week);
        expect(sent.body.status, JSON.stringify(sent.body)).toBe(true);
        c = { companyId: state.companyId, project, api: owner.api };
    });
    test.afterAll(async () => { if (c) await c.api.put(`/api/v1/project/${c.project._id}`, { updateObject: { deletedStatusKey: 1 } }); });
    test.beforeEach(async ({ page }) => skipFirstRun(page));

    const go = async (page, route) => {
        await page.goto(`/#/${c.companyId}${route}`);
        await expect(page.getByRole('main').first()).toBeVisible();
        await expect(page.locator('.ah-state')).toHaveCount(0);
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
    };
    const openList = async (page) => {
        await go(page, `/project/${c.project._id}/p?tab=ProjectListView`);
        await expect(rowButtons(page)).toHaveCount(TASKS);
    };

    test('every action in a task\'s menu can be tapped, down to Delete', async ({ page }) => {
        await openList(page);
        for (let i = 0; i < TASKS; i++) {
            await rowButtons(page).nth(i).tap();
            await expect(rowMenu(page).getByText('Delete', { exact: true })).toBeVisible();
            expect(await blocked(rowMenu(page)), `task ${i + 1}`).toEqual([]);
            await page.keyboard.press('Escape');
            await expect(rowMenu(page)).toHaveCount(0);
        }
    });

    test('a tap beside an open menu closes it and opens nothing', async ({ page }) => {
        await openList(page);
        for (const [opener, menu] of [
            [rowButtons(page).first(), rowMenu(page)],
            [page.getByRole('button', { name: /^Sort/ }).first(), page.locator('.lvs__panel')],
        ]) {
            await opener.tap();
            await expect(menu).toBeVisible();
            const row = await page.getByText(`Phone task ${TASKS}`, { exact: true }).first().boundingBox();
            await page.touchscreen.tap(row.x + 20, row.y + row.height / 2);
            await expect(menu).toHaveCount(0);
            await expect(page.getByRole('dialog', { name: 'Task detail' })).toHaveCount(0);
        }
        await page.getByText(`Phone task ${TASKS}`, { exact: true }).first().tap();
        await expect(page.getByRole('dialog', { name: 'Task detail' })).toBeVisible();
    });

    test('New project fits the screen', async ({ page }) => {
        await go(page, '/project');
        await page.getByRole('button', { name: 'New project' }).first().tap();
        const form = page.locator('.ah-cp');
        await expect(form).toBeVisible();
        for (const name of ['Cancel', 'Create project']) await expectOnScreen(form.getByRole('button', { name }));
    });

    test('the projects filter opens on the screen', async ({ page }) => {
        await go(page, '/project');
        await page.getByRole('button', { name: /^Filter/ }).first().tap();
        await expectOnScreen(page.locator('.pl2__pop'));
    });

    test('Export opens on the screen', async ({ page }) => {
        await go(page, '/approvals');
        await page.getByRole('button', { name: /Export/ }).first().tap();
        await expectOnScreen(page.locator('.rpt__export-pop'));
    });

    test('the left menu closes when a place is chosen, with its close button, and with a swipe', async ({ page }) => {
        await go(page, '');
        const open = async () => {
            await page.locator('.home__sidebar-toggle').first().tap();
            await expect(leftMenu(page)).toBeVisible();
        };
        await open();
        await leftMenu(page).getByText('Assigned to me').first().tap();
        await expect(leftMenu(page)).toHaveCount(0);

        await go(page, '');
        await open();
        await leftMenu(page).getByRole('button', { name: 'Close menu' }).tap();
        await expect(leftMenu(page)).toHaveCount(0);

        await open();
        await page.waitForTimeout(400);
        await swipe(page, [200, 500], [20, 505]);
        await expect(leftMenu(page)).toHaveCount(0);
    });

    test('the More sheet closes when it is pulled down, and has Settings next to the name', async ({ page }) => {
        await go(page, '');
        await page.locator('[data-test="tab-more"]').tap();
        await expect(moreSheet(page).locator('.ah-sheet__me').getByRole('link', { name: 'Settings' })).toBeVisible();
        const box = await moreSheet(page).boundingBox();
        await page.waitForTimeout(400);
        await swipe(page, [190, box.y + 30], [195, box.y + 430]);
        await expect(moreSheet(page)).toHaveCount(0);
    });

    test('the AI pages\' menu and the send button can be reached', async ({ page }) => {
        await go(page, '/ai/ask');
        await expectOnScreen(page.locator('.ask-composer').getByRole('button').last());
        await page.getByRole('button', { name: 'More AI pages' }).tap();
        await expect(page.locator('.ai-mnav__menu')).toBeVisible();
        expect(await blocked(page.locator('.ai-mnav__menu'))).toEqual([]);
    });

    test('a small close button answers a finger 20 px from its middle', async ({ page }) => {
        await openList(page);
        await page.getByRole('button', { name: /^Status: / }).first().tap();
        const close = page.locator('.sidebar-close');
        await expect(close).toBeVisible();
        const reacts = () => close.evaluate((button) => {
            const box = button.getBoundingClientRect();
            const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
            return [[-20, 0], [0, -20], [0, 20]].filter(([dx, dy]) => button.contains(document.elementFromPoint(x + dx, y + dy))).length;
        });
        await expect.poll(reacts, { timeout: 3000 }).toBe(3);
    });

    test('New task steps aside when the page behind it changes, and keeps what was typed', async ({ page }) => {
        await go(page, '');
        await go(page, '/inbox');
        const dialog = page.getByRole('dialog', { name: 'New task' });
        const name = dialog.getByPlaceholder('Task name');
        await tabBar(page).getByRole('button', { name: 'New task' }).tap();
        await name.fill('Half typed');
        await page.goBack();
        await expect(dialog).toHaveCount(0);
        await tabBar(page).getByRole('button', { name: 'New task' }).tap();
        await expect(name).toHaveValue('Half typed');
    });
});
