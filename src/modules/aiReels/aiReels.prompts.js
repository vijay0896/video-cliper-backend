import {
  DIORAMA_ENVIRONMENTS,
  TECH_ICON_NAMES,
  VALID_ACTION_TYPES,
  VALID_ENTITY_TYPES,
  VALID_ITEM_ACCENTS,
  VALID_SCENE_TYPES,
  VISUAL_STYLES,
} from './aiReels.constants.js';

/**
 * @file aiReels.prompts.js
 * @description Analogy-first system-design storytelling prompts with conflict-solution arcs, mixed-script TTS, and strict 1:1 caption parity.
 */

/**
 * Computes balanced target scene count (4 to 8 meaty scenes) adapted naturally to the script's
 * paragraph/sentence structure and target duration without forcing extra padding scenes.
 * @param {number} [durationSeconds=45]
 * @param {number} [explicitCount]
 * @param {string} [script='']
 * @returns {number}
 */
export const resolveTargetSceneCount = (durationSeconds = 45, explicitCount, script = '') => {
  if (explicitCount && Number.isFinite(Number(explicitCount))) {
    return Math.max(4, Math.min(8, Math.round(Number(explicitCount))));
  }
  const paragraphCount = String(script || '')
    .split(/\n{2,}|\n/)
    .map((p) => p.trim())
    .filter(Boolean).length;
  const durationEstimate = Math.round(durationSeconds / 8);
  const naturalCount =
    paragraphCount >= 4 && paragraphCount <= 8 ? paragraphCount : durationEstimate;
  return Math.max(4, Math.min(8, naturalCount));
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
 * Shared mixed-script TTS + 1:1 caption parity instructions across 2D and 3D storyboards.
 * @param {'hinglish'|'hindi'|'english'} language
 * @returns {string}
 */
const buildParityRule = (language = 'hinglish') =>
  language === 'english'
    ? `AUDIO-CAPTION PARITY (CRITICAL):
Every scene MUST output BOTH "narration" and "ttsText" with the EXACT SAME spoken English sentence word-for-word in the exact same order.`
    : `MIXED-SCRIPT TTS & 1:1 HINGLISH PARITY (NON-NEGOTIABLE):
Every scene object MUST contain BOTH:
1. "narration": 100% matching Roman ${language === 'hindi' ? 'Hinglish/Hindi' : 'Hinglish'} shown word-for-word in on-screen WordCaptions.
2. "ttsText": Exact SAME sentence word-for-word in the exact same order, formatted in MIXED SCRIPT for natural Indian TTS delivery:
   - Write Hindi grammar/connector words in Devanagari ("का", "एक", "की तरह", "पैसे", "कैसे", "अगर", "तो", "लेकिन", "है", "हैं", "होता").
   - PRESERVE ENGLISH TECH NOUNS CLEANLY (NO BROKEN TRANSLITERATION): Keep common English tech words, states, and acronyms intact in clean English letters OR crisp unified phonetic Devanagari — for example: "timer", "system", "Switch", "Hold", "Pending", "Failed", "Handshake", "NPCI", "HSM", "Server", "Ledger", "GPay", "Reconciliation".
     * Good: "Auto-refund timer" (or "ऑटो-रिफंड टाइमर"), "Handshake", "Pending state", "Failed transaction".
     * NEVER split an English word into wrong Hindi pieces (e.g., NEVER split "timer" into "time aur" / "टाइम और")!
   - Example 1:
     "narration": "NPCI ka Switch ek Air Traffic Controller ki tarah kaam karta hai."
     "ttsText": "NPCI का Switch एक Air Traffic Controller की तरह काम करता है."
   - Example 2:
     "narration": "Tumhara PIN seedha SBI ke digital vault, yani HSM mein verify hota hai."
     "ttsText": "तुम्हारा PIN सीधा SBI के digital vault, यानी HSM में verify होता है."
   - Example 3:
     "narration": "24 ghante baad auto-refund timer trigger hote hi Pending paisa wapas aata hai."
     "ttsText": "24 घंटे बाद auto-refund timer trigger होते ही Pending पैसा वापस आता है."
   - NEVER translate "narration" into pure English when the audio is Hinglish/Hindi, and NEVER omit words between "narration" and "ttsText"!`;

/**
 * Builds a strict JSON storyboard planner prompt enforcing:
 * - 4-8 scenes adapting naturally to the user's script without invented ending scenes
 * - Strict script-boundary stop rule (never pad extra recap/CTA scenes past the last sentence)
 * - Mixed-Script `ttsText` preserving intact English tech nouns (e.g., timer, Switch, Pending, Handshake)
 * - 1:1 word-for-word parity between `narration` (Roman Hinglish) and `ttsText`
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
  const targetScenes = resolveTargetSceneCount(durationSeconds, sceneCount, script);
  const avgSec = Math.max(5, Math.min(12, Math.round(durationSeconds / targetScenes)));
  const parityRule = buildParityRule(language);

  return `You are a creative technical director & systems educator designing a 9:16 animated explainer reel in Remotion (${theme.label} theme).
Map the input script naturally into ~${targetScenes} clean scenes (typically 4 to 8 scenes matching paragraph/sentence flow, ~${avgSec}s each, without inventing padding slides).

INPUT SCRIPT:
"""
${script}
"""

STRICT SCRIPT-BOUNDARY & VERBATIM PRESERVATION RULE (CRITICAL):
- Map ONLY the sentences actually present in INPUT SCRIPT across your scenes in exact chronological order.
- NEVER drop, omit, paraphrase, summarize, or rewrite ANY words from INPUT SCRIPT — concatenating all scenes' "narration" fields must reproduce EVERY SINGLE WORD of INPUT SCRIPT verbatim.
- EVERY scene split/boundary MUST fall strictly at a full sentence stop ("." / "?" / "!") — NEVER cut mid-sentence across two scenes.
- STOP IMMEDIATELY ONCE THE FINAL SENTENCE OF INPUT SCRIPT IS ASSIGNED: NEVER invent or append an extra closing scene, unscripted "Architecture Takeaways" summary, or duplicate comment-CTA slide after the user's script ends!
- Only use "recap_list" layout on the final scene if the user's OWN final paragraph/sentence IS already a recap or closing CTA (map the user's own final CTA/question paragraph directly onto that last scene rather than adding another scene after it). If the script ends directly on a technical explanation or failure trace without a recap paragraph, end directly on the fitting sceneType ("architecture_flow", "layer_stack", "lookup_table", or "comparison_split").

${parityRule}

VISUAL STORYTELLING & ANALOGY RULES:
1. ANALOGY-FIRST CARDS & CONCRETE ENTITY FLOW:
   - Keep the SAME real-world entity/scenario running across scenes (e.g., ravi@okaxis -> ₹20 -> Air Traffic Controller / NPCI Switch -> Digital Vault / SBI HSM -> Two-Phase Ledger Commit).
   - Card titles & subtitles MUST highlight BOTH the intuitive analogy AND the concrete technical mechanism (e.g., title: "NPCI Switch", subtitle: "Air Traffic Controller for banks" — NEVER vague labels like "Client Request", "Account ID", "Bank Core").
2. CONFLICT -> SOLUTION PROGRESSION:
   - Showcase failure edge cases ("What if network drops mid-transfer?") in "comparison_split" or "architecture_flow" scenes rather than plain millisecond logs.
   - Maintain strict factual accuracy (e.g., encrypted PIN verified by issuing bank's HSM; never fake "Zero-Knowledge" claims).
3. SHARP ENGINEERING TAGS (NO FILLER):
   - If the final scene IS a user-scripted recap/CTA mapped to "recap_list", show 3-4 concrete takeaway cards reflecting the user's script (never prefix item titles with "1." / "2." because numbered badges render automatically).
   - Restrict "pillTag" to sharp intuitive/engineering tags such as: "THE CHALLENGE", "ANALOGY", "SECURITY VAULT", "FAILURE TRAP", "HOW IT RECOVERS", "INTERVIEW RECAP" (STRICTLY BAN "FINIS", "CONCLUSION", or motivational fluff).

AVAILABLE SCENE TYPES (never repeat the same sceneType on two consecutive scenes):
- "hook_card": Scene 1 curiosity hook card contrasting the simple everyday action vs the tough distributed constraint.
- "architecture_flow": 2-4 specific system nodes linked by animated packet arrows + short uppercase "connectorLabel".
- "layer_stack": Stacked vertical tiers (L1, L2, L3...) sliding in sequentially.
- "lookup_table": Monospace routing / ledger / state table with highlighted active match.
- "comparison_split": Contrasts Failure/Trap vs Production Solution with STRICTLY NON-DUPLICATE arrays:
  * "problemItems": 1-2 items ("accent": "red")
  * "solutionItems": 1-2 DIFFERENT items ("accent": "emerald")
- "recap_list": Use ONLY if the user's OWN final section is a recap or closing question CTA mapped directly from the script.

AVAILABLE ICONS (ONLY values from this list): ${JSON.stringify(TECH_ICON_NAMES)}
AVAILABLE ACCENTS (ONLY values from this list): ${JSON.stringify(VALID_ITEM_ACCENTS)}

STRICT JSON OUTPUT RULES:
- "scenes" length should sit cleanly between 4 and 8, guided naturally by INPUT SCRIPT's paragraphs/sentences (~${targetScenes} scenes — NEVER pad extra scenes after the final sentence).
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

/**
 * Builds a 3D Isometric Diorama storyboard prompt when `mode === 'isometric_3d'`.
 * Designs one persistent low-poly 3D World Map (`worldEntities` + `paths`) and scene-by-scene camera/action plans.
 *
 * @param {object} params
 * @param {string} params.script
 * @param {number} [params.durationSeconds=45]
 * @param {string} [params.dioramaEnvironment='midnight_city']
 * @param {'hinglish'|'hindi'|'english'} [params.language='hinglish']
 * @param {number} [params.sceneCount]
 * @returns {string}
 */
export const buildIsometricStoryboardPrompt = ({
  script,
  durationSeconds = 45,
  dioramaEnvironment = 'midnight_city',
  language = 'hinglish',
  sceneCount,
}) => {
  const envTheme = DIORAMA_ENVIRONMENTS[dioramaEnvironment] || DIORAMA_ENVIRONMENTS.midnight_city;
  const targetScenes = Math.max(5, Math.min(8, resolveTargetSceneCount(durationSeconds, sceneCount, script)));
  const avgSec = Math.max(5, Math.min(12, Math.round(durationSeconds / targetScenes)));
  const parityRule = buildParityRule(language);

  return `You are a creative 3D technical director & systems educator designing a 9:16 **3D Isometric Diorama Explainer Reel** in Remotion + Three.js (${envTheme.label} stage).
Map the input script naturally into 5 to 8 engaging scenes (aim for ${targetScenes} scenes, ~${avgSec}s each, total ~${durationSeconds}s).

INPUT SCRIPT:
"""
${script}
"""

STRICT SCRIPT-BOUNDARY & VERBATIM PRESERVATION RULE (CRITICAL):
- Map ONLY the sentences actually present in INPUT SCRIPT across your scenes in chronological order.
- NEVER drop, omit, paraphrase, summarize, or rewrite ANY words from INPUT SCRIPT — concatenating all scenes' "narration" fields must reproduce EVERY SINGLE WORD of INPUT SCRIPT verbatim.
- EVERY scene split MUST fall strictly at a full sentence stop ("." / "?" / "!") — NEVER slice mid-sentence.
- STOP IMMEDIATELY once the final sentence of INPUT SCRIPT is assigned — never invent extra ending/recap slides.

${parityRule}

3D WORLD MAP DESIGN RULES ("worldEntities" + "paths"):
- Design ONE cohesive 3D miniature stage centered around (x: 0, z: 0):
  * "worldEntities": 4 to 6 positioned low-poly props on the diorama board:
    - "id": short snake_case id (e.g., "user_app", "api_gateway", "token_bucket", "sbi_vault", "merchant_house")
    - "type": strictly one of ${JSON.stringify(VALID_ENTITY_TYPES)}
    - "label": short 1-3 word crisp label (e.g., "Ravi App", "Rate Limiter", "Token Bucket", "Core DB")
    - "x": float in [-4.0 .. 4.0], "z": float in [-4.0 .. 4.0] — keep at least 2.2 units distance between any two entities so props never overlap!
    - "color": vibrant accent hex matching ${envTheme.label} (e.g., "${envTheme.accentPrimary}", "${envTheme.accentSecondary}", "#10B981", "#A855F7", "#F59E0B")
  * "paths": 3 to 7 directed spline connections { "fromId": "...", "toId": "...", "color": "#38BDF8" } connecting entities seamlessly.

PER-SCENE 3D CAMERA, ANIMATION & HUD RULES ("dioramaPlan"):
For every scene (strictly VARY "actionType" across consecutive scenes — never repeat the same actionType back-to-back!):
- "focusEntityId": id from "worldEntities" that the isometric camera smoothly pans and zooms toward.
- "cameraZoom": float between 1.12 and 1.48 (vary smoothly across scenes so camera tracks the story dynamically).
- "actionType": strictly one of ${JSON.stringify(VALID_ACTION_TYPES)}:
  * "move_packet": animates a glowing 3D data sphere + trailing energy beam along the spline from actionData.fromId -> actionData.toId (ALWAYS provide concise "badgeText" like "google.com?" or "142.250.x.x")
  * "radar_pulse": emits expanding 3D concentric glowing rings around focusEntityId (ideal for DNS lookups, Anycast edge routing, cache checks; actionData.radius: 1.8..3.4)
  * "shield_lock": renders an animated glowing translucent 3D protective shield dome over focusEntityId with badgeText like "DNSSEC VERIFIED" or "HSM SEAL"
  * "gate_open" / "gate_block": animates a 3D boom-barrier arm + glowing status dome (actionData.badgeText: "200 OK", "TTL: 300s", or "429 BLOCKED")
  * "fill_bucket" / "drain_bucket": smoothly raises or drains glowing gold tokens inside a "bucket" entity (use actionData.fillRatio 0.0..1.0)
  * "highlight_entity": spotlights focusEntityId with a pulsing halo
- "actionData": { "fromId", "toId", "fillRatio", "radius", "badgeText" }
- "hudCard": rich upper-frame glassmorphic card shown above the 3D diorama:
  * "pillTag": numbered uppercase category tag (e.g. "01 · LOCAL CACHE", "04 · DNSSEC SEAL")
  * "title": bold 3-6 word headline
  * "metrics": STRICTLY 2 to 3 structured key-value status pills — e.g.:
    [
      { "label": "Query", "value": "google.com", "status": "info" },
      { "label": "Cache", "value": "MISS → ISP", "status": "warn" },
      { "label": "Latency", "value": "12 ms", "status": "ok" }
    ]
- "statusBarText": short 4-7 word bottom-left engineering takeaway pill.

Output STRICTLY valid JSON ONLY (zero markdown code fences or prose):

{
  "title": "Short 3D technical title",
  "hookText": "Sharp curiosity hook",
  "worldEntities": [
    { "id": "user_app", "type": "user", "label": "Ravi Client", "x": -3.2, "z": 2.4, "color": "${envTheme.accentSecondary}" },
    { "id": "api_gateway", "type": "gateway", "label": "API Gateway", "x": -0.2, "z": 0.4, "color": "${envTheme.accentPrimary}" },
    { "id": "token_bucket", "type": "bucket", "label": "Rate Bucket", "x": 2.6, "z": -1.2, "color": "#F59E0B" },
    { "id": "core_server", "type": "server", "label": "Core Service", "x": 3.0, "z": 2.2, "color": "#10B981" }
  ],
  "paths": [
    { "fromId": "user_app", "toId": "api_gateway", "color": "${envTheme.accentSecondary}" },
    { "fromId": "api_gateway", "toId": "token_bucket", "color": "#F59E0B" },
    { "fromId": "api_gateway", "toId": "core_server", "color": "#10B981" }
  ],
  "scenes": [
    {
      "index": 1,
      "narration": "Sample sentence matching exact input script words.",
      "ttsText": "Sample sentence mixed Devanagari और English शब्दों में.",
      "targetSeconds": ${avgSec},
      "dioramaPlan": {
        "focusEntityId": "api_gateway",
        "cameraZoom": 1.16,
        "actionType": "move_packet",
        "actionData": { "fromId": "user_app", "toId": "api_gateway", "badgeText": "google.com?" },
        "hudCard": {
          "pillTag": "01 · LOCAL CACHE",
          "title": "Browser Checks Local Cache",
          "metrics": [
            { "label": "Query", "value": "google.com", "status": "info" },
            { "label": "Cache", "value": "MISS → ISP", "status": "warn" },
            { "label": "Latency", "value": "12 ms", "status": "ok" }
          ]
        },
        "statusBarText": "Query routes to ISP recursive resolver"
      }
    }
  ]
}`;
};
