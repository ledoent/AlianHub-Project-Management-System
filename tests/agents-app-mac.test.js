/* AlianHub Agents on a Mac: what macOS does differently from Windows, from the sign-in link to the files it keeps. */
const path = require('path').posix;
const { startApp, closeApps, later, createHub, ok } = require('./support/agentsMain');
const { findClaude, nativeInstallPath } = require('../agents-app/main/claude/find');
const { installCommand } = require('../agents-app/main/claude/install');
const { decide, PROTECTED_FILES } = require('../agents-app/main/claude/fence/hook');
const { cloudOf } = require('../agents-app/main/helpers/folder');
const { shortcutFromKeys } = require('../agents-app/main/helpers/preferences');
const { stringsFor } = require('../agents-app/main/helpers/strings');
const { clean, buildSupportFile } = require('../agents-app/main/helpers/support');
const en = require('../agents-app/locales/en.json');
const onMac = require('../agents-app/locales/en.mac.json');

const HOME = '/Users/sam';
const mac = (options = {}) => startApp({ platform: 'darwin', ...options });
const fakeFs = (existing) => ({ existsSync: (file) => existing.includes(file) });
const answersWith = (stdout) => jest.fn((file, args, options, done) => done(null, stdout));
const findOnMac = (existing, execFileImpl) => findClaude({ platform: 'darwin', fs: fakeFs(existing), execFileImpl, home: HOME });

afterEach(closeApps);

describe('finding Claude Code on a Mac', () => {
    it.each([
        ['Anthropic\'s own install', '/Users/sam/.local/bin/claude'],
        ['Homebrew on an Apple chip', '/opt/homebrew/bin/claude'],
        ['Homebrew or npm on an Intel chip', '/usr/local/bin/claude'],
    ])('finds %s without asking PATH, which is short for an app opened from Finder', async (name, file) => {
        const execFileImpl = answersWith('2.1.400 (Claude Code)');
        expect(await findOnMac([file], execFileImpl)).toEqual({ found: true, path: file, version: '2.1.400' });
        expect(execFileImpl.mock.calls.map(([program]) => program)).toEqual([file]);
    });

    it('takes Anthropic\'s own install first', async () => {
        const own = nativeInstallPath(HOME, 'darwin');
        expect((await findOnMac(['/opt/homebrew/bin/claude', own], answersWith('2.1.400'))).path).toBe(own);
    });

    it('still looks along PATH for one somewhere else', async () => {
        const execFileImpl = jest.fn((file, args, options, done) => done(null, file === '/usr/bin/which' ? '/Users/sam/.volta/bin/claude\n' : '2.1.400'));
        expect((await findOnMac([], execFileImpl)).path).toBe('/Users/sam/.volta/bin/claude');
    });

    it('says when it is not there', async () => {
        const execFileImpl = jest.fn((file, args, options, done) => done(Object.assign(new Error('not found'), { code: 1 }), ''));
        expect(await findOnMac([], execFileImpl)).toEqual({ found: false, path: null, version: null });
    });
});

describe('installing Claude Code on a Mac', () => {
    it('runs Anthropic\'s own published installer, by the full path of every program', () => {
        const { file, args } = installCommand('darwin');
        expect(file).toBe('/bin/bash');
        expect(args[args.length - 1]).toBe('/usr/bin/curl -fsSL https://claude.ai/install.sh | /bin/bash');
        expect(path.isAbsolute(file)).toBe(true);
    });

    it('counts a download that failed as a failure, though the shell after it has nothing to do', () => {
        expect(installCommand('darwin').args.join(' ')).toMatch(/^-o pipefail -c /);
    });
});

