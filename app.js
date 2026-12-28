'use strict';

const el = id => document.getElementById(id);
const storageKey = 'my-epf-pcb.language';
const stateKey = 'my-epf-pcb.state.v1';
const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const undoBtn = el('undoBtn');

const DEFAULT_STATE = Object.freeze({
  dir: 'grossToNet',
  amountSen: 550_000,
  profile: 'citizen_u60',
  pcbCategory: 'cat1',
  children: 0,
  residency: 'resident',
  tp1AnnualSen: 0,
  zakatMonthlySen: 0
});

let state = loadState();
let undoSnapshot = null;
let toastTimer = 0;

function showToast(message, options = {}) {
  if (!toast || !toastText) return;
  const durationMs = options.durationMs ?? (options.canUndo ? 4000 : 2000);
  clearTimeout(toastTimer);
  toastText.textContent = String(message ?? '');
  if (options.canUndo && undoBtn) {
    undoBtn.hidden = false;
  } else if (undoBtn) {
    undoBtn.hidden = true;
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    if (undoBtn) undoBtn.hidden = true;
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

function loadState() {
  try {
    const raw = localStorage.getItem(stateKey);
    if (!raw) return normalizeConfig(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return normalizeConfig(DEFAULT_STATE);
    return normalizeConfig(parsed);
  } catch {
    return normalizeConfig(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(stateKey, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private mode restrictions cleanly.
  }
}

function formatNum(sen) {
  const neg = sen < 0;
  const abs = Math.abs(Math.round(sen));
  const rm = Math.floor(abs / 100);
  const cents = String(abs % 100).padStart(2, '0');
  const formatted = rm.toLocaleString('en-US') + '.' + cents;
  return neg ? '−' + formatted : formatted;
}

function formatRm(sen) {
  if (sen < 0) return '−RM ' + formatNum(Math.abs(sen));
  return 'RM ' + formatNum(sen);
}

function formatInputVal(sen) {
  if (sen === 0) return '0';
  return sen % 100 === 0 ? String(sen / 100) : (sen / 100).toFixed(2);
}

function fmt(tpl, vars) {
  return String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(storageKey)); } catch {}
el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function translate() {
  const code = currentLang();
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = 'ltr';
  document.title = t.appTitle;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (Object.hasOwn(t, key)) node.textContent = t[key];
  }
  const moreApps = el('moreApps');
  if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'my-epf-pcb', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  render();
}

function syncInputsFromState() {
  el('salaryInput').value = formatInputVal(state.amountSen);
  el('profileSelect').value = state.profile;
  el('pcbCatSelect').value = state.pcbCategory;
  el('childrenInput').value = String(state.children);
  el('tp1Input').value = formatInputVal(state.tp1AnnualSen);
  el('zakatInput').value = formatInputVal(state.zakatMonthlySen);
  el('residencySelect').value = state.residency;
}

function render() {
  const code = currentLang();
  const t = messages[code];
  const res = evaluatePayroll(state);
  const isReverse = state.dir === 'netToGross';

  const reviewBanner = el('lawReviewBanner');
  if (reviewBanner) reviewBanner.hidden = !isLawReviewDue(LAW_META);

  el('dirGrossBtn').setAttribute('aria-pressed', String(!isReverse));
  el('dirNetBtn').setAttribute('aria-pressed', String(isReverse));
  el('salaryLabel').textContent = isReverse ? t.salaryTargetLabel : t.salaryGrossLabel;

  const limits = {
  "salaryInput": [
    0,
    1000000,
    2
  ],
  "childrenInput": [
    0,
    10,
    0
  ],
  "tp1Input": [
    0,
    100000,
    2
  ],
  "zakatInput": [
    0,
    50000,
    2
  ]
};

    let fieldError = '';
    for (const [id, [min, max, digits]] of Object.entries(limits)) {
      const input = el(id);
      const value = input.value.trim().replace(',', '.');
      const invalid = !input.disabled && (!/^\d+(?:\.\d+)?$/.test(value)
        || (value.split('.')[1]?.length || 0) > digits || Number(value) < min || Number(value) > max);
      input.setAttribute('aria-invalid', String(invalid));
      if (invalid && !fieldError) {
        const label = input.labels?.[0]?.textContent.trim() || id;
        const hint = document.documentElement.lang.startsWith('en') ? 'Check' : 'Semak medan';
        fieldError = hint + ' · ' + label + ' · ' + min + '–' + max + (digits ? ' · Δ ' + 10 ** -digits : ' · Δ 1');
      }
    }
    const amountIssue = Boolean(fieldError || res.unreachable);
  document.body.classList.toggle('amount-blocked', amountIssue);
  el('amountError').hidden = !amountIssue;
  for (const button of document.querySelectorAll('#copySummary,#copyBtn,#copySummaryBtn,#exportCsv,#exportCsvBtn,#printBtn,#tabPayslip,#tabSchedule,#tabBreakdown')) button.disabled = amountIssue;
  if (amountIssue) {
    el('amountError').textContent = fieldError || (document.documentElement.lang.startsWith('ms') ? "Semak amaun. Sasaran tidak dapat dicapai dengan gaji kasar sehingga RM 1,000,000 sebulan." : "Check the amount. Target unavailable within the RM 1,000,000 monthly gross limit.");
    for (const item of document.querySelectorAll('#heroOutput,#mhValue,#mNet,#valNet,#grossMonthlyOut,#netMonthly')) item.textContent = '—';
    return;
  }
  el('heroLabel').textContent = isReverse ? t.heroGrossLabel : t.heroNetLabel;
  el('heroOutput').textContent = isReverse ? formatRm(res.grossSen) : formatRm(res.netSen);
  el('takeHomePill').textContent = fmt(t.takeHomePill, { pct: res.takeHomePct.toFixed(1) });
  const mobileSum = el('mobileSummaryText');
  if (mobileSum) {
    mobileSum.textContent = fmt(isReverse ? t.mobileStripGross : t.mobileStripNet, {
      val: isReverse ? formatRm(res.grossSen) : formatRm(res.netSen),
      pct: res.takeHomePct.toFixed(1)
    });
  }

  el('heroSub').textContent = isReverse
    ? fmt(t.heroTargetSub, { target: formatRm(state.amountSen), actual: formatRm(res.netSen) })
    : fmt(t.heroEmployerSub, { cost: formatRm(res.employerCostSen), ded: formatRm(res.totalEeDeductionSen) });

  const g = res.grossSen || 1;
  const pctNet = res.grossSen > 0 ? Math.max(0, (res.netSen / g) * 100) : 100;
  const pctEpf = res.grossSen > 0 ? (res.epf.employeeSen / g) * 100 : 0;
  const pctSocso = res.grossSen > 0 ? ((res.socso.employeeSen + res.eis.employeeSen) / g) * 100 : 0;
  const pctPcb = res.grossSen > 0 ? (res.pcb.monthlyPcbSen / g) * 100 : 0;
  el('barNet').style.width = pctNet.toFixed(2) + '%';
  el('barEpf').style.width = pctEpf.toFixed(2) + '%';
  el('barSocso').style.width = pctSocso.toFixed(2) + '%';
  el('barPcb').style.width = pctPcb.toFixed(2) + '%';

  el('valGross').textContent = formatNum(res.grossSen);
  el('rateEpfEe').textContent = state.profile === 'citizen_u60'
    ? fmt(t.rateEpfCliff, { pct: res.epf.employeeRatePct })
    : fmt(t.rateEpfFlat, { pct: res.epf.employeeRatePct });
  el('valEpfEe').textContent = formatNum(-res.epf.employeeSen);

  el('rateSocsoEe').textContent = res.socso.category === 1 ? t.rateSocsoCat1 : t.rateSocsoCat2;
  el('valSocsoEe').textContent = formatNum(-res.socso.employeeSen);

  el('rateEisEe').textContent = res.eis.applicable ? t.rateEisOn : t.rateEisOff;
  el('valEisEe').textContent = formatNum(-res.eis.employeeSen);

  el('ratePcb').textContent = state.residency === 'nonresident' ? t.ratePcbNonRes : t.ratePcbRes;
  el('valPcb').textContent = formatNum(-res.pcb.monthlyPcbSen);

  el('rateNet').textContent = res.takeHomePct.toFixed(1) + '%';
  el('valNet').textContent = formatNum(res.netSen);

  el('rateEpfEr').textContent = fmt(t.rateEpfFlat, { pct: res.epf.employerRatePct });
  el('valEpfEr').textContent = formatNum(res.epf.employerSen);
  el('rateSocsoEr').textContent = res.socso.category === 1 ? t.rateSocsoCat1 : t.rateSocsoCat2;
  el('valSocsoEr').textContent = formatNum(res.socso.employerSen);
  el('rateEisEr').textContent = res.eis.applicable ? t.rateEisOn : t.rateEisOff;
  el('valEisEr').textContent = formatNum(res.eis.employerSen);
  el('valEmployerCost').textContent = formatNum(res.employerCostSen);

  el('valAnnualGross').textContent = formatNum(res.pcb.annualGrossSen);
  el('valAnnualReliefs').textContent = formatNum(res.pcb.annualReliefsSen);
  el('valChargeable').textContent = formatNum(res.pcb.chargeableIncomeSen);
  el('valMarginal').textContent = res.pcb.marginalRatePct + '% / ' + res.pcb.effectiveTaxRatePct.toFixed(2) + '%';
}

function setActiveTab(tabName) {
  const inputActive = tabName === 'input';
  el('tabInput').setAttribute('aria-selected', String(inputActive));
  el('tabPayslip').setAttribute('aria-selected', String(!inputActive));
  el('panelInput').classList.toggle('is-active', inputActive);
  el('panelPayslip').classList.toggle('is-active', !inputActive);
}

el('tabInput').onclick = () => setActiveTab('input');
el('tabPayslip').onclick = () => setActiveTab('payslip');
const mobileSummaryBar = el('mobileSummaryBar');
if (mobileSummaryBar) mobileSummaryBar.onclick = () => setActiveTab('payslip');

el('dirGrossBtn').onclick = () => {
  state.dir = 'grossToNet';
  saveState();
  render();
};

el('dirNetBtn').onclick = () => {
  state.dir = 'netToGross';
  saveState();
  render();
};

el('salaryInput').oninput = e => {
  state.amountSen = ringgitToSen(e.target.value, 0);
  saveState();
  render();
};

for (const btn of document.querySelectorAll('.preset-btn')) {
  btn.onclick = () => {
    const rm = Number(btn.dataset.preset);
    state.amountSen = ringgitToSen(rm, 0);
    el('salaryInput').value = String(rm);
    saveState();
    render();
  };
}

el('profileSelect').onchange = e => {
  state.profile = e.target.value;
  state = normalizeConfig(state);
  saveState();
  render();
};

el('pcbCatSelect').onchange = e => {
  state.pcbCategory = e.target.value;
  state = normalizeConfig(state);
  saveState();
  render();
};

el('childrenInput').oninput = e => {
  state.children = Number(e.target.value) || 0;
  state = normalizeConfig(state);
  saveState();
  render();
};

el('tp1Input').oninput = e => {
  state.tp1AnnualSen = ringgitToSen(e.target.value, 0);
  saveState();
  render();
};

el('zakatInput').oninput = e => {
  state.zakatMonthlySen = ringgitToSen(e.target.value, 0);
  saveState();
  render();
};

el('residencySelect').onchange = e => {
  state.residency = e.target.value;
  state = normalizeConfig(state);
  saveState();
  render();
};

el('sampleBtn').onclick = () => {
  undoSnapshot = { ...state };
  state = normalizeConfig(DEFAULT_STATE);
  syncInputsFromState();
  saveState();
  render();
  showToast(messages[currentLang()].sampleLoaded, { canUndo: true });
};

el('resetBtn').onclick = () => {
  undoSnapshot = { ...state };
  state = normalizeConfig({ ...DEFAULT_STATE, amountSen: 0 });
  syncInputsFromState();
  saveState();
  render();
  showToast(messages[currentLang()].resetDone, { canUndo: true });
};

if (undoBtn) {
  undoBtn.onclick = () => {
    if (!undoSnapshot) return;
    state = normalizeConfig(undoSnapshot);
    undoSnapshot = null;
    syncInputsFromState();
    saveState();
    render();
    toast.classList.remove('show');
    undoBtn.hidden = true;
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  };
}

async function copyText(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

el('copyBtn').onclick = async () => {
  const t = messages[currentLang()];
  const res = evaluatePayroll(state);
  const summary = fmt(t.summaryTemplate, {
    gross: formatNum(res.grossSen),
    epfEe: formatNum(res.epf.employeeSen),
    socsoEe: formatNum(res.socso.employeeSen),
    eisEe: formatNum(res.eis.employeeSen),
    pcb: formatNum(res.pcb.monthlyPcbSen),
    net: formatNum(res.netSen),
    pct: res.takeHomePct.toFixed(1),
    cost: formatNum(res.employerCostSen),
    epfEr: formatNum(res.epf.employerSen),
    socsoEr: formatNum(res.socso.employerSen),
    eisEr: formatNum(res.eis.employerSen)
  });
  const ok = await copyText(summary);
  showToast(ok ? t.copied : t.copyFallback);
};

el('printBtn').onclick = () => {
  window.print();
};

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(storageKey, choice);
    else localStorage.removeItem(storageKey);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => { if (!choice) translate(); });
el('help').onclick = () => dialog.showModal();

const shareBtn = el('share');
if (shareBtn) {
  shareBtn.onclick = async () => {
    const t = messages[currentLang()];
    const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
    const title = document.title;
    const summary = url ? `${title} — ${url}` : title;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(url ? { title, text: title, url } : { title, text: title });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const ok = await copyText(summary);
    showToast(ok ? t.shareCopied : t.shareFailed);
  };
}

syncInputsFromState();
translate();
