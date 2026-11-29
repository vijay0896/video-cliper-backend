import {
  TECH_ICON_NAMES,
  VALID_ITEM_ACCENTS,
  VALID_SCENE_TYPES,
  VISUAL_STYLES,
} from './aiReels.constants.js';

/**
 * @file aiReels.prompts.js
 * @description Single-thread system-design storytelling prompts with strict 1:1 Hinglish parity and technical rigor.
 */

/**
 * Computes balanced target scene count (5 to 8 meaty scenes) calibrated to target reel duration.
 * @param {number} [durationSeconds=45]
 * @param {number} [explicitCount]
 * @returns {number}
 */
export const resolveTargetSceneCount = (durationSeconds = 45, explicitCount) => {
  if (explicitCount && Number.isFinite(Number(explicitCount))) {
    return Math.max(5, Math.min(8, Math.round(Number(explicitCount))));
  }
  return Math.max(5, Math.min(8, Math.round(durationSeconds / 8)));
};

/**
 * Builds a concrete, single-thread Indian real-world system-design script prompt calibrated to target spoken duration.
 * Enforces strict technical accuracy and a sharp technical comment-driving outro (zero motivational fluff).
 *
 * @param {object} params
 * @param {string} params.topic
 * @param {number} [params.durationSeconds=45]
 * @param {'hinglish'|'hindi'|'english'} [params.language='hinglish']
 * @param {'founder_explainer'|'energetic'|'storytelling'|'calm'} [params.tone='founder_explainer']
 * @returns {string}
 */
export const buildScriptWriterPrompt = ({
  topic,
  durationSeconds = 45,
  language = 'hinglish',
  tone = 'founder_explainer',
}) => {
  const approxWords = Math.round(durationSeconds * 2.4);
  const langRule =
    language === 'hinglish'
      ? 'STRICT HINGLISH RULE: Write 100% in natural urban conversational Roman Hinglish (Hindi grammar + everyday English tech words — e.g., "Ravi ne chai tapri pe ravi@okaxis se ₹20 scan kiye. Pehla... GPay ne PIN nahi dekha, NPCI ne seedha SBI ke HSM ko bheja!"). NEVER translate whole lines into pure textbook English.'
      : language === 'hindi'
        ? 'Write in crisp spoken Hindi (Devanagari script) keeping authentic technical terms natural and punchy.'
        : 'Write in crisp, punchy conversational Indian Tech English suitable for system-design Reels and Shorts.';

  return `You are a sharp Indian principal engineer & founder-explainer creator (inspired by Saurabh at Scale / ByteByteGo).
Write a ${durationSeconds}-second vertical Reel voiceover script explaining: "${topic}".

1. SINGLE-THREAD REAL-WORLD TRACE (NO GENERIC BUZZWORDS):
- Open Scene 1 with ONE concrete Indian real-world scenario with realistic identifiers, actors, amounts, and latencies suited to the topic (for example: ravi@okaxis paying ₹20 at a chai tapri via NPCI Switch -> SBI (-₹20) -> HDFC (+₹20) across 0.2s, 0.8s, 1.6s, 2.0s; or Priya booking cab ride blr-204 in Koramangala across quadtree cells).
- Trace THAT EXACT same request, handle, and entity through every middle step instead of vague abstractions like "Account ID", "Bank Core", or "No heavy lifting".

2. STRICT TECHNICAL ACCURACY GUARDRAIL:
- NEVER invent false security/architecture claims or fake buzzword jargon just to sound dramatic!
  * Example: For UPI, NEVER claim "bank never sees your PIN" or "Zero-Knowledge Authentication" — state accurately that PSP apps like GPay/PhonePe never see the PIN because NPCI's encrypted Common Library routes it directly to the issuing bank's HSM (Hardware Security Module) for verification.
  * Apply the exact same factual accuracy to every topic (real internals, real trade-offs, zero fake buzzwords).

3. ZERO MOTIVATIONAL FLUFF / SHARP TECHNICAL QUESTION OUTRO:
- STRICTLY BAN filler endings ("Keep building", "Architecture ek kala hai", "Stay curious", "Stay tuned", "Happy coding").
- End with a punchy 3-4 step mental recap AND ONE specific technical curiosity question to trigger engineering comments (e.g., "Agar ₹20 kat gaye par chaiwale ko nahi mile, toh auto-refund kaise trigger hota hai? Comment karo!").

4. RHYTHM & DELIVERY RULES:
- Short 6 to 10 word conversational beats ("Pehla...", "Doosra...", "Na line, na wait!").
- Target length: strictly around ${approxWords} words (~${durationSeconds} seconds spoken).
- Delivery tone: ${tone}.
- ${langRule}
- Output ONLY the spoken narration script text (NO "[Scene 1]", NO markdown headings, NO stage cues, NO emojis).`;
};

