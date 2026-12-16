// Everything works without this file. It draws the charts in as they scroll into view
// and adds a date readout to the Bitcoin chart.
(function () {
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calm && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target); } });
    }, { threshold: 0.25 });
    document.querySelectorAll('.launch').forEach(function (f) {
      f.classList.add('wait'); io.observe(f);
    });
  }

  var stage = document.querySelector('.launch .stage');
  if (!stage || !matchMedia('(hover: hover)').matches) return;
  function points(sel) {
    var n = stage.querySelector(sel).getAttribute('d').match(/-?[\d.]+/g).map(Number), p = [];
    for (var i = 0; i + 1 < n.length; i += 2) p.push([n[i], n[i + 1]]);
    return p;
  }
  function at(p, x) {
    if (x < p[0][0] || x > p[p.length - 1][0]) return null;
    for (var i = 1; i < p.length; i++) if (p[i][0] >= x) {
      var a = p[i - 1], b = p[i], t = b[0] === a[0] ? 1 : (x - a[0]) / (b[0] - a[0]);
      return 1 - (a[1] + t * (b[1] - a[1])) / 300;
    }
    return null;
  }
  var search = points('.search .line'), chivo = points('.chivo .line');
  var cross = document.createElement('i'), read = document.createElement('p');
  cross.className = 'cross'; read.className = 'read'; cross.hidden = read.hidden = true;
  stage.append(cross, read);
  stage.addEventListener('pointermove', function (e) {
    var box = stage.getBoundingClientRect(), x = (e.clientX - box.left) / box.width;
    if (x < 0 || x > 1) { cross.hidden = read.hidden = true; return; }
    var d = new Date(Date.UTC(2021, 0, 1 + Math.round(x * 669)));
    var s = at(search, x * 1000), c = at(chivo, x * 1000);
    cross.style.left = x * 100 + '%';
    read.innerHTML = '<b>' + d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }) + '</b><br>' +
      (s === null ? '' : 'Searches: about ' + Math.round(s * 100) + '<br>') +
      (c === null ? '' : 'Transactions: ' + (c * 3 >= .975 ? 'about $' + (c * 3).toFixed(1) + ' million' : c * 3 < .05 ? 'under $50,000' : 'about $' + Math.round(c * 60) * 50 + ',000'));
    cross.hidden = read.hidden = false;
  });
  stage.addEventListener('pointerleave', function () { cross.hidden = read.hidden = true; });
})();

