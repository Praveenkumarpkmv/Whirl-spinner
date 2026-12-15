/* Loads products from the API, then starts the app. */
(function () {
  var W = window.WHIRL, boot = document.getElementById('boot');
  var CLEAN_ROUTES = ['shop','collection','keychains','trio','compare','quiz','lab','journal','gifts','saved','checkout','order','track','help','contact','privacy','terms','login','register','forgot','profile','admin'];

  function fail(m) {
    boot.innerHTML = '<div class="bootc"><p></p><button class="btn" id="retry">Try again</button></div>';
    boot.querySelector('p').textContent = m;
    document.getElementById('retry').onclick = function () {
      boot.textContent = 'Loading\u2026';
      start();
    };
  }

  function normalizeCleanPath() {
    if (location.hash) return;
    var p = location.pathname.replace(/^\/+|\/+$/g, '');
    if (!p || p === 'index.html') return;
    if (CLEAN_ROUTES.indexOf(p) > -1) {
      history.replaceState(null, '', '/' + '#' + p + location.search);
    } else if (p.indexOf('spinner/') === 0) {
      var sid = p.slice('spinner/'.length);
      if (sid) history.replaceState(null, '', '/#spinner-' + sid + location.search);
    }
  }

  var bootStart = Date.now();
  function finishBoot(immediate) {
    if (!boot || boot.classList.contains('out')) return;
    var wait = immediate ? 0 : Math.max(0, 2150 - (Date.now() - bootStart));
    setTimeout(function () {
      if (!boot) return;
      boot.classList.add('out');
      setTimeout(function () { if (boot && boot.parentNode) boot.remove(); }, 440);
    }, wait);
  }

  function start() {
    normalizeCleanPath();
    W.api.getProducts().then(function (p) {
      W.products = p;
      var s = document.createElement('script');
      s.src = '/js/app.js';
      s.onload = function () {
        var params = new URLSearchParams(location.search);
        var id = params.get('order');
        var payStatus = params.get('payment');
        if (!id) {
          finishBoot();
          return;
        }
        W.api.getOrder(id).then(function (o) {
          W.showOrder(o, payStatus);
          history.replaceState(null, '', location.pathname + '#order');
          finishBoot();
        }).catch(function (err) {
          finishBoot();
          history.replaceState(null, '', location.pathname + (location.hash || '#shop'));
          if (W.toast) W.toast((err && err.message) || 'Could not load order ' + id + '.');
        });
      };
      s.onerror = function () { fail('Could not load the site. Please refresh.'); };
      document.body.appendChild(s);
    }).catch(function (e) {
      fail((e && e.message) || 'Could not load products.');
    });
  }

  start();
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }
})();