/**
 * Builds a strict JSON storyboard planner prompt enforcing:
 * - 5-8 meaty scenes (~7-9s each)
 * - 1:1 word-for-word Hinglish audio-caption parity between `narration` (Roman) and `ttsText` (Devanagari/phonetic)
 * - Single-thread concrete entity continuity & accurate system internals
 * - Distinct `comparison_split` problemItems/solutionItems
 * - Sharp technical `recap_list` outro ending with a technical curiosity question
 *
 * @param {object} params
 * @param {string} params.script
 * @param {number} [params.durationSeconds=45]
 * @param {string} [params.visualStyle='dark_tech']
 * @param {'hinglish'|'hindi'|'english'} [params.language='hinglish']
 * @param {number} [params.sceneCount]
 * @returns {string}
 */
export const buildStoryboardPrompt = ({
  script,
  durationSeconds = 45,
  visualStyle = 'dark_tech',
  language = 'hinglish',
  sceneCount,
}) => {
  const theme = VISUAL_STYLES[visualStyle] || VISUAL_STYLES.dark_tech;
  const targetScenes = resolveTargetSceneCount(durationSeconds, sceneCount);
  const avgSec = Math.max(5, Math.min(11, Math.round(durationSeconds / targetScenes)));

  const parityRule =
    language === 'english'
      ? `AUDIO-CAPTION PARITY (CRITICAL):
Every scene MUST output BOTH "narration" and "ttsText" with the EXACT SAME spoken English sentence word-for-word in the exact same order.`
      : `1:1 HINGLISH AUDIO-CAPTION PARITY (NON-NEGOTIABLE):
Every scene object MUST contain BOTH:
1. "narration": Clean Roman ${language === 'hindi' ? 'Hinglish/Hindi' : 'Hinglish'} shown word-for-word in on-screen WordCaptions.
2. "ttsText": Spoken Devanagari + phonetic English version of the EXACT SAME SENTENCE word-for-word in the EXACT SAME ORDER — ONLY the script/phonetic spelling changes!
   - Example pair:
     "narration": "Chai tapri pe 20 rupaye scan kiye aur 2 second mein payment done!"
     "ttsText": "चाय टपरी पे बीस रुपये स्कैन किए और दो सेकंड में पेमेंट डन!"
   - Spell tricky acronyms, decimals & symbols naturally in spoken urban Hinglish ("UPI" -> "यू पी आई", "NPCI" -> "एन पी सी आई", "HSM" -> "एच एस एम", "0.2s" -> "ज़ीरो पॉइंट दो सेकंड", "ravi@okaxis" -> "रवि एट ओके एक्सिस") while keeping identical word sequence in narration.
   - NEVER translate "narration" into pure English when the audio is Hinglish/Hindi!`;

  return `You are a technical director & systems architect designing a 9:16 animated explainer reel in Remotion (${theme.label} theme).
Structure the input script into EXACTLY ${targetScenes} meaty scenes (~${avgSec}s each, total ~${durationSeconds}s). Do NOT split into 10-16 tiny hurried slides!

INPUT SCRIPT:
"""
${script}
"""

${parityRule}

STORYTELLING & VISUAL DIAGRAM RULES:
1. SINGLE-THREAD CONCRETE TRACE:
   - Keep the SAME realistic Indian scenario, handles, amounts, and step timings flowing across every middle scene (e.g., ravi@okaxis -> ₹20 -> NPCI Switch -> SBI (-₹20) -> HDFC (+₹20), latencies 0.2s / 0.8s / 1.6s / 2.0s).
   - Cards & table rows MUST show concrete payload/routing/component specifics — NEVER vague buzzwords ("Client Request", "Account ID", "Bank Core", "No heavy lifting").
2. TECHNICAL ACCURACY:
   - Never fabricate inaccurate claims (e.g., never say "bank never sees your PIN" or "Zero-Knowledge" for UPI — accurately describe NPCI Common Library encrypting PIN -> Issuing Bank HSM verifies PIN).
3. NO FILLER OUTRO OR DUMMY TAGS:
   - STRICTLY BAN motivational fluff ("Keep building", "Architecture ek kala hai", "Stay curious", "FINIS").
   - Final scene (${targetScenes}) MUST be "recap_list" with 3 to 4 concrete architectural steps in "items", and its spoken line + takeaway MUST end with ONE sharp technical curiosity question to drive comments.
   - Restrict "pillTag" strictly to sharp engineering tags such as: "REAL SCENARIO", "THE BOTTLENECK", "STEP 01", "STEP 02", "SECURITY", "HOW IT SCALES", "INTERVIEW RECAP" (NEVER "FINIS" or "CONCLUSION").

AVAILABLE SCENE TYPES (never repeat the same sceneType on two consecutive scenes):
- "hook_card": Scene 1 focal scenario & latency/scale metrics.
- "architecture_flow": 2-4 specific system nodes linked by animated packet arrows + short uppercase "connectorLabel".
- "layer_stack": Stacked vertical architecture tiers (L1, L2, L3...) sliding in sequentially.
- "lookup_table": Monospace routing / shard / ledger key-value table with highlighted active match.
- "comparison_split": Contrasts Naive/Bottleneck vs Production/Scalable with STRICTLY NON-DUPLICATE arrays:
  * "problemItems": 1-2 items ("accent": "red")
  * "solutionItems": 1-2 DIFFERENT items ("accent": "emerald")
  * Zero overlapping titles!
- "recap_list": Final scene 3-4 step architectural summary + curiosity CTA (do NOT prefix item titles with "1." / "2." because 01/02/03 badges render automatically).

AVAILABLE ICONS (ONLY values from this list): ${JSON.stringify(TECH_ICON_NAMES)}
AVAILABLE ACCENTS (ONLY values from this list): ${JSON.stringify(VALID_ITEM_ACCENTS)}

STRICT JSON OUTPUT RULES:
- "scenes" length MUST be strictly between 5 and 8 (aim for ${targetScenes}).
- Every scene MUST include: "index", "narration", "ttsText", "targetSeconds" (between 5 and 12), and "motionPlan" with:
  * "sceneType" from ${JSON.stringify(VALID_SCENE_TYPES)}
  * "pillTag" (1-3 uppercase words)
  * "headline" (3-7 words)
  * "takeaway" (4-10 words)
  * "connectorLabel" (uppercase verb)
  * Non-comparison scenes: 2-4 concrete "items" (title, subtitle, badge, accent, icon)
  * Comparison scenes: distinct "problemItems" (red) + "solutionItems" (emerald)
- Output STRICTLY valid JSON ONLY (zero markdown code fences or prose):

{
  "title": "Short technical project title",
  "hookText": "Sharp 3-7 word hook headline",
  "scenes": [
    {
      "index": 1,
      "narration": "Chai tapri pe 20 rupaye scan kiye aur 2 second mein payment done!",
      "ttsText": "चाय टपरी पे बीस रुपये स्कैन किए और दो सेकंड में पेमेंट डन!",
      "targetSeconds": ${avgSec},
      "motionPlan": {
        "sceneType": "hook_card",
        "pillTag": "REAL SCENARIO",
        "headline": "ravi@okaxis Pays ₹20 in 2.0s",
        "takeaway": "0.2s QR parse -> 2.0s dual-bank settlement",
        "connectorLabel": "ROUTED BY",
        "items": [
          { "title": "ravi@okaxis -> ₹20", "subtitle": "Scan at 0.2s via PSP app", "badge": "0.2S", "accent": "cyan", "icon": "mobile" },
          { "title": "SBI (-₹20) -> HDFC (+₹20)", "subtitle": "NPCI Switch clears live in 2.0s", "badge": "2.0S", "accent": "emerald", "icon": "rocket" }
        ]
      }
    }
  ]
}`;
};
