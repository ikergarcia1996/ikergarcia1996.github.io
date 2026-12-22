(function () {
  'use strict';
  var root = document.documentElement;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // "García" and "garcia" match the same entries.
  var normalize = function (value) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  var termsOf = function (value) { return normalize(value.trim()).split(/\s+/).filter(Boolean); };

  /* ---- Theme ---------------------------------------------------------------- */
  var toggle = document.querySelector('.theme-toggle');
  var media = window.matchMedia('(prefers-color-scheme: dark)');
  function syncThemeButton() {
    if (!toggle) return;
    var label = root.getAttribute('data-theme') === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('title', label);
  }
  syncThemeButton();
  if (toggle) toggle.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
    syncThemeButton();
  });
  // The visitor's own choice or, without one, the setting of the device.
  function syncTheme() {
    var choice = null;
    try { choice = localStorage.getItem('theme'); } catch (e) {}
    if (choice !== 'light' && choice !== 'dark') choice = media.matches ? 'dark' : 'light';
    root.setAttribute('data-theme', choice);
    syncThemeButton();
  }
  media.addEventListener('change', syncTheme);
  // The Back button can bring a page back as it was left, before the theme was switched on another one.
  window.addEventListener('pageshow', function (event) { if (event.persisted) syncTheme(); });

  /* ---- Home: the header shows the name once the large one has scrolled away -- */
  var name = document.getElementById('name');
  if (name) {
    new IntersectionObserver(function (entries) {
      document.querySelector('.brand').classList.toggle('is-shown', !entries[0].isIntersecting);
    }, { rootMargin: '-64px 0px 0px 0px' }).observe(name);
  }

  /* ---- Home: a bio that compresses by dropping tokens ------------------------ */
  var bio = document.querySelector('[data-bio]');
  if (bio) {
    var range = document.getElementById('bio-range');
    var count = document.getElementById('bio-count');
    var walker = document.createTreeWalker(bio, NodeFilter.SHOW_TEXT);
    var texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    texts.forEach(function (node) {
      var parts = document.createDocumentFragment();
      node.nodeValue.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { parts.appendChild(document.createTextNode(' ')); return; }
        var word = document.createElement('span');
        word.className = 'w';
        word.textContent = part;
        parts.appendChild(word);
      });
      node.replaceWith(parts);
    });
    var words = Array.from(bio.querySelectorAll('.w'));
    var isWord = function (word) { return /[\p{L}\p{N}]/u.test(word.textContent) && !word.closest('[data-from]'); };
    var total = words.filter(isWord).length;
    var hero = bio.closest('.hero');
    var ghosts = null;

    var measure = function () {
      return words.map(function (word) {
        var box = word.getBoundingClientRect();
        return box.width ? box : null;
      });
    };
    var report = function () {
      var shown = words.filter(function (word) { return isWord(word) && word.offsetWidth; }).length;
      count.textContent = shown === total ? total + ' words, in full' : shown + ' of ' + total + ' words';
      range.setAttribute('aria-valuetext', count.textContent);
    };
    var setLevel = function (level) {
      if (bio.dataset.level === level) return;
      var animate = !reducedMotion.matches && bio.animate;
      var before = animate ? measure() : [];
      var oldSize = parseFloat(getComputedStyle(bio).fontSize);
      var oldHeight = hero.getBoundingClientRect().height;
      if (ghosts) ghosts.remove();
      bio.classList.remove('is-moving');
      bio.dataset.level = level;
      report();
      if (!animate) return;

      var after = measure();
      var scale = oldSize / parseFloat(getComputedStyle(bio).fontSize);
      var host = bio.parentElement;
      var origin = host.getBoundingClientRect();
      ghosts = document.createElement('div');
      ghosts.className = 'bio-ghosts';
      ghosts.setAttribute('aria-hidden', 'true');
      var moves = [hero.animate([{ height: oldHeight + 'px' }, { height: hero.getBoundingClientRect().height + 'px' }], { duration: 460, easing: 'cubic-bezier(.3,.7,.2,1)' })];
      bio.classList.add('is-moving');
      words.forEach(function (word, i) {
        var from = before[i], to = after[i];
        if (from && to) {
          moves.push(word.animate([
            { transform: 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px) scale(' + scale + ')' },
            { transform: 'none' }
          ], { duration: 460, easing: 'cubic-bezier(.3,.7,.2,1)' }));
        } else if (to) {
          moves.push(word.animate([{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }], { duration: 560 }));
        } else if (from) {
          var ghost = document.createElement('span');
          ghost.textContent = word.textContent;
          ghost.style.cssText = 'left:' + (from.left - origin.left) + 'px;top:' + (from.top - origin.top) + 'px;font-size:' + oldSize + 'px;line-height:' + from.height + 'px';
          ghosts.appendChild(ghost);
          moves.push(ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }));
        }
      });
      host.appendChild(ghosts);
      var layer = ghosts;
      Promise.all(moves.map(function (move) { return move.finished.catch(function () {}); })).then(function () {
        layer.remove();
        if (ghosts === layer) bio.classList.remove('is-moving');
      });
    };
    // The handle follows the pointer freely and settles on a stop when it is let go; the text
    // only knows the five levels. The keys move one level at a time.
    var slider = range.parentElement;
    var opening = false;
    var follow = function () {
      slider.style.setProperty('--at', range.value / range.max);
      setLevel(String(Math.round(range.value)));
    };
    var drag = function () { slider.classList.add('is-dragged'); };
    var settle = function () {
      opening = false;
      slider.classList.remove('is-dragged');
      range.removeEventListener('pointermove', drag);
      range.value = Math.round(range.value);
      range.step = 1;
      follow();
    };
    range.addEventListener('pointerdown', function () {
      opening = false;
      range.step = 'any';
      range.addEventListener('pointermove', drag);
      window.addEventListener('pointerup', settle, { once: true });
      window.addEventListener('pointercancel', settle, { once: true });
    });
    range.addEventListener('keydown', settle);
    range.addEventListener('input', follow);

    // On opening, the full bio shows for a second and then the slider moves itself to the middle,
    // unless someone takes it. The clock only runs while the slider is on screen, so that the page
    // never moves under a reader who has already scrolled past.
    var middle = range.max / 2;
    range.value = 0;
    report();
    window.addEventListener('load', report); // Safari can run this script before the styles that hide words arrive
    if (reducedMotion.matches) {
      range.value = middle;
      follow();
    } else {
      opening = true;
      range.step = 'any';
      var onScreen, elapsed = 0, last = 0;
      var move = function (now) {
        if (!opening || !onScreen) { last = 0; return; }
        if (last) elapsed += Math.min(now - last, 100); // a hidden tab stops the clock too
        last = now;
        var t = Math.min(Math.max((elapsed - 1000) / 1600, 0), 1);
        range.value = middle * t * t * (3 - 2 * t);
        if (t === 1) { settle(); return; }
        follow();
        requestAnimationFrame(move);
      };
      document.fonts.ready.then(function () {
        new IntersectionObserver(function (entries, observer) {
          onScreen = entries[0].isIntersecting;
          if (!opening) observer.disconnect();
          else if (onScreen) requestAnimationFrame(move);
        }, { threshold: 1 }).observe(slider);
      });
    }
  }

  /* ---- Publications: filter by text, first author, or available artifacts ----- */
  // Every paper is in the HTML; the filter only hides what does not match.
  var filterInput = document.getElementById('publication-search');
  if (filterInput) {
    var papers = Array.from(document.querySelectorAll('[data-publication]'));
    var years = Array.from(document.querySelectorAll('[data-publication-year]'));
    var chips = Array.from(document.querySelectorAll('.chips button'));
    var haystack = papers.map(function (paper) { return normalize(paper.textContent); });
    var active = '';
    chips.forEach(function (chip) {
      var key = chip.dataset.filter;
      chip.append(' ' + papers.filter(function (paper) { return !key || key in paper.dataset; }).length);
      chip.addEventListener('click', function () {
        active = key;
        chips.forEach(function (other) { other.setAttribute('aria-pressed', String(other === chip)); });
        applyFilter();
      });
    });
    var applyFilter = function () {
      var terms = termsOf(filterInput.value);
      var visible = 0;
      papers.forEach(function (paper, i) {
        paper.hidden = !(!active || active in paper.dataset) || !terms.every(function (term) { return haystack[i].includes(term); });
        if (!paper.hidden) visible++;
      });
      years.forEach(function (year) {
        year.hidden = !year.querySelector('[data-publication]:not([hidden])');
        var bar = document.querySelector('.year-chart a[href="#' + year.id + '"]');
        if (bar) bar.classList.toggle('is-empty', year.hidden);
      });
      document.getElementById('search-status').textContent = visible === papers.length ? '' : visible + ' of ' + papers.length + ' publications';
      document.getElementById('no-publications').hidden = visible > 0;
    };
    filterInput.addEventListener('input', applyFilter);
    document.querySelector('.paper-filter').hidden = false;
    applyFilter();
  }

  /* ---- Site search ------------------------------------------------------------ */
  var dialog = document.querySelector('.search');
  if (dialog && dialog.showModal) {
    var input = document.getElementById('site-search');
    var results = dialog.querySelector('.search-results');
    var status = dialog.querySelector('.search-status');
    var index = null;

    var load = function () {
      if (index) return index;
      index = fetch(dialog.dataset.index).then(function (response) {
        if (!response.ok) throw new Error(response.status);
        return response.json();
      }).then(function (items) {
        items.forEach(function (item) {
          item.title = normalize(item.t);
          item.all = normalize([item.t, item.k, item.m, item.x].join(' '));
        });
        return items;
      });
      index.catch(function () { index = null; });
      return index;
    };
    var show = function (items) {
      results.textContent = '';
      var group = null;
      items.forEach(function (item) {
        if (item.k !== group) {
          group = item.k;
          var heading = document.createElement('h2');
          heading.textContent = group;
          results.appendChild(heading);
        }
        var link = document.createElement('a');
        link.href = item.u;
        var title = document.createElement('b');
        title.textContent = item.t;
        link.appendChild(title);
        if (item.m) {
          var detail = document.createElement('small');
          detail.textContent = item.m;
          link.appendChild(detail);
        }
        results.appendChild(link);
      });
      results.scrollTop = 0;
    };
    var search = function () {
      var query = input.value;
      var terms = termsOf(query);
      load().then(function (items) {
        if (input.value !== query) return;
        if (!terms.length) {
          status.textContent = '';
          show(items.filter(function (item) { return item.k === 'Pages'; }));
          return;
        }
        var hits = items.filter(function (item) { return terms.every(function (term) { return item.all.includes(term); }); });
        var score = function (item) { return terms.every(function (term) { return item.title.includes(term); }) ? 0 : 1; };
        // Groups keep the order of the index, unless a later one has a title match and an earlier one does not.
        var best = {};
        hits.forEach(function (item) { best[item.k] = Math.min(best[item.k] === undefined ? 1 : best[item.k], score(item)); });
        var order = Object.keys(best);
        hits = hits.map(function (item, i) { return { item: item, rank: [best[item.k], order.indexOf(item.k), score(item), i] }; })
          .sort(function (a, b) { for (var n = 0; n < 4; n++) if (a.rank[n] !== b.rank[n]) return a.rank[n] - b.rank[n]; return 0; })
          .map(function (hit) { return hit.item; });
        status.textContent = hits.length ? hits.length + (hits.length === 1 ? ' result' : ' results') : 'Nothing found for “' + query.trim() + '”. Try a model, a venue, or a co-author.';
        show(hits);
      }).catch(function () {
        status.textContent = 'Search could not load. Check your connection and try again.';
      });
    };
    var open = function () {
      if (dialog.open) return;
      dialog.showModal();
      input.select();
      search();
    };

    document.querySelector('.search-open').addEventListener('click', open);
    document.addEventListener('keydown', function (event) {
      var typing = event.target.closest && event.target.closest('input, textarea, select, [contenteditable]');
      if ((event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) ||
          (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey))) {
        event.preventDefault();
        open();
      }
    });
    input.addEventListener('input', search);
    dialog.addEventListener('click', function (event) {
      // A click on the backdrop, or on a link that stays on this page, closes the dialog.
      if (event.target === dialog || event.target.closest('.search-results a')) dialog.close();
    });
    dialog.addEventListener('keydown', function (event) {
      var links = Array.from(results.querySelectorAll('a'));
      var at = links.indexOf(document.activeElement);
      if (event.key === 'Enter' && document.activeElement === input) {
        event.preventDefault();
        if (links.length && input.value.trim()) links[0].click();
      } else if (event.key === 'ArrowDown' && links.length) {
        event.preventDefault();
        links[Math.min(at + 1, links.length - 1)].focus();
      } else if (event.key === 'ArrowUp' && at > -1) {
        event.preventDefault();
        (at ? links[at - 1] : input).focus();
      }
    });
  }
})();
