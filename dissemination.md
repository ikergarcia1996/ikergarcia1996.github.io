---
title: Teaching & Outreach
button_title: Teaching & Outreach
layout: default
filename: dissemination
page_class: outreach-page
---

<header class="wrap page-head">
  <h1>Teaching &amp; outreach</h1>
  <p>Workshops, teaching, talks, and science communication.</p>
</header>

<div class="wrap entries">
  {% for item in site.data.outreach %}<article class="entry" id="{{ item.id }}">
    <p class="when">{{ item.dates | escape }}</p>
    <div class="entry-body">
      <img class="logo" src="{{ item.logo | relative_url }}" alt="{{ item.logo_alt }}" width="60" height="60" loading="lazy">
      <div>
        <h2 class="entry-title">{{ item.title }}</h2>
        <p class="org">{{ item.kind }}</p>
        <p class="entry-text">{{ item.text }}</p>
        <p class="links"><a href="{{ item.url }}">{{ item.label }}</a></p>
      </div>
    </div>
  </article>
  {% endfor %}
</div>
