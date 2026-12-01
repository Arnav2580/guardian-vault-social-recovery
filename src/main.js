import './style.css';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const short = (value, n = 6) => value ? `${value.slice(0, n)}…${value.slice(-4)}` : '—';
const randomHex = (bytes = 20) => [...crypto.getRandomValues(new Uint8Array(bytes))].map(x => x.toString(16).padStart(2, '0')).join('');
const address = () => `0x${randomHex(20)}`;
const names = ['Maya Chen', 'Leo Park', 'Amara Okafor', 'Noah Patel', 'Sofia Reyes'];

const state = {
  tab: 'overview',
  wallet: null,
  guardians: [],
  recovery: null,
  shares: [],
  threshold: 3,
  totalShares: 5,
  recovered: false,
  tutorialOpen: false,
  toastTimer: null,
};

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function makeWallet() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  state.wallet = { secret: [...bytes].map(b => b.toString(16).padStart(2, '0')).join(''), address: address(), balance: (0.2 + Math.random() * 4.8).toFixed(3), created: new Date() };
  state.guardians = names.map((name, i) => ({ name, address: address(), color: ['mint','blue','orange','lilac','rose'][i], approved: false }));
  state.recovery = null;
  state.shares = [];
  state.recovered = false;
  render();
  toast('Demo wallet created');
}

// Shamir Secret Sharing over the prime field F_257. Each secret byte is a
// constant term; coefficients are independently sampled for each byte.
const P = 257;
function mod(n) { return ((n % P) + P) % P; }
function pow(a, n) { let out = 1; while (n) { if (n & 1) out = mod(out * a); a = mod(a * a); n >>= 1; } return out; }
function inv(a) { if (!mod(a)) throw new Error('Division by zero in share data'); return pow(mod(a), P - 2); }
function splitSecret(hex, total, threshold) {
  const secret = hex.match(/../g).map(x => parseInt(x, 16));
  const coeffs = secret.map(() => [...crypto.getRandomValues(new Uint16Array(threshold - 1))].map(x => x % P));
  return Array.from({ length: total }, (_, i) => {
    const x = i + 1;
    const ys = secret.map((value, j) => {
      let y = value, xp = x;
      for (const c of coeffs[j]) { y = mod(y + c * xp); xp = mod(xp * x); }
      return y;
    });
    const payload = ys.map(y => y.toString(16).padStart(3, '0')).join('');
    return { x, value: `GV1-${x}-${payload}` };
  });
}
function combineShares(rawShares) {
  const parsed = rawShares.map(value => {
    const match = /^GV1-(\d+)-([0-9a-f]+)$/i.exec(value.trim());
    if (!match || match[2].length !== 96) throw new Error('A share has an invalid format. Use a complete GV1 share.');
    const x = Number(match[1]);
    if (x < 1 || x > 255) throw new Error('Share index is outside the supported range.');
    const ys = match[2].match(/.{3}/g).map(v => parseInt(v, 16));
    if (ys.some(y => y >= P)) throw new Error('A share contains invalid field values.');
    return { x, ys };
  });
  if (new Set(parsed.map(s => s.x)).size !== parsed.length) throw new Error('Each share must have a different index.');
  const bytes = parsed[0].ys.map((_, k) => {
    let secret = 0;
    parsed.forEach((share, i) => {
      let basis = 1;
      parsed.forEach((other, j) => { if (i !== j) basis = mod(basis * mod(-other.x) * inv(share.x - other.x)); });
      secret = mod(secret + share.ys[k] * basis);
    });
    if (secret > 255) throw new Error('Shares do not reconstruct a valid byte sequence.');
    return secret.toString(16).padStart(2, '0');
  });
  return bytes.join('');
}