describe('the sign-in link on a Mac', () => {
    const signInState = (app) => /[?&]state=([^&]+)/.exec(app.opened[app.opened.length - 1])[1];

    it('signs in with the link macOS hands over', async () => {
        const app = await mac({ signedIn: false });
        await app.call('agents:connect', 'hub.example.com');
        app.openLink(`alianhub-agents://authorize?code=c1&client_id=u1&state=${signInState(app)}`);
        await later();
        expect(app.state().phase).toBe('connected');
    });

    it('takes no other kind of link', async () => {
        const app = await mac({ signedIn: false });
        await app.call('agents:connect', 'hub.example.com');
        app.openLink(`alianhub-tracker://authorize?code=c1&client_id=u1&state=${signInState(app)}`);
        await later();
        expect(app.state().phase).toBe('waiting');
    });

    it('does nothing with a link for a sign-in it did not start, even before it is ready', async () => {
        let begin;
        const app = await mac({ signedIn: false, ready: new Promise((resolve) => { begin = resolve; }) });
        app.openLink('alianhub-agents://authorize?code=c1&client_id=u1&state=old');
        begin();
        await later();
        expect(app.windows).toHaveLength(1);
        expect(app.state().phase).toBe('signedOut');
    });
});

describe('the menu and the Dock on a Mac', () => {
    it('has the menus that carry copy, paste, close and quit', async () => {
        const { menu } = await mac();
        expect(menu.map((item) => item.role)).toEqual(['appMenu', 'editMenu', 'windowMenu']);
        expect(menu[2].submenu.map((item) => item.role)).toContain('close');
    });

    it('leaves Windows without a menu', async () => {
        expect((await startApp()).menu).toBeNull();
    });

    it('brings a closed window back when its Dock icon is clicked', async () => {
        const app = await mac();
        const [win] = app.windows;
        win.show();
        win.emit('close', { preventDefault: () => {} });
        expect(win.visible).toBe(false);
        app.dockClick();
        expect(win.visible).toBe(true);
    });

    it('does nothing with a Dock click before it is ready', async () => {
        const app = await mac({ ready: new Promise(() => {}) });
        app.dockClick();
        expect(app.windows).toHaveLength(0);
    });

    it('leaves full screen before it hides, or macOS keeps an empty black screen', async () => {
        const app = await mac();
        const [win] = app.windows;
        win.show();
        win.setFullScreen(true);
        win.emit('close', { preventDefault: () => {} });
        expect([win.visible, win.fullScreen]).toEqual([true, false]);
        win.emit('leave-full-screen');
        expect(win.visible).toBe(false);
    });
});

describe('a signal to end', () => {
    it('is enough the first time, also with no Claude program to end', async () => {
        const app = await mac();
        expect(app.quitBySignal()).toBe(true);
        await later();
        expect(app.quitAt).not.toBeNull();
    });

    it('ends the app while it is still starting', async () => {
        const app = await mac({ ready: new Promise(() => {}) });
        app.quitBySignal();
        await later();
        expect(app.quitAt).not.toBeNull();
    });
});

describe('the menu bar icon', () => {
    it('opens the small window on a click and the menu on a right click', async () => {
        const app = await mac();
        expect(app.tray.menu).toBeNull();
        app.tray.emit('click', {}, { x: 900, y: 0, width: 24, height: 24 });
        expect(app.windows).toHaveLength(2);
        app.tray.emit('right-click', {});
        expect(app.tray.opened[0].map((item) => item.label)).toContain('Start when you log in');
    });

    it('takes a click with Control held as a right click', async () => {
        const app = await mac();
        app.tray.emit('click', { ctrlKey: true }, {});
        expect(app.windows).toHaveLength(1);
        expect(app.tray.opened).toHaveLength(1);
    });

    it('is a picture macOS can turn white or black itself', async () => {
        expect((await mac()).tray.image).toBe('trayTemplate.png');
    });

    it('keeps its colour and its menu on Windows', async () => {
        const { tray } = await startApp();
        expect(tray.image).toBe('traylogo.png');
        expect(tray.menu.map((item) => item.label)).toContain('Start with Windows');
        tray.emit('right-click', {});
        expect(tray.opened).toEqual([]);
    });
});

