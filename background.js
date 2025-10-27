// Background service worker for PromptGuard

chrome.runtime.onInstalled.addListener(() => {
    console.log('PromptGuard installed successfully');
});

// Handle icon updates based on scan results
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'updateIcon' && sender.tab) {
        updateToolbarIcon(message.status, sender.tab.id);
    }
});

function updateToolbarIcon(status, tabId) {
    const iconPaths = {
        safe: {
            16: "icons/icon16.png",
            48: "icons/icon48.png",
            128: "icons/icon128.png"
        },
        warning: {
            16: "icons/icon16-red.png",
            48: "icons/icon48-red.png", 
            128: "icons/icon128-red.png"
        },
        danger: {
            16: "icons/icon16-red.png",
            48: "icons/icon48-red.png",
            128: "icons/icon128-red.png"
        }
    };

    chrome.action.setIcon({
        path: iconPaths[status] || iconPaths.safe,
        tabId: tabId
    });

    // Update tooltip based on status
    const titles = {
        safe: "PromptGuard - No threats detected",
        warning: "PromptGuard - Suspicious content found", 
        danger: "PromptGuard - Dangerous content detected!"
    };

    chrome.action.setTitle({
        title: titles[status] || titles.safe,
        tabId: tabId
    });
}

// Reset icon when tab is updated
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete') {
        // Reset to default icon on navigation
        updateToolbarIcon('safe', tabId);
    }
});

// Handle extension icon click
chrome.action.onClicked.addListener((tab) => {
    // This will automatically open the popup
    console.log('PromptGuard icon clicked on tab:', tab.url);
});