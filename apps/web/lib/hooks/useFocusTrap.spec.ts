import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { useFocusTrap } from './useFocusTrap';

// @ts-expect-error: intentional test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/**
 * jsdom does not compute layout, so `offsetParent` is `null` for every element.
 * The hook uses `offsetParent !== null` as its "is visible" heuristic (correct
 * for real browsers). To exercise the hook's real logic in jsdom, we override
 * `offsetParent` on the container and each child to a non-null sentinel.
 */
function makeVisible(el: HTMLElement): void {
  Object.defineProperty(el, 'offsetParent', {
    configurable: true,
    get: () => el.parentElement,
  });
}

function buildContainer(): HTMLDivElement {
  const div = document.createElement('div');
  div.innerHTML = `
    <button id="a">A</button>
    <input id="b" />
    <button id="c">C</button>
  `;
  makeVisible(div);
  div.querySelectorAll<HTMLElement>('button, input').forEach(makeVisible);
  document.body.appendChild(div);
  return div;
}

interface HarnessProps {
  active: boolean;
  containerRef: React.RefObject<HTMLElement | null>;
}

function Harness({ active, containerRef }: HarnessProps) {
  useFocusTrap(containerRef, active);
  return null;
}

describe('useFocusTrap', () => {
  let root: ReturnType<typeof createRoot> | null = null;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = '';
  });

  it('focuses first focusable on activation', () => {
    const container = buildContainer();
    const ref = { current: container };
    root = createRoot(host);
    act(() => {
      root!.render(createElement(Harness, { active: false, containerRef: ref }));
    });
    act(() => {
      root!.render(createElement(Harness, { active: true, containerRef: ref }));
    });
    expect(document.activeElement?.id).toBe('a');
  });

  it('cycles Tab from last to first', () => {
    const container = buildContainer();
    const ref = { current: container };
    root = createRoot(host);
    act(() => {
      root!.render(createElement(Harness, { active: false, containerRef: ref }));
    });
    act(() => {
      root!.render(createElement(Harness, { active: true, containerRef: ref }));
    });
    (document.getElementById('c') as HTMLButtonElement).focus();
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    });
    expect(document.activeElement?.id).toBe('a');
  });

  it('cycles Shift+Tab from first to last', () => {
    const container = buildContainer();
    const ref = { current: container };
    root = createRoot(host);
    act(() => {
      root!.render(createElement(Harness, { active: false, containerRef: ref }));
    });
    act(() => {
      root!.render(createElement(Harness, { active: true, containerRef: ref }));
    });
    (document.getElementById('a') as HTMLButtonElement).focus();
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }),
      );
    });
    expect(document.activeElement?.id).toBe('c');
  });

  it('restores previous focus when deactivated', () => {
    const outside = document.createElement('button');
    outside.id = 'outside';
    makeVisible(outside);
    document.body.appendChild(outside);
    outside.focus();

    const container = buildContainer();
    const ref = { current: container };
    root = createRoot(host);
    act(() => {
      root!.render(createElement(Harness, { active: false, containerRef: ref }));
    });
    act(() => {
      root!.render(createElement(Harness, { active: true, containerRef: ref }));
    });
    expect(document.activeElement?.id).toBe('a');
    act(() => {
      root!.render(createElement(Harness, { active: false, containerRef: ref }));
    });
    expect(document.activeElement?.id).toBe('outside');
  });
});
