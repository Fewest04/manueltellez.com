// Everything works without this file. It draws the charts in as they scroll into view
// and adds a date readout to the Bitcoin chart.
(function () {
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calm && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target); } });
    }, { threshold: 0.25 });
    document.querySelectorAll('.launch, .bonus, .timeline').forEach(function (f) {
      f.classList.add('wait'); io.observe(f);
    });
    document.querySelectorAll('.bonus rect').forEach(function (r, i) { r.style.transitionDelay = i * 12 + 'ms'; });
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
      (c === null ? '' : 'Transactions: ' + (c * 3 >= 1 ? 'about $' + (c * 3).toFixed(1) + ' million' : c * 3 < .05 ? 'under $50,000' : 'about $' + Math.round(c * 60) * 50 + ',000'));
    cross.hidden = read.hidden = false;
  });
  stage.addEventListener('pointerleave', function () { cross.hidden = read.hidden = true; });
})();
