---
title: Publications
layout: default
description: Research papers on efficient foundation models, controllable model behaviour, and cross-lingual NLP.
---

{% assign years = site.data.publications | group_by: 'year' | sort: 'name' %}
<header class="wrap page-head has-chart">
  <div>
    <h1>Publications</h1>
    <p>Research on efficient foundation models, controllable model behaviour, and cross-lingual NLP.</p>
    <a class="more" href="https://scholar.google.com/citations?user=yoOzj1MAAAAJ">Google Scholar</a>
  </div>
  <nav class="year-chart" aria-label="Publications by year">{% for year in years %}<a href="#year-{{ year.name }}" style="--n: {{ year.items.size }}" aria-label="{{ year.name }}: {{ year.items.size }} publication{% if year.items.size > 1 %}s{% endif %}"><b>{{ year.items.size }}</b><i></i><span>{{ year.name }}</span></a>{% endfor %}</nav>
</header>

<div class="wrap paper-filter" hidden>
  <div class="search-field">
    <label class="visually-hidden" for="publication-search">Find a publication</label>
    <input id="publication-search" type="search" placeholder="Filter by title, author, venue, or year…" autocomplete="off" aria-describedby="search-status">
  </div>
  <div class="chips" role="group" aria-label="Show">
    <button type="button" data-filter="" aria-pressed="true">All</button>
    <button type="button" data-filter="firstAuthor" aria-pressed="false">First author</button>
    <button type="button" data-filter="artifacts" aria-pressed="false">With code, model, or data</button>
  </div>
  <p id="search-status" role="status" aria-live="polite"></p>
</div>

{% assign newest = years | reverse %}
{% for year in newest %}
<section id="year-{{ year.name }}" class="wrap sheet paper-year" data-publication-year aria-labelledby="heading-{{ year.name }}">
  <div class="sheet-label"><h2 id="heading-{{ year.name }}">{{ year.name }}</h2></div>
  <div class="sheet-main papers">{% for publication in year.items %}{% include publication.html publication=publication %}{% endfor %}</div>
</section>
{% endfor %}
<p id="no-publications" class="wrap" hidden>No publications match. Try another term, or choose All.</p>