// Viewer: the résumé, poster and film open on the page. Links like /#resume open it directly.
(function () {
  if (!window.HTMLDialogElement) return;
  function open(name) {
    var d = document.getElementById('view-' + name);
    if (!d || d.open) return;
    d.showModal(); d.scrollTop = 0;
    var v = d.querySelector('video');
    if (v && !v.dataset.ready) { v.dataset.ready = 1; load(v); }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-view]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); open(a.dataset.view);
  });
  document.querySelectorAll('.viewer').forEach(function (d) {
    var down = false; // close on the dark area only when the press started there too
    function outside(e) { var r = d.getBoundingClientRect(); return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); }
    d.addEventListener('pointerdown', function (e) { down = outside(e); });
    d.addEventListener('click', function (e) { if (e.target.closest('.close') || (down && outside(e))) d.close(); });
    d.addEventListener('close', function () { var v = d.querySelector('video'); if (v) v.pause(); });
  });
  if (location.hash === '#resume') open('resume');
  if (location.hash === '#poster') open('poster');
  if (location.hash === '#watch') open('film');

  // The film is stored in parts. They play as one video.
  var whole = {};
  function bytes(url, off, len) {
    if (whole[url]) return whole[url].then(function (b) { return b.slice(off, off + len); });
    return fetch(url, { headers: { Range: 'bytes=' + off + '-' + (off + len - 1) } }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      if (r.status === 206) return r.arrayBuffer();
      whole[url] = r.arrayBuffer(); // a server that ignores ranges sends the whole part
      whole[url].catch(function () { delete whole[url]; });
      return whole[url].then(function (b) { return b.slice(off, off + len); });
    });
  }
  function again(get, left) { // try a few times before giving up
    return get().catch(function (e) {
      if (!left) throw e;
      return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return again(get, left - 1); });
    });
  }
  function load(v) {
    var list = v.dataset.film, base = list.replace(/[^/]*$/, ''), type = 'video/mp4; codecs="avc1.64001f,mp4a.40.2"';
    function failed() { v.parentNode.querySelector('.failed').hidden = false; }
    function reset() { failed(); delete v.dataset.ready; } // opening the film again starts over
    v.parentNode.querySelector('.failed').hidden = true;
    if (!window.MediaSource || !MediaSource.isTypeSupported(type)) { v.onerror = reset; v.src = list; return; }
    again(function () { return fetch(list).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }); }, 3).then(function (text) {
      var map = text.match(/MAP:URI="([^"]+)",BYTERANGE="(\d+)@(\d+)"/), segs = [], t = 0;
      text.replace(/#EXTINF:([\d.]+),\n#EXT-X-BYTERANGE:(\d+)@(\d+)\n(.+)/g, function (_, d, len, off, uri) {
        segs.push({ t: t, d: +d, len: +len, off: +off, url: base + uri }); t += +d;
      });
      var ms = new MediaSource(), sb, busy = true;
      v.src = URL.createObjectURL(ms);
      ms.addEventListener('sourceopen', function () {
        if (sb) return;
        ms.duration = t; sb = ms.addSourceBuffer(type);
        sb.addEventListener('updateend', function () { busy = false; v.parentNode.querySelector('.failed').hidden = true; next(); });
        again(function () { return bytes(base + map[1], +map[3], +map[2]); }, 3).then(function (b) { sb.appendBuffer(b); }).catch(reset);
      });
      function has(x) { for (var i = 0; i < sb.buffered.length; i++) if (sb.buffered.start(i) <= x && sb.buffered.end(i) >= x) return true; return false; }
      function next() {
        if (busy || !sb) return;
        var now = Math.min(v.currentTime, t - 1), ahead = v.played.length || !v.paused ? 45 : 1; // fetch little until play is pressed
        var s = segs.find(function (s) { return s.t + s.d > now && s.t < now + ahead && !has(s.t + s.d / 2); });
        if (!s) { if (ms.readyState === 'open' && has(t - .5) && has(now)) ms.endOfStream(); return; }
        busy = true;
        bytes(s.url, s.off, s.len).then(function (b) {
          try { sb.appendBuffer(b); } catch (e) {
            if (e.name !== 'QuotaExceededError') throw e;
            if (v.currentTime > 30) sb.remove(0, v.currentTime - 15); else busy = false;
          }
        }).catch(function () { busy = false; failed(); if (v.closest('dialog').open) setTimeout(next, 3000); });
      }
      v.addEventListener('play', next); v.addEventListener('timeupdate', next); v.addEventListener('seeking', next);
    }).catch(reset);
  }

  var save = document.querySelector('.save'), label = save && save.textContent;
  if (save) save.addEventListener('click', function () {
    var list = document.querySelector('[data-film]').dataset.film, base = list.replace(/[^/]*$/, ''), parts = [];
    save.disabled = true;
    fetch(list).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (text) {
      var names = text.match(/^film-.+$/gm).filter(function (n, i, a) { return a.indexOf(n) === i; });
      return names.reduce(function (p, name, i) {
        return p.then(function () {
          save.textContent = 'Downloading, ' + Math.round(i / names.length * 100) + '%';
          return fetch(base + name).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) { parts.push(b); });
        });
      }, Promise.resolve());
    }).then(function () {
      var a = document.createElement('a'), u = URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }));
      a.href = u; a.download = 'si-no-hay-cana-no-hay-vida.mp4'; a.click();
      setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
      save.textContent = label;
    }).catch(function () { save.textContent = 'Download failed, try again'; }).then(function () { save.disabled = false; });
  });
})();