function createRecovery() {
  if (!state.wallet) return toast('Create a demo wallet first', true);
  state.recovery = { proposed: address(), started: new Date(), approvals: [0], canceled: false, finalized: false };
  state.guardians.forEach(g => g.approved = false);
  state.guardians[0].approved = true;
  render();
  toast('Recovery request started');
}
function voteGuardian(index) {
  const r = state.recovery;
  if (!r || r.canceled || r.finalized) return;
  if (r.approvals.includes(index)) return toast('This guardian already approved', true);
  r.approvals.push(index); state.guardians[index].approved = true; render();
  toast(`${state.guardians[index].name} approved recovery`);
}
function cancelRecovery() { if (!state.recovery) return; state.recovery.canceled = true; render(); toast('Recovery canceled by wallet owner'); }
function finalizeRecovery() {
  if (!state.recovery || state.recovery.approvals.length < state.threshold) return toast('Three guardian approvals are required', true);
  state.recovery.finalized = true;
  if (state.wallet) state.wallet.address = state.recovery.proposed;
  render(); toast('New wallet owner is active');
}
function setupShares() {
  if (!state.wallet) return toast('Create a demo wallet first', true);
  state.shares = splitSecret(state.wallet.secret, state.totalShares, state.threshold);
  render(); toast('5 shares created with a 3 share threshold');
}
function updateStatus(message, kind = '') { $('#inline-status').innerHTML = message ? `<span class="status-message ${kind}">${message}</span>` : ''; }
function toast(message, error = false) {
  const el = $('#toast'); if (!el) return;
  el.textContent = message; el.className = `toast show${error ? ' error' : ''}`;
  clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function icon(name, size = 18) {
  const paths = {
    shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    users:'<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    key:'<circle cx="8" cy="15" r="4"/><path d="m10.85 12.15 7.8-7.8a2.12 2.12 0 0 1 3 3l-1.4 1.4-2.1-2.1-2.1 2.1 2.1 2.1-2.1 2.1"/>',
    clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    arrow:'<path d="M7 17 17 7M7 7h10v10"/>',
    copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    dots:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    spark:'<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2-5.8L4 11l6-2.2L12 3Z"/><path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.spark}</svg>`;
}

function appShell(content) {
  return `<div class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#" data-tab="overview"><span class="brand-mark">${icon('shield',20)}</span><span>guardian<span class="brand-light">vault</span></span></a>
      <div class="workspace-label">PERSONAL WALLET</div>
      <div class="wallet-switch"><div class="wallet-avatar">${icon('lock',17)}</div><div class="wallet-switch-copy"><strong>My smart wallet</strong><small>${state.wallet ? short(state.wallet.address, 5) : 'Not connected'}</small></div>${icon('dots',17)}</div>
      <div class="nav-label">WORKSPACE</div>
      <nav class="main-nav">
        ${navItem('overview','grid','Overview')}${navItem('guardians','users','Guardians')}${navItem('recovery','clock','Recovery')}${navItem('backup','key','Shamir backup')}
      </nav>
      <div class="sidebar-bottom"><div class="security-note"><div class="security-note-icon">${icon('shield',17)}</div><strong>Your keys stay yours</strong><p>Everything runs locally in this demo. No data leaves your browser.</p></div><div class="profile-row"><div class="profile-avatar">A</div><div><strong>Arnav</strong><small>Project demo</small></div><button class="icon-button" aria-label="Profile menu">${icon('dots')}</button></div></div>
    </aside>
    <main class="main-area"><header class="topbar"><div class="breadcrumb">Workspace <span>/</span> <strong>${state.tab === 'backup' ? 'Shamir backup' : state.tab[0].toUpperCase()+state.tab.slice(1)}</strong></div><div class="topbar-actions"><span class="network-pill"><i></i> Local simulation</span><button class="help-button" data-help>${icon('spark',16)} How it works</button><div class="top-avatar">A</div></div></header>${content}</main>
    <div class="toast" id="toast" role="status"></div>
    <div class="modal-backdrop" id="help-modal" hidden><section class="modal"><button class="modal-close icon-button" data-close aria-label="Close">×</button><div class="eyebrow">PROJECT GUIDE</div><h2>Recovery, by design</h2><p>This demo models the two recovery paths from the project review:</p><div class="guide-row"><span>${icon('users',18)}</span><div><b>Social recovery</b><small>Three of five guardians approve a new owner. The owner can cancel a fake request before finalization.</small></div></div><div class="guide-row"><span>${icon('key',18)}</span><div><b>Shamir backup</b><small>A 32-byte demo secret is split into five shares. Any three reconstruct it using Lagrange interpolation over F<sub>257</sub>.</small></div></div><p class="modal-footnote">This is a classroom simulation. It does not deploy a smart contract or connect to a blockchain. Never use real wallet secrets here.</p></section></div>
  </div>`;
}
function navItem(id, ico, title) { return `<button class="nav-item ${state.tab===id?'active':''}" data-tab="${id}">${icon(ico,18)}<span>${title}</span>${id==='recovery'&&state.recovery&&!state.recovery.canceled&&!state.recovery.finalized?'<i class="nav-dot"></i>':''}</button>`; }

function tutorialCard() {
  const walletReady = Boolean(state.wallet);
  const recoveryStarted = Boolean(state.recovery);
  const backupReady = state.recovered;
  return `<section class="quick-tutorial ${state.tutorialOpen?'is-open':''}"><button class="tutorial-toggle" data-tutorial-toggle aria-expanded="${state.tutorialOpen}"><span class="tutorial-badge">${icon('spark',16)}</span><span class="tutorial-toggle-copy"><b>Quick tutorial</b><small>Follow the 3 steps to try both recovery methods</small></span><span class="tutorial-time">2 MIN</span><span class="tutorial-chevron">${state.tutorialOpen?'−':'+'}</span></button>${state.tutorialOpen?`<div class="tutorial-steps"><div class="tutorial-step ${walletReady?'complete':''}"><span class="tutorial-number">${walletReady?icon('check',13):'01'}</span><div><b>Create a demo wallet</b><small>Get a sample address and five guardians.</small></div>${walletReady?'<span class="tutorial-done">Done</span>':`<button class="tutorial-link" data-action="create-wallet">Create ${icon('arrow',13)}</button>`}</div><div class="tutorial-step ${recoveryStarted?'complete':''}"><span class="tutorial-number">${recoveryStarted?icon('check',13):'02'}</span><div><b>Try social recovery</b><small>Start a request and collect three guardian votes.</small></div>${recoveryStarted?'<span class="tutorial-done">Done</span>':`<button class="tutorial-link" data-tab="recovery">Open ${icon('arrow',13)}</button>`}</div><div class="tutorial-step ${backupReady?'complete':''}"><span class="tutorial-number">${backupReady?icon('check',13):'03'}</span><div><b>Rebuild a Shamir backup</b><small>Split the secret, then paste any three shares.</small></div>${backupReady?'<span class="tutorial-done">Done</span>':`<button class="tutorial-link" data-tab="backup">Open ${icon('arrow',13)}</button>`}</div></div>`:''}</section>`;
}

function overview() {
  const active = state.recovery && !state.recovery.canceled && !state.recovery.finalized;
  const count = state.recovery?.approvals.length || 0;
  return `<section class="page-content">
    <div class="welcome-row"><div><div class="eyebrow">MONDAY, DECEMBER 1, 2026 <span class="live-dot"></span> DEMO MODE</div><h1>Good morning, Arnav <span class="wave">✳</span></h1><p class="page-subtitle">Your wallet has a safety net. Here's how it's looking.</p></div><button class="button button-primary" data-action="${state.wallet?'new-wallet':'create-wallet'}">${icon(state.wallet?'spark':'plus',17)} ${state.wallet?'Reset demo wallet':'Create demo wallet'}</button></div>
    ${tutorialCard()}
    ${!state.wallet?`<div class="welcome-card"><div class="welcome-copy"><span class="welcome-icon">${icon('shield',23)}</span><h2>A wallet that can find its way back</h2><p>Set up trusted guardians and split a backup secret. Explore both recovery paths in a safe local simulation.</p><button class="button button-dark" data-action="create-wallet">Create your demo wallet ${icon('arrow',15)}</button><div class="welcome-caption">Takes less than a minute · No blockchain connection</div></div><div class="welcome-visual"><div class="orbit orbit-a"></div><div class="orbit orbit-b"></div><div class="orbit-center">${icon('shield',30)}</div><div class="orbit-node node-1">M</div><div class="orbit-node node-2">L</div><div class="orbit-node node-3">A</div><div class="orbit-node node-4">N</div><div class="orbit-node node-5">S</div><div class="orbit-caption">5 trusted guardians</div></div></div>`:''}
    <div class="section-heading"><div><h2>Wallet overview</h2><p>A quick look at your recovery setup</p></div><button class="text-button" data-tab="guardians">Manage guardians ${icon('arrow',14)}</button></div>
    <div class="stats-grid"><article class="stat-card balance-card"><div class="stat-top"><span>DEMO BALANCE</span><span class="stat-icon">${icon('spark',17)}</span></div><div class="stat-number">${state.wallet?state.wallet.balance:'—'} <small>ETH</small></div><div class="stat-sub">Local demo funds <span>·</span> no real value</div><div class="balance-line"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div></article>
    <article class="stat-card"><div class="stat-top"><span>GUARDIANS</span><span class="stat-icon lavender">${icon('users',17)}</span></div><div class="stat-number">${state.wallet?state.guardians.length:'—'} <small>/ 5</small></div><div class="stat-sub">${state.wallet?'All guardians ready':'Create a wallet to begin'}</div><div class="avatar-stack">${state.guardians.slice(0,5).map(g=>`<span class="mini-avatar ${g.color}">${g.name[0]}</span>`).join('')}</div></article>
    <article class="stat-card"><div class="stat-top"><span>RECOVERY THRESHOLD</span><span class="stat-icon peach">${icon('shield',17)}</span></div><div class="stat-number">3 <small>of 5</small></div><div class="stat-sub">${active?`${count} guardian approval${count===1?'':'s'} received`:'Guardian consensus required'}</div><div class="threshold-track"><span style="width:${active?count*20:60}%"></span></div></article></div>
    <div class="lower-grid"><section class="panel recovery-panel"><div class="panel-head"><div><h3>Recovery status</h3><p>${active?'A recovery request is in progress':'Your wallet is protected'}</p></div><span class="status-chip ${active?'warning':'safe'}"><i></i>${active?'In progress':'Protected'}</span></div>${active?`<div class="active-recovery"><div class="recovery-progress"><div class="progress-ring">${count}<small>/3</small></div><div><b>Guardian approvals</b><p>New owner <code>${short(state.recovery.proposed,7)}</code></p></div></div><div class="approval-track">${state.guardians.slice(0,5).map(g=>`<span class="approval-dot ${g.approved?'approved':''}">${g.approved?icon('check',12):''}</span>`).join('')}</div><button class="button button-secondary full-button" data-tab="recovery">Review recovery request ${icon('arrow',14)}</button></div>`:`<div class="protected-empty"><div class="protected-icon">${icon('lock',19)}</div><div><b>No recovery requests</b><p>If a request starts, you'll see it here and can cancel it.</p></div></div><div class="panel-divider"></div><div class="last-check"><span class="check-mark">${icon('check',14)}</span><span>Guardian setup</span><strong>${state.wallet?'Complete':'Not started'}</strong><span class="check-mark">${icon('check',14)}</span><span>Shamir backup</span><strong>${state.shares.length?'Created':'Not created'}</strong></div></div>`}</section>
    <section class="panel guardians-panel"><div class="panel-head"><div><h3>Your guardians</h3><p>People who can help you recover</p></div><button class="icon-button" data-tab="guardians" aria-label="Manage guardians">${icon('arrow',16)}</button></div><div class="guardian-list">${state.guardians.slice(0,3).map(g=>`<div class="guardian-row"><span class="mini-avatar ${g.color}">${g.name[0]}</span><div><b>${g.name}</b><small>${short(g.address,5)}</small></div><span class="guardian-ready"><i></i>Active</span></div>`).join('')}${state.wallet?`<div class="more-guardians">+ 2 more guardians</div>`:`<div class="guardian-placeholder">Create a demo wallet to add guardians</div>`}</div></section></div>
    <div class="footnote"><span>${icon('lock',13)}</span> Your private data stays on this device. This is a learning prototype, not a production wallet.</div>
  </section>`;
}

function guardiansPage() {
  return `<section class="page-content subpage"><div class="page-title-row"><div><div class="eyebrow">YOUR TRUST NETWORK</div><h1>Guardians</h1><p class="page-subtitle">Trusted people who can help you get back into your wallet.</p></div><button class="button button-primary" data-action="${state.wallet?'add-guardian':'create-wallet'}">${icon('plus',16)} Add guardian</button></div><div class="info-banner">${icon('shield',19)}<div><b>Three of five guardians are needed to recover your wallet.</b><p>Guardians can approve recovery, but cannot access or move your funds.</p></div></div><section class="panel guardian-table"><div class="table-head"><div><h3>Trusted guardians</h3><p>${state.wallet?'5 people can help recover this wallet':'Create your wallet to set up guardians'}</p></div><span class="status-chip safe"><i></i>3 of 5 needed</span></div>${state.wallet?`<div class="guardian-table-list">${state.guardians.map((g,i)=>`<div class="guardian-table-row"><span class="mini-avatar large ${g.color}">${g.name[0]}</span><div class="guardian-main"><b>${g.name}</b><small>${short(g.address,9)}</small></div><div class="guardian-meta"><span>Guardian ${String(i+1).padStart(2,'0')}</span><small>Added today</small></div><span class="guardian-ready"><i></i>Active</span><button class="icon-button" data-action="guardian-menu" aria-label="Guardian options">${icon('dots')}</button></div>`).join('')}</div>`:`<div class="empty-state">${icon('users',26)}<b>No guardians yet</b><p>Create a demo wallet to generate five sample guardians.</p><button class="button button-primary" data-action="create-wallet">Create demo wallet</button></div>`}</section><div class="section-heading"><div><h2>How guardian recovery works</h2><p>Built to prevent any one person from taking over</p></div></div><div class="steps-row"><div class="step-card"><span>01</span><b>A guardian raises a request</b><p>They propose a new owner address when you lose access.</p></div><div class="step-card"><span>02</span><b>Three guardians agree</b><p>Each guardian has one vote. A majority is needed.</p></div><div class="step-card"><span>03</span><b>You can still cancel</b><p>The real owner can stop a suspicious attempt.</p></div></div></section>`;
}

function recoveryPage() {
  const r = state.recovery;
  const active = r && !r.canceled && !r.finalized;
  return `<section class="page-content subpage"><div class="page-title-row"><div><div class="eyebrow">GUARDIAN CONSENSUS</div><h1>Recovery</h1><p class="page-subtitle">Simulate how guardians restore access to your wallet.</p></div>${active?`<span class="status-chip warning"><i></i>Request in progress</span>`:''}</div>
    ${!state.wallet?`<div class="panel empty-state recovery-empty">${icon('clock',28)}<b>Start with a demo wallet</b><p>Create a local wallet before simulating guardian recovery.</p><button class="button button-primary" data-action="create-wallet">Create demo wallet</button></div>`:!r||r.canceled||r.finalized?`<div class="recovery-hero"><div class="recovery-hero-copy"><span class="welcome-icon">${icon(r?.finalized?'check':'clock',23)}</span><div class="eyebrow">${r?.finalized?'RECOVERY COMPLETE':r?.canceled?'REQUEST CANCELED':'SOCIAL RECOVERY'}</div><h2>${r?.finalized?'Wallet ownership updated':r?.canceled?'Wallet remains protected':'A safe path back to your wallet'}</h2><p>${r?.finalized?'The demo wallet now recognizes the proposed owner address. No funds moved.':r?.canceled?'The pending recovery attempt was stopped by the owner.':'One guardian proposes a new owner. Three guardians approve, then the owner can cancel before the transfer is finalized.'}</p><button class="button button-dark" data-action="start-recovery">${icon('plus',16)} Start a recovery simulation</button></div><div class="recovery-illustration"><div class="recovery-ring ring-1"></div><div class="recovery-ring ring-2"></div><div class="recovery-core">${icon('shield',27)}</div><span class="recovery-person p1">M</span><span class="recovery-person p2">L</span><span class="recovery-person p3">A</span></div></div>`:`<div class="recovery-layout"><section class="panel recovery-main-panel"><div class="panel-head"><div><div class="eyebrow">RECOVERY REQUEST #${randomId()}</div><h3>Guardian approvals</h3><p>Proposed new owner: <code>${escapeHtml(r.proposed)}</code></p></div><span class="status-chip ${r.approvals.length>=3?'safe':'warning'}"><i></i>${r.approvals.length>=3?'Threshold met':'Awaiting approval'}</span></div><div class="vote-progress"><div><span class="vote-count">${r.approvals.length}</span><span class="vote-total"> / 3 approvals</span></div><div class="threshold-track big"><span style="width:${Math.min(r.approvals.length/3*100,100)}%"></span></div><small>${Math.max(3-r.approvals.length,0)} more approval${3-r.approvals.length===1?'':'s'} needed</small></div><div class="guardian-vote-list">${state.guardians.map((g,i)=>`<div class="guardian-vote-row"><span class="mini-avatar ${g.color}">${g.name[0]}</span><div><b>${g.name}</b><small>Guardian ${String(i+1).padStart(2,'0')}</small></div>${g.approved?`<span class="vote-approved">${icon('check',14)} Approved</span>`:`<button class="button button-small button-secondary" data-vote="${i}" ${r.approvals.length>=3?'disabled':''}>Approve</button>`}</div>`).join('')}</div></section><aside class="panel timelock-panel"><span class="stat-icon peach">${icon('clock',18)}</span><h3>Owner safety window</h3><p>On-chain versions add a time delay before the new owner takes over. For this demo, use the buttons to explore the owner veto and finalization steps.</p><div class="timelock-state"><span>Recovery threshold</span><b>${r.approvals.length}/3 approvals</b></div><button class="button button-danger full-button" data-action="cancel-recovery">${icon('close',15)} Cancel as current owner</button><button class="button button-primary full-button" data-action="finalize-recovery" ${r.approvals.length<3?'disabled':''}>Finalize owner change ${icon('arrow',14)}</button><div class="time-caption">In a deployed wallet, finalization waits through a time lock.</div></aside></div>`}
    <div class="footnote"><span>${icon('lock',13)}</span> Simulation only. No transaction is signed or submitted.</div></section>`;
}
function randomId() { return Math.random().toString(16).slice(2,8).toUpperCase(); }

function backupPage() {
  return `<section class="page-content subpage"><div class="page-title-row"><div><div class="eyebrow">OFF-CHAIN KEY BACKUP</div><h1>Shamir backup</h1><p class="page-subtitle">Split a secret into shares. Rebuild it when enough pieces come together.</p></div><button class="button button-primary" data-action="${state.wallet?'make-shares':'create-wallet'}">${icon('key',16)} ${state.shares.length?'Regenerate shares':'Create shares'}</button></div><div class="info-banner lavender-banner">${icon('key',19)}<div><b>3 of 5 shares can rebuild the secret.</b><p>Each share is a point on a random polynomial. Fewer than three shares do not reveal the secret.</p></div></div>${!state.wallet?`<div class="panel empty-state">${icon('key',26)}<b>Create a demo wallet first</b><p>A random 32-byte demo secret will be generated locally.</p><button class="button button-primary" data-action="create-wallet">Create demo wallet</button></div>`:`<div class="shamir-layout"><section class="panel shares-panel"><div class="panel-head"><div><h3>Your recovery shares</h3><p>${state.shares.length?'Store each share with a different trusted person.':'Generate shares to see how the backup works.'}</p></div><span class="threshold-label"><b>3</b> <span>of</span> <b>5</b></span></div>${state.shares.length?`<div class="share-list">${state.shares.map((s,i)=>`<div class="share-row"><span class="share-index">0${i+1}</span><div class="share-copy"><b>Recovery share ${i+1}</b><code>${s.value.slice(0,18)}••••••••••••••••••••••••••••••••••••••••••</code></div><button class="icon-button copy-button" data-copy="${s.value}" aria-label="Copy recovery share">${icon('copy',16)}</button><span class="share-status">Ready</span></div>`).join('')}</div><div class="share-warning">${icon('lock',15)} <span>Never store all shares in one place. Anyone with 3 shares can reconstruct the demo secret.</span></div>`:`<div class="empty-inline">Shares are generated only in your browser memory.</div>`}</section><section class="panel reconstruct-panel"><div class="panel-head"><div><h3>Reconstruct a secret</h3><p>Paste at least three shares to recover the original demo key.</p></div></div><form id="recovery-form"><div class="share-inputs">${[0,1,2].map((_,i)=>`<label class="input-label">SHARE ${i+1}<textarea name="share${i+1}" placeholder="GV1-${i+1}-…" rows="2" spellcheck="false"></textarea></label>`).join('')}</div><div id="inline-status" aria-live="polite"></div><button class="button button-dark full-button" type="submit">${icon('key',15)} Reconstruct secret</button></form>${state.recovered?`<div class="recovered-secret"><div class="recovered-head">${icon('check',15)} Secret reconstructed</div><code>${state.wallet.secret}</code><small>Matches this demo wallet's original secret</small></div>`:''}<div class="security-inline">${icon('shield',15)} This is a demonstration secret, not a real private key.</div></section></div><section class="concept-strip"><div>${icon('spark',16)}<b>Why Shamir?</b><span>No single guardian has the whole secret.</span></div><div>${icon('users',16)}<b>Threshold control</b><span>Any 3 of 5 shares reconstruct it.</span></div><div>${icon('lock',16)}<b>Local by design</b><span>Share creation runs in this browser.</span></div></section>`}<div class="footnote"><span>${icon('lock',13)}</span> Prototype implementation over F<sub>257</sub>. Does not implement Feldman VSS commitments.</div></section>`;
}

function render() {
  const pages = { overview, guardians: guardiansPage, recovery: recoveryPage, backup: backupPage };
  $('#root').innerHTML = appShell(pages[state.tab]());
  bindEvents();
}
function bindEvents() {
  $$('[data-tab]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); state.tab = el.dataset.tab; render(); }));
  $('[data-tutorial-toggle]')?.addEventListener('click', () => { state.tutorialOpen = !state.tutorialOpen; render(); });
  $$('[data-action]').forEach(el => el.addEventListener('click', () => {
    const a = el.dataset.action;
    if (a === 'create-wallet' || a === 'new-wallet') makeWallet();
    else if (a === 'make-shares') setupShares();
    else if (a === 'start-recovery') createRecovery();
    else if (a === 'cancel-recovery') cancelRecovery();
    else if (a === 'finalize-recovery') finalizeRecovery();
    else if (a === 'add-guardian') toast('Guardian management is represented with sample guardians in this prototype');
    else if (a === 'guardian-menu') toast('Guardian options are simulated in this prototype');
  }));
  $$('[data-vote]').forEach(el => el.addEventListener('click', () => voteGuardian(Number(el.dataset.vote))));
  $$('[data-copy]').forEach(el => el.addEventListener('click', async () => { try { await navigator.clipboard.writeText(el.dataset.copy); toast('Share copied to clipboard'); } catch { toast('Clipboard access is unavailable in this browser', true); } }));
  $('[data-help]')?.addEventListener('click', () => { $('#help-modal').hidden = false; });
  $('[data-close]')?.addEventListener('click', () => { $('#help-modal').hidden = true; });
  $('#help-modal')?.addEventListener('click', e => { if (e.target.id === 'help-modal') e.currentTarget.hidden = true; });
  $('#recovery-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const values = [fields.get('share1'), fields.get('share2'), fields.get('share3')].map(x => String(x || '').trim()).filter(Boolean);
    if (values.length < 3) return updateStatus('Enter three shares to reconstruct the secret.', 'error');
    try {
      const recovered = combineShares(values);
      if (recovered !== state.wallet.secret) throw new Error('These shares belong to a different secret.');
      state.recovered = true; render(); toast('Secret reconstructed successfully');
    } catch (err) { updateStatus(escapeHtml(err.message), 'error'); }
  });
}
render();
