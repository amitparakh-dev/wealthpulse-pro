chrome.action.onClicked.addListener(async () => {
  const dashboardUrl = chrome.runtime.getURL("dashboard.html");
  const existingTabs = await chrome.tabs.query({ url: dashboardUrl });

  if (existingTabs.length > 0) {
    chrome.tabs.update(existingTabs[0].id, { active: true });
    chrome.windows.update(existingTabs[0].windowId, { focused: true });
  } else {
    chrome.tabs.create({ url: dashboardUrl });
  }
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("invalidateMarketCache", { periodInMinutes: 360 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "invalidateMarketCache") {
    chrome.storage.local.get(null, (items) => {
      const keysToRemove = Object.keys(items).filter(
        (k) => k.startsWith("mfCatCache") || k.startsWith("etfCatCache") || k === "bullionLiveCache"
      );
      if (keysToRemove.length) chrome.storage.local.remove(keysToRemove);
    });
  }
});
