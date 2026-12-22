/**
 * Styling for the closed shadow roots the content script draws on web pages.
 * They cannot see the app's :root, so each root gets the same token file
 * (its `:host` selector), then its own stylesheet.
 */
import tokens from './tokens.css?inline';

export function setupShadowStyles(shadowRoot: ShadowRoot, componentCss: string): void {
  for (const [name, css] of [['tokens', tokens], ['component', componentCss]] as const) {
    const style = document.createElement('style');
    style.dataset.subsume = name;
    style.textContent = css;
    shadowRoot.appendChild(style);
  }
}
