/**
 * Opens Subsume at a title, in the tab it already has if there is one.
 *
 * There is no `tabs` permission, so chrome.tabs.query cannot tell which tab is ours.
 * chrome.runtime.getContexts can.
 */
const PAGE = 'ui/index.html';

export async function openTitle(mediaId?: string): Promise<void> {
  const url = chrome.runtime.getURL(PAGE) + (mediaId ? `?title=${encodeURIComponent(mediaId)}` : '');
  const contexts = await chrome.runtime
    .getContexts({ contextTypes: ['TAB' as chrome.runtime.ContextType] })
    .catch(() => []);
  const open = contexts.find(({ documentUrl }) => documentUrl?.startsWith(chrome.runtime.getURL(PAGE)));
  if (!open) {
    await chrome.tabs.create({ url });
    return;
  }
  await chrome.tabs.update(open.tabId, { url, active: true });
  await chrome.windows.update(open.windowId, { focused: true });
}
