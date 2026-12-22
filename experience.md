---
title: Career
button_title: Career
layout: default
filename: experience
page_class: career-page
---

<header class="wrap page-head">
  <h1>Career &amp; education</h1>
  <p>Research, engineering, and teaching across foundation models and multilingual NLP.</p>
  <a class="button" href="{{ '/assets/Iker-Garcia-Ferrero-CV.pdf' | relative_url }}">Download CV <span>PDF</span></a>
</header>

<section class="wrap entries" aria-labelledby="experience-title">
  <h2 id="experience-title">Experience</h2>
  {% for item in site.data.career.experience %}{% include career-entry.html item=item %}{% endfor %}
</section>

<section class="wrap entries" aria-labelledby="education-title">
  <h2 id="education-title">Education</h2>
  {% for item in site.data.career.education %}{% include career-entry.html item=item %}{% endfor %}
</section>

<section class="wrap entries" aria-labelledby="awards-title">
  <h2 id="awards-title">Grants and awards</h2>
  {% for item in site.data.career.awards %}{% include career-entry.html item=item %}{% endfor %}
</section>
