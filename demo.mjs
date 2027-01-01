import { DEMO_PATH, STATE_KEY, clearDemoData, freshState, putSampleMarker, readState, writeState } from './state.mjs';

const demoURL = new URL('./', import.meta.url);
const admittedOrigins = ['http://127.0.0.1:44217', 'https://jduudle.github.io'];
if (!admittedOrigins.includes(demoURL.origin) || demoURL.pathname !== DEMO_PATH || location.origin !== demoURL.origin ||
    ![DEMO_PATH, `${DEMO_PATH}index.html`].includes(location.pathname)) {
  throw new Error('The tutorial demo requires its dedicated preview path and origin.');
}

const $ = (id) => document.getElementById(id);
const guide = $('guide');
const settings = $('settings');
const warning = $('reset-warning');
const finalReset = $('reset');
const skip = $('guide-skip');
const next = $('guide-next');
const back = $('guide-back');
const settingsButton = $('settings-open');
const confirm = $('reset-confirm');
const cancelFinal = $('reset-cancel');
const error = $('reset-error');
const speed = $('speed');
const sample = $('sample');
const notice = $('notice');
const steps = [
  { view: 'home', icon: 'cow', title: 'Welcome to Mandarin Moo!', text: 'Take a quick look around, or skip straight to the demo. Nothing here uses your microphone or a real lesson.' },
  { view: 'recall', icon: 'headphones', title: 'Recall · Listen and repeat', text: 'Choose Recall to hear a prompt and say it back. Play repeats it, and Build Up breaks it into shorter parts. Try sample practice to add pretend bells.' },
  { view: 'role', icon: 'bubbles', title: 'Role Play · Take your turn', text: 'Listen to a conversation partner, then look at Your Move for what to say next. You can reveal the speaker’s text or switch stories.' },
  { view: 'home', icon: 'bell', target: 'bank-tile', tone: 'bank', title: 'Moo Bank and playback speed', text: 'The cowbell at the top shows your bells and your next goal. Use the speed control beside it to pick a pace for either practice mode.' },
  { view: 'home', icon: 'gear', target: 'settings-open', title: 'Settings and the quick guide', text: 'Select the cow at the top to open Settings. You can replay this guide or clear local demo data. Clearing takes two confirmations and resets your demo progress.' },
];
for (const _ of steps) $('guide-steps').append(document.createElement('span'));

let state = readState(window);
let guideIndex = 0;
let guideOpener = null;
let sampleJob = null;
let resetting = false;

function renderState() {
  speed.value = state.speed;
  $('balance').textContent = `${state.bells} / 20`;
}

function save(patch) {
  state = { ...state, ...patch };
  const saved = writeState(window, state);
  renderState();
  return saved;
}

function view(id, focus = true) {
  for (const name of ['home', 'recall', 'role']) $(name).hidden = name !== id;
  notice.textContent = '';
  if (focus) $(`${id}-title`).focus();
}

function showStep() {
  const step = steps[guideIndex];
  const first = guideIndex === 0;
  const last = guideIndex === steps.length - 1;
  view(step.view, false);
  document.querySelector('[data-tour-target]')?.removeAttribute('data-tour-target');
  if (step.target) $(step.target).setAttribute('data-tour-target', '');
  $('guide-count').textContent = `${guideIndex + 1} of ${steps.length}`;
  $('guide-art').dataset.tone = step.tone ?? step.view;
  $('guide-icon').setAttribute('href', `#${step.icon}`);
  $('guide-title').textContent = step.title;
  $('guide-description').textContent = step.text;
  Array.from($('guide-steps').children, (dot, index) => dot.toggleAttribute('data-active', index === guideIndex));
  back.hidden = first;
  next.textContent = last ? 'Finish guide' : first ? 'Start guide' : 'Next';
  if (!guide.open) guide.showModal();
  $('guide-title').focus();
}

function openGuide(opener) {
  guideOpener = opener;
  guideIndex = 0;
  // Keep the background in view if opened from the footer near the bottom of a phone.
  window.scrollTo(0, 0);
  showStep();
}

