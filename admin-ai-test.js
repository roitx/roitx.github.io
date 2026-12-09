// --- CENTRAL EDGE FUNCTION & SUPABASE AUTH CONFIG ---
window.SUPABASE_FUNCTION_URL = window.SUPABASE_FUNCTION_URL || "https://ktastwehnnqicriknewr.supabase.co/functions/v1/smart-task";
window.SUPABASE_ANON_KEY = window.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt0YXN0d2Vobm5xaWNyaWtuZXdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNTk5NTEsImV4cCI6MjA4MDgzNTk1MX0.5_UvwaG0X8k_Emj-cMC0KjEqlvU6hgAt5IsHJdgARvk";

let generatedQuizData = null;

// --- GLOBAL EVENT LISTENERS: DISABLE DBLCLICK & LONG-PRESS (EXCEPT TEXTAREA/INPUT) ---
document.addEventListener('dblclick', function (e) {
  if (e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'INPUT') {
    e.preventDefault();
  }
}, { passive: false });

document.addEventListener('contextmenu', function (e) {
  if (e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'INPUT') {
    e.preventDefault();
  }
}, { passive: false });

// Subject Mapping Configuration
const subjectData = {
  class9_10: [
    "Physics", 
    "Chemistry", 
    "Biology", 
    "History", 
    "Political Science (Civics)", 
    "Geography", 
    "Economics", 
    "Mathematics", 
    "Sanskrit", 
    "Hindi", 
    "English"
  ],
  class11_12: {
    science_math: ["Mathematics", "Physics", "Chemistry", "English", "Hindi"],
    science_bio: ["Biology", "Physics", "Chemistry", "English", "Hindi"],
    arts: ["History", "Political Science", "Geography", "Economics", "Hindi", "English"],
    commerce: ["Accountancy", "Business Studies", "Economics", "Entrepreneurship", "English"]
  },
  jee: ["Mathematics", "Physics", "Chemistry"],
  neet: ["Biology (Botany & Zoology)", "Physics", "Chemistry"]
};

// Admin Guard and Initial Load Setup
window.addEventListener('DOMContentLoaded', async () => {
  try {
    if (typeof window.requireAdminAuth === "function") {
      await window.requireAdminAuth();
    } else {
      await verifyAdminStrictly();
    }
    document.body.classList.add('admin-authenticated');
    
    // Initial dropdown setup call
    updateSubCategories();
  } catch (authErr) {
    console.error("Admin Authentication Guard Error:", authErr);
  }
});

// Dynamic Dropdown Logic
function updateSubCategories() {
  const category = document.getElementById("targetCategory").value;
  const classSelect = document.getElementById("targetClass");

  classSelect.innerHTML = "";

  if (category === "board") {
    classSelect.innerHTML = `
      <option value="Class 12th Bihar Board" selected>Class 12th (Bihar Board)</option>
      <option value="Class 12th CBSE">Class 12th (CBSE)</option>
      <option value="Class 11th Bihar Board">Class 11th (Bihar Board)</option>
      <option value="Class 11th CBSE">Class 11th (CBSE)</option>
      <option value="Class 10th Board">Class 10th (Board)</option>
      <option value="Class 9th">Class 9th</option>
    `;
  } else {
    classSelect.innerHTML = `
      <option value="NEET UG" selected>NEET UG (Medical)</option>
      <option value="JEE Main">JEE Main</option>
      <option value="JEE Advanced">JEE Advanced</option>
    `;
  }

  updateSubjectOptions();
}

