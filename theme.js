/* Apply the saved theme before first paint (same key as the resume page, so the choice carries over). */
(function () {
  var t = null;
  try { t = localStorage.getItem('jf-theme'); } catch (e) {}
  if (t !== 'light' && t !== 'dark') {
    t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', t);
})();
