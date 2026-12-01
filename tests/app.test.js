const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appSource = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');

function createElement(id = '') {
    const listeners = {};
    const classes = new Set();
    return {
        id,
        style: {},
        value: '',
        disabled: false,
        innerText: '',
        innerHTML: '',
        textContent: '',
        children: [],
        className: '',
        classList: {
            add: (name) => classes.add(name),
            remove: (name) => classes.delete(name),
            contains: (name) => classes.has(name)
        },
        addEventListener: (name, callback) => {
            (listeners[name] ||= []).push(callback);
        },
        dispatch: (name, event = {}) => {
            for (const callback of listeners[name] || []) callback(event);
        },
        appendChild(child) {
            this.children.push(child);
            return child;
        },
        remove() {
            this.removed = true;
        },
        focus() {
            this.focused = true;
        },
        querySelectorAll() {
            return [];
        }
    };
}

function createHarness({ accessLists = {}, user = null, apiOverrides = {} } = {}) {
    const elements = new Map();
    const ids = [
        'chatInput', 'chatMessages', 'chatBlockedState', 'chatActiveState',
        'openAuthBtn', 'emailVerificationPanel', 'emailVerificationMessage',
        'emailVerificationAddress', 'authSubmitBtn', 'authEmail',
        'authPassword', 'authName'
    ];
    for (const id of ids) elements.set(id, createElement(id));

    const dockTools = createElement('dockTools');
    const alerts = [];
    const calls = { addDoc: [], signIn: [], signUp: [], updateProfile: [], verification: [] };
    let authStateCallback = null;
    let snapshotCallback = null;
    const auth = { currentUser: user };
    const db = {};

    const api = {
        auth,
        db,
        onAuthStateChanged(_auth, callback) {
            authStateCallback = callback;
            return () => {};
        },
        async reload(target) {
            auth.currentUser = target;
        },
        async getDoc() {
            return {
                exists: () => true,
                data: () => accessLists
            };
        },
        doc: (...args) => args,
        collection: (...args) => args,
        query: (...args) => args,
        orderBy: (...args) => args,
        onSnapshot(_query, callback) {
            snapshotCallback = callback;
            return () => {};
        },
        async addDoc(_collection, payload) {
            calls.addDoc.push(payload);
        },
        serverTimestamp: () => 'SERVER_TIMESTAMP',
        async signInWithEmailAndPassword(_auth, email, password) {
            calls.signIn.push({ email, password });
            const nextUser = apiOverrides.loginUser || user;
            auth.currentUser = nextUser;
            return { user: nextUser };
        },
        async createUserWithEmailAndPassword(_auth, email, password) {
            calls.signUp.push({ email, password });
            const nextUser = apiOverrides.signupUser || user;
            auth.currentUser = nextUser;
            return { user: nextUser };
        },
        async updateProfile(target, profile) {
            calls.updateProfile.push({ target, profile });
        },
        async sendEmailVerification(target) {
            calls.verification.push(target);
        },
        ...apiOverrides.api
    };

    const document = {
        body: createElement('body'),
        documentElement: createElement('html'),
        getElementById(id) {
            return elements.get(id) || null;
        },
        querySelector(selector) {
            if (selector === '.dock-tools') return dockTools;
            return null;
        },
        querySelectorAll() {
            return [];
        },
        createElement() {
            const el = createElement();
            Object.defineProperty(el, 'textContent', {
                set(value) {
                    this._textContent = String(value);
                    this.innerHTML = this._textContent
                        .replaceAll('&', '&amp;')
                        .replaceAll('<', '&lt;')
                        .replaceAll('>', '&gt;')
                        .replaceAll('"', '&quot;')
                        .replaceAll("'", '&#39;');
                },
                get() {
                    return this._textContent || '';
                }
            });
            return el;
        },
        addEventListener() {}
    };

    const window = {
        firebaseAPI: api,
        addEventListener() {},
        PlaylistPlayer: { init() {}, reset() {} }
    };

    const context = {
        window,
        document,
        localStorage: { getItem: () => 'true', setItem() {} },
        alert: (message) => alerts.push(message),
        confirm: () => true,
        console: { warn() {}, error() {}, log() {} },
        setTimeout: () => 1,
        clearTimeout() {},
        Date,
        Math,
        Promise
    };
    vm.runInNewContext(appSource, context, { filename: 'app.js' });

    return {
        App: window.App,
        api,
        auth,
        alerts,
        calls,
        elements,
        dockTools,
        getAuthStateCallback: () => authStateCallback,
        getSnapshotCallback: () => snapshotCallback
    };
}

