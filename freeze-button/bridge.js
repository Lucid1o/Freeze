// Passes messages between the extension and the Meet page.
let state = { active: false, hooked: false, endsAt: 0 };
const toPage = (data) => window.postMessage({ from: 'freeze-ext', ...data }, location.origin);
const sendSettings = () => chrome.storage.local.get('settings', (r) => toPage({ settings: r.settings || {} }));

window.addEventListener('message', (e) => {
  if (e.source !== window || !e.data || e.data.from !== 'freeze-page') return;
  state = { active: e.data.active, hooked: e.data.hooked, endsAt: e.data.endsAt };
  chrome.runtime.sendMessage({ type: 'badge', active: state.active }).catch(() => {});
});
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type === 'toggle') toPage({ toggle: true });
  reply(state);
});
chrome.storage.onChanged.addListener(sendSettings);
sendSettings();
