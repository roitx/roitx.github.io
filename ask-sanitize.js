/* Roitx AI — HTML sanitizer (ask-chat.html)
   AI ke jawab / history se aane wala HTML yahan saaf hota hai: sirf safe tags + attributes bachte hain.
   <script>, <img onerror>, javascript: links, inline event handlers sab hat jaate hain.
   Public: AskSanitize.html(htmlString) -> safe htmlString   |   AskSanitize.text(s) -> escaped text */
(function () {
  'use strict';
  if (window.AskSanitize) return;

  var SAFE_TAGS = new Set(['A', 'B', 'I', 'EM', 'STRONG', 'U', 'S', 'BR', 'HR', 'P', 'DIV', 'SPAN', 'UL', 'OL', 'LI', 'CODE', 'PRE', 'SUB', 'SUP', 'BLOCKQUOTE', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'H1', 'H2', 'H3', 'H4', 'SMALL', 'MARK']);
  var DROP_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'SVG', 'MATH', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'IMG', 'VIDEO', 'AUDIO', 'SOURCE', 'BASE', 'NOSCRIPT', 'TEMPLATE']);
  var PLAIN_ATTRS = /^(class|title|target|rel|colspan|rowspan|data-.+)$/;

  function isSafeHref(h) {
    var v = String(h || '').replace(/[\u0000- ]+/g, '');
    if (!v) return false;
    if (/^(?:https?:|mailto:)/i.test(v)) return true;
    return !/^[a-z][a-z0-9+.\-]*:/i.test(v);   // relative path / #anchor
  }

  function cleanNode(node) {
    Array.prototype.slice.call(node.childNodes).forEach(function (ch) {
      if (ch.nodeType === 3) return;                       // text
      if (ch.nodeType !== 1) { ch.remove(); return; }      // comment etc.
      var tag = ch.tagName;
      if (DROP_TAGS.has(tag)) { ch.remove(); return; }
      if (!SAFE_TAGS.has(tag)) {                           // anjaan tag: tag hatao, andar ka text rakho
        cleanNode(ch);
        while (ch.firstChild) node.insertBefore(ch.firstChild, ch);
        ch.remove();
        return;
      }
      Array.prototype.slice.call(ch.attributes).forEach(function (a) {
        var n = a.name.toLowerCase(), v = a.value;
        if (n === 'href' && tag === 'A') { if (!isSafeHref(v)) ch.removeAttribute(a.name); }
        else if (n === 'style') { if (/url\s*\(|expression|javascript:|@import|position\s*:\s*fixed/i.test(v)) ch.removeAttribute(a.name); }
        else if (!PLAIN_ATTRS.test(n)) ch.removeAttribute(a.name);
      });
      if (tag === 'A' && ch.getAttribute('target') === '_blank') ch.setAttribute('rel', 'noopener noreferrer');
      cleanNode(ch);
    });
  }

  function html(input) {
    var doc = new DOMParser().parseFromString('<div id="r">' + String(input == null ? '' : input) + '</div>', 'text/html');
    var root = doc.getElementById('r');
    if (!root) return '';
    cleanNode(root);
    return root.innerHTML;
  }

  function text(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  window.AskSanitize = { html: html, text: text };
})();