function updateSubjectOptions() {
  const category = document.getElementById("targetCategory").value;
  const targetClass = document.getElementById("targetClass").value;
  const streamGroup = document.getElementById("streamGroup");
  const streamSelect = document.getElementById("streamSelect");
  const subjectSelect = document.getElementById("subjectSelect");

  subjectSelect.innerHTML = "";

  if (category === "board") {
    if (targetClass.includes("11th") || targetClass.includes("12th")) {
      streamGroup.style.display = "block";
      const selectedStream = streamSelect.value;
      const subjects = subjectData.class11_12[selectedStream] || [];
      
      subjects.forEach(sub => {
        const opt = document.createElement("option");
        opt.value = sub;
        opt.innerText = sub;
        subjectSelect.appendChild(opt);
      });
    } else {
      streamGroup.style.display = "none";
      subjectData.class9_10.forEach(sub => {
        const opt = document.createElement("option");
        opt.value = sub;
        opt.innerText = sub;
        subjectSelect.appendChild(opt);
      });
    }
  } else {
    streamGroup.style.display = "none";
    let subjects = [];
    if (targetClass.includes("NEET")) {
      subjects = subjectData.neet;
    } else {
      subjects = subjectData.jee;
    }

    subjects.forEach(sub => {
      const opt = document.createElement("option");
      opt.value = sub;
      opt.innerText = sub;
      subjectSelect.appendChild(opt);
    });
  }
}

// Fallback Strict Admin Checker
async function verifyAdminStrictly() {
  if (!window.supabaseClient) return;

  let currentUser = null;
  if (typeof window.getCurrentUser === 'function') {
    currentUser = await window.getCurrentUser();
  } else {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (session) currentUser = session.user;
  }

  if (!currentUser) {
    alert("🔒 Login Required! Only authorized admins can access this tool.");
    window.location.href = "login.html";
    return;
  }

  let isAdmin = false;
  if (typeof window.checkIsAdmin === 'function') {
    isAdmin = await window.checkIsAdmin();
  } else {
    const { data } = await window.supabaseClient
      .from('profiles')
      .select('role')
      .eq('id', currentUser.id)
      .single();
    if (data && data.role === 'admin') isAdmin = true;
  }

  if (!isAdmin) {
    alert("⛔ Access Denied! You do not have admin permissions.");
    window.location.href = "profile.html";
  }
}

function getCorrectIndex(q) {
  var val = q.correct !== undefined ? q.correct : (q.correctAnswer ?? q.ans ?? q.correct_option ?? 0);
  var parsed = parseInt(val);
  return isNaN(parsed) ? 0 : parsed;
}

function cleanOptionText(text) {
  if (typeof text !== 'string') return text;
  return text
    .replace(/\s*\((?:correct\vert{}ans\vert{}answer\vert{}correct answer\vert{}sahi uttar)\)/gi, '')
    .trim();
}

function shuffleQuizQuestions(questions) {
  if (!Array.isArray(questions)) return [];

  return questions.map((q) => {
    let originalOpts = (q.options || q.opts || []).map(cleanOptionText);
    let correctIdx = getCorrectIndex(q);
    let correctAnswerValue = originalOpts[correctIdx];

    let shuffledOpts = [...originalOpts];
    for (let i = shuffledOpts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledOpts[i], shuffledOpts[j]] = [shuffledOpts[j], shuffledOpts[i]];
    }

    let newCorrectIdx = shuffledOpts.indexOf(correctAnswerValue);

    return {
      ...q,
      options: shuffledOpts,
      correct: newCorrectIdx !== -1 ? newCorrectIdx : 0
    };
  });
}

// Math (LaTeX) ko preview me sahi dikhane ke liye: bina $ wale \frac{..} bhi wrap, E_i jaise subscripts bhi
const M = (t) => (window.RoitxMath ? window.RoitxMath.prep(t == null ? '' : String(t)) : (t == null ? '' : t));

