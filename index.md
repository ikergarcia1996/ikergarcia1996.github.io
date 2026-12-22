---
layout: default
title: Iker García-Ferrero
permalink: /
home: true
---

<section id="about" class="hero" aria-labelledby="name">
  <picture class="hero-photo">
    <source type="image/webp" srcset="{{ '/images/portrait-800.webp' | relative_url }} 800w, {{ '/images/portrait-1400.webp' | relative_url }} 1400w, {{ '/images/portrait-2000.webp' | relative_url }} 2000w" sizes="(min-width: 54em) 50vw, 100vw">
    <img src="{{ '/images/portrait-1400.jpg' | relative_url }}" alt="Iker García-Ferrero giving a talk" width="1400" height="1400" fetchpriority="high">
  </picture>
  <div class="wrap hero-text">
    <h1 id="name">Iker García-Ferrero</h1>
    <p class="hero-role">Senior LLM Researcher at <a href="https://multiversecomputing.com">Multiverse Computing</a><br>Donostia–San Sebastián · Spain</p>

    {% comment %}
      The bio compresses by dropping tokens, never by rewriting. data-k is the highest level
      (0 full … 4 one line) at which a span is kept; data-from="1" is punctuation that is
      only needed once the words after it are gone. The page opens at 0 and main.js moves the
      slider to 2. Without JavaScript the full text shows.
    {% endcomment %}
    <div class="bio-control">
      <label for="bio-range">Compress this bio</label>
      <span class="bio-slider"><input id="bio-range" type="range" min="0" max="4" step="1" value="0"><i></i></span>
      <output id="bio-count" for="bio-range" aria-live="off"></output>
    </div>
    <div class="bio" data-bio data-level="0">
      <p><span data-k="4">I train, compress, and optimize</span> <span data-k="3">large-scale</span> <span data-k="4">foundation models for</span> <span data-k="3">both</span> <span data-k="4">language and vision.</span></p>
      <p data-k="1">PhD in Natural Language Processing from the <a href="https://www.ehu.eus/en/en-home">University of the Basque Country<span data-k="0"> UPV/EHU</span></a><span data-from="1">.</span><span data-k="0">, developed at the <a href="https://www.ixa.eus/?language=en">IXA Group</a> and the <a href="https://www.hitz.eus/">HiTZ Basque Center for Language Technologies</a>.</span></p>
      <p data-k="3"><span data-k="0">My work spans large-scale training, efficient inference, and model compression.</span> <span data-k="2">At HiTZ I trained <a href="https://arxiv.org/abs/2506.07597">Latxa</a> <span data-k="1">on the <a href="https://leonardo-supercomputer.cineca.eu/hpc-system/">Leonardo Supercomputer</a></span> using up to 512 GPUs<span data-from="1">.</span><span data-k="0"> across 128 nodes.</span></span> <span data-k="2">At <a href="https://www.krea.ai">Krea</a> I optimized fine-tuning pipelines for image and video diffusion models<span data-from="1">.</span><span data-k="0"> with distributed techniques such as FSDP2.</span></span> <span data-k="2">At Multiverse Computing I have been training a proprietary model from scratch for European languages and adapting other models to the EU market<span data-k="1"> and its languages</span>.</span> <span data-k="3">Today, I work on physical AI models.</span></p>
      <p data-k="1"><a href="https://www.goexponential.org/directory/fellows/iker-garcia-ferrero">Exponential Fellow 2025</a>. In my free time I build <a href="https://veridika.ai">veridika.ai</a><span data-from="1">.</span><span data-k="0">, an AI agent framework for real-time fact-checking.</span></p>
    </div>
  </div>
</section>

<div class="wrap quick">
  <a class="button" href="{{ '/assets/Iker-Garcia-Ferrero-CV.pdf' | relative_url }}">Download CV <span>PDF</span></a>
  <a href="mailto:igarciaf896@gmail.com">igarciaf896@gmail.com</a>
  <div class="quick-profiles">
    {% for profile in site.data.profiles %}<a href="{{ profile.url | escape }}">{{ profile.label }}</a>
    {% endfor %}
  </div>
</div>

<section id="blog" class="wrap sheet" aria-labelledby="blog-title">
  <div class="sheet-label">
    <h2 id="blog-title">Blog</h2>
    <a class="more" href="{{ '/blog.html' | relative_url }}">All {{ site.data.writing.size }} posts</a>
  </div>
  <div class="sheet-main">
    {% include writing.html post=site.data.writing.first variant='lead' %}
    <div class="post-tiles">{% for post in site.data.writing offset:1 limit:3 %}{% include writing.html post=post variant='tile' %}{% endfor %}</div>
  </div>
</section>

<section id="featured-models" class="wrap sheet" aria-labelledby="models-title">
  <div class="sheet-label">
    <h2 id="models-title">Models</h2>
    <a class="more" href="{{ '/software.html' | relative_url }}">All models &amp; code</a>
  </div>
  <div class="sheet-main model-grid is-compact">
    {% for project in site.data.projects %}{% include project.html project=project compact=true %}{% endfor %}
  </div>
</section>

{% assign picks = site.data.publications | where: 'selected', true %}
<section id="selected-publications" class="wrap sheet" aria-labelledby="papers-title">
  <div class="sheet-label">
    <h2 id="papers-title">Publications</h2>
    <a class="more" href="{{ '/publications.html' | relative_url }}">All {{ site.data.publications.size }} publications</a>
  </div>
  <div class="sheet-main papers">
    {% for publication in picks %}{% include publication.html publication=publication brief=true %}{% endfor %}
  </div>
</section>

<section id="background" class="wrap sheet" aria-labelledby="background-title">
  <div class="sheet-label">
    <h2 id="background-title">Background</h2>
    <a class="more" href="{{ '/experience.html' | relative_url }}">Full career &amp; education</a>
  </div>
  <div class="sheet-main background">
    <ol class="timeline">
      <li><p class="when"><span class="now" aria-hidden="true"></span>2025–present</p><div><h3 class="entry-title">Multiverse Computing</h3><p>Senior LLM Researcher, now working on physical AI models. Training a proprietary LLM from scratch for European languages and adapting other models to the EU market. Model compression, synthetic training data, and efficient distillation.</p></div></li>
      <li><p class="when">2025</p><div><h3 class="entry-title">Krea</h3><p>Machine Learning Researcher. Image and video generation, distributed fine-tuning, and artistic image retrieval.</p></div></li>
      <li><p class="when">2020–2025</p><div><h3 class="entry-title">HiTZ · University of the Basque Country</h3><p>PhD in NLP, advised by German Rigau and Rodrigo Agerri. Cross-lingual learning and language models.</p></div></li>
    </ol>
    <div class="beyond">
      <h3 class="entry-title">Beyond the lab</h3>
      <p>I was a visiting PhD student with Dan Roth at the University of Pennsylvania and an Applied Scientist Intern at Amazon.</p>
      <p><a href="https://www.goexponential.org/directory/fellows/iker-garcia-ferrero">Exponential Fellow 2025</a>. I also build <a href="https://veridika.ai">Veridika.ai</a>, an agent framework for real-time fact-checking.</p>
      <p>I co-organized the first <a href="https://conda-workshop.github.io/">CONDA workshop at ACL 2024</a> and taught introductory language technology courses.</p>
      <a class="more" href="{{ '/dissemination.html' | relative_url }}">Teaching &amp; outreach</a>
    </div>
  </div>
</section>
