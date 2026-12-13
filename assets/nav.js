/* Keeps the nav underline on the item you clicked: "Wallet" for #wallets, otherwise "Getting started". */
(function () {
  var nav = document.querySelector('.main-nav');
  if (!nav) return;
  var gs = nav.querySelector('a[href="getting-started.html"]');
  var wl = nav.querySelector('a[href="getting-started.html#wallets"]');
  if (!gs || !wl || !/getting-started/.test(location.pathname)) return;
  function sync() {
    var onWallets = location.hash === '#wallets' || location.hash === '#wallet';
    wl.toggleAttribute('aria-current', onWallets);
    if (onWallets) wl.setAttribute('aria-current', 'page');
    gs.toggleAttribute('aria-current', !onWallets);
    if (!onWallets) gs.setAttribute('aria-current', 'page');
  }
  sync();
  window.addEventListener('hashchange', sync);
  nav.addEventListener('click', function () { setTimeout(sync, 0); });
})();
