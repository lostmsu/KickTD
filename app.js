// Telegram client provided by prebuilt bundle (window.GramJS)
const { TelegramClient, Api, sessions } = window.GramJS || {};
const { StringSession } = sessions || {};

// unobtrusive decode of embedded values
const _d = (arr) => atob(String.fromCharCode(...arr));
const API_ID = Number(_d([77,106,73,121,79,68,99,49,79,68,89,61]));
const API_HASH = _d([78,122,86,105,78,122,103,50,89,84,86,108,89,122,89,48,78,84,108,107,90,106,77,53,78,68,104,109,78,109,85,122,89,84,65,50,79,87,81,121,78,84,65,61]);

// Allow HTTP on localhost; warn (but do not block) otherwise
const isLocalhost = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
if (!window.isSecureContext && !isLocalhost) {
  const msg = 'Warning: Insecure context (HTTP). Some crypto APIs may be unavailable; continuing anyway.';
  const logEl = document.getElementById('log');
  if (logEl) logEl.textContent = msg + "\n"; else console.warn(msg);
}

// Guard: stale GramJS caches (layers) can cause TL decode errors. Purge them once per version.
try {
  const CACHE_FLAG = 'tg_cache_v1';
  if (!localStorage.getItem(CACHE_FLAG)) {
    for (const k of Object.keys(localStorage)) {
      if (/^(gramjs|tg:layer|tg_layer|telegram:layer)/i.test(k) && k !== 'tg_phone') {
        localStorage.removeItem(k);
      }
    }
    localStorage.setItem(CACHE_FLAG, '1');
  }
} catch {}

const el = (id) => document.getElementById(id);
const logEl = el('log');
const codeBlock = el('code-block');
const passwordBlock = el('password-block');
const tipSection = document.getElementById('tip-section');

let client = null;
let phoneCodeHash = null;
let phoneNumber = null;
const TIP_FLAG = 'tg_tip_ready';

const log = (msg, cls) => {
  const prefix = cls === 'err' ? '[error] ' : cls === 'ok' ? '[ok] ' : '';
  logEl.textContent += prefix + msg + "\n";
  logEl.scrollTop = logEl.scrollHeight;
};

const resetState = async () => {
  try { if (client) await client.disconnect(); } catch {}
  client = null;
  phoneCodeHash = null;
  phoneNumber = null;
  codeBlock.style.display = 'none';
  passwordBlock.style.display = 'none';
  el('code').value = '';
  el('password').value = '';
  logEl.textContent = '';
};

const setTipVisibility = (visible) => {
  if (tipSection) tipSection.style.display = visible ? '' : 'none';
};

const markTipEligible = () => {
  try { localStorage.setItem(TIP_FLAG, '1'); } catch {}
  setTipVisibility(true);
};

const initTipVisibility = () => {
  let ok = false;
  try { ok = !!localStorage.getItem(TIP_FLAG); } catch {}
  setTipVisibility(ok);
};

const mapError = (err) => {
  const m = String(err && (err.message || err)).toUpperCase();
  if (m.includes('PHONE_NUMBER_INVALID')) return 'Invalid phone number format.';
  if (m.includes('PHONE_NUMBER_BANNED')) return 'This phone number is banned by Telegram.';
  if (m.includes('PHONE_CODE_INVALID')) return 'Incorrect login code.';
  if (m.includes('PHONE_CODE_EXPIRED')) return 'The login code has expired. Press Login again.';
  if (m.includes('SESSION_PASSWORD_NEEDED')) return 'Two‑step verification is enabled. Enter your password and retry.';
  if (m.includes('PASSWORD_HASH_INVALID')) return 'Wrong two‑step password.';
  if (m.includes('FLOOD_WAIT')) return 'Too many requests. Please wait before trying again.';
  if (m.includes('API_ID_INVALID')) return 'API ID / Hash are invalid.';
  if (m.includes('PHONE_NUMBER_UNOCCUPIED')) return 'This phone number is not registered on Telegram.';
  if (m.includes('AUTH_RESTART')) return 'Auth needs to restart. Try Login again.';
  if (m.includes('MIGRATE')) return 'DC migration required; please press Login again.';
  return 'Unexpected error: ' + (err && err.message ? err.message : String(err));
};

async function ensureClientConnected() {
  if (!client) throw new Error('Client not initialized. Press Login first.');
  if (!client.connected) await client.connect();
}

