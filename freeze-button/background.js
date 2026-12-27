async function findMeet() {
  const tabs = await chrome.tabs.query({ url: 'https://meet.google.com/*' });
  let fallback = null;
  for (const tab of tabs) {
    try {
      const state = await chrome.tabs.sendMessage(tab.id, { type: 'state' });
      if (state.hooked) return { id: tab.id, state };
      fallback = fallback || { id: tab.id, state };
    } catch {}
  }
  return fallback;
}

async function toggle() {
  const meet = await findMeet();
  if (meet && meet.state.hooked) await chrome.tabs.sendMessage(meet.id, { type: 'toggle' });
}

chrome.commands.onCommand.addListener(toggle);
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type !== 'badge' || !sender.tab) return;
  chrome.action.setBadgeBackgroundColor({ color: '#e5484d' });
  chrome.action.setBadgeText({ tabId: sender.tab.id, text: '' });
  chrome.action.setBadgeText({ text: msg.active ? 'ON' : '' });
});
const clear = () => chrome.action.setBadgeText({ text: '' });
chrome.tabs.onRemoved.addListener(clear);
chrome.tabs.onUpdated.addListener((id, info, tab) => {
  if (info.status === 'loading' && tab.url && tab.url.startsWith('https://meet.google.com/')) clear();
});
