const settings = { level: 'bad', voice: true, video: true, seconds: 20 };
const $ = (id) => document.getElementById(id);
const paints = [];

function option(group, label, isSelected, pick) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => { pick(); chrome.storage.local.set({ settings }); paints.forEach((f) => f()); };
  paints.push(() => b.classList.toggle('sel', isSelected()));
  $(group).appendChild(b);
}
[['weak', 'Weak'], ['bad', 'Bad'], ['lost', 'Lost']].forEach(([v, l]) =>
  option('level', l, () => settings.level === v, () => { settings.level = v; }));
[['voice', 'Voice'], ['video', 'Video']].forEach(([k, l]) =>
  option('parts', l, () => settings[k], () => { settings[k] = !settings[k]; }));
[[10, '10s'], [20, '20s'], [45, '45s'], [0, '∞']].forEach(([v, l]) =>
  option('seconds', l, () => settings.seconds === v, () => { settings.seconds = v; }));

let meet = null;
async function refresh() {
  meet = null;
  for (const tab of await chrome.tabs.query({ url: 'https://meet.google.com/*' })) {
    try {
      const state = await chrome.tabs.sendMessage(tab.id, { type: 'state' });
      if (!meet || state.hooked) meet = { id: tab.id, ...state };
    } catch {}
  }
  const ready = Boolean(meet && meet.hooked);
  $('power').disabled = !ready;
  $('power').classList.toggle('on', ready && meet.active);
  $('power').textContent = ready && meet.active ? 'Stop' : 'Start';
  const left = ready && meet.endsAt ? Math.max(0, Math.ceil((meet.endsAt - Date.now()) / 1000)) : 0;
  $('status').textContent = !meet ? 'Open Google Meet (reload it if open)'
    : !ready ? 'Turn on your camera or mic'
    : !meet.active ? 'Ready'
    : left ? `Breaking up · ${left}s left` : 'Breaking up';
}

$('power').onclick = async () => {
  if (meet) await chrome.tabs.sendMessage(meet.id, { type: 'toggle' });
  setTimeout(refresh, 50);
};
chrome.storage.local.get('settings', (r) => {
  Object.assign(settings, r.settings);
  paints.forEach((f) => f());
});
refresh();
setInterval(refresh, 400);
