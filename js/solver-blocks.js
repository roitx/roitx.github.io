/* Roitx AI Tutor (solver.html) — interactive cards ka bridge
   js/ask-widgets.js / js/ask-diagrams.js / js/ask-letters.js (ask-chat wale hi files) ko solver ke saath jodta hai:
   1) spec(lang)  : AI ko batata hai kaun sa [[BLOCK]] kab dena hai (quiz, flashcards, plan, event, mind map, flowchart, diagram, tool, app)
   2) chips(meta) : har jawab ke neeche "agla kadam" buttons (Quiz / Flashcards / Mind map / Study plan / Diagram ...)
   3) todayISO()  : EVENT card ke liye aaj ki date
   Public: window.SolverBlocks = { spec, chips, todayISO, topic } */
(function () {
  'use strict';
  if (window.SolverBlocks) return;

  function pad(n) { return String(n).padStart(2, '0'); }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function weekday() { try { return new Date().toLocaleDateString('en-IN', { weekday: 'long' }); } catch (e) { return ''; } }

  // Sawal ko chhote "topic" me badlo (chips ke prompt ke liye)
  function topic(q) {
    var s = String(q || '').replace(/\s+/g, ' ').replace(/[\"“”]/g, '').trim();
    if (!s || s === '[photo question]') return '';
    var c = s.replace(/\b(samjhao|samjha\s*do|samjhaiye|batao|bata\s*do|explain|kya\s*hai|kaise|banao|bana\s*do|dikhao|dikha\s*do|please|plz|zara|jara)\b/gi, ' ').replace(/\s+(ki|ka|ke)\s*$/i, '').replace(/\s+/g, ' ').trim();
    if (c.length >= 3) s = c;
    return s.length > 90 ? s.slice(0, 90).replace(/\s+\S*$/, '') + '…' : s;
  }

  var DIAG_IDS = 'animal_cell, plant_cell, neuron, dna, heart, flower, engine, eye (human eye), nephron, leaf (leaf cross-section / stomata), mitochondria, lens (convex lens ray diagram), lungs (respiratory system), digestive (digestive system), ear (human ear), atom (Bohr model), circuit (simple electric circuit), prism (dispersion / VIBGYOR), solar_system, water_cycle';

  // ---- AI ke liye block spec (sirf tab jodte hain jab student ne card maanga ho: token bachte hain) ----
  function spec(lang) {
    var langLine = lang === 'en' ? 'English' : lang === 'hi' ? 'Hindi (Devanagari)' : 'Hinglish (Roman Hindi + English)';
    return [
      '### INTERACTIVE CARDS (use ONLY because the student asked for something interactive)',
      'Instead of a long text answer, give ONE block from the list below. Outside the block write at most 2-3 short lines in ' + langLine + ' (what the card shows and how to use it). Inside a block: valid JSON only, no code fences, no comments, no trailing commas. All text inside the JSON must also be in ' + langLine + '. Math inside JSON strings must be written as \\\\( ... \\\\).',
      '1) QUIZ ("answer" = 0-based index of the correct option; "timer" = seconds per question, 0 = off; default 5 questions, max 10; 4 options (2 for True/False); put the correct option at different positions; "explain" = one short line; "hint" = a nudge, never the answer; difficulty must match the student\'s class):',
      '[[QUIZ]]{"title":"Newton\'s Laws","timer":0,"questions":[{"q":"SI unit of force?","options":["Joule","Newton","Watt","Pascal"],"answer":1,"explain":"F = ma, so unit is kg·m/s² = Newton.","hint":"Named after a scientist."}]}[[/QUIZ]]',
      '2) FLASH (memorise; default 8 cards, max 20):',
      '[[FLASH]]{"title":"Trigonometric ratios","cards":[{"front":"sin θ","back":"Perpendicular / Hypotenuse"}]}[[/FLASH]]',
      '3) TOOL (live calculator for ONE formula; inputs update outputs; no code). In formulas use the input "id"s, + - * / ^ ( ), pi, e, sqrt sin cos tan sind cosd tand log ln exp abs pow min max. Dropdown: "options":[{"label":"km","value":1000}]. Slider: "type":"range","min":0,"max":100.',
      '[[TOOL]]{"title":"Force = m × a","inputs":[{"id":"m","label":"Mass (kg)","default":2},{"id":"a","label":"Acceleration (m/s²)","default":9.8}],"outputs":[{"label":"Force","formula":"m*a","unit":"N","decimals":2}],"note":"F = ma"}[[/TOOL]]',
      '4) PLAN (study plan / revision plan / checklist; max 30 items; "sub" = optional time or detail; the card can open the plan in the Study Timer and add it to the calendar):',
      '[[PLAN]]{"title":"Optics revision","items":[{"t":"Learn the laws of reflection","sub":"20 min"},{"t":"Solve 10 numericals","sub":"40 min"}]}[[/PLAN]]',
      '5) EVENT (exam / deadline / reminder; added to the calendar only when the student presses Confirm, so never say it is already added). Today is ' + todayISO() + ' (' + weekday() + '); convert "kal", "parso", "next Monday" to YYYY-MM-DD from this. "time" = 24h HH:MM or "". "cat" one of: personal, study, exam, work, birthday, health. "repeat": none, weekly, monthly, yearly. "remind" (only when time is set): "", "0", "10", "30", "60", "1440" (minutes before). One event per message.',
      '[[EVENT]]{"title":"Physics Unit Test","date":"' + todayISO() + '","time":"16:00","cat":"exam","repeat":"none","remind":"1440","notes":"Revise chapters 1-3"}[[/EVENT]]',
      '6) MAP (mind map; 4-7 branches, each with 2-5 children, every label max 4 words):',
      '[[MAP]]{"title":"Photosynthesis","center":"Photosynthesis","branches":[{"label":"Inputs","children":["CO2","Water","Sunlight"]},{"label":"Place","children":["Chloroplast","Leaf"]},{"label":"Outputs","children":["Glucose","Oxygen"]}]}[[/MAP]]',
      '7) FLOW (flowchart / process / cycle; 4-10 steps; "t" short title, "sub" one line; "cycle":true for cycles like water / nitrogen / Krebs):',
      '[[FLOW]]{"title":"Blood circulation","cycle":true,"steps":[{"t":"Right atrium","sub":"Receives deoxygenated blood"},{"t":"Right ventricle","sub":"Pumps it to the lungs"}]}[[/FLOW]]',
      '8) DIAG (ready-made labelled diagram: the student taps any part to see its name and function; has Tour and Test mode). ONLY these ids: ' + DIAG_IDS + '. Optional "mode":"test" when the student wants a parts test; optional "focus":<part number> when the question is about one part.',
      '[[DIAG]]{"id":"animal_cell"}[[/DIAG]]',
      '   - If the topic is NOT in that list (food chain, skeleton, soil, ecosystem ...) give a MAP or FLOW for it and say in one line that the real picture diagram is in the textbook / notes. Never draw ASCII art or your own SVG.',
      '   - For MAP / FLOW / DIAG write 2-3 lines of intro BEFORE the block (what it shows + how to read it, e.g. "tap any number"), then 2-4 short exam-focused bullets AFTER it. Keep the text short.',
      '9) APP (a complete mini interface: game, simulator, timer, chart, puzzle): [[APP]]<h3>Title</h3> ...HTML + <style> + <script>...[[/APP]]. One self-contained fragment, inline CSS + vanilla JS only. No external files / CDN / fetch / image URLs (blocked). Use CSS, <canvas> or inline SVG. Dark theme (bg #0b1220, text #e6eef6, accent #06b6d4), mobile-friendly, big tap targets, under 120 lines. No localStorage.',
      'Which block: formula calculation -> TOOL; questions / test -> QUIZ; memorise -> FLASH; plan / checklist / to-do -> PLAN; exam / deadline / reminder -> EVENT; mind map -> MAP; process / flowchart / cycle -> FLOW; a diagram of a listed body part / device -> DIAG; anything else interactive -> APP. Exactly ONE block per answer unless the student clearly asked for more. Do not use a block when the student only wants an explanation.'
    ].join('\n');
  }

  // ---- Har jawab ke neeche "agla kadam" chips ----
  function chips(meta, extra) {
    extra = extra || {};
    var q = meta && meta.q, tp = extra.topic || topic(q);
    var list = [];
    if (tp) {
      list.push({ ic: 'quiz',  label: 'Quiz',        prompt: '"' + tp + '" topic par 5 sawal ka quiz bana do' });
      list.push({ ic: 'cards', label: 'Flashcards',  prompt: '"' + tp + '" ke important points ke flashcards bana do' });
      list.push({ ic: 'mind',  label: 'Mind map',    prompt: '"' + tp + '" ka mind map bana do' });
      list.push({ ic: 'plan',  label: 'Study plan',  prompt: '"' + tp + '" ko samajhne aur revise karne ka study plan bana do' });
      var AW = window.AskWidgets, dg = null;
      try { dg = AW && AW.localDiagram ? AW.localDiagram('diagram dikhao ' + q) : null; } catch (e) {}
      if (dg && !extra.noDiag) list.unshift({ ic: 'bio', label: 'Diagram', prompt: 'diagram dikhao ' + q, local: true });
      if (extra.math && /^(Physics|Chemistry|Mathematics)$/i.test(String(meta.subject || ''))) {
        list.push({ ic: 'calc', label: 'Calculator', prompt: '"' + tp + '" ke formula ka live calculator bana do' });
      }
    }
    list.push({ ic: 'bulb', label: 'Aur simple', prompt: 'isko aur simple bhasha me, ek chhote example ke saath samjhao, sirf text me' });
    return list;
  }

  window.SolverBlocks = { spec: spec, chips: chips, todayISO: todayISO, topic: topic };
})();