function dismissGuide(outcome) {
  const saved = save({ guide: outcome });
  guide.close();
  document.querySelector('[data-tour-target]')?.removeAttribute('data-tour-target');
  view('home', !guideOpener);
  guideOpener?.focus();
  if (!saved) notice.textContent = 'Guide closed for this visit only. Browser storage is unavailable.';
}

function showSettings(focus = $('settings-title')) {
  settings.showModal();
  focus.focus();
}

function cancelReset(dialog) {
  if (resetting) return;
  dialog.close();
  showSettings($('reset-open'));
}

function closeSettings() {
  settings.close();
  settingsButton.focus();
}

for (const button of document.querySelectorAll('[data-view]')) button.addEventListener('click', () => view(button.dataset.view));
for (const button of document.querySelectorAll('[data-stub]')) button.addEventListener('click', () => { notice.textContent = button.dataset.stub; });
settingsButton.addEventListener('click', () => showSettings());
$('settings-close').addEventListener('click', closeSettings);
settings.addEventListener('cancel', (event) => { event.preventDefault(); closeSettings(); });
$('footer-guide').addEventListener('click', (event) => openGuide(event.currentTarget));
$('replay').addEventListener('click', () => { settings.close(); openGuide(settingsButton); });
skip.addEventListener('click', () => dismissGuide('skipped'));
guide.addEventListener('cancel', (event) => { event.preventDefault(); dismissGuide('skipped'); });
back.addEventListener('click', () => { guideIndex--; showStep(); });
next.addEventListener('click', () => {
  if (guideIndex === steps.length - 1) dismissGuide('completed');
  else { guideIndex++; showStep(); }
});

speed.addEventListener('change', () => {
  if (!save({ speed: speed.value })) notice.textContent = 'Speed changed for this visit only. Browser storage is unavailable.';
});
sample.addEventListener('click', () => {
  if (sampleJob || resetting) return;
  sampleJob = (async () => {
    const earned = Math.min(3, 20 - state.bells);
    const saved = save({ bells: state.bells + earned });
    notice.textContent = !saved ? 'Sample progress lasts for this visit only. Browser storage is unavailable.' :
      earned ? `Sample complete — ${earned} pretend ${earned === 1 ? 'bell' : 'bells'} added.` : 'Sample goal reached — 20 pretend bells.';
    try { await putSampleMarker(window, demoURL); } catch { /* The sample still works if Cache Storage is blocked. */ }
  })().finally(() => { sampleJob = null; });
});

$('reset-open').addEventListener('click', () => {
  settings.close();
  warning.showModal();
  $('warning-cancel').focus();
});
$('warning-cancel').addEventListener('click', () => cancelReset(warning));
warning.addEventListener('cancel', (event) => { event.preventDefault(); cancelReset(warning); });
$('reset-continue').addEventListener('click', () => {
  warning.close();
  finalReset.showModal();
  error.hidden = true;
  cancelFinal.focus();
});
cancelFinal.addEventListener('click', () => cancelReset(finalReset));
finalReset.addEventListener('cancel', (event) => { event.preventDefault(); cancelReset(finalReset); });
confirm.addEventListener('click', async () => {
  if (resetting) return;
  resetting = confirm.disabled = cancelFinal.disabled = true;
  error.hidden = true;
  try {
    await sampleJob;
    await clearDemoData(window);
    state = freshState();
    finalReset.close();
    renderState();
    openGuide(null);
  } catch {
    error.textContent = 'Couldn’t finish clearing demo data. Browser storage may be blocked. You can retry.';
    error.hidden = false;
  } finally {
    resetting = confirm.disabled = cancelFinal.disabled = false;
    if (finalReset.open) confirm.focus();
  }
});

window.addEventListener('storage', (event) => {
  if (event.key !== STATE_KEY) return;
  state = readState(window, state);
  renderState();
  if (event.newValue === null && !document.querySelector('dialog[open]')) openGuide(null);
});

renderState();
if (!state.guide) openGuide(null);
