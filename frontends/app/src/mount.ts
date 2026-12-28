import cssText from './styles/global.css?inline';
import { APP_TEMPLATE } from './scripts/app_template.ts';
import { startApp, stopApp, updateApp } from './scripts/app.ts';
import type { MountContext } from './lib/bridge.ts';

export type { MountContext };

export type MountHandle = {
  update: (ctx: Partial<MountContext>) => void;
  unmount: () => void;
};

function ensureStyle(): void {
  if (document.querySelector('style[data-ikb-root]')) return;
  const style = document.createElement('style');
  style.dataset.ikbRoot = '1';
  style.textContent = cssText;
  document.head.appendChild(style);
}

export async function mount(
  el: HTMLElement,
  ctx: Partial<MountContext> = {},
): Promise<MountHandle> {
  ensureStyle();
  el.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'ikb-root';
  if (ctx.apiBase) root.dataset.ikbEmbedded = '1';
  root.innerHTML = APP_TEMPLATE;
  el.appendChild(root);
  await startApp(root, ctx);
  return {
    update(next: Partial<MountContext>): void {
      if (next.apiBase) root.dataset.ikbEmbedded = '1';
      updateApp(next);
    },
    unmount(): void {
      stopApp();
      el.innerHTML = '';
      if (!document.querySelector('.ikb-root')) {
        document.querySelector('style[data-ikb-root]')?.remove();
      }
    },
  };
}

export default mount;
