import { useEffect, useRef, useState } from 'react';
import { visibleViewportHeight } from '../browser.js';

/**
 * Keep the main screen within the portion of the viewport currently visible
 * on a phone. Resize/pageshow cover system bars and PWA resume.
 */
export function useVisibleViewportHeight(appRef) {
  useEffect(() => {
    const viewport = window.visualViewport;

    function fitVisibleHeight() {
      const height = visibleViewportHeight(window.innerHeight, viewport);
      if (height !== null) {
        appRef.current?.style.setProperty('--game-viewport-height', height + 'px');
      }
    }

    fitVisibleHeight();
    window.addEventListener('resize', fitVisibleHeight);
    window.addEventListener('pageshow', fitVisibleHeight);
    viewport?.addEventListener('resize', fitVisibleHeight);
    return () => {
      window.removeEventListener('resize', fitVisibleHeight);
      window.removeEventListener('pageshow', fitVisibleHeight);
      viewport?.removeEventListener('resize', fitVisibleHeight);
    };
  }, [appRef]);
}

/** Show the install action only when the browser offers a native prompt. */
export function useInstallPrompt() {
  const [install, setInstall] = useState(null);

  useEffect(() => {
    function before(event) {
      event.preventDefault();
      setInstall(event);
    }
    const after = () => setInstall(null);

    window.addEventListener('beforeinstallprompt', before);
    window.addEventListener('appinstalled', after);
    return () => {
      window.removeEventListener('beforeinstallprompt', before);
      window.removeEventListener('appinstalled', after);
    };
  }, []);

  async function promptInstall() {
    if (!install) return;
    try {
      await install.prompt();
      await install.userChoice;
    } finally {
      setInstall(null);
    }
  }

  return { canInstall: Boolean(install), promptInstall };
}

/** Move keyboard/screen-reader focus only when navigating between screens. */
export function useScreenFocus(view) {
  const lastView = useRef(view);
  useEffect(() => {
    if (lastView.current !== view) {
      lastView.current = view;
      window.scrollTo({ top: 0, behavior: 'instant' });
      document.getElementById('screen-heading')?.focus({ preventScroll: true });
    }
  }, [view]);
}
