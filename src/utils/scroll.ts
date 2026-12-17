export function scrollPageToTop(): void {
  if (typeof window === 'undefined') return;

  const reset = () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const rootEl = document.getElementById('root');
    if (rootEl) rootEl.scrollTop = 0;
  };

  reset();
  window.requestAnimationFrame(reset);
}