el('btn-login').addEventListener('click', async () => {
  await resetState();
  phoneNumber = el('phone').value.trim();
  try { localStorage.setItem('tg_phone', phoneNumber); } catch {}
  if (!phoneNumber) {
    log('Please enter your phone number.', 'err');
    return;
  }
  log('Initializing client...');
  try {
    if (!TelegramClient || !StringSession || !Api) {
      throw new Error('Client not ready. Bundle failed to load.');
    }
    client = new TelegramClient(new StringSession(''), API_ID, API_HASH, {
      connectionRetries: 5,
      deviceModel: 'Web',
      systemVersion: navigator.userAgent.slice(0, 64),
      appVersion: 'SessionRecovery/1.0',
      useWSS: true,
    });
    await client.connect();
    log('Connected to Telegram. Sending login code...');
    const send = await client.invoke(new Api.auth.SendCode({
      phoneNumber,
      apiId: API_ID,
      apiHash: API_HASH,
      settings: new Api.CodeSettings({
        allowFlashcall: false,
        currentNumber: true,
        allowApp: true,
      }),
    }));
    phoneCodeHash = send.phoneCodeHash;
    log('Code sent. Enter it below and choose Recover or Test.', 'ok');
    codeBlock.style.display = '';
  } catch (err) {
    log(mapError(err), 'err');
  }
});

async function completeLogin() {
  await ensureClientConnected();
  const code = el('code').value.trim();
  if (!code) throw new Error('Enter the login code.');
  try {
    log('Signing in...');
    const signed = await client.invoke(new Api.auth.SignIn({
      phoneNumber,
      phoneCode: code,
      phoneCodeHash,
    }));
    log('Signed in.', 'ok');
    return signed;
  } catch (err) {
    const msg = String((err && err.message) || err).toUpperCase();
    if (msg.includes('SESSION_PASSWORD_NEEDED')) {
      passwordBlock.style.display = '';
      const pwd = el('password').value;
      if (!pwd) {
        log(mapError(err), 'err');
        throw err;
      }
      log('Two‑step enabled. Verifying password...');
      try {
        const pwdInfo = await client.invoke(new Api.account.GetPassword());
        const chk = await window.GramJS.Password.computeCheck(pwdInfo, pwd);
        const auth = await client.invoke(new Api.auth.CheckPassword({ password: chk }));
        log('Two‑step password accepted.', 'ok');
        return auth;
      } catch (e) {
        throw e;
      }
    }
    throw err;
  }
}

async function logoutSafely() {
  try {
    await client.invoke(new Api.auth.LogOut());
    log('Logged out of this session.', 'ok');
  } catch (e) {
    log('Logout warning: ' + (e?.message || e), 'err');
  }
  try { await client.disconnect(); } catch {}
}

el('btn-test').addEventListener('click', async () => {
  try {
    await completeLogin();
    log('Performing a simple authenticated API call...');
    const auths = await client.invoke(new Api.account.GetAuthorizations());
    const count = Array.isArray(auths?.authorizations) ? auths.authorizations.length : 0;
    log(`Fetched ${count} session(s).`, 'ok');
    markTipEligible();
  } catch (err) {
    log(mapError(err), 'err');
  } finally {
    await logoutSafely();
  }
});

el('btn-recover').addEventListener('click', async () => {
  try {
    await completeLogin();
    log('Listing sessions...');
    const auths = await client.invoke(new Api.account.GetAuthorizations());
    const sessions = auths?.authorizations || [];
    if (!sessions.length) {
      log('No sessions found.', 'ok');
    } else {
      const others = sessions.filter(s => !s.current);
      log(`Found ${sessions.length} session(s); ${others.length} other session(s) to terminate.`);
      for (const s of others) {
        try {
          await client.invoke(new Api.account.ResetAuthorization({ hash: s.hash }));
          log(`Terminated session: ${s.deviceModel || 'device'} ${s.appName ? '('+s.appName+')' : ''}.`, 'ok');
        } catch (e) {
          log('Failed to terminate a session: ' + (e?.message || e), 'err');
        }
      }
    }
    markTipEligible();
  } catch (err) {
    log(mapError(err), 'err');
  } finally {
    await logoutSafely();
  }
});

el('btn-cancel').addEventListener('click', resetState);

// Autofill phone from localStorage on load and keep it updated
try {
  const saved = localStorage.getItem('tg_phone');
  if (saved) el('phone').value = saved;
} catch {}

el('phone').addEventListener('input', (e) => {
  try { localStorage.setItem('tg_phone', e.target.value); } catch {}
});

// Tip Me (PayPal.me) wiring
(function setupTips() {
  const TIP_BASE = 'https://paypal.me/lostmsu';
  const amt = document.getElementById('tip-amount');
  const link = document.getElementById('tip-link');
  const buttons = document.querySelectorAll('button[data-tip]');

  if (!amt || !link) return;

  const fmt = (v) => {
    const n = Math.max(0, Number(v) || 0);
    return (Math.round(n * 100) / 100).toFixed(2);
  };

  const updateLink = () => {
    const val = fmt(amt.value || '6.66');
    link.href = `${TIP_BASE}/${val}`;
    link.textContent = `Tip $${val}`;
  };

  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      amt.value = String(btn.getAttribute('data-tip') || '6.66');
      updateLink();
    });
  });

  amt.addEventListener('input', updateLink);
  if (!amt.value) amt.value = '6.66';
  updateLink();
})();

// Initialize tip visibility on load
initTipVisibility();
