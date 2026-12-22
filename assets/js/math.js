// Sets the formulas of a post with KaTeX: $$…$$ on a line of their own, \(…\) inside the text.
(function () {
  'use strict';
  if (!window.renderMathInElement) return;
  window.renderMathInElement(document.querySelector('.post-body'), {
    delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\(', right: '\\)', display: false }],
    throwOnError: false
  });
})();