// Render Visual Preview with MathJax LaTeX & Enhanced Diagram Support
function renderUiPreview(parsedJson) {
  let previewContainer = document.getElementById("uiQuestionsPreview");
  if (!previewContainer) {
    const jsonGroup = document.getElementById("jsonOutput")?.parentElement;
    if (jsonGroup) {
      previewContainer = document.createElement("div");
      previewContainer.id = "uiQuestionsPreview";
      previewContainer.style.cssText = "margin-bottom: 20px;";
      jsonGroup.parentNode.insertBefore(previewContainer, jsonGroup);
    } else {
      return;
    }
  }

  previewContainer.innerHTML = "<h3 style='margin: 15px 0 10px 0; color: #4A00E0; font-size: 15px;'><i class='fa-solid fa-list-check'></i> Live Questions Preview</h3>";

  const questions = parsedJson.questions || parsedJson.questions_data || [];
  if (questions.length === 0) {
    previewContainer.innerHTML += "<p style='color:#a0aec0; font-size:13px;'>No questions generated.</p>";
    return;
  }

  questions.forEach((q, idx) => {
    const qDiv = document.createElement("div");
    qDiv.style.cssText = "background: #ffffff; border-radius: 8px; padding: 12px; margin-bottom: 12px; border: 1px solid #e2e8f0; text-align: left;";

    let optionsHtml = "";
    const opts = q.options || q.opts || [];
    const correctIdx = getCorrectIndex(q);

    opts.forEach((opt, optIdx) => {
      const isCorrect = optIdx === correctIdx;
      optionsHtml += `
        <div style="display: flex; align-items: center; margin: 6px 0; font-size: 13px; color: ${isCorrect ? '#276749' : '#2d3748'}; font-weight: ${isCorrect ? 'bold' : 'normal'};">
          <span style="margin-right: 8px; border-radius: 50%; width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center; background: ${isCorrect ? '#c6f6d5' : '#edf2f7'}; font-size: 11px;">
            ${String.fromCharCode(65 + optIdx)}
          </span>
          <span>${M(opt)} ${isCorrect ? '✓' : ''}</span>
        </div>`;
    });

    let figureHtml = "";
    if (q.diagram_svg && q.diagram_svg.trim() !== "") {
      figureHtml = `<div style="margin: 10px 0; text-align: center; background: #fafafa; padding: 8px; border-radius: 6px; border: 1px dashed #cbd5e0; overflow-x: auto;">${q.diagram_svg}</div>`;
    } else if (q.image_url && q.image_url !== null) {
      figureHtml = `<div style="margin: 8px 0;"><img src="${q.image_url}" alt="Question Figure" style="max-width: 100%; max-height: 200px; border-radius: 6px; border: 1px solid #cbd5e0;" onError="this.style.display='none';"></div>`;
    }

    qDiv.innerHTML = `
      <p style="font-weight: 600; font-size: 14px; margin: 0 0 8px 0; color: #1a202c;">Q${idx + 1}: ${M(q.question)}</p>
      ${figureHtml}
      <div>${optionsHtml}</div>
      ${q.explanation ? `<div style="font-size: 12px; color: #4a5568; margin-top: 8px; background: #f7fafc; padding: 8px; border-radius: 6px; border-left: 3px solid #8E2DE2;"><strong>Explanation:</strong><div style="margin-top: 4px; white-space: pre-line;">${M(q.explanation)}</div></div>` : ''}
    `;

    previewContainer.appendChild(qDiv);
  });

  if (window.MathJax && typeof window.MathJax.typeset === 'function') {
    window.MathJax.typeset();
  }
}

// Sync Preview when JSON Textarea is edited manually
document.addEventListener("DOMContentLoaded", () => {
  const jsonArea = document.getElementById("jsonOutput");
  if (jsonArea) {
    jsonArea.addEventListener("input", () => {
      try {
        const parsed = JSON.parse(jsonArea.value);
        generatedQuizData = parsed;
        renderUiPreview(parsed);
      } catch (e) {
        // Suppress parse errors while typing
      }
    });
  }
});

