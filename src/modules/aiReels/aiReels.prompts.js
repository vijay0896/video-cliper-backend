import {
  TECH_ICON_NAMES,
  VALID_ITEM_ACCENTS,
  VALID_SCENE_TYPES,
  VISUAL_STYLES,
} from './aiReels.constants.js';

/**
 * @file aiReels.prompts.js
 * @description Analogy-first system-design storytelling prompts with conflict-solution arcs, mixed-script TTS, and strict 1:1 caption parity.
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
 * Builds an engaging, intuitive, analogy-first Indian tech Reels voiceover prompt calibrated to target spoken duration.
 * Replaces dry timestamp logs with Curiosity Hook -> Analogy-First Teaching -> What-If Conflict/Solution -> Value-First Edge-Case Recovery Outro.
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
      ? 'STRICT HINGLISH RULE: Write 100% in natural urban conversational Roman Hinglish (Hindi grammar + everyday English tech words — e.g., "NPCI ka Switch ek Air Traffic Controller ki tarah kaam karta hai!"). NEVER translate whole lines into dry textbook English.'
      : language === 'hindi'
        ? 'Write in conversational spoken Hindi (Devanagari grammar + natural English tech words like Switch, Server, Vault).'
        : 'Write in crisp, engaging conversational Indian Tech English with vivid everyday analogies.';

  return `You are a master tech storyteller explaining complex system design so intuitively that even a first-year student or chai-tapri observer gets hooked and feels smart (like top Indian founder/engineering explainers).
Write a ${durationSeconds}-second vertical Reel script explaining: "${topic}".

1. CURIOSITY HOOK (SCENE 1 — NO DRY DESCRIPTIONS OR TIMESTAMPS):
- Start immediately with an everyday relatable Indian action paired with a high-stakes engineering constraint or mystery!
  * Example: "Chai tapri pe ₹20 scan karte hi, 2 second mein 6 alag servers bina ek rupaya khoye kaise agree karte hain?"
- Trace ONE concrete user & request across the entire reel (e.g., Ravi paying ₹20 via ravi@okaxis -> SBI -> HDFC, or Priya booking a cab on a shaky 4G signal).
- NEVER open with a bland narrative summary or dry millisecond log.

2. ANALOGY-FIRST TECHNICAL TEACHING (ZERO DRY JARGON):
- NEVER drop raw CS jargon or mere full-forms alone!
- ALWAYS pair every technical term with a crisp 3-5 word everyday real-world analogy BEFORE or right alongside it:
  * Example: HSM -> "bank ka digital vault, jise HSM kehte hain"
  * Example: NPCI Switch -> "Air Traffic Controller ki tarah NPCI ka Switch"
  * Example: Two-Phase Commit -> "pehle paisa freeze, pakka confirmation milte hi final cut"
  * Example: Idempotency Key -> "double entry rokne wala unique token number"

3. CONFLICT -> SOLUTION ARC (NO BORING TIMELINE LOGS):
- Replace dry timestamp lists ("0.2s this, 0.8s that, 1.6s confirmation") with dramatic "What if X breaks?" failure conflicts and how the system solves them!
  * Example conflicts: "Par agar GPay ne tumhara PIN padh liya toh?", "Ya paisa katne ke turant baad internet cut gaya toh kya hoga?"
- Keep technical facts 100% accurate (e.g., GPay/PhonePe never see your PIN because NPCI's encrypted Common Library sends it directly to SBI's digital vault — the bank's HSM; never invent fake buzzwords like "Zero-Knowledge Authentication").

4. VALUE-FIRST EDGE-CASE RECOVERY OUTRO:
- NEVER use motivational filler ("Keep building", "Architecture ek kala hai", "Stay curious", "FINIS").
- Before ending, briefly teach the real recovery mechanism so viewers learn the complete failure handling (e.g., how T+1 Reconciliation & Pending Ledger Check automatically detect half-finished transfers and refund stuck money).
- Finish with ONE sharp, specific engineering curiosity question to spark comments (e.g., "Par agar bank ka server khud 2 ghante down ho, toh auto-refund ka timer kab trigger hota hai? Comment mein batao!").

5. RHYTHM & WORD BUDGET:
- Conversational 6 to 12 word punchy spoken beats with natural curiosity & contrast ("Lekin ruko...", "Yahan aata hai asli twist!", "Isiliye system fail nahi hota.").
- Target length: strictly around ${approxWords} words (~${durationSeconds} seconds spoken).
- Delivery tone: ${tone}.
- ${langRule}
- Output ONLY the spoken voiceover script text (NO "[Scene 1]", NO markdown headings, NO stage directions, NO emojis).`;
};

/**
 * Builds a strict JSON storyboard planner prompt enforcing:
 * - 5-8 engaging scenes following Hook -> Analogy -> Conflict/Solution -> Recovery Outro
 * - Mixed-Script `ttsText` (Devanagari Hindi grammar + English tech words/acronyms in English script)
 * - 1:1 word-for-word parity between `narration` (Roman Hinglish for WordCaptions) and `ttsText`
 * - Zero dummy items or filler tags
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
      : `MIXED-SCRIPT TTS & 1:1 HINGLISH PARITY (NON-NEGOTIABLE):
Every scene object MUST contain BOTH:
1. "narration": 100% matching Roman ${language === 'hindi' ? 'Hinglish/Hindi' : 'Hinglish'} shown word-for-word in on-screen WordCaptions.
2. "ttsText": Exact SAME sentence word-for-word in the exact same order, formatted in MIXED SCRIPT for natural Indian TTS delivery:
   - Write Hindi grammar/connector words in Devanagari ("का", "एक", "की तरह", "पैसे", "कैसे", "अगर", "तो", "लेकिन").
   - KEEP English technical words, product names, and acronyms in ENGLISH LETTERS ("NPCI", "Switch", "Air Traffic Controller", "HSM", "vault", "Server", "Ledger", "GPay", "Reconciliation", "Lock", "Token", "PIN") so TTS pronounces them cleanly in natural Indian-English rather than stiff Devanagari transliteration!
   - Example 1:
     "narration": "NPCI ka Switch ek Air Traffic Controller ki tarah kaam karta hai."
     "ttsText": "NPCI का Switch एक Air Traffic Controller की तरह काम करता है."
   - Example 2:
     "narration": "Tumhara PIN seedha SBI ke digital vault, yani HSM mein verify hota hai."
     "ttsText": "तुम्हारा PIN सीधा SBI के digital vault, यानी HSM में verify होता है."
   - Note: Keep "है", "हैं", "होता" in Devanagari! (Like "verify होता है.")
   - NEVER translate "narration" into pure English when the audio is Hinglish/Hindi, and NEVER omit words between "narration" and "ttsText"!`;

  return `You are a creative technical director & systems educator designing a 9:16 animated explainer reel in Remotion (${theme.label} theme).
Structure the input script into EXACTLY ${targetScenes} engaging scenes (~${avgSec}s each, total ~${durationSeconds}s). Never output 10-16 tiny slides!

INPUT SCRIPT:
"""
${script}
"""

VERBATIM SCRIPT PRESERVATION & CLEAN SENTENCE BOUNDARIES (CRITICAL):
- NEVER drop, omit, paraphrase, summarize, or rewrite ANY words from the INPUT SCRIPT when distributing it across scenes!
- Concatenating all scenes' "narration" fields in order MUST reproduce EVERY SINGLE WORD of the INPUT SCRIPT intact (and every scene's "ttsText" must match its "narration" 1:1 word-for-word).
- EVERY scene split/boundary MUST fall strictly at a full sentence stop ("." / "?" / "!") — NEVER slice mid-sentence across two scenes!

${parityRule}

VISUAL STORYTELLING & ANALOGY RULES:
1. ANALOGY-FIRST CARDS & CONCRETE ENTITY FLOW:
   - Keep the SAME real-world entity/scenario running across scenes (e.g., ravi@okaxis -> ₹20 -> Air Traffic Controller / NPCI Switch -> Digital Vault / SBI HSM -> Two-Phase Ledger Commit).
   - Card titles & subtitles MUST highlight BOTH the intuitive analogy AND the concrete technical mechanism (e.g., title: "NPCI Switch", subtitle: "Air Traffic Controller for banks" — NEVER vague labels like "Client Request", "Account ID", "Bank Core").
2. CONFLICT -> SOLUTION PROGRESSION:
   - Showcase real failure edge cases ("What if network drops mid-transfer?") in "comparison_split" or "architecture_flow" scenes rather than plain millisecond logs.
   - Maintain strict factual accuracy (e.g., encrypted PIN verified by issuing bank's HSM; never fake "Zero-Knowledge" claims).
3. VALUE-FIRST RECOVERY OUTRO:
   - Final scene (${targetScenes}) MUST be "recap_list" showing 3-4 concrete takeaway cards (how the architecture works + failure recovery mechanism — do NOT prefix item titles with "1." / "2." because numbered badges render automatically), followed in narration/ttsText by ONE sharp comment-driving question.
   - Restrict "pillTag" to sharp intuitive/engineering tags such as: "THE CHALLENGE", "ANALOGY", "SECURITY VAULT", "FAILURE TRAP", "HOW IT RECOVERS", "INTERVIEW RECAP" (STRICTLY BAN "FINIS", "CONCLUSION", or motivational fluff).

AVAILABLE SCENE TYPES (never repeat the same sceneType on two consecutive scenes):
- "hook_card": Scene 1 curiosity hook card contrasting the simple everyday action vs the tough distributed constraint.
- "architecture_flow": 2-4 specific system nodes linked by animated packet arrows + short uppercase "connectorLabel".
- "layer_stack": Stacked vertical tiers (L1, L2, L3...) sliding in sequentially.
- "lookup_table": Monospace routing / ledger / state table with highlighted active match.
- "comparison_split": Contrasts Failure/Trap vs Production Solution with STRICTLY NON-DUPLICATE arrays:
  * "problemItems": 1-2 items ("accent": "red")
  * "solutionItems": 1-2 DIFFERENT items ("accent": "emerald")
- "recap_list": Final scene 3-4 step architectural summary + edge-case recovery + discussion prompt.

AVAILABLE ICONS (ONLY values from this list): ${JSON.stringify(TECH_ICON_NAMES)}
AVAILABLE ACCENTS (ONLY values from this list): ${JSON.stringify(VALID_ITEM_ACCENTS)}

STRICT JSON OUTPUT RULES:
- "scenes" length MUST be strictly between 5 and 8 (aim for ${targetScenes}).
- Every scene MUST include: "index", "narration", "ttsText", "targetSeconds" (5 to 12), and "motionPlan" with:
  * "sceneType" from ${JSON.stringify(VALID_SCENE_TYPES)}
  * "pillTag" (1-3 uppercase words)
  * "headline" (3-7 punchy words)
  * "takeaway" (4-10 intuitive words)
  * "connectorLabel" (uppercase verb)
  * Non-comparison scenes: 2-4 concrete analogy+tech "items" (title, subtitle, badge, accent, icon)
  * Comparison scenes: distinct "problemItems" (red) + "solutionItems" (emerald)
- Output STRICTLY valid JSON ONLY (zero markdown code fences or prose):

{
  "title": "Short intuitive project title",
  "hookText": "Sharp curiosity hook headline",
  "scenes": [
    {
      "index": 1,
      "narration": "Chai tapri pe 20 rupaye scan karte hi 6 servers bina paisa khoye kaise agree karte hain?",
      "ttsText": "चाय टपरी पे 20 रुपये scan करते ही 6 servers बिना पैसा खोये कैसे agree करते हैं?",
      "targetSeconds": ${avgSec},
      "motionPlan": {
        "sceneType": "hook_card",
        "pillTag": "THE CHALLENGE",
        "headline": "₹20 Scan, 6 Servers Zero Loss",
        "takeaway": "One dropped packet cannot vanish stuck money",
        "connectorLabel": "COORDINATES",
        "items": [
          { "title": "ravi@okaxis -> ₹20 Scan", "subtitle": "Simple tap over flaky mobile 4G", "badge": "USER", "accent": "cyan", "icon": "mobile" },
          { "title": "NPCI Air Traffic Control", "subtitle": "Syncs SBI & HDFC ledgers atomically", "badge": "SYNC", "accent": "amber", "icon": "globe" }
        ]
      }
    }
  ]
}`;
};
