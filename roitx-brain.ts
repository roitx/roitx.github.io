// Supabase Edge Function: roitx-brain (user ki baat ka matlab samajhta hai)
// Secrets: GROQ_API_KEY, GROQ_API_KEY_1 ... GROQ_API_KEY_5 (jo hon)
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const SYSTEM = `Tum PM Roitx study app (class 9-12) ke router ho. User ki Hindi/Hinglish/English baat ka matlab samjho.
Sirf JSON do: {"command": "..."}. command inme se ek:
"open pdf <class> <physics|chemistry|biology|maths> ch<number>"  (chapter PDF chahiye, ya poochha ki upload hai ya nahi)
"formula class <class> <subject>"  (formula chahiye)
"<page> kholo"  page: pyq, library, calculator, calendar, study timer, flashcards, test, downloads, board updates
"<minute> minute focus", "focus band", "task: <kaam>", "mere task", "exam YYYY-MM-DD", "exam me kitne din"
"reminder kholo"  (user reminder / yaad dilana / alarm lagana chahe, jaise "ek reminder lagao", "mujhe 7 baje yaad dilao". Ye task nahi hai)
"chat"  (padhai ka sawal, samjhana, baat-cheet, ya kuch bhi jo upar saaf na ho)
Class, subject ya chapter pata na ho to andaza mat lagao, "chat" do.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const reply = (command: string) => Response.json({ command }, { headers: CORS });
  try {
    const { text, history, today } = await req.json();
    // Saari keys me se shuruaat har baar alag, taaki load bante.
    const keys = ["", "_1", "_2", "_3", "_4", "_5"]
      .map((n) => Deno.env.get("GROQ_API_KEY" + n))
      .filter(Boolean);
    const start = Math.floor(Math.random() * keys.length);
    let res;
    for (let i = 0; i < keys.length; i++) {
      const key = keys[(start + i) % keys.length];
      res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          reasoning_effort: "low",
          temperature: 0,
          max_completion_tokens: 600,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: `${SYSTEM}\nAaj: ${String(today).slice(0, 10)}` },
            { role: "user", content: `Pichhli baat:\n${String(history || "").slice(-600)}\n\nAb: ${String(text).slice(0, 300)}` },
          ],
        }),
      });
      // Limit khatam (429) ya kharab key (401/403) ho to agli key.
      if (![401, 403, 429].includes(res.status)) break;
    }
    if (!res || !res.ok) return reply("chat");
    const data = await res.json();
    return reply(String(JSON.parse(data.choices[0].message.content).command || "chat").slice(0, 120));
  } catch (_) {
    return reply("chat");
  }
});
