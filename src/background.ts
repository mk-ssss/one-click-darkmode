// One click darkMode のバックグラウンドサービスワーカー

interface DomainSettings {
    [domain: string]: boolean;
}

/**
 * URLからドメインを取得
 */
function getDomain(url: string): string | null {
    try {
        const urlObj = new URL(url);
        return urlObj.hostname;
    } catch {
        return null;
    }
}

// ダークモードの状態に応じて拡張機能のアイコンを更新
async function updateIcon(tabId: number, isEnabled: boolean): Promise<void> {
    const iconState = isEnabled ? "on" : "off";
    await chrome.action.setIcon({
        tabId,
        path: {
            16: `icons/icon-${iconState}-16.png`,
            32: `icons/icon-${iconState}-32.png`,
            48: `icons/icon-${iconState}-48.png`,
            128: `icons/icon-${iconState}-128.png`,
        },
    });
    await chrome.action.setTitle({
        tabId,
        title: isEnabled ? "Dark Mode: ON" : "Dark Mode: OFF",
    });
}

// ドメインのダークモード設定を取得
async function getDarkModeSetting(domain: string): Promise<boolean> {
    const result = await chrome.storage.sync.get("domainSettings");
    const settings: DomainSettings = result.domainSettings || {};
    return settings[domain] ?? false;
}

// ドメインのダークモード設定を保存
async function saveDarkModeSetting(
    domain: string,
    enabled: boolean,
): Promise<void> {
    const result = await chrome.storage.sync.get("domainSettings");
    const settings: DomainSettings = result.domainSettings || {};
    settings[domain] = enabled;
    await chrome.storage.sync.set({ domainSettings: settings });
}

// ダークモードのスタイル設定
const DARK_MODE_STYLE_ID = "one-click-darkMode-style";
const DARK_MODE_CSS = `
html {
    filter: invert(0.9);
    background-color: #fff !important;
}

/* 背景色を持つ要素も確実に反転させる */
html, body, main, header, footer, section, article, aside, nav, div {
    background-color: inherit;
}

/* isolation や contain で分離された要素にも対応 */
*[style*="isolation"], *[style*="contain"] {
    filter: invert(0.9);
}

img, video, picture, canvas, iframe, embed, object,
[style*="background-image"], svg:not([class*="icon"]):not([class*="logo"]) {
    filter: invert(0.9);
}
`;

// ダークモードを適用/解除するコンテンツスクリプト関数
function applyDarkModeStyle(
    enabled: boolean,
    styleId: string,
    css: string,
): void {
    if (enabled) {
        if (document.getElementById(styleId)) return;

        const style = document.createElement("style");
        style.id = styleId;
        style.textContent = css;
        document.head.appendChild(style);
    } else {
        const existingStyle = document.getElementById(styleId);
        if (existingStyle) {
            existingStyle.remove();
        }
    }
}

// タブにダークモードを適用
async function applyDarkMode(tabId: number, enabled: boolean): Promise<void> {
    await chrome.scripting.executeScript({
        target: { tabId },
        func: applyDarkModeStyle,
        args: [enabled, DARK_MODE_STYLE_ID, DARK_MODE_CSS],
    });
}

// 現在のタブのダークモードを切り替え
async function toggleDarkMode(tab: chrome.tabs.Tab): Promise<void> {
    if (!tab.id || !tab.url) return;

    const domain = getDomain(tab.url);
    if (!domain) return;

    const currentSetting = await getDarkModeSetting(domain);
    const newSetting = !currentSetting;

    await saveDarkModeSetting(domain, newSetting);
    await updateIcon(tab.id, newSetting);
    await applyDarkMode(tab.id, newSetting);
}

// 拡張機能アイコンのクリックを監視
chrome.action.onClicked.addListener(toggleDarkMode);

// タブがアクティブになったときにアイコンを更新
chrome.tabs.onActivated.addListener(async (activeInfo) => {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (!tab.url) return;

    const domain = getDomain(tab.url);
    if (!domain) return;

    const isEnabled = await getDarkModeSetting(domain);
    await updateIcon(activeInfo.tabId, isEnabled);
});

// タブのURLが変更されたときにアイコンを更新しダークモードを適用
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    if (changeInfo.status !== "complete" || !tab.url) return;

    const domain = getDomain(tab.url);
    if (!domain) return;

    const isEnabled = await getDarkModeSetting(domain);
    await updateIcon(tabId, isEnabled);

    // このドメインでダークモードが有効な場合は自動適用
    if (isEnabled) {
        await applyDarkMode(tabId, true);
    }
});
