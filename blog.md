---
title: Blog
layout: default
description: Articles about model compression, efficient training, LLM safety, and open research.
---

<header class="wrap page-head">
  <h1>Blog</h1>
  <p>Articles and technical reports from the projects I contribute to.</p>
</header>
<div class="wrap post-rows">{% for post in site.data.writing %}{% include writing.html post=post %}{% endfor %}</div>