async function initializeAs(harness, user) {
    await harness.App.init();
    harness.auth.currentUser = user;
    await harness.getAuthStateCallback()(user);
}

test('signup creates the account, sets the display name, and sends verification', async () => {
    const user = { uid: 'new-user', email: 'new@example.com', emailVerified: false };
    const h = createHarness({ user, apiOverrides: { signupUser: user } });
    h.elements.get('authEmail').value = 'new@example.com';
    h.elements.get('authPassword').value = 'StrongPassword!23';
    h.elements.get('authName').value = 'New Listener';

    h.App.switchAuthTab('signup');
    await h.App.handleAuthSubmit({ preventDefault() {} });

    assert.equal(h.calls.signUp.length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(h.calls.updateProfile[0].profile)), { displayName: 'New Listener' });
    assert.equal(h.calls.verification.length, 1);
    assert.equal(h.elements.get('emailVerificationPanel').style.display, 'flex');
    assert.match(h.elements.get('emailVerificationMessage').textContent, /account was created/i);
});

test('login keeps an unverified account in the email-verification flow', async () => {
    const user = { uid: 'pending-user', email: 'pending@example.com', emailVerified: false };
    const h = createHarness({ user, apiOverrides: { loginUser: user } });
    h.elements.get('authEmail').value = user.email;
    h.elements.get('authPassword').value = 'Password!23';

    await h.App.handleAuthSubmit({ preventDefault() {} });

    assert.equal(h.calls.signIn.length, 1);
    assert.equal(h.elements.get('emailVerificationPanel').style.display, 'flex');
    assert.match(h.elements.get('emailVerificationMessage').textContent, /not verified/i);
});

test('chat renders admin and verified badges from trusted UID lists, not message fields', async () => {
    const admin = { uid: 'admin-uid', email: 'admin@example.com', emailVerified: true, displayName: 'Admin' };
    const h = createHarness({
        user: admin,
        accessLists: {
            admin_uids: ['admin-uid'],
            verified_uids: ['verified-uid']
        }
    });
    await initializeAs(h, admin);

    h.getSnapshotCallback()({
        forEach(callback) {
            [
                { author: 'Admin', uid: 'admin-uid', text: 'hello', isAdmin: false },
                { author: 'Verified', uid: 'verified-uid', text: 'welcome' },
                { author: 'Untrusted', uid: 'other-uid', text: 'spoof', isAdmin: true, isVerified: true }
            ].forEach((data) => callback({ data: () => data }));
        }
    });

    const bubbles = h.elements.get('chatMessages').children;
    assert.equal(bubbles.length, 3);
    assert.match(bubbles[0].innerHTML, /ADMIN/);
    assert.match(bubbles[0].innerHTML, /chat-badge-verified/);
    assert.match(bubbles[1].innerHTML, /chat-badge-verified/);
    assert.doesNotMatch(bubbles[1].innerHTML, /ADMIN/);
    assert.doesNotMatch(bubbles[2].innerHTML, /ADMIN|chat-badge-verified/);
});

test('verified users send UID-based chat payloads without email or client-assigned roles', async () => {
    const user = { uid: 'listener-uid', email: 'listener@example.com', emailVerified: true, displayName: 'Listener', async getIdToken(force) { assert.equal(force, true); } };
    const h = createHarness({
        user,
        accessLists: { admin_uids: [], verified_uids: [] }
    });
    await initializeAs(h, user);
    h.elements.get('chatInput').value = '  Hello Skyline  ';

    await h.App.sendChatMessage();

    assert.equal(h.calls.addDoc.length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(h.calls.addDoc[0])), {
        author: 'Listener',
        uid: 'listener-uid',
        text: 'Hello Skyline',
        timestamp: 'SERVER_TIMESTAMP'
    });
    assert.equal(h.elements.get('chatInput').value, '');
});

test('unverified users cannot send Community Chat messages', async () => {
    const user = { uid: 'pending-uid', email: 'pending@example.com', emailVerified: false, displayName: 'Pending' };
    const h = createHarness({
        user,
        accessLists: { admin_uids: [], verified_uids: [] }
    });
    await initializeAs(h, user);
    h.elements.get('chatInput').value = 'This should not send';

    await h.App.sendChatMessage();

    assert.equal(h.calls.addDoc.length, 0);
    assert.match(h.alerts.join(' '), /verify your email/i);
    assert.equal(h.elements.get('chatInput').value, 'This should not send');
});
