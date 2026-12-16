/* VEDA standalone navigation safety layer.
   Runs before the main application bundle so the primary screens remain reachable
   even if an optional feature or a later script fails during startup. */
(function () {
  'use strict';
  function activate(tab) {
    var target = document.getElementById(tab);
    if (!target || !target.classList.contains('screen')) return false;
    document.querySelectorAll('.screens > .screen').forEach(function (screen) {
      var active = screen === target;
      screen.classList.toggle('active', active);
      screen.setAttribute('aria-hidden', active ? 'false' : 'true');
    });
    document.querySelectorAll('.dock [data-tab]').forEach(function (button) {
      if (button.getAttribute('data-tab') === tab) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    return true;
  }
  document.addEventListener('click', function (event) {
    var homeAction = event.target.closest && event.target.closest('.home-card[data-home-target]');
    if (homeAction) {
      event.preventDefault();
      activate(homeAction.getAttribute('data-home-target'));
      return;
    }
    var button = event.target.closest && event.target.closest('.dock [data-tab]');
    if (!button) return;
    event.preventDefault();
    activate(button.getAttribute('data-tab'));
  }, true);
  document.addEventListener('keydown', function (event) {
    if ((event.key === 'Enter' || event.key === ' ') &&
        event.target && event.target.matches && event.target.matches('.dock [data-tab]')) {
      event.preventDefault();
      activate(event.target.getAttribute('data-tab'));
    }
  });
  function revealShell() {
    var app = document.getElementById('app');
    var splash = document.getElementById('splash');
    if (app) app.classList.remove('boot');
    if (splash) splash.classList.add('gone');
    activate('home');
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', revealShell, { once: true });
  } else {
    revealShell();
  }
  window.VEDANavigate = activate;
})();