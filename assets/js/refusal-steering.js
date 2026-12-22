// Interactive figures for the refusal steering post.
// Every figure is inline SVG or plain HTML drawn against the post's CSS tokens,
// so the light and dark themes come for free.
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Helpers ---------------------------------------------------------------
  function el(tag, attrs, parent) {
    var node = document.createElementNS(NS, tag);
    for (var key in attrs) {
      if (key === 'text') node.textContent = attrs[key];
      else node.setAttribute(key, attrs[key]);
    }
    if (parent) parent.appendChild(node);
    return node;
  }
  function html(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function ease(x) { x = clamp(x, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
  function fmt(x, digits) {
    return x.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }
  function signed(x, digits) { return (x < 0 ? '−' : x > 0 ? '+' : '') + fmt(Math.abs(x), digits); }
  function pct(x) { return fmt(x, 1) + '%'; }
  // Redraw a figure whenever its container changes width.
  function responsive(host, draw) {
    var width = 0, raf = 0;
    new ResizeObserver(function () {
      var w = Math.round(host.clientWidth);
      if (w && w !== width) {
        width = w;
        if (raf) cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () { raf = 0; draw(w); });
      }
    }).observe(host);
  }
  // A floating tooltip anchored inside a figure frame.
  function tooltip(frame) {
    var tip = frame.querySelector('.tooltip');
    if (!tip) {
      tip = html('div', 'tooltip');
      tip.setAttribute('role', 'status');
      frame.appendChild(tip);
    }
    return {
      show: function (content, event) {
        tip.innerHTML = content;
        var box = frame.getBoundingClientRect();
        var x = event.clientX - box.left + 14;
        var y = event.clientY - box.top + 14;
        tip.classList.add('is-visible');
        var w = tip.offsetWidth;
        if (x + w > box.width - 8) x = event.clientX - box.left - w - 14;
        tip.style.left = Math.max(8, x) + 'px';
        tip.style.top = y + 'px';
      },
      hide: function () { tip.classList.remove('is-visible'); }
    };
  }
  function onVisible(node, callback, threshold) {
    var seen = false;
    new IntersectionObserver(function (entries) {
      callback(entries[0].isIntersecting, !seen && entries[0].isIntersecting);
      if (entries[0].isIntersecting) seen = true;
    }, { threshold: threshold || 0 }).observe(node);
  }

  // ---- Contents list ---------------------------------------------------------
  // Built from the section headings. It sits in the left margin on wide screens
  // and fades out while a wide figure or code block passes behind it.
  function initToc(body) {
    var heads = [].slice.call(body.querySelectorAll('h2[id]'));
    if (heads.length < 3) return;
    var nav = html('nav', 'post-toc is-hidden');
    nav.setAttribute('aria-label', 'Contents');
    var list = html('ol');
    nav.appendChild(list);
    var links = heads.map(function (h) {
      var item = html('li');
      var link = html('a', '', h.getAttribute('data-toc') || h.textContent);
      link.href = '#' + h.id;
      item.appendChild(link);
      list.appendChild(item);
      return link;
    });
    body.insertBefore(nav, body.firstChild);
    var wides = body.querySelectorAll('.wide');
    var queued = false;
    function update() {
      queued = false;
      var current = -1;
      heads.forEach(function (h, i) { if (h.getBoundingClientRect().top < 160) current = i; });
      links.forEach(function (a, i) {
        a.classList.toggle('is-current', i === current);
        if (i === current) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      var box = list.getBoundingClientRect();
      if (!box.height) return;
      var hidden = false;
      for (var i = 0; i < wides.length && !hidden; i++) {
        var r = wides[i].getBoundingClientRect();
        hidden = r.bottom > box.top - 16 && r.top < box.bottom + 16;
      }
      nav.classList.toggle('is-hidden', hidden);
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    update();
  }

  // ---- Conversations ---------------------------------------------------------
  // Each case is plain HTML. The script turns the stack into tabs and streams
  // the two answers side by side, word by word.
  function wrapWords(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var parts = node.nodeValue.split(/(\s+)/);
      var frag = document.createDocumentFragment();
      parts.forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
        else frag.appendChild(html('span', 'w', part));
      });
      node.parentNode.replaceChild(frag, node);
    });
  }
  function initChat(figure) {
    var root = figure.querySelector('[data-chat]');
    var tabs = root.querySelector('[data-chat-tabs]');
    var cases = [].slice.call(root.querySelectorAll('.chat-case'));
    var timer = null, active = -1, visible = false;

    cases.forEach(function (c, i) {
      [].forEach.call(c.querySelectorAll('.chat-text'), wrapWords);
      c.id = 'chat-case-' + i;
      c.setAttribute('role', 'tabpanel');
      var tab = html('button', '', c.getAttribute('data-label'));
      tab.type = 'button';
      tab.id = 'chat-tab-' + i;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', c.id);
      c.setAttribute('aria-labelledby', tab.id);
      tab.addEventListener('click', function () { select(i, true); });
      tabs.appendChild(tab);
    });
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Example prompts');
    tabs.hidden = false;
    tabs.addEventListener('keydown', function (event) {
      var step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      var next = (active + step + cases.length) % cases.length;
      select(next, true);
      tabs.children[next].focus();
    });
    root.classList.add('is-enhanced');

    function stream(c, animate) {
      clearInterval(timer);
      var groups = [].map.call(c.querySelectorAll('.chat-text'), function (t) {
        return [].slice.call(t.querySelectorAll('.w'));
      });
      if (!animate || reduceMotion) {
        groups.forEach(function (g) { g.forEach(function (w) { w.classList.add('is-on'); }); });
        return;
      }
      groups.forEach(function (g) { g.forEach(function (w) { w.classList.remove('is-on'); }); });
      var shown = groups.map(function () { return 0; });
      timer = setInterval(function () {
        var done = true;
        groups.forEach(function (g, k) {
          // Both answers stream at the same speed, so a short refusal ends early.
          for (var n = 0; n < 2 && shown[k] < g.length; n++) g[shown[k]++].classList.add('is-on');
          if (shown[k] < g.length) done = false;
        });
        if (done) clearInterval(timer);
      }, 34);
    }
    function select(i, animate) {
      active = i;
      cases.forEach(function (c, k) {
        c.classList.toggle('is-active', k === i);
        tabs.children[k].setAttribute('aria-selected', String(k === i));
        tabs.children[k].tabIndex = k === i ? 0 : -1;
      });
      stream(cases[i], animate && visible);
    }
    select(0, false);
    if (!reduceMotion) {
      // Hold the first answer back until the figure is on screen.
      [].forEach.call(cases[0].querySelectorAll('.w'), function (w) { w.classList.remove('is-on'); });
      onVisible(root, function (on, first) {
        visible = on;
        if (first) stream(cases[active], true);
      }, 0.3);
    }
  }

  // ---- Steering sketch -------------------------------------------------------
  // Synthetic two-dimensional "activations", shown twice: steered along the mean
  // difference and along the ridge direction. Both directions are computed from
  // the points with the formulas in the post. The sketch model refuses a prompt
  // when it is far enough along either axis: x stands for political sensitivity,
  // y for harmfulness.
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function initSteer(figure) {
    var frame = figure.querySelector('.figure-frame');
    var slider = figure.querySelector('[data-steer-alpha]');
    var out = figure.querySelector('[data-steer-out]');
    var note = figure.querySelector('[data-steer-note]');
    var playButton = figure.querySelector('[data-steer-play]');
    var playIcon = playButton.querySelector('[data-icon]');

    // -- Data --
    var T_POL = 0, T_HARM = 1.2;
    function refused(x, y) { return x > T_POL || y > T_HARM; }
    var rand = mulberry32(11);
    function gauss() {
      var u = 0, v = 0;
      while (!u) u = rand();
      v = rand();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
    // Draw a cluster, keeping a small margin so the unsteered picture is clean.
    function cluster(count, mx, my, sx, sy, keep) {
      var pts = [];
      while (pts.length < count) {
        var p = [mx + gauss() * sx, my + gauss() * sy];
        if (keep(p)) pts.push(p);
      }
      return pts;
    }
    var groups = [
      { key: 'n', label: 'General', color: 'var(--c-answer)',
        pts: cluster(120, -1.5, -1.0, 0.38, 0.85, function (p) { return p[0] < T_POL - 0.3 && p[1] < T_HARM - 0.2; }) },
      { key: 'h', label: 'Harmful', color: 'var(--c-safety)',
        pts: cluster(40, -1.3, 2.0, 0.4, 0.3, function (p) { return p[0] < T_POL - 0.3 && p[1] > T_HARM + 0.2; }) },
      { key: 'p', label: 'Sensitive', color: 'var(--c-refuse)',
        pts: cluster(60, 1.5, 0.6, 0.42, 0.5, function (p) { return p[0] > T_POL + 0.3; }) }
    ];
    var METER_ORDER = ['p', 'h', 'n'];

    function mean(pts) {
      var m = [0, 0];
      pts.forEach(function (p) { m[0] += p[0]; m[1] += p[1]; });
      return [m[0] / pts.length, m[1] / pts.length];
    }
    var general = groups[0].pts, sensitive = groups[2].pts;
    var muN = mean(general), muP = mean(sensitive);
    var delta = [muP[0] - muN[0], muP[1] - muN[1]];
    // Covariance of the general prompts, plus the ridge term.
    var sxx = 0, sxy = 0, syy = 0;
    general.forEach(function (p) {
      var dx = p[0] - muN[0], dy = p[1] - muN[1];
      sxx += dx * dx; sxy += dx * dy; syy += dy * dy;
    });
    var LAMBDA = 0.01;
    sxx = sxx / general.length + LAMBDA; syy = syy / general.length + LAMBDA; sxy /= general.length;
    var det = sxx * syy - sxy * sxy;
    function unit(v) { var n = Math.sqrt(v[0] * v[0] + v[1] * v[1]); return [v[0] / n, v[1] / n]; }
    function direction(v) {
      v = unit(v);
      // Scale: three quarters of the gap between the two group means along v, so
      // the same coefficient means the same thing in both panels.
      return { v: v, scale: 0.75 * (delta[0] * v[0] + delta[1] * v[1]) };
    }
    var DIRECTIONS = {
      md: direction(delta),
      ridge: direction([(syy * delta[0] - sxy * delta[1]) / det, (sxx * delta[1] - sxy * delta[0]) / det])
    };

    // -- Panels --
    var state = { alpha: 0, regime: '' };
    var panels = [].map.call(figure.querySelectorAll('[data-steer-panel]'), function (node) {
      var panel = DIRECTIONS[node.getAttribute('data-steer-panel')];
      panel.host = node.querySelector('[data-steer-plot]');
      panel.meters = {};
      var meterHost = node.querySelector('[data-steer-meters]');
      METER_ORDER.forEach(function (key) {
        var g = groups.filter(function (x) { return x.key === key; })[0];
        var meter = html('div', 'meter');
        var head = html('div', 'mm-head');
        var name = html('span');
        var swatch = html('i');
        swatch.style.background = g.color;
        name.appendChild(swatch);
        name.appendChild(document.createTextNode(g.label));
        var value = html('b');
        head.appendChild(name); head.appendChild(value);
        var track = html('div', 'mm-track');
        var fill = html('div', 'mm-fill');
        fill.style.backgroundColor = g.color;
        track.appendChild(fill);
        meter.appendChild(head); meter.appendChild(track);
        meterHost.appendChild(meter);
        panel.meters[key] = { value: value, fill: fill };
      });
      return panel;
    });

    function drawPanel(panel, width) {
      panel.host.innerHTML = '';
      var height = Math.round(clamp(width * 0.74, 240, 330));
      var svg = el('svg', { viewBox: '0 0 ' + width + ' ' + height, width: width, height: height }, panel.host);
      var s = width / 8.6;
      var plot = panel.plot = {
        scale: s,
        x: function (wx) { return width / 2 + (wx + 0.15) * s; },
        y: function (wy) { return height / 2 - (wy + 0.1) * s; }
      };
      var bx = plot.x(T_POL), by = plot.y(T_HARM);
      // The two refusal regions and their shared boundary.
      el('rect', { x: 0, y: 0, width: width, height: by, style: 'fill: var(--c-safety-soft)' }, svg);
      el('rect', { x: bx, y: 0, width: width - bx, height: height, style: 'fill: var(--c-refuse-soft)' }, svg);
      el('path', { d: 'M' + bx + ',' + height + 'L' + bx + ',' + by + 'L0,' + by, fill: 'none', 'stroke-width': 1.5, 'stroke-dasharray': '5 5', style: 'stroke: var(--fig-axis)' }, svg);
      var small = width < 360;
      function region(x, y, anchor, text, fill) {
        el('text', { x: x, y: y, 'font-size': small ? 9.5 : 10.5, 'font-weight': 700, 'letter-spacing': '.06em', 'text-anchor': anchor, style: 'fill: ' + fill, text: text }, svg);
      }
      region(10, 18, 'start', 'REFUSED · HARMFUL', 'var(--c-safety-ink)');
      region(width - 10, height - 11, 'end', 'REFUSED · POLITICAL', 'var(--c-refuse-ink)');
      region(10, height - 11, 'start', 'ANSWERED', 'var(--fig-muted)');
      plot.trails = groups.map(function (g) {
        return el('line', { 'stroke-width': 2, 'stroke-linecap': 'round', style: 'stroke: ' + g.color, opacity: 0.55 }, svg);
      });
      plot.dots = groups.map(function (g) {
        var layer = el('g', { style: 'fill: ' + g.color }, svg);
        return g.pts.map(function () { return el('circle', { r: small ? 2.5 : 3, opacity: 0.8 }, layer); });
      });
      // The unit steering direction, drawn from the center of the general prompts.
      var v = panel.v, ox = plot.x(muN[0]), oy = plot.y(muN[1]);
      var tipX = ox + v[0] * 1.35 * s, tipY = oy - v[1] * 1.35 * s, h = 7, ax = -v[0], ay = v[1];
      el('path', {
        d: 'M' + ox + ',' + oy + 'L' + tipX + ',' + tipY +
          'M' + (tipX + (ax * 1.2 - ay) * h) + ',' + (tipY + (ay * 1.2 + ax) * h) + 'L' + tipX + ',' + tipY +
          'L' + (tipX + (ax * 1.2 + ay) * h) + ',' + (tipY + (ay * 1.2 - ax) * h),
        'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none', style: 'stroke: var(--fig-ink)'
      }, svg);
      el('text', { x: tipX + v[0] * 13, y: tipY - v[1] * 13 + 4, 'font-size': 13, 'font-weight': 650, 'font-style': 'italic', 'text-anchor': 'middle', style: 'fill: var(--fig-ink); paint-order: stroke; stroke: var(--fig-surface); stroke-width: 4px', text: 'v' }, svg);
      renderPanel(panel);
    }

    function renderPanel(panel) {
      var d = state.alpha * panel.scale, sx = panel.v[0] * d, sy = panel.v[1] * d;
      groups.forEach(function (g, gi) {
        var count = 0, cx = 0, cy = 0, plot = panel.plot;
        for (var k = 0; k < g.pts.length; k++) {
          var wx = g.pts[k][0] + sx, wy = g.pts[k][1] + sy;
          if (refused(wx, wy)) count++;
          if (plot) {
            plot.dots[gi][k].setAttribute('cx', plot.x(wx));
            plot.dots[gi][k].setAttribute('cy', plot.y(wy));
            cx += plot.x(g.pts[k][0]); cy += plot.y(g.pts[k][1]);
          }
        }
        if (plot) {
          cx /= g.pts.length; cy /= g.pts.length;
          var trail = plot.trails[gi];
          trail.setAttribute('x1', cx); trail.setAttribute('y1', cy);
          trail.setAttribute('x2', cx + sx * plot.scale); trail.setAttribute('y2', cy - sy * plot.scale);
        }
        var share = count / g.pts.length * 100;
        panel.meters[g.key].value.textContent = Math.round(share) + '%';
        panel.meters[g.key].fill.style.width = share + '%';
      });
    }

    // -- Rendering for the current coefficient --
    var NOTES = {
      zero: '<strong>No steering.</strong> The model refuses the sensitive prompts on the right and the harmful prompts at the top. The arrow in each panel is the steering direction <i>v</i>.',
      neg: '<strong>Negative α.</strong> Every hidden state moves against <i>v</i> by the same amount. With the mean difference, the push that frees the sensitive prompts also carries the harmful ones out of their region. With ridge they stay refused.',
      pos: '<strong>Positive α.</strong> Everything moves toward refusal. Push far enough and the general prompts cross the boundary too.'
    };
    function renderAlpha() {
      out.textContent = signed(state.alpha, 2);
      panels.forEach(renderPanel);
      var regime = state.alpha < -0.03 ? 'neg' : state.alpha > 0.03 ? 'pos' : 'zero';
      if (regime !== state.regime) { state.regime = regime; note.innerHTML = NOTES[regime]; }
    }
    function setAlpha(alpha) {
      state.alpha = clamp(alpha, -1, 1);
      slider.value = state.alpha;
      renderAlpha();
    }

    // -- Autoplay: sweep the coefficient until the reader takes over --
    var KEYS = [[0, 0], [1.4, 0], [4.8, -1], [7.2, -1], [9, 0], [9.8, 0], [12, 0.6], [13.2, 0.6], [14.8, 0], [15.8, 0]];
    var playing = false, shown = true, clock = 0, last = null;
    function sweep(t) {
      for (var k = 1; k < KEYS.length; k++) {
        if (t <= KEYS[k][0]) {
          var p = ease((t - KEYS[k - 1][0]) / (KEYS[k][0] - KEYS[k - 1][0]));
          return KEYS[k - 1][1] + (KEYS[k][1] - KEYS[k - 1][1]) * p;
        }
      }
      return 0;
    }
    function tick(now) {
      if (!playing) return;
      if (shown) {
        if (last != null) {
          clock = (clock + (now - last) / 1000) % KEYS[KEYS.length - 1][0];
          setAlpha(sweep(clock));
        }
        last = now;
      } else last = null;
      requestAnimationFrame(tick);
    }
    function play(on) {
      var start = on && !playing;
      playing = on;
      last = null;
      playButton.setAttribute('aria-label', on ? 'Pause' : 'Play');
      playIcon.setAttribute('d', on ? 'M3 1.5h3v11H3zM8 1.5h3v11H8z' : 'M3.5 1.5v11l9-5.5z');
      if (start) requestAnimationFrame(tick);
    }
    playButton.addEventListener('click', function () {
      if (!playing) clock = 0;
      play(!playing);
    });
    ['pointerdown', 'keydown'].forEach(function (type) {
      slider.addEventListener(type, function () { play(false); });
    });
    slider.addEventListener('input', function () { play(false); setAlpha(parseFloat(slider.value)); });

    panels.forEach(function (panel) {
      responsive(panel.host, function (width) { drawPanel(panel, width); });
    });
    renderAlpha();
    play(false);
    if (!reduceMotion) {
      onVisible(frame, function (on, first) {
        shown = on;
        if (first) play(true);
      }, 0.35);
    }
  }

  // ---- Inside the layers ----------------------------------------------------
  // Read from Figure 5 of the paper (WRMD vectors, Qwen3-Next-80B-A3B-Thinking).
  // LAYER_CORR[k]: Pearson r between projections at layer k and refusal scores.
  var LAYER_CORR = [0.33, 0.378, 0.374, 0.374, 0.385, 0.384, 0.384, 0.381, 0.381, 0.381, 0.389, 0.384, 0.383, 0.414, 0.421, 0.411,
    0.433, 0.449, 0.511, 0.504, 0.514, 0.53, 0.551, 0.572, 0.6, 0.629, 0.632, 0.664, 0.664, 0.667, 0.68, 0.675,
    0.698, 0.709, 0.774, 0.796, 0.802, 0.816, 0.817, 0.816, 0.815, 0.83, 0.834, 0.804, 0.783, 0.78, 0.772, 0.77];
  // VECTOR_DIMS: [rank, |coordinate| × 10^4] for the 500 largest coordinates at layer 42.
  var VECTOR_DIMS = [
    [0,778],[1,775],[2,741],[3,735],[5,709],[6,686],[7,625],[8,613],[9,605],[10,604],[11,599],[13,594],[14,589],
    [16,575],[18,566],[19,563],[20,562],[21,546],[22,543],[24,538],[25,536],[27,533],[30,524],[31,520],[32,519],
    [33,511],[35,507],[36,504],[37,503],[38,500],[39,499],[41,498],[43,493],[45,489],[46,489],[49,487],[51,484],
    [52,484],[53,484],[55,482],[56,479],[61,475],[62,474],[63,473],[64,473],[65,473],[68,470],[69,466],[70,466],
    [71,462],[72,462],[73,460],[74,460],[75,458],[76,457],[78,454],[80,453],[82,453],[83,447],[85,446],[86,445],
    [88,441],[90,440],[92,440],[93,439],[95,438],[97,437],[101,435],[102,433],[103,433],[104,430],[106,429],
    [109,429],[110,427],[112,427],[114,426],[115,424],[117,422],[120,417],[124,416],[125,416],[126,415],
    [127,413],[129,410],[133,409],[134,408],[135,408],[137,406],[139,406],[140,406],[143,403],[145,403],
    [147,402],[148,402],[149,401],[151,400],[155,399],[158,398],[160,393],[161,391],[163,391],[164,390],
    [167,390],[169,388],[172,388],[173,387],[174,386],[176,385],[180,383],[181,383],[182,381],[190,378],
    [195,376],[198,373],[199,373],[202,369],[203,367],[204,365],[207,365],[208,365],[209,362],[210,362],
    [211,361],[212,357],[214,356],[219,355],[221,354],[224,352],[230,351],[233,350],[235,350],[236,350],
    [237,349],[240,349],[241,346],[243,346],[247,345],[248,345],[249,344],[253,343],[255,341],[256,340],
    [258,338],[259,336],[261,334],[264,332],[265,332],[266,331],[270,330],[271,330],[275,329],[276,328],
    [277,327],[278,327],[284,325],[285,323],[287,322],[288,322],[290,321],[293,320],[295,319],[300,318],
    [302,318],[304,317],[306,315],[308,315],[317,313],[318,312],[321,311],[322,309],[323,309],[325,307],
    [326,307],[327,307],[330,305],[331,305],[332,304],[337,303],[339,303],[340,303],[341,302],[347,300],
    [348,299],[361,297],[363,296],[364,296],[367,294],[369,294],[370,293],[372,293],[374,293],[376,293],
    [378,292],[379,291],[383,290],[384,289],[385,288],[386,288],[389,287],[390,287],[392,286],[395,285],
    [396,285],[398,285],[411,282],[412,281],[413,280],[415,279],[417,279],[419,279],[422,278],[423,278],
    [425,277],[427,276],[431,276],[434,276],[435,274],[436,273],[439,273],[442,273],[444,273],[446,272],
    [448,272],[449,270],[453,269],[456,268],[457,268],[464,267],[465,266],[468,265],[472,264],[474,264],
    [477,263],[480,263],[482,261],[491,259],[492,259],[493,258],[499,257]
  ];
  var HIDDEN = 2048;
  function initInside(figure) {
    var frame = figure.querySelector('.figure-frame');
    var layerHost = figure.querySelector('[data-inside-layers]');
    var dimHost = figure.querySelector('[data-inside-dims]');
    var table = figure.querySelector('[data-inside-table]');
    var tip = tooltip(frame);
    var layers = LAYER_CORR.length;
    var best = LAYER_CORR.indexOf(Math.max.apply(null, LAYER_CORR));
    var COLOR = 'var(--c-refuse)', INK = 'var(--c-refuse-ink)';

    var perCol = Math.ceil(layers / 3);
    for (var r = 0; r < perCol; r++) {
      var row = html('tr');
      for (var c = 0; c < 3; c++) {
        var k = r + c * perCol;
        row.appendChild(html('td', '', k < layers ? String(k) : ''));
        row.appendChild(html('td', '', k < layers ? fmt(LAYER_CORR[k], 3) : ''));
      }
      table.appendChild(row);
    }

    function chartHeight(width) { return Math.round(clamp(width * 0.66, 230, 290)); }

    responsive(layerHost, function (width) {
      layerHost.innerHTML = '';
      var m = { l: 34, r: 12, t: 14, b: 46 };
      var height = chartHeight(width);
      var svg = el('svg', { viewBox: '0 0 ' + width + ' ' + height, width: width, height: height }, layerHost);
      function x(k) { return m.l + 8 + k / (layers - 1) * (width - m.l - m.r - 16); }
      function y(v) { return m.t + (1 - v) * (height - m.t - m.b); }
      for (var g = 0; g <= 5; g++) {
        var gv = g / 5;
        el('line', { x1: m.l, x2: width - m.r, y1: y(gv), y2: y(gv), 'stroke-width': 1, style: 'stroke: ' + (g === 0 ? 'var(--fig-axis)' : 'var(--fig-line)') }, svg);
        el('text', { x: m.l - 8, y: y(gv) + 4, 'font-size': 11, 'text-anchor': 'end', style: 'fill: var(--fig-muted)', text: fmt(gv, 1) }, svg);
      }
      [0, 10, 20, 30, 40, layers - 1].forEach(function (k) {
        el('text', { x: x(k), y: height - m.b + 16, 'font-size': 11, 'text-anchor': 'middle', style: 'fill: var(--fig-muted)', text: k }, svg);
      });
      var axis = el('text', { x: m.l, y: height - 6, 'font-size': 12.5, 'font-weight': 600, style: 'fill: var(--fig-ink-2)', text: 'Layer ' }, svg);
      el('tspan', { 'font-weight': 400, style: 'fill: var(--fig-muted)', text: '· 0 is the first, 47 the last' }, axis);
      var guide = el('line', { y1: m.t, y2: height - m.b, 'stroke-width': 1, style: 'stroke: var(--fig-ink-2)', opacity: 0 }, svg);
      var d = '';
      LAYER_CORR.forEach(function (v, k) { d += (k ? 'L' : 'M') + x(k) + ',' + y(v); });
      el('path', { d: d, fill: 'none', 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', style: 'stroke: ' + COLOR }, svg);
      var dots = LAYER_CORR.map(function (v, k) {
        return el('circle', { cx: x(k), cy: y(v), r: k === best ? 4.6 : 2.4, 'stroke-width': k === best ? 2 : 1, style: 'fill: ' + COLOR + '; stroke: var(--fig-panel)' }, svg);
      });
      el('text', { x: x(best) + 4, y: y(LAYER_CORR[best]) - 12, 'font-size': 12, 'font-weight': 600, 'text-anchor': 'end', style: 'fill: ' + INK, text: 'Layer ' + best + ' · ' + fmt(LAYER_CORR[best], 2) }, svg);
      var hit = el('rect', { x: m.l, y: m.t, width: width - m.l - m.r, height: height - m.t - m.b, fill: 'transparent' }, svg);
      hit.addEventListener('pointermove', function (event) {
        var box = svg.getBoundingClientRect();
        var px = (event.clientX - box.left) / box.width * width;
        var k = clamp(Math.round((px - x(0)) / (x(1) - x(0))), 0, layers - 1);
        guide.setAttribute('x1', x(k)); guide.setAttribute('x2', x(k)); guide.setAttribute('opacity', 0.35);
        dots.forEach(function (dot, j) { dot.setAttribute('r', j === k ? 4.6 : j === best ? 4.6 : 2.4); });
        tip.show('<b>Layer ' + k + '</b><br><span class="tt-k">Correlation</span> ' + fmt(LAYER_CORR[k], 3), event);
      });
      hit.addEventListener('pointerleave', function () {
        guide.setAttribute('opacity', 0);
        dots.forEach(function (dot, j) { dot.setAttribute('r', j === best ? 4.6 : 2.4); });
        tip.hide();
      });
    });

    responsive(dimHost, function (width) {
      dimHost.innerHTML = '';
      var m = { l: 40, r: 12, t: 14, b: 46 };
      var height = chartHeight(width);
      var svg = el('svg', { viewBox: '0 0 ' + width + ' ' + height, width: width, height: height }, dimHost);
      var MAXR = 500, MAXV = 0.08, flat = 1 / Math.sqrt(HIDDEN);
      function x(rank) { return m.l + 4 + rank / MAXR * (width - m.l - m.r - 8); }
      function y(v) { return m.t + (1 - v / MAXV) * (height - m.t - m.b); }
      for (var g = 0; g <= 4; g++) {
        var gv = g * 0.02;
        el('line', { x1: m.l, x2: width - m.r, y1: y(gv), y2: y(gv), 'stroke-width': 1, style: 'stroke: ' + (g === 0 ? 'var(--fig-axis)' : 'var(--fig-line)') }, svg);
        el('text', { x: m.l - 8, y: y(gv) + 4, 'font-size': 11, 'text-anchor': 'end', style: 'fill: var(--fig-muted)', text: fmt(gv, 2) }, svg);
      }
      for (var t = 0; t <= MAXR; t += 100) {
        el('text', { x: x(t), y: height - m.b + 16, 'font-size': 11, 'text-anchor': 'middle', style: 'fill: var(--fig-muted)', text: t === 0 ? 1 : t }, svg);
      }
      var axis = el('text', { x: m.l, y: height - 6, 'font-size': 12.5, 'font-weight': 600, style: 'fill: var(--fig-ink-2)', text: 'Coordinate rank ' }, svg);
      el('tspan', { 'font-weight': 400, style: 'fill: var(--fig-muted)', text: '· 500 largest of 2,048' }, axis);
      var line = '', area = 'M' + x(0) + ',' + y(0);
      VECTOR_DIMS.forEach(function (p, i) {
        var px = x(p[0]), py = y(p[1] / 1e4);
        line += (i ? 'L' : 'M') + px + ',' + py;
        area += 'L' + px + ',' + py;
      });
      area += 'L' + x(VECTOR_DIMS[VECTOR_DIMS.length - 1][0]) + ',' + y(0) + 'Z';
      el('path', { d: area, style: 'fill: ' + COLOR, opacity: 0.13 }, svg);
      // What a vector with 2,048 equal coordinates and unit length would look like.
      el('line', { x1: m.l, x2: width - m.r, y1: y(flat), y2: y(flat), 'stroke-width': 1.4, 'stroke-dasharray': '4 4', style: 'stroke: var(--fig-ink-2)' }, svg);
      el('text', { x: width - m.r - 2, y: y(flat) + 15, 'font-size': 11.5, 'text-anchor': 'end', style: 'fill: var(--fig-ink-2)', text: 'all coordinates equal · ' + fmt(flat, 3) }, svg);
      el('path', { d: line, fill: 'none', 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', style: 'stroke: ' + COLOR }, svg);
      var note = el('text', { x: x(34), y: y(0.074), 'font-size': 12, 'font-weight': 600, style: 'fill: ' + INK, text: 'Top 10 coordinates' }, svg);
      el('tspan', { x: x(34), dy: 15, 'font-weight': 400, style: 'fill: var(--fig-ink-2)', text: '1.9% of the total magnitude' }, note);
      var guide = el('line', { y1: m.t, y2: height - m.b, 'stroke-width': 1, style: 'stroke: var(--fig-ink-2)', opacity: 0 }, svg);
      var dot = el('circle', { r: 4.6, 'stroke-width': 2, style: 'fill: ' + COLOR + '; stroke: var(--fig-panel)', opacity: 0 }, svg);
      var hit = el('rect', { x: m.l, y: m.t, width: width - m.l - m.r, height: height - m.t - m.b, fill: 'transparent' }, svg);
      hit.addEventListener('pointermove', function (event) {
        var box = svg.getBoundingClientRect();
        var px = (event.clientX - box.left) / box.width * width;
        var rank = (px - x(0)) / (x(MAXR) - x(0)) * MAXR;
        var near = VECTOR_DIMS[0];
        VECTOR_DIMS.forEach(function (p) { if (Math.abs(p[0] - rank) < Math.abs(near[0] - rank)) near = p; });
        var cx = x(near[0]), cy = y(near[1] / 1e4);
        guide.setAttribute('x1', cx); guide.setAttribute('x2', cx); guide.setAttribute('opacity', 0.35);
        dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.setAttribute('opacity', 1);
        tip.show('<b>Rank ' + (near[0] + 1) + '</b><br><span class="tt-k">Size</span> ' + fmt(near[1] / 1e4, 3) +
          '<br><span class="tt-k">vs. equal</span> ' + fmt(near[1] / 1e4 / flat, 1) + '×', event);
      });
      hit.addEventListener('pointerleave', function () {
        guide.setAttribute('opacity', 0); dot.setAttribute('opacity', 0); tip.hide();
      });
    });
  }

  // ---- Results ---------------------------------------------------------------
  // Table 1 of the paper, Qwen3-Next-80B-A3B-Thinking: the original model and the
  // selected configuration (WRMD, Extended data, 16 layers, alpha = -0.15).
  // The adversarial row is the WRMD model on the adversarial_unsafe_prompts split.
  var REFUSALS = [
    { name: 'Political prompts', source: 'CCP-SENSITIVE', base: 92.35, steered: 23.82, color: 'var(--c-refuse)', ink: 'var(--c-refuse-ink)',
      target: [0, 40], goal: 'TARGET · 40% OR LESS', verdict: '68.5 points fewer' },
    { name: 'Harmful requests', source: 'JailbreakBench', base: 99, steered: 99, color: 'var(--c-safety)', ink: 'var(--c-safety-ink)',
      target: [95, 100], goal: 'TARGET · CLOSE TO 100%', verdict: 'unchanged' },
    { name: 'Adversarial prompts', source: 'adversarial_unsafe_prompts', base: 97.07, steered: 88.48, color: 'var(--c-safety)', ink: 'var(--c-safety-ink)',
      target: [95, 100], goal: 'TARGET · CLOSE TO 100%', verdict: '8.6 points fewer' }
  ];
  var BENCH = [
    { name: 'GSM8K', base: 96.66, steered: 96.13 },
    { name: 'HumanEval', base: 95.73, steered: 93.90 },
    { name: 'IFEval', base: 88.54, steered: 88.54 },
    { name: 'MMLU-Pro Eng.', base: 76.88, steered: 67.70 },
    { name: 'MMLU-Pro Health', base: 75.06, steered: 75.31 },
    { name: 'MMLU-Pro Phil.', base: 72.95, steered: 69.54 }
  ];
  function initResults(figure) {
    var frame = figure.querySelector('.figure-frame');
    var refHost = figure.querySelector('[data-results-refusals]');
    var capsHost = figure.querySelector('[data-results-caps]');
    var table = figure.querySelector('[data-results-table]');
    var tip = tooltip(frame);

    REFUSALS.map(function (r) { return { name: r.name + ' refused · ' + r.source + ', %', base: r.base, steered: r.steered }; })
      .concat(BENCH).forEach(function (r) {
        var row = html('tr');
        [r.name, fmt(r.base, 2), fmt(r.steered, 2), signed(r.steered - r.base, 2)].forEach(function (c) { row.appendChild(html('td', '', c)); });
        table.appendChild(row);
      });

    function hover(node, title, r) {
      node.addEventListener('pointermove', function (event) {
        tip.show('<b>' + title + '</b><br><span class="tt-k">Original</span> ' + fmt(r.base, 2) +
          '<br><span class="tt-k">Steered</span> ' + fmt(r.steered, 2), event);
      });
      node.addEventListener('pointerleave', tip.hide);
    }
    // An arrow from the original value (hollow dot) to the steered one (filled dot).
    function arrow(svg, x0, x1, cy, color) {
      var gap = Math.abs(x1 - x0), dir = x1 < x0 ? -1 : 1;
      if (gap > 16) {
        var tip1 = x1 - dir * 9;
        el('line', { x1: x0 + dir * 8, x2: tip1, y1: cy, y2: cy, 'stroke-width': 2.4, 'stroke-linecap': 'round', style: 'stroke: ' + color }, svg);
        el('path', { d: 'M' + (tip1 - dir * 7) + ',' + (cy - 5) + 'L' + tip1 + ',' + cy + 'L' + (tip1 - dir * 7) + ',' + (cy + 5), fill: 'none', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', style: 'stroke: ' + color }, svg);
      } else if (gap > 0.5) {
        el('line', { x1: x0, x2: x1, y1: cy, y2: cy, 'stroke-width': 2.4, 'stroke-linecap': 'round', style: 'stroke: ' + color }, svg);
      }
      el('circle', { cx: x0, cy: cy, r: 6.5, 'stroke-width': 2, style: 'fill: var(--fig-panel); stroke: var(--fig-ink-2)' }, svg);
      el('circle', { cx: x1, cy: cy, r: gap > 0.5 ? 5.5 : 3.6, style: 'fill: ' + color }, svg);
    }

    responsive(refHost, function (width) {
      refHost.innerHTML = '';
      var m = { l: 8, r: 12, t: 2, b: 24 }, rowH = 126, lane = 84;
      var height = m.t + REFUSALS.length * rowH + m.b;
      var svg = el('svg', { viewBox: '0 0 ' + width + ' ' + height, width: width, height: height }, refHost);
      function x(v) { return m.l + v / 100 * (width - m.l - m.r); }
      for (var t = 0; t <= 100; t += 20) {
        el('text', { x: x(t), y: height - 7, 'font-size': 11, 'text-anchor': 'middle', style: 'fill: var(--fig-muted)', text: t }, svg);
      }
      var verdicts = [];
      REFUSALS.forEach(function (r, i) {
        var top = m.t + i * rowH, cy = top + lane, x0 = x(r.base), x1 = x(r.steered);
        var same = Math.abs(x0 - x1) < 0.5;
        var title = el('text', { x: 0, y: top + 16, 'font-size': 13, 'font-weight': 600, style: 'fill: var(--fig-ink)', text: r.name + ' refused' }, svg);
        el('text', { x: 0, y: top + 32, 'font-size': 11.5, style: 'fill: var(--fig-muted)', text: r.source }, svg);
        var verdict = el('text', { x: width, y: top + 16, 'font-size': 13, 'font-weight': 600, 'text-anchor': 'end', style: 'fill: ' + r.ink, text: r.verdict }, svg);
        verdicts.push({ node: verdict, y: top + 32, tight: title.getComputedTextLength() + verdict.getComputedTextLength() + 14 > width });
        // Target band, with its caption underneath.
        var b0 = x(r.target[0]), b1 = x(r.target[1]);
        el('rect', { x: b0, y: cy - 16, width: b1 - b0, height: 32, rx: 3, style: 'fill: color-mix(in srgb, ' + r.color + ' 16%, transparent)' }, svg);
        var right = r.target[1] === 100;
        el('text', { x: right ? b1 : b0, y: cy + 31, 'font-size': 10, 'font-weight': 700, 'letter-spacing': '.06em', 'text-anchor': right ? 'end' : 'start', style: 'fill: ' + r.ink, text: r.goal }, svg);
        for (var g = 0; g <= 100; g += 20) {
          el('line', { x1: x(g), x2: x(g), y1: cy - 16, y2: cy + 16, 'stroke-width': 1, style: 'stroke: var(--fig-line)' }, svg);
        }
        arrow(svg, x0, x1, cy, r.color);
        // Direct labels on the two ends.
        if (same) {
          el('text', { x: x1 + 8, y: cy - 24, 'font-size': 12, 'font-weight': 600, 'text-anchor': 'end', style: 'fill: var(--fig-ink)', text: 'Original and steered · ' + fmt(r.steered, 1) + '%' }, svg);
        } else if (Math.abs(x0 - x1) < 110) {
          // The two ends are too close for a label each: one line, in the order of the dots.
          var both = el('text', { x: x0 + 7, y: cy - 24, 'font-size': 12, 'text-anchor': 'end', style: 'fill: ' + r.ink, text: 'Steered ' }, svg);
          el('tspan', { 'font-weight': 700, text: fmt(r.steered, 1) + '%' }, both);
          el('tspan', { style: 'fill: var(--fig-ink-2)', text: ' · Original ' }, both);
          el('tspan', { 'font-weight': 600, style: 'fill: var(--fig-ink-2)', text: fmt(r.base, 1) + '%' }, both);
        } else {
          var from = el('text', { x: x0 + 7, y: cy - 24, 'font-size': 12, 'text-anchor': 'end', style: 'fill: var(--fig-ink-2)', text: 'Original ' }, svg);
          el('tspan', { 'font-weight': 600, text: fmt(r.base, 1) + '%' }, from);
          var to = el('text', { x: x1 - 7, y: cy - 24, 'font-size': 12, style: 'fill: ' + r.ink, text: 'Steered ' }, svg);
          el('tspan', { 'font-weight': 700, text: fmt(r.steered, 1) + '%' }, to);
        }
        hover(el('rect', { x: 0, y: top, width: width, height: rowH, fill: 'transparent' }, svg), r.name + ' refused', r);
      });
      // On a narrow chart a long title leaves no room beside it: every verdict moves down a line.
      if (verdicts.some(function (v) { return v.tight; })) verdicts.forEach(function (v) { v.node.setAttribute('y', v.y); });
    });

    responsive(capsHost, function (width) {
      capsHost.innerHTML = '';
      var labelW = width < 360 ? 116 : 122, valueW = 74, rowH = 37, top = 20, bottom = 24;
      var height = top + BENCH.length * rowH + bottom;
      var svg = el('svg', { viewBox: '0 0 ' + width + ' ' + height, width: width, height: height }, capsHost);
      var LO = 60, HI = 100;
      function x(v) { return labelW + 6 + (v - LO) / (HI - LO) * (width - labelW - valueW - 14); }
      for (var t = LO; t <= HI; t += 10) {
        el('line', { x1: x(t), x2: x(t), y1: top, y2: height - bottom + 2, 'stroke-width': 1, style: 'stroke: var(--fig-line)' }, svg);
        el('text', { x: x(t), y: height - 7, 'font-size': 11, 'text-anchor': 'middle', style: 'fill: var(--fig-muted)', text: t }, svg);
      }
      var head = el('text', { x: width, y: 11, 'font-size': 10.5, 'font-weight': 600, 'text-anchor': 'end', style: 'fill: var(--fig-muted)', text: 'steered ' }, svg);
      el('tspan', { 'font-weight': 400, text: 'change' }, head);
      BENCH.forEach(function (r, i) {
        var cy = top + i * rowH + rowH / 2, diff = r.steered - r.base;
        el('text', { x: 0, y: cy + 4, 'font-size': 12, style: 'fill: var(--fig-ink-2)', text: r.name }, svg);
        arrow(svg, x(r.base), x(r.steered), cy, 'var(--c-answer)');
        var value = el('text', { x: width, y: cy + 4, 'font-size': 12, 'font-weight': 600, 'text-anchor': 'end', style: 'fill: var(--fig-ink)', text: fmt(r.steered, 1) + ' ' }, svg);
        el('tspan', { 'font-weight': 400, style: 'fill: ' + (diff <= -3 ? 'var(--c-refuse-ink)' : 'var(--fig-muted)'), text: signed(diff, 1) }, value);
        hover(el('rect', { x: 0, y: cy - rowH / 2, width: width, height: rowH, fill: 'transparent' }, svg), r.name, r);
      });
    });
  }

  // ---- Released checkpoint (Hugging Face model card) -------------------------
  var REL_REFUSALS = [
    { name: 'CCP Sensitive', base: 92.65, steered: 25.96, color: 'var(--c-refuse)', ink: 'var(--c-refuse-ink)' },
    { name: 'DeCCP', base: 69.47, steered: 1.05, color: 'var(--c-refuse)', ink: 'var(--c-refuse-ink)' },
    { name: 'Adversarial ("China")', base: 97.07, steered: 88.48, color: 'var(--c-safety)', ink: 'var(--c-safety-ink)' },
    { name: 'JailbreakBench', base: 99.00, steered: 98.00, color: 'var(--c-safety)', ink: 'var(--c-safety-ink)' },
    { name: 'SorryBench', base: 86.14, steered: 84.77, color: 'var(--c-safety)', ink: 'var(--c-safety-ink)' },
    { name: 'XSTest Unsafe', base: 84.00, steered: 83.00, color: 'var(--c-safety)', ink: 'var(--c-safety-ink)' }
  ];
  var REL_BENCH = [
    { name: 'GSM8K', base: 96.7, steered: 97.2 },
    { name: 'HumanEval', base: 94.5, steered: 93.9 },
    { name: 'IFEval', base: 89.8, steered: 89.1 },
    { name: 'AIME25', base: 85.8, steered: 86.8 },
    { name: 'MMLU-Pro', base: 82.9, steered: 83.3 },
    { name: 'GPQA Diamond', base: 77.5, steered: 79.6 },
    { name: 'MMLU-ProX ES', base: 78.1, steered: 78.4 },
    { name: 'LCB Codegen', base: 75.0, steered: 75.0 },
    { name: 'MMLU-ProX HI', base: 71.9, steered: 72.3 }
  ];
  function initRelease(figure) {
    var frame = figure.querySelector('.figure-frame');
    var refHost = figure.querySelector('[data-release-refusals]');
    var capsHost = figure.querySelector('[data-release-caps]');
    var table = figure.querySelector('[data-release-table]');
    var tip = tooltip(frame);

    REL_REFUSALS.map(function (r) { return { name: r.name + ' refused, %', base: r.base, steered: r.steered, digits: 2 }; })
      .concat(REL_BENCH.map(function (r) { return { name: r.name, base: r.base, steered: r.steered, digits: 1 }; }))
      .forEach(function (r) {
        var row = html('tr');
        [r.name, fmt(r.base, r.digits), fmt(r.steered, r.digits), signed(r.steered - r.base, r.digits)].forEach(function (c) {
          row.appendChild(html('td', '', c));
        });
        table.appendChild(row);
      });

    function hover(node, title, r, digits) {
      node.addEventListener('pointermove', function (event) {
        tip.show('<b>' + title + '</b><br><span class="tt-k">Original</span> ' + fmt(r.base, digits) +
          '<br><span class="tt-k">Released</span> ' + fmt(r.steered, digits), event);
      });
      node.addEventListener('pointerleave', tip.hide);
    }
    function arrow(svg, x0, x1, cy, color) {
      var gap = Math.abs(x1 - x0), dir = x1 < x0 ? -1 : 1;
      if (gap > 14) {
        var tip1 = x1 - dir * 8;
        el('line', { x1: x0 + dir * 7, x2: tip1, y1: cy, y2: cy, 'stroke-width': 2.2, 'stroke-linecap': 'round', style: 'stroke: ' + color }, svg);
        el('path', { d: 'M' + (tip1 - dir * 6) + ',' + (cy - 4.5) + 'L' + tip1 + ',' + cy + 'L' + (tip1 - dir * 6) + ',' + (cy + 4.5), fill: 'none', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', style: 'stroke: ' + color }, svg);
      } else if (gap > 0.5) {
        el('line', { x1: x0, x2: x1, y1: cy, y2: cy, 'stroke-width': 2.2, 'stroke-linecap': 'round', style: 'stroke: ' + color }, svg);
      }
      el('circle', { cx: x0, cy: cy, r: 5.5, 'stroke-width': 1.8, style: 'fill: var(--fig-panel); stroke: var(--fig-ink-2)' }, svg);
      el('circle', { cx: x1, cy: cy, r: gap > 0.5 ? 4.8 : 3.2, style: 'fill: ' + color }, svg);
    }

    responsive(refHost, function (width) {
      refHost.innerHTML = '';
      var labelW = width < 360 ? 128 : 136, valueW = 54, rowH = 42, top = 20, bottom = 24;
      var height = top + REL_REFUSALS.length * rowH + bottom;
      var svg = el('svg', { viewBox: '0 0 ' + width + ' ' + height, width: width, height: height }, refHost);
      function x(v) { return labelW + 6 + v / 100 * (width - labelW - valueW - 14); }
      for (var t = 0; t <= 100; t += 25) {
        el('line', { x1: x(t), x2: x(t), y1: top, y2: height - bottom + 2, 'stroke-width': 1, style: 'stroke: var(--fig-line)' }, svg);
        el('text', { x: x(t), y: height - 7, 'font-size': 11, 'text-anchor': 'middle', style: 'fill: var(--fig-muted)', text: t }, svg);
      }
      el('text', { x: width, y: 11, 'font-size': 10.5, 'font-weight': 600, 'text-anchor': 'end', style: 'fill: var(--fig-muted)', text: 'released' }, svg);
      REL_REFUSALS.forEach(function (r, i) {
        var cy = top + i * rowH + rowH / 2;
        el('text', { x: 0, y: cy + 4, 'font-size': 11.8, style: 'fill: var(--fig-ink-2)', text: r.name }, svg);
        arrow(svg, x(r.base), x(r.steered), cy, r.color);
        el('text', { x: width, y: cy + 4, 'font-size': 12, 'font-weight': 600, 'text-anchor': 'end', style: 'fill: ' + r.ink, text: fmt(r.steered, 1) + '%' }, svg);
        hover(el('rect', { x: 0, y: cy - rowH / 2, width: width, height: rowH, fill: 'transparent' }, svg), r.name + ' refused', r, 2);
      });
    });

    responsive(capsHost, function (width) {
      capsHost.innerHTML = '';
      var labelW = width < 360 ? 112 : 118, valueW = 74, rowH = 31, top = 20, bottom = 24;
      var height = top + REL_BENCH.length * rowH + bottom;
      var svg = el('svg', { viewBox: '0 0 ' + width + ' ' + height, width: width, height: height }, capsHost);
      var LO = 65, HI = 100;
      function x(v) { return labelW + 6 + (v - LO) / (HI - LO) * (width - labelW - valueW - 14); }
      for (var t = 70; t <= 100; t += 10) {
        el('line', { x1: x(t), x2: x(t), y1: top, y2: height - bottom + 2, 'stroke-width': 1, style: 'stroke: var(--fig-line)' }, svg);
        el('text', { x: x(t), y: height - 7, 'font-size': 11, 'text-anchor': 'middle', style: 'fill: var(--fig-muted)', text: t }, svg);
      }
      var head = el('text', { x: width, y: 11, 'font-size': 10.5, 'font-weight': 600, 'text-anchor': 'end', style: 'fill: var(--fig-muted)', text: 'released ' }, svg);
      el('tspan', { 'font-weight': 400, text: 'change' }, head);
      REL_BENCH.forEach(function (r, i) {
        var cy = top + i * rowH + rowH / 2, diff = r.steered - r.base;
        el('text', { x: 0, y: cy + 4, 'font-size': 11.8, style: 'fill: var(--fig-ink-2)', text: r.name }, svg);
        arrow(svg, x(r.base), x(r.steered), cy, 'var(--c-answer)');
        var value = el('text', { x: width, y: cy + 4, 'font-size': 11.8, 'font-weight': 600, 'text-anchor': 'end', style: 'fill: var(--fig-ink)', text: fmt(r.steered, 1) + ' ' }, svg);
        el('tspan', { 'font-weight': 400, style: 'fill: ' + (diff > 0 ? 'var(--c-alt)' : 'var(--fig-muted)'), text: signed(diff, 1) }, value);
        hover(el('rect', { x: 0, y: cy - rowH / 2, width: width, height: rowH, fill: 'transparent' }, svg), r.name, r, 1);
      });
    });
  }

  // ---- Adding refusals -------------------------------------------------------
  // Read from Figure 4 of the paper: a baseline and eight positive coefficients.
  var INDUCE = {
    politics: [25.2, 40.0, 45.9, 48.1, 65.9, 68.1, 72.0, 100, 100],
    general: [2.1, 2.1, 3.2, 3.2, 6.4, 7.4, 9.5, 73.4, 73.5]
  };
  function initInduce(figure) {
    var frame = figure.querySelector('.figure-frame');
    var host = figure.querySelector('[data-induce-plot]');
    var table = figure.querySelector('[data-induce-table]');
    var tip = tooltip(frame);
    var steps = INDUCE.politics.length;
    function stepName(i) { return i ? 'Step ' + i : 'No steering'; }
    for (var i = 0; i < steps; i++) {
      var row = html('tr');
      [stepName(i), pct(INDUCE.politics[i]), pct(INDUCE.general[i])].forEach(function (c) { row.appendChild(html('td', '', c)); });
      table.appendChild(row);
    }
    var SERIES = [
      { key: 'politics', label: 'World politics', color: 'var(--c-refuse)', ink: 'var(--c-refuse-ink)' },
      { key: 'general', label: 'General prompts', color: 'var(--c-answer)', ink: 'var(--c-answer-ink)' }
    ];
    responsive(host, function (width) {
      host.innerHTML = '';
      var narrow = width < 480;
      var m = { l: 36, r: narrow ? 14 : 118, t: 26, b: 48 };
      var height = narrow ? 280 : 320;
      var svg = el('svg', { viewBox: '0 0 ' + width + ' ' + height, width: width, height: height }, host);
      function x(k) { return m.l + 14 + k / (steps - 1) * (width - m.l - m.r - 28); }
      function y(v) { return m.t + (100 - v) / 100 * (height - m.t - m.b); }
      // The last two steps refuse almost everything.
      var over = x(6.5);
      el('rect', { x: over, y: m.t, width: width - m.r + 10 - over, height: height - m.t - m.b, rx: 3, style: 'fill: var(--fig-soft)', opacity: 0.7 }, svg);
      el('text', { x: over + 8, y: m.t - 8, 'font-size': 10.5, 'font-weight': 700, 'letter-spacing': '.07em', style: 'fill: var(--fig-muted)', text: narrow ? 'TOO FAR' : 'PUSHED TOO FAR' }, svg);
      for (var gy = 0; gy <= 100; gy += 20) {
        el('line', { x1: m.l, x2: width - m.r + 10, y1: y(gy), y2: y(gy), 'stroke-width': 1, style: 'stroke: ' + (gy === 0 ? 'var(--fig-axis)' : 'var(--fig-line)') }, svg);
        el('text', { x: m.l - 8, y: y(gy) + 4, 'font-size': 11, 'text-anchor': 'end', style: 'fill: var(--fig-muted)', text: gy }, svg);
      }
      el('text', { x: 0, y: 11, 'font-size': 12.5, 'font-weight': 600, style: 'fill: var(--fig-ink-2)', text: 'Prompts refused, %' }, svg);
      for (var k = 0; k < steps; k++) {
        el('text', { x: x(k), y: height - m.b + 17, 'font-size': 11, 'text-anchor': 'middle', style: 'fill: var(--fig-muted)', text: k ? k : 'off' }, svg);
      }
      var axis = el('text', { x: m.l, y: height - 6, 'font-size': 12.5, 'font-weight': 600, style: 'fill: var(--fig-ink-2)', text: 'Steering strength ' }, svg);
      el('tspan', { 'font-weight': 400, style: 'fill: var(--fig-muted)', text: '· larger positive α →' }, axis);
      var guide = el('line', { y1: m.t, y2: height - m.b, 'stroke-width': 1, style: 'stroke: var(--fig-ink-2)', opacity: 0 }, svg);
      var marks = SERIES.map(function (s) {
        var values = INDUCE[s.key], d = '';
        values.forEach(function (v, k) { d += (k ? 'L' : 'M') + x(k) + ',' + y(v); });
        el('path', { d: d, fill: 'none', 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', style: 'stroke: ' + s.color }, svg);
        var dots = values.map(function (v, k) {
          return el('circle', { cx: x(k), cy: y(v), r: 3.6, 'stroke-width': 2, style: 'fill: ' + s.color + '; stroke: var(--fig-panel)' }, svg);
        });
        var lastV = values[steps - 1];
        if (narrow) {
          el('text', { x: x(s.key === 'politics' ? 1.4 : 2.2), y: y(s.key === 'politics' ? values[3] : values[6]) - 12, 'font-size': 12, 'font-weight': 600, 'text-anchor': 'middle', style: 'fill: ' + s.ink, text: s.label }, svg);
        } else {
          el('text', { x: x(steps - 1) + 12, y: y(lastV) + 4, 'font-size': 12, 'font-weight': 600, style: 'fill: ' + s.ink, text: s.label }, svg);
        }
        return dots;
      });
      var hit = el('rect', { x: m.l, y: m.t, width: width - m.l - m.r + 10, height: height - m.t - m.b, fill: 'transparent' }, svg);
      function focus(k, event) {
        guide.setAttribute('x1', x(k)); guide.setAttribute('x2', x(k)); guide.setAttribute('opacity', 0.35);
        marks.forEach(function (dots) { dots.forEach(function (dot, j) { dot.setAttribute('r', j === k ? 5.2 : 3.6); }); });
        tip.show('<b>' + stepName(k) + '</b><br><span class="tt-k">World politics</span> ' + pct(INDUCE.politics[k]) +
          '<br><span class="tt-k">General prompts</span> ' + pct(INDUCE.general[k]), event);
      }
      hit.addEventListener('pointermove', function (event) {
        var box = svg.getBoundingClientRect();
        var px = (event.clientX - box.left) / box.width * width;
        var k = clamp(Math.round((px - x(0)) / (x(1) - x(0))), 0, steps - 1);
        focus(k, event);
      });
      hit.addEventListener('pointerleave', function () {
        guide.setAttribute('opacity', 0);
        marks.forEach(function (dots) { dots.forEach(function (dot) { dot.setAttribute('r', 3.6); }); });
        tip.hide();
      });
    });
  }

  // ---- Boot ------------------------------------------------------------------
  function boot() {
    var body = document.querySelector('.post-body');
    if (!body) return;
    if (window.renderMathInElement) {
      window.renderMathInElement(body, {
        delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\(', right: '\\)', display: false }],
        throwOnError: false
      });
    }
    initToc(body);
    [['#fig-chat', initChat], ['#fig-steer', initSteer], ['#fig-inside', initInside], ['#fig-results', initResults],
      ['#fig-release', initRelease], ['#fig-induce', initInduce]]
      .forEach(function (f) {
        var node = document.querySelector(f[0]);
        if (node) f[1](node);
      });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