describe('opening at login on a Mac', () => {
    const item = (status, own = {}) => ({ status, openAtLogin: status === 'enabled', wasOpenedAtLogin: false, executableWillLaunchAtLogin: false, ...own });
    const atStart = async (status, options = {}) => {
        const app = await mac({ packaged: true, loginItem: item(status), ...options });
        return { app, writes: app.loginWrites, on: app.state().startWithWindows };
    };

    it('adds itself at the first start, without the start option only Windows knows', async () => {
        const { writes, on } = await atStart('not-found');
        expect([writes, on]).toEqual([[{ openAtLogin: true }], true]);
    });

    it('waits until it is in Applications, as a copy on the disk image is gone at the next login', async () => {
        const { app, writes, on } = await atStart('not-found', { inApplications: false });
        expect([writes, on]).toEqual([[], false]);
        expect(app.saved('settings.json').startWithWindows).not.toBe(false);
    });

    it.each([
        ['switched it off in System Settings', 'requires-approval', {}],
        ['took it off the list', 'not-registered', { loginItemAdded: true }],
    ])('leaves it off for someone who %s', async (name, status, settings) => {
        expect(await atStart(status, { settings })).toMatchObject({ writes: [], on: false });
    });

    it('takes itself off when it should not be there', async () => {
        expect(await atStart('enabled', { settings: { startWithWindows: false } })).toMatchObject({ writes: [{ openAtLogin: false }], on: false });
    });

    it('opens System Settings when only the person can allow it', async () => {
        const { app } = await atStart('requires-approval');
        await app.call('agents:set-start-with-windows', true);
        expect(app.opened).toEqual([expect.stringMatching(/^x-apple\.systempreferences:.*LoginItems/)]);
        expect(app.state().startWithWindows).toBe(false);
    });

    it.each([[true, false], [false, true]])('opened at login: %s, shows its window: %s', async (wasOpenedAtLogin, visible) => {
        const app = await mac({ packaged: true, loginItem: item('enabled', { wasOpenedAtLogin }) });
        app.windows[0].emit('ready-to-show');
        expect(app.windows[0].visible).toBe(visible);
    });
});

describe('the signature and updates on a Mac', () => {
    it('looks for updates in a copy signed by its maker', async () => {
        const app = await mac({ packaged: true });
        expect(app.tools).toContain('/usr/bin/codesign');
        expect(app.state().signing).toBe('signed');
        expect(app.updateChecks).toBe(1);
    });

    it('says so when it is not signed, and looks for none, as macOS would refuse them', async () => {
        const app = await mac({ packaged: true, signature: 'none' });
        expect(app.state().signing).toBe('unsigned');
        expect(app.updateChecks).toBe(0);
    });

    it('looks for updates on Windows as before', async () => {
        const app = await startApp({ packaged: true });
        expect(app.tools.join()).not.toContain('codesign');
        expect(app.updateChecks).toBe(1);
    });
});

describe('messages on a Mac', () => {
    const asking = () => createHub({ before: ({ path: at }) => (at === '/api/v2/agents/questions' ? ok({ questions: [{ proposalId: '6f00000000000000000000d1', title: 'Post it?', text: 'Hello' }] }) : undefined) });
    const atNoon = { quiet: { on: false, from: '20:00', to: '09:00' } };

    it('opens the question in a small window when macOS may not show the message', async () => {
        const app = await mac({ hub: asking(), notifications: true, settings: atNoon });
        expect(app.notes).toHaveLength(1);
        expect(app.windows).toHaveLength(1);
        app.notes[0].emit('failed', {}, 'not allowed');
        expect(app.windows).toHaveLength(2);
    });

    it('sends no icon of its own, which macOS would add beside the app\'s', async () => {
        const app = await mac({ hub: asking(), notifications: true, settings: atNoon });
        expect(app.notes[0].options).not.toHaveProperty('icon');
    });
});