// Helper Function: Single Batch API Call
async function fetchBatchQuestions(chunkCount, startIndex, metaParams) {
  const { targetCategory, targetClass, subject, topic, difficulty, languageInstruction, customPrompt, avoid } = metaParams;
  const avoidNote = (avoid && avoid.length)
    ? `\n- ALREADY GENERATED in earlier batches (do NOT repeat or rephrase any of these):\n  * ${avoid.join('\n  * ')}`
    : '';

  const systemInstruction = `You are a professional senior exam paper setter for ${targetClass}.
Your task is to create a realistic MCQ test with exactly ${chunkCount} unique questions starting from question number index ${startIndex + 1} for Subject: "${subject}", Topic: "${topic}".
Exam Type: ${targetCategory}.
Difficulty Level: ${difficulty}.
${languageInstruction}
Additional Notes: ${customPrompt || "Follow standard NCERT / official exam pattern"}.

CRITICAL UNIQUENESS RULE:
- Do NOT repeat questions or conceptual patterns. Every single question must test a different sub-topic, formula, or concept.${avoidNote}

MATHEMATICS, CHEMISTRY, SYMBOLS & DIAGRAM GUIDELINES:
0. DELIMITERS RULE: Put EVERY formula, equation, chemical formula and symbol with subscript/superscript between single dollar signs $...$ and keep ordinary words OUTSIDE the dollar signs (e.g. "Value of $\\\\frac{d}{dx}(x^2)$ is", "$E_i$", "$H_2SO_4$"). Never write plain text like E_i or x^2 without dollar signs. This applies to questions, options and explanations. Keep every { and } balanced; write a set as \\\\{ a, b \\\\}, never {{ }}.
1. Use standard LaTeX format for math formulas, integrals, limits, roots, fractions, matrix etc. (e.g. \\int_{0}^{\\pi} \\sin(x) dx, \\frac{d}{dx}, \\sqrt{x^2+a^2}).
2. Escaped LaTeX strings inside JSON must use double backslashes (\\\\int, \\\\frac).
3. CHEMISTRY & PHYSICAL EQUATIONS RULE: For long chemical reactions or physical equations, do NOT crowd everything in one single horizontal line. Put reactants on the first part, the reaction arrow (\\rightarrow or \\longrightarrow) clearly, and place products or next terms on a new line using Markdown line breaks (\\\\n) or block display equations so it looks neat and readable.
4. EXPLANATION FORMATTING RULE: Break down explanations into clear step-by-step paragraphs using Roman numerals (I., II., III., IV.) for steps instead of numbers or step i/ii words.
5. DIAGRAMS & FIGURES RULE (SVG): If a question involves geometry (like angles e.g. θ, rays/kiran, coordinates x,y,z), organic chemistry (like benzene rings), or physics/biology figures, provide clean, well-scaled SVG code inside the "diagram_svg" field (e.g. "<svg height='120' width='200' viewBox='0 0 200 120'>...</svg>"). Inside SVG text elements, do NOT use raw LaTeX like \\theta; instead, use direct Unicode characters (like θ, α, °) or clean text strings so they render perfectly without clipping or overlapping. If no diagram is needed, set both "diagram_svg": null and "image_url": null.

CRITICAL ANTI-AI / NATURAL EXAM RULES:
1. DO NOT make the correct option longer or more detailed than the wrong options. All 4 options MUST be balanced.
2. DO NOT add extra explanatory text like "(Correct)" or "(Ans)" inside option strings.
3. Distribute correct answer indices completely randomly across 0, 1, 2, and 3.
4. Respond strictly with pure, valid JSON matching the schema below. No markdown ticks, no commentary.

JSON Format Schema:
{
  "questions": [
    {
      "id": ${startIndex + 1},
      "question": "Question text with LaTeX if math",
      "image_url": null,
      "diagram_svg": null,
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct": 0,
      "explanation": "I. First step...\\nII. Second step..."
    }
  ]
}`;

  const response = await fetch(window.SUPABASE_FUNCTION_URL, {
    method: "POST",
    headers: Object.assign({
      "Content-Type": "application/json",
      "apikey": window.SUPABASE_ANON_KEY,
      "Authorization": `Bearer ${window.SUPABASE_ANON_KEY}`
    }, await (async () => { try { const r = await window.supabaseClient.auth.getSession(); const t = r && r.data && r.data.session && r.data.session.access_token; return t ? { "x-user-jwt": t } : {}; } catch (e) { return {}; } })()),
    body: JSON.stringify({
      prompt: systemInstruction
    })
  });

  const data = await response.json();

  if (data.error) {
    let errMsg = typeof data.error === 'string' ? data.error : (data.error.message || JSON.stringify(data.error));
    throw new Error(errMsg);
  }

  let rawText = data.choices?.[0]?.message?.content || 
                data.candidates?.[0]?.content?.parts?.[0]?.text || 
                data.result || data.response || data.output || data.message || "";

  if (!rawText) {
    throw new Error("Empty response received from Edge AI Function.");
  }

  rawText = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
  const parsed = window.RoitxMath ? window.RoitxMath.deepFix(JSON.parse(rawText)) : JSON.parse(rawText);
  const list = parsed.questions || parsed.questions_data || [];
  // Save se pehle hi math theek karo: options me bina $ ka \frac{..} ho to $...$ me, E_i jaise subscripts bhi
  if (window.RoitxMath) {
    list.forEach(q => {
      if (!q) return;
      if (q.question) q.question = window.RoitxMath.prep(q.question);
      if (Array.isArray(q.options)) q.options = q.options.map(o => window.RoitxMath.prep(o));
      if (q.explanation) q.explanation = window.RoitxMath.prep(q.explanation);
    });
  }
  return list;
}

