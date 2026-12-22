---
title: Models & Code
layout: default
description: Open models, research software, and projects I have contributed to.
---

<header class="wrap page-head">
  <h1>Models &amp; code</h1>
  <p>Open models, research software, and personal projects, with my contribution to each model.</p>
</header>

<section class="wrap sheet" aria-labelledby="models-title">
  <div class="sheet-label"><h2 id="models-title">Models</h2></div>
  <div class="sheet-main model-grid">{% for project in site.data.projects %}{% include project.html project=project %}{% endfor %}</div>
</section>

<section class="wrap sheet" aria-labelledby="tools-title">
  <div class="sheet-label"><h2 id="tools-title">Projects &amp; tools</h2></div>
  <ul class="sheet-main tools">
    {% for tool in site.data.tools %}<li id="{{ tool.id }}">
      <span class="when">{{ tool.year }}</span>
      <h3 class="entry-title"><a href="{{ tool.url }}">{{ tool.title }}</a></h3>
      <p>{{ tool.text }}</p>
      <a class="tool-link" href="{{ tool.url }}" aria-label="{{ tool.label }}: {{ tool.title }}">{{ tool.label }}</a>
    </li>
    {% endfor %}
  </ul>
</section>
