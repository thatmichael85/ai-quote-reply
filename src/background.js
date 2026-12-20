"use strict";
// 005-R6: Clicking the toolbar icon opens the extension's single options page in a tab.
chrome.action.onClicked.addListener(() => {
  chrome.runtime.openOptionsPage();
});