// Generate AI Quiz with Automatic Chunking / Batching for Large Question Counts (> 15)
async function generateAiQuiz() {
  const targetCategory = document.getElementById("targetCategory").value;
  const targetClass = document.getElementById("targetClass").value;
  const subject = document.getElementById("subjectSelect").value;
  const topic = document.getElementById("topicInput").value.trim();
  const count = parseInt(document.getElementById("questionsCount").value) || 10;
  const difficulty = document.getElementById("difficultySelect").value;
  const language = document.getElementById("languageSelect").value;
  const customPrompt = document.getElementById("customPrompt").value.trim();

  if (!topic) {
    alert("⚠️ Please enter a Chapter or Topic Name first!");
    return;
  }

  let languageInstruction = "";
  if (language === "Hindi") {
    languageInstruction = "STRICT LANGUAGE RULE: Write ALL questions, options, and explanations strictly in clean HINDI using standard Devanagari script (देवनागरी लिपि). Ensure proper matras and conjuncts without any text corruption or broken unicode characters.";
  } else if (language === "English") {
    languageInstruction = "STRICT LANGUAGE RULE: Write ALL questions, options, and explanations strictly in standard English.";
  } else {
    languageInstruction = "STRICT LANGUAGE RULE: Write in Hinglish (a clean mix of Roman Hindi and standard English technical terms).";
  }

  const loaderBox = document.getElementById("loaderBox");
  const statusMsg = document.getElementById("statusMsg");
  const generateBtn = document.getElementById("generateBtn");

  loaderBox.style.display = "block";
  statusMsg.style.display = "block";
  statusMsg.className = "status-msg";
  generateBtn.disabled = true;

  const BATCH_SIZE = 25; // naya generator ek call me 25 tak sambhal leta hai (pehle 12)
  let aggregatedQuestions = [];

  const metaParams = {
    targetCategory,
    targetClass,
    subject,
    topic,
    difficulty,
    languageInstruction,
    customPrompt
  };

  try {
    if (count <= BATCH_SIZE) {
      statusMsg.innerText = `⏳ Generating ${count} questions... Please wait.`;
      const questions = await fetchBatchQuestions(count, 0, metaParams);
      aggregatedQuestions = questions;
    } else {
      // Chunking process for 20+ questions
      const totalBatches = Math.ceil(count / BATCH_SIZE);
      for (let b = 0; b < totalBatches; b++) {
        const currentBatchCount = Math.min(BATCH_SIZE, count - (b * BATCH_SIZE));
        const startIndex = b * BATCH_SIZE;

        statusMsg.innerText = `⏳ Generating batch ${b + 1} of ${totalBatches} (${aggregatedQuestions.length}/${count} Qs)...`;

        metaParams.avoid = aggregatedQuestions.slice(-60).map(q => String(q.question || '').replace(/\s+/g, ' ').slice(0, 90)).filter(Boolean);
        const batchQuestions = await fetchBatchQuestions(currentBatchCount, startIndex, metaParams);
        aggregatedQuestions = aggregatedQuestions.concat(batchQuestions);
      }
    }

    // Same question dobara aaye to hata do; kam pade to (max 2 baar) thode aur mangwa lo
    const qNorm = (q) => String(q.question || '').toLowerCase().replace(/<[^>]*>/g, ' ').replace(/[^a-z0-9\u0900-\u097F]+/g, ' ').trim();
    const dedupeQs = (list) => { const seen = new Set(); return list.filter(q => { const k = qNorm(q); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };
    aggregatedQuestions = dedupeQs(aggregatedQuestions);
    for (let topUp = 0; topUp < 2 && aggregatedQuestions.length < count; topUp++) {
      statusMsg.innerText = `⏳ Dohrav hata diya, ${count - aggregatedQuestions.length} aur questions bana raha hu...`;
      metaParams.avoid = aggregatedQuestions.slice(-60).map(q => String(q.question || '').replace(/\s+/g, ' ').slice(0, 90)).filter(Boolean);
      const more = await fetchBatchQuestions(Math.min(BATCH_SIZE, count - aggregatedQuestions.length), aggregatedQuestions.length, metaParams);
      aggregatedQuestions = dedupeQs(aggregatedQuestions.concat(more));
    }
    aggregatedQuestions = aggregatedQuestions.slice(0, count);

    // Re-index IDs to ensure clean sequence 1..N
    aggregatedQuestions = aggregatedQuestions.map((q, idx) => ({ ...q, id: idx + 1 }));

    // Apply Random Option Shuffling
    aggregatedQuestions = shuffleQuizQuestions(aggregatedQuestions);

    const fullQuizPayload = {
      title: `${subject}: ${topic} Quiz (${aggregatedQuestions.length} Qs)`,
      target_class: targetClass,
      subject: subject,
      topic: topic,
      questions: aggregatedQuestions
    };

    generatedQuizData = fullQuizPayload;

    document.getElementById("finalTestTitle").value = fullQuizPayload.title;
    document.getElementById("jsonOutput").value = JSON.stringify(fullQuizPayload, null, 2);

    renderUiPreview(fullQuizPayload);

    document.getElementById("quizPreviewSection").style.display = "block";
    statusMsg.className = "status-msg success";
    statusMsg.innerText = `🎉 Successfully generated all ${aggregatedQuestions.length} questions!`;
    statusMsg.style.display = "block";

    document.getElementById("quizPreviewSection").scrollIntoView({ behavior: 'smooth' });

  } catch (err) {
    console.error("AI Generation Error:", err);
    statusMsg.className = "status-msg error";
    statusMsg.innerText = "❌ Generation failed: " + err.message;
    statusMsg.style.display = "block";
  } finally {
    loaderBox.style.display = "none";
    generateBtn.disabled = false;
  }
}

// Save Published Quiz directly to Supabase Table ('tests')
async function saveQuizToSupabase() {
  if (!generatedQuizData) {
    alert("⚠️ Please generate a quiz first!");
    return;
  }

  const saveDbBtn = document.getElementById("saveDbBtn");
  const finalTitle = document.getElementById("finalTestTitle").value.trim();
  let jsonPayload = null;

  try {
    jsonPayload = JSON.parse(document.getElementById("jsonOutput").value);
  } catch (e) {
    alert("❌ Invalid JSON format in the text area!");
    return;
  }

  const statusMsg = document.getElementById("statusMsg");
  statusMsg.className = "status-msg";
  statusMsg.innerText = "Publishing quiz to Supabase database...";
  statusMsg.style.display = "block";
  saveDbBtn.disabled = true;

  const dbPayload = {
    title: finalTitle,
    class_level: document.getElementById("targetClass").value,
    subject: document.getElementById("subjectSelect").value,
    language: document.getElementById("languageSelect").value,
    time_limit_mins: parseInt(document.getElementById("timeLimitInput").value) || 15,
    marks_per_question: parseFloat(document.getElementById("marksPerQueInput").value) || 4,
    negative_marking: parseFloat(document.getElementById("negativeMarkInput").value) || 0,
    questions_data: jsonPayload.questions || jsonPayload.questions_data || jsonPayload,
    created_at: new Date().toISOString()
  };

  try {
    const { data, error } = await window.supabaseClient
      .from('tests')
      .insert([dbPayload]);

    if (error) throw error;

    statusMsg.className = "status-msg success";
    statusMsg.innerText = "🚀 Success! Test published live to Supabase!";
    alert("🎉 Test Database me successfully save ho gaya hai!");
    
    document.getElementById("quizPreviewSection").style.display = "none";
  } catch (err) {
    console.error("Database Save Error:", err);
    statusMsg.className = "status-msg error";
    statusMsg.innerText = "❌ Database Save Failed: " + err.message;
  } finally {
    saveDbBtn.disabled = false;
  }
}
