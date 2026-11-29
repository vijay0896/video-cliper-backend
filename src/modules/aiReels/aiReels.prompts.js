import {
  DIORAMA_ENVIRONMENTS,
  TECH_ICON_NAMES,
  VALID_ACTION_TYPES,
  VALID_ENTITY_TYPES,
  VALID_HUD_WIDGET_TYPES,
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
 * Builds a 3D Isometric Diorama Art-Director prompt when `mode === 'isometric_3d'`.
 * Crafts a 3-zone 14x14 low-poly 3D World Map, cinematic camera zooms/azimuths, and 6 distinct interactive HUD widgets.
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

  return `You are a lead **3D Art Director & Motion Designer** creating a studio-grade 9:16 **3D Isometric Diorama + Interactive UI Simulator Reel** in Three.js (${envTheme.label} environment).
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

1. 3-ZONE 3D WORLD MAP DESIGN ("worldEntities" + "paths" on 14x14 board x:[-5.5..5.5], z:[-5.5..5.5]):
- Recommend the best environment theme in "recommendedEnvironment" ("midnight_city" | "warm_studio" | "cyber_grid") matching the topic vibe (active stage: "${dioramaEnvironment}").
- Design 4 to 6 distinct composite 3D props distributed cleanly across 3 logical zones (at least 2.4 units spacing so zero props collide):
  * Zone 1 (Client / Edge, x: -5.2 to -2.2): e.g. "device_screen" (3D angled smartphone/laptop displaying mini app UI via "screenUi": { title, subtitle, actionLabel, status }), "character_desk", "rider_vehicle", or "house_building"
  * Zone 2 (Gateway / Logic, x: -1.6 to 1.6): e.g. "server_gate" (multi-story server + rooftop sign + animated red/white barrier arm) or "token_bucket" (metallic bucket with gold token stack)
  * Zone 3 (Backend / Cluster, x: 2.2 to 5.2): e.g. "server_cluster" (central hub cylinder wired to 3 satellite racks) or "token_bucket" / "server_gate"
- Allowed prefab types (PICK VARIED TYPES matching the topic — NEVER make everything plain servers!):
  "device_screen", "server_gate", "token_bucket", "character_desk", "rider_vehicle", "server_cluster", "house_building"
- "paths": 3 to 7 paved 3D roads with dashed lane markings { "fromId": "...", "toId": "...", "color": hex }.

2. CINEMATIC CAMERA & 3D ACTION CHOREOGRAPHY ("dioramaPlan"):
- Never leave the camera static! Vary zoom and angle cleanly across scenes:
  * "cameraZoom": 1.05 (wide 3-zone overview) -> 1.65 (medium building action) -> 2.15 (tight close-up on "device_screen", "character_desk", or "token_bucket")
  * "azimuthOffset": float in [-12 .. +12] degrees for subtle cinematic orbit shifts between scenes
- Never repeat the same "actionType" consecutively! Choose from:
  "move_packet" (or "route_travel" for rider_vehicle), "fill_bucket", "drain_bucket", "gate_open", "gate_block", "shield_lock", "radar_pulse", "highlight_entity".
- Provide concise "actionData": { "fromId", "toId", "fillRatio": 0..1, "radius": 1.8..3.4, "badgeText": "200 OK" / "429 BLOCKED" / "4 / 5" / "google.com?" }.

3. 6 INTERACTIVE UI SIMULATOR WIDGETS ("hudWidget" — STRICTLY VARY across consecutive scenes!):
Every scene MUST specify a crisp upper-frame "hudWidget" using a DIFFERENT "type" from consecutive scenes:
1. "phone_mockup": { "type": "phone_mockup", "pillTag", "title", "appTitle", "appStatus": "ok"|"danger"|"warn", "appAmount": "₹20 PAID", "badge": "CONFIRMED" }
2. "slot_counter": { "type": "slot_counter", "pillTag", "title", "badge": "RETRY 5 / 6", "slots": [{ "label": "1", "ok": true }, ..., { "label": "6", "ok": false }] }
3. "timeline_scrubber": { "type": "timeline_scrubber", "pillTag", "title", "events": [{ "time": "0.2s", "label": "QR Scan", "status": "info" }, { "time": "0.8s", "label": "Switch Route", "status": "warn" }, { "time": "2.0s", "label": "Settled", "status": "ok" }] }
4. "code_inspector": { "type": "code_inspector", "pillTag", "title", "badge": "REDIS STATE", "codeLines": ["KEY: user_104", "TOKENS: 2 / 5", "TTL: \"300s\""] }
5. "math_formula": { "type": "math_formula", "pillTag", "title", "pinDigits": ["•", "•", "•", "•"], "formulaSteps": ["10,000 REQ", "÷ 5 NODES", "= 2,000/s"] }
6. "recap_checklist": { "type": "recap_checklist", "pillTag", "title", "checklist": [{ "label": "Step 1", "value": "Token Check", "status": "ok" }, ...] }

Also populate "hudCard": { "pillTag", "title", "metrics": [...] } identically as compact summary fallback and "statusBarText" (4-7 word takeaway pill).

Output STRICTLY valid JSON ONLY (zero markdown code fences or prose):

{
  "title": "Short 3D art-directed title",
  "hookText": "Sharp curiosity hook",
  "recommendedEnvironment": "${dioramaEnvironment}",
  "worldEntities": [
    { "id": "user_phone", "type": "device_screen", "label": "Ravi GPay", "x": -4.0, "z": 2.2, "color": "#38BDF8", "screenUi": { "title": "₹20 Pay", "subtitle": "ravi@okaxis", "actionLabel": "PIN LOCKED", "status": "ok" } },
    { "id": "npci_gate", "type": "server_gate", "label": "NPCI Switch", "x": -0.2, "z": 0.4, "color": "#F97316" },
    { "id": "rate_bucket", "type": "token_bucket", "label": "Token Bucket", "x": 0.6, "z": -3.2, "color": "#F59E0B" },
    { "id": "bank_cluster", "type": "server_cluster", "label": "Bank HSM", "x": 4.2, "z": 1.6, "color": "#10B981" }
  ],
  "paths": [
    { "fromId": "user_phone", "toId": "npci_gate", "color": "#38BDF8" },
    { "fromId": "npci_gate", "toId": "rate_bucket", "color": "#F59E0B" },
    { "fromId": "npci_gate", "toId": "bank_cluster", "color": "#10B981" }
  ],
  "scenes": [
    {
      "index": 1,
      "narration": "Sample sentence matching exact input script words.",
      "ttsText": "Sample sentence mixed Devanagari और English शब्दों में.",
      "targetSeconds": ${avgSec},
      "dioramaPlan": {
        "focusEntityId": "user_phone",
        "cameraZoom": 1.95,
        "azimuthOffset": -8,
        "actionType": "move_packet",
        "actionData": { "fromId": "user_phone", "toId": "npci_gate", "badgeText": "₹20 TXN" },
        "hudWidget": {
          "type": "phone_mockup",
          "pillTag": "01 · DEVICE TRIGGER",
          "title": "Scan Triggers Encrypted Request",
          "appTitle": "ravi@okaxis -> Chai Stall",
          "appAmount": "₹20.00",
          "appStatus": "warn",
          "badge": "ROUTING"
        },
        "hudCard": {
          "pillTag": "01 · DEVICE TRIGGER",
          "title": "Scan Triggers Encrypted Request",
          "metrics": [
            { "label": "Handle", "value": "ravi@okaxis", "status": "info" },
            { "label": "Status", "value": "ROUTING", "status": "warn" }
          ]
        },
        "statusBarText": "Phone sends signed payment request to Switch"
      }
    }
  ]
}`;
};
