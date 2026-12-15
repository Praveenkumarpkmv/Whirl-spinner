/* Whirl API client. Every network call in the site goes through window.WHIRL.api. */
(function () {
  var W = window.WHIRL, C = W.config || {}, base = (C.apiBase || '').replace(/\/$/, ''), MOCK = !base;
  var TIMEOUT = Math.max(1000, +C.timeoutMs || 15000);
  var TOKEN_KEY = 'whirl:authToken';
  var ADMIN_TOKEN_KEY = 'whirl:adminToken';
  var SHAPES = ['lobe','star','disc','petal','blade','ring','gear','ballarm','crescent','wedge','rotor','kc_lobe','kc_star','kc_crescent','kc_gear'];
  var E = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c];
    });
  };

  function getAdminToken() {
    try { return sessionStorage.getItem(ADMIN_TOKEN_KEY) || ''; } catch (e) { return ''; }
  }
  function setAdminToken(t) {
    try {
      if (t) sessionStorage.setItem(ADMIN_TOKEN_KEY, t);
      else sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch (e) {}
  }

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }
  function setToken(t, remember) {
    try {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      if (t) {
        if (remember === false) sessionStorage.setItem(TOKEN_KEY, t);
        else localStorage.setItem(TOKEN_KEY, t);
      }
    } catch (e) {}
  }

  async function req(path, opt) {
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, TIMEOUT) : null;
    var r;
    try {
      var headers = Object.assign({ 'Content-Type': 'application/json', Accept: 'application/json' }, (opt && opt.headers) || {});
      var tok = getToken();
      if (tok && !headers.Authorization) headers.Authorization = 'Bearer ' + tok;
      if (path.indexOf('/admin') === 0) {
        var admTok = getAdminToken();
        if (admTok && !headers['X-Admin-Token']) headers['X-Admin-Token'] = admTok;
      }
      var opts = Object.assign({
        credentials: C.credentials || 'same-origin'
      }, opt, { headers: headers });
      if (ctrl) opts.signal = ctrl.signal;
      r = await fetch(base + path, opts);
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error('Request timed out. Please try again.');
      throw new Error('Network error. Check your connection and try again.');
    } finally {
      if (timer) clearTimeout(timer);
    }
    var d = null;
    try { d = await r.json(); } catch (e) {}
    if (!r.ok) {
      if (r.status === 401) {
        if (path.indexOf('/admin') === 0) {
          if (path !== '/admin/login') setAdminToken('');
        } else {
          setToken('');
        }
      }
      var er = new Error((d && d.message) || 'Request failed (' + r.status + ')');
      er.status = r.status;
      er.data = d;
      throw er;
    }
    return d;
  }

  var isSafeImg = function (s) { return typeof s === 'string' && (/^https?:\/\//i.test(s) || s.startsWith('/') || s.startsWith('images/')); };

  function normVariants(v) {
    if (!v || typeof v !== 'object') return null;
    var out = {};
    Object.keys(v).forEach(function (k) {
      var entry = v[k];
      if (entry && typeof entry === 'object') {
        out[k] = {
          stock: entry.stock == null ? undefined : Math.max(0, Math.floor(+entry.stock || 0)),
          sku: entry.sku ? E(entry.sku) : undefined,
          image: isSafeImg(entry.image) ? entry.image : undefined
        };
      }
    });
    return Object.keys(out).length ? out : null;
  }

  /* API product -> internal shape. All text is escaped here because the UI renders with innerHTML. */
  function norm(x) {
    var id = String(x && x.id != null ? x.id : '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    var img = x && isSafeImg(x.image) ? x.image : undefined;
    return {
      id: id || 'spinner',
      n: E(x && x.name),
      b: Math.max(1, Math.min(24, Math.round(+x.arms) || 3)),
      k: SHAPES.indexOf(x && x.shape) > -1 ? x.shape : 'lobe',
      df: x && x.defaultFinish ? String(x.defaultFinish) : undefined,
      m: E(x && x.material),
      p: Math.max(0, Number(x && x.price) || 0),
      f: Math.max(0.1, Math.min(2, Number(x && x.friction) || 0.5)),
      w: E(x && x.weight),
      g: E(x && x.bearing),
      t: E(x && x.tagline),
      stock: x && x.stock == null ? undefined : Math.max(0, Math.floor(+x.stock || 0)),
      isNew: !!(x && x.isNew),
      image: img,
      variants: normVariants(x && x.variants),
      rating: x && x.rating != null ? Math.max(0, Math.min(5, Number(x.rating) || 0)) : undefined,
      reviewCount: x && x.reviewCount != null ? Math.max(0, Math.floor(+x.reviewCount || 0)) : 0
    };
  }

  function normUser(u) {
    if (!u || typeof u !== 'object') return null;
    var sh = u.shipping && typeof u.shipping === 'object' ? u.shipping : {};
    return {
      id: String(u.id || u._id || ''),
      name: String(u.name || ''),
      email: String(u.email || ''),
      phone: String(u.phone || ''),
      role: String(u.role || 'customer'),
      shipping: {
        nm: String(sh.name || sh.nm || ''),
        a1: String(sh.line1 || sh.a1 || ''),
        ci: String(sh.city || sh.ci || ''),
        zp: String(sh.postalCode || sh.zp || ''),
        co: String(sh.country || sh.co || '')
      },
      savedIds: Array.isArray(u.savedIds) ? u.savedIds.map(String) : [],
      bestSpinSeconds: Number(u.bestSpinSeconds) || 0,
      createdAt: u.createdAt || new Date().toISOString()
    };
  }

  async function mockProducts() {
    var r;
    try { r = await fetch('data/products.json'); }
    catch (e) { throw new Error('Could not load sample products.'); }
    if (!r.ok) throw new Error('Could not load sample products (' + r.status + ').');
    return r.json();
  }

  function loadMockReviews(pid) {
    try {
      var map = JSON.parse(localStorage.getItem('whirl:reviews') || '{}');
      return Array.isArray(map[pid]) ? map[pid] : [];
    } catch (e) { return []; }
  }
  function saveMockReview(pid, rev) {
    try {
      var map = JSON.parse(localStorage.getItem('whirl:reviews') || '{}');
      map[pid] = [rev].concat(Array.isArray(map[pid]) ? map[pid] : []).slice(0, 50);
      localStorage.setItem('whirl:reviews', JSON.stringify(map));
    } catch (e) {}
  }

  function loadMockUsers() {
    try { return JSON.parse(localStorage.getItem('whirl:mockUsers') || '[]'); } catch (e) { return []; }
  }
  function saveMockUsers(arr) {
    try { localStorage.setItem('whirl:mockUsers', JSON.stringify(arr)); } catch (e) {}
  }
  function currentMockUser() {
    var tok = getToken();
    if (!tok) return null;
    var users = loadMockUsers();
    return users.find(function (u) { return u.id === tok; }) || null;
  }

  W.api = {
    mock: MOCK,
    hasToken: function () { return !!getToken(); },
    getProducts: async function () {
      var d = MOCK ? await mockProducts() : await req('/products');
      var a = Array.isArray(d) ? d : d && d.products;
      if (!Array.isArray(a) || !a.length) throw new Error('No products are available right now.');
      return a.map(norm);
    },
    getQuote: async function (payload) {
      if (MOCK) return null;
      try {
        return await req('/checkout/quote', { method: 'POST', body: JSON.stringify(payload) });
      } catch (e) {
        if (e && (e.status === 404 || e.status === 405)) return null;
        throw e;
      }
    },
    claimSpinReward: async function (rpm, spinnerId) {
      if (MOCK) return { token: 'mock-spin-' + Date.now(), discountRate: 0.1 };
      try {
        return await req('/spin-reward', { method: 'POST', body: JSON.stringify({ rpm: rpm, spinnerId: spinnerId }) });
      } catch (e) {
        if (e && (e.status === 404 || e.status === 405)) return { token: null, discountRate: 0.1 };
        throw e;
      }
    },
    createOrder: function (o) {
      if (MOCK) {
        return new Promise(function (r) {
          setTimeout(function () {
            var id = 'WH-' + (Math.random() * 9e4 + 1e4 | 0);
            var rec = Object.assign({ id: id, status: 'received', createdAt: new Date().toISOString() }, o);
            try {
              var list = JSON.parse(localStorage.getItem('whirl:mockOrders') || '[]');
              list.unshift(rec);
              localStorage.setItem('whirl:mockOrders', JSON.stringify(list.slice(0, 20)));
            } catch (e) {}
            r({ id: id, status: 'received' });
          }, 350);
        });
      }
      return req('/orders', { method: 'POST', body: JSON.stringify(o) });
    },
    getOrder: function (id, email) {
      if (MOCK) {
        try {
          var saved = JSON.parse(localStorage.getItem('whirl:order') || 'null');
          if (saved && saved.id === id) return Promise.resolve(saved);
          var list = JSON.parse(localStorage.getItem('whirl:mockOrders') || '[]');
          var found = list.find(function (x) { return x.id === id; });
          if (found) return Promise.resolve(found);
        } catch (e) {}
        return Promise.reject(new Error('Order not found in this browser.'));
      }
      var q = email ? '?email=' + encodeURIComponent(email) : '';
      return req('/orders/' + encodeURIComponent(id) + q);
    },
    retryOrderPayment: function (id) {
      if (MOCK) return Promise.resolve({ id: id, status: 'received' });
      return req('/orders/' + encodeURIComponent(id) + '/retry', { method: 'POST', body: JSON.stringify({ returnUrl: location.origin + location.pathname }) });
    },
    cancelOrder: function (id, email) {
      if (MOCK) return Promise.resolve({ id: id, status: 'cancelled' });
      return req('/orders/' + encodeURIComponent(id) + '/cancel', { method: 'POST', body: JSON.stringify({ email: email || undefined }) });
    },
    getReviews: async function (productId) {
      if (MOCK) {
        var list = loadMockReviews(productId);
        var avg = list.length ? list.reduce(function (s, x) { return s + x.rating; }, 0) / list.length : 0;
        return { reviews: list, averageRating: Math.round(avg * 10) / 10, count: list.length };
      }
      try {
        return await req('/products/' + encodeURIComponent(productId) + '/reviews');
      } catch (e) {
        if (e && (e.status === 404 || e.status === 405)) return { reviews: [], averageRating: 0, count: 0 };
        throw e;
      }
    },
    addReview: async function (productId, data) {
      if (MOCK) {
        var rev = {
          id: 'rev-' + Date.now(),
          name: E(data.name),
          rating: Math.max(1, Math.min(5, Math.round(+data.rating) || 5)),
          comment: E(data.comment),
          createdAt: new Date().toISOString()
        };
        saveMockReview(productId, rev);
        var list = loadMockReviews(productId);
        var avg = list.reduce(function (s, x) { return s + x.rating; }, 0) / list.length;
        return { review: rev, averageRating: Math.round(avg * 10) / 10, count: list.length };
      }
      return req('/products/' + encodeURIComponent(productId) + '/reviews', { method: 'POST', body: JSON.stringify(data) });
    },
    notifyRestock: function (productId, finish, email) {
      if (MOCK) return Promise.resolve({ ok: true });
      return req('/notify', { method: 'POST', body: JSON.stringify({ productId: productId, finish: finish, email: email }) });
    },
    contact: function (payload) {
      if (MOCK) return Promise.resolve({ ok: true, ticketId: 'TK-' + (Math.random() * 9e4 + 1e4 | 0) });
      return req('/contact', { method: 'POST', body: JSON.stringify(payload) });
    },
    subscribe: function (email) {
      return MOCK ? Promise.resolve({ ok: true }) : req('/newsletter', { method: 'POST', body: JSON.stringify({ email: email }) });
    },

    /* --- Auth & Profile (MongoDB Atlas-ready) --- */
    register: async function (payload) {
      if (MOCK) {
        var users = loadMockUsers();
        var em = String(payload.email || '').trim().toLowerCase();
        if (users.some(function (u) { return u.email === em; })) throw new Error('An account with that email already exists.');
        var u = {
          id: 'usr_' + Date.now(),
          name: String(payload.name || '').trim(),
          email: em,
          password: String(payload.password || ''),
          phone: '',
          role: 'customer',
          shipping: {},
          savedIds: [],
          createdAt: new Date().toISOString()
        };
        users.push(u);
        saveMockUsers(users);
        setToken(u.id, true);
        return { user: normUser(u), token: u.id };
      }
      var res = await req('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
      if (res && res.token) setToken(res.token, true);
      return { user: normUser(res && res.user), token: res && res.token };
    },
    login: async function (payload) {
      var remember = payload && payload.remember !== false;
      if (MOCK) {
        var users = loadMockUsers();
        var em = String(payload.email || '').trim().toLowerCase();
        var u = users.find(function (x) { return x.email === em && x.password === String(payload.password || ''); });
        if (!u) throw new Error('Invalid email or password.');
        setToken(u.id, remember);
        return { user: normUser(u), token: u.id };
      }
      var res = await req('/auth/login', { method: 'POST', body: JSON.stringify(payload) });
      if (res && res.token) setToken(res.token, remember);
      return { user: normUser(res && res.user), token: res && res.token };
    },
    requestOtp: async function (email) {
      if (MOCK) return { ok: true, devCode: '482910', message: 'Verification code sent (demo code: 482910).' };
      return req('/auth/otp/request', { method: 'POST', body: JSON.stringify({ email: email }) });
    },
    verifyOtp: async function (email, code, remember) {
      if (MOCK) {
        if (String(code || '').trim() !== '482910') throw new Error('Invalid verification code.');
        var users = loadMockUsers();
        var em = String(email || '').trim().toLowerCase();
        var u = users.find(function (x) { return x.email === em; });
        if (!u) {
          u = { id: 'usr_' + Date.now(), name: em.split('@')[0], email: em, password: '', phone: '', role: 'customer', shipping: {}, savedIds: [], createdAt: new Date().toISOString() };
          users.push(u);
          saveMockUsers(users);
        }
        setToken(u.id, remember !== false);
        return { user: normUser(u), token: u.id };
      }
      var res = await req('/auth/otp/verify', { method: 'POST', body: JSON.stringify({ email: email, code: code }) });
      if (res && res.token) setToken(res.token, remember !== false);
      return { user: normUser(res && res.user), token: res && res.token };
    },
    logout: async function () {
      try {
        if (!MOCK) await req('/auth/logout', { method: 'POST', body: '{}' });
      } catch (e) {}
      setToken('');
      return { ok: true };
    },
    logoutAll: async function () {
      if (MOCK) return { ok: true };
      var res = await req('/auth/logout-all', { method: 'POST', body: '{}' });
      if (res && res.token) setToken(res.token, !!localStorage.getItem(TOKEN_KEY));
      return res;
    },
    getOAuthUrl: async function (provider) {
      if (MOCK) throw new Error('Social sign-in requires a connected backend.');
      return req('/auth/oauth/' + encodeURIComponent(provider));
    },
    getMe: async function () {
      if (MOCK) {
        var u = currentMockUser();
        return u ? normUser(u) : null;
      }
      try {
        var res = await req('/auth/session');
        return res && res.user ? normUser(res.user) : null;
      } catch (e) {
        if (e && (e.status === 401 || e.status === 404)) return null;
        throw e;
      }
    },
    updateMe: async function (patch) {
      if (MOCK) {
        var users = loadMockUsers();
        var tok = getToken();
        var idx = users.findIndex(function (u) { return u.id === tok; });
        if (idx < 0) throw new Error('Please sign in first.');
        var cur = users[idx];
        if (patch.name != null) cur.name = String(patch.name).trim();
        if (patch.email != null) cur.email = String(patch.email).trim().toLowerCase();
        if (patch.phone != null) cur.phone = String(patch.phone).trim();
        if (patch.shipping != null) cur.shipping = patch.shipping;
        if (Array.isArray(patch.savedIds)) cur.savedIds = patch.savedIds;
        if (patch.bestSpinSeconds != null) cur.bestSpinSeconds = Math.max(cur.bestSpinSeconds || 0, Number(patch.bestSpinSeconds) || 0);
        saveMockUsers(users);
        return normUser(cur);
      }
      var res = await req('/auth/me', { method: 'PATCH', body: JSON.stringify(patch) });
      return normUser(res && (res.user || res));
    },
    changePassword: async function (currentPassword, newPassword) {
      if (MOCK) {
        var users = loadMockUsers();
        var tok = getToken();
        var u = users.find(function (x) { return x.id === tok; });
        if (!u) throw new Error('Please sign in first.');
        if (u.password !== String(currentPassword || '')) throw new Error('Current password is incorrect.');
        u.password = String(newPassword || '');
        saveMockUsers(users);
        return { ok: true };
      }
      return req('/auth/password', { method: 'POST', body: JSON.stringify({ currentPassword: currentPassword, newPassword: newPassword }) });
    },
    forgotPassword: async function (email) {
      if (MOCK) return { ok: true, devCode: '731904', message: 'Reset code sent (demo code: 731904).' };
      return req('/auth/forgot', { method: 'POST', body: JSON.stringify({ email: email }) });
    },
    resetPassword: async function (email, code, newPassword) {
      if (MOCK) {
        if (String(code || '').trim() !== '731904') throw new Error('Invalid reset code.');
        var users = loadMockUsers();
        var u = users.find(function (x) { return x.email === String(email || '').trim().toLowerCase(); });
        if (u) { u.password = String(newPassword || ''); saveMockUsers(users); }
        return { ok: true };
      }
      return req('/auth/reset', { method: 'POST', body: JSON.stringify({ email: email, code: code, newPassword: newPassword }) });
    },
    getMyOrders: async function () {
      if (MOCK) {
        var u = currentMockUser();
        if (!u) return [];
        try {
          var list = JSON.parse(localStorage.getItem('whirl:mockOrders') || '[]');
          return list.filter(function (o) { return (o.email || '').toLowerCase() === u.email; });
        } catch (e) { return []; }
      }
      try {
        var res = await req('/auth/orders');
        return Array.isArray(res) ? res : (res && res.orders) || [];
      } catch (e) {
        if (e && e.status === 404) return [];
        throw e;
      }
    },
    admin: {
      hasToken: function () { return !!getAdminToken(); },
      logout: function () { setAdminToken(''); },
      getSession: async function () {
        if (MOCK) return { authorized: false, mode: null, secretConfigured: false };
        return req('/admin/session');
      },
      login: async function (payload) {
        if (MOCK) throw new Error('Admin portal requires a connected backend.');
        var res = await req('/admin/login', { method: 'POST', body: JSON.stringify(payload || {}) });
        if (res && res.adminToken) setAdminToken(res.adminToken);
        if (res && res.token) setToken(res.token, true);
        return res;
      },
      getOverview: function () { return req('/admin/overview'); },
      getOrders: function (opts) {
        var o = opts || {};
        var qs = [];
        if (o.status) qs.push('status=' + encodeURIComponent(o.status));
        if (o.q) qs.push('q=' + encodeURIComponent(o.q));
        if (o.limit) qs.push('limit=' + encodeURIComponent(o.limit));
        return req('/admin/orders' + (qs.length ? '?' + qs.join('&') : ''));
      },
      updateOrder: function (id, patch) {
        return req('/admin/orders/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(patch || {}) });
      },
      resendOrderEmail: function (id) {
        return req('/admin/orders/' + encodeURIComponent(id) + '/resend-email', { method: 'POST', body: '{}' });
      },
      deleteOrder: function (id) {
        return req('/admin/orders/' + encodeURIComponent(id), { method: 'DELETE' });
      },
      getProducts: function () { return req('/admin/products'); },
      createProduct: function (p) {
        return req('/admin/products', { method: 'POST', body: JSON.stringify(p || {}) });
      },
      updateProduct: function (id, patch) {
        return req('/admin/products/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(patch || {}) });
      },
      deleteProduct: function (id) {
        return req('/admin/products/' + encodeURIComponent(id), { method: 'DELETE' });
      },
      getUsers: function () { return req('/admin/users'); },
      updateUser: function (id, patch) {
        return req('/admin/users/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(patch || {}) });
      },
      getReviews: function () { return req('/admin/reviews'); },
      deleteReview: function (id) {
        return req('/admin/reviews/' + encodeURIComponent(id), { method: 'DELETE' });
      },
      getInbox: function () { return req('/admin/inbox'); },
      updateTicket: function (ticketId, status) {
        return req('/admin/tickets/' + encodeURIComponent(ticketId), { method: 'PATCH', body: JSON.stringify({ status: status }) });
      },
      deleteSubscriber: function (email) {
        return req('/admin/subscribers/' + encodeURIComponent(email), { method: 'DELETE' });
      }
    }
  };
})();