describe('the folder rules on a Mac', () => {
    it('protects the keychain files of today\'s macOS', () => {
        expect(PROTECTED_FILES).toContain('*.keychain-db');
        expect(decide({ tool_name: 'Read', tool_input: { file_path: '/work/login.keychain-db' } }, { root: '/work' }).reason).toMatch(/a protected file/);
    });

    it.each([['Grep', { pattern: 'x', path: '~' }], ['Glob', { pattern: '*', path: '~/Documents' }], ['Read', { file_path: '~/.zshrc' }]])('refuses %s in the home folder by its short name', (tool, input) => {
        expect(decide({ tool_name: tool, tool_input: input, cwd: '/work' }, { root: '/work' }).reason).toMatch(/the home folder/);
    });

    it.each([
        ['/Users/sam/Library/CloudStorage/OneDrive-Personal/Work', 'onedrive'],
        ['/Users/sam/Library/CloudStorage/OneDrive-Acme/Work', 'onedrive'],
        ['/Users/sam/Library/CloudStorage/GoogleDrive-sam@example.com/My Drive', 'googledrive'],
        ['/Users/sam/Library/CloudStorage/Dropbox/Work', 'dropbox'],
        ['/Users/sam/Library/CloudStorage/Box-Box/Work', 'clouddrive'],
        ['/Users/sam/Library/Mobile Documents/com~apple~CloudDocs/Work', 'icloud'],
        ['/Users/sam/Documents/AlianHub Agents', null],
    ])('knows whose cloud %s is in', (folder, kind) => {
        expect(cloudOf(folder, {})).toBe(kind);
        if (kind) expect(typeof en.folder[kind]).toBe('string');
    });
});

describe('the support file on a Mac', () => {
    it.each([
        ['ENOENT: no such file or directory, open /Users/sam/Clients/Northwind offer.docx', 'ENOENT: no such file or directory, open [a path]'],
        ['    at MacUpdater.check (/Users/sam/Applications/AlianHub Agents.app/Contents/x.js:1:2)', '    at MacUpdater.check ([a path]'],
        ['copied file:///Volumes/Clients/Northwind.txt', 'copied file://[a path]'],
        ['server https://acme.alianhub.com/home/x answered 500', 'server [acme.alianhub.com] answered 500'],
        ['POST /api/v2/agents/runs failed', 'POST /api/v2/agents/runs failed'],
    ])('cleans "%s"', (line, cleaned) => {
        expect(clean(line)).toBe(cleaned);
    });

    it('calls the system by its name', () => {
        const text = buildSupportFile({ appVersion: '0.1.0', system: 'darwin', platform: 'Darwin 27.3.0 arm64' });
        expect(text).toContain('macOS: Darwin 27.3.0 arm64');
        expect(text).toContain('Start at login: on');
        expect(text).not.toMatch(/Windows/);
    });
});

describe('the words on a Mac', () => {
    const textsOf = (value, at = '') => (value && typeof value === 'object'
        ? Object.entries(value).flatMap(([key, inner]) => textsOf(inner, at ? `${at}.${key}` : key))
        : [[at, value]]);
    const english = new Map(textsOf(en));
    const windowsOnly = /Windows|the clock|\bCtrl\b|\bAlt\b/;

    it('has a Mac text for every text about Windows, the clock or a Windows key, and for no other', () => {
        const aboutWindows = [...english].filter(([, text]) => windowsOnly.test(text)).map(([key]) => key);
        expect(textsOf(onMac).map(([key]) => key).sort()).toEqual(aboutWindows.sort());
    });

    it('shows them on a Mac only', () => {
        expect(textsOf(stringsFor('darwin')).filter(([, text]) => windowsOnly.test(text))).toEqual([]);
        expect(textsOf(stringsFor('darwin')).map(([key]) => key)).toEqual([...english.keys()]);
        expect(Array.isArray(stringsFor('darwin').leaves.items)).toBe(true);
        expect(stringsFor('win32')).toEqual(en);
    });

    it('reaches the windows', async () => {
        expect((await mac()).call('agents:strings').shortcut).toMatchObject({ ctrl: 'Cmd', alt: 'Option' });
    });

    it('takes Cmd for a shortcut, and not Control, which it would save as Cmd', () => {
        const keys = { key: 'k', code: 'KeyK', shiftKey: true };
        expect(shortcutFromKeys({ ...keys, metaKey: true }, 'darwin')).toBe('CommandOrControl+Shift+K');
        expect(shortcutFromKeys({ ...keys, ctrlKey: true }, 'darwin')).toBeNull();
        expect(shortcutFromKeys({ ...keys, ctrlKey: true, altKey: true }, 'darwin')).toBeNull();
        expect(shortcutFromKeys({ ...keys, ctrlKey: true }, 'win32')).toBe('CommandOrControl+Shift+K');
    });
});
