import { TECH_ICON_NAMES, VALID_ITEM_ACCENTS, VALID_SCENE_TYPES, VISUAL_STYLES } from './aiReels.constants.js';

/**
 * @file aiReels.prompts.js
 * @description System-design & tech explainer Gemini prompt builders with Dual-Track narration/ttsText and Remotion motionPlan storyboarding.
 */

/**
 * Builds a punchy tech / system-design explainer script prompt calibrated to target spoken duration.
 * Structure: Real-world hook -> why naive approach fails -> core architecture -> crisp takeaway.
 * @param {object} params
 * @param {string} params.topic
 * @param {number} [params.durationSeconds=45]
 * @param {'hinglish'|'hindi'|'english'} [params.language='hinglish']
 * @param {'energetic'|'storytelling'|'suspense'|'calm'} [params.tone='energetic']
 * @returns {string}
 */
export const buildScriptWriterPrompt = ({
  topic,
  durationSeconds = 45,
  language = 'hinglish',
  tone = 'energetic',
}) => {
  const approxWords = Math.round(durationSeconds * 2.4);
  const langRule =
    language === 'hinglish'
      ? 'Write in crisp, conversational Roman Hinglish (Roman Hindi + everyday English engineering terms like latency, switch, cache, ledger, shard — e.g., "Socho aapne UPI se ₹500 bheje, aur 2 second mein payment confirm ho gaya...").'
      : language === 'hindi'
        ? 'Write in modern spoken Hindi (Devanagari script) keeping standard technical terms crisp and natural.'
        : 'Write in crisp, high-retention conversational Indian Tech English suitable for system-design Reels and YouTube Shorts.';

  return `You are a top tech & system-design short-form creator (style: punchy visual explainers like ByteByteGo / Saurabh at Scale).
Write a ${durationSeconds}-second vertical Reel/Short voiceover script explaining: "${topic}".

Narrative Structure (STRICTLY follow this arc):
1. Real-World Hook (first 3-5 seconds): relatable scenario, surprising scale number, or real engineering failure.
2. Why the Naive Approach Fails: pinpoint the exact bottleneck (locking, O(N) scan, single DB overload, batch queue delay, etc.).
3. Core Architecture Solution: explain step-by-step how production systems solve it cleanly using layers, routing, caching, or atomic flows.
4. Crisp Takeaway: memorable 1-line engineering insight or interview punchline.

Requirements:
- Target word count: strictly around ${approxWords} words (spoken naturally in ~${durationSeconds}s).
- Delivery tone: ${tone} (fast-paced, engaging, crisp sentences).
- ${langRule}
- Output ONLY the spoken script text (NO stage directions, NO "[Scene 1]", NO markdown headings, NO hashtags, NO emojis).`;
};

/**
 * Builds a strict JSON storyboard planner prompt outputting Dual-Track (`narration` + `ttsText`) and Remotion-ready `motionPlan`.
 * @param {object} params
 * @param {string} params.script
 * @param {number} [params.durationSeconds=45]
 * @param {string} [params.visualStyle='dark_tech']
 * @param {number} [params.sceneCount]
 * @returns {string}
 */
export const buildStoryboardPrompt = ({
  script,
  durationSeconds = 45,
  visualStyle = 'dark_tech',
  sceneCount,
}) => {
  const theme = VISUAL_STYLES[visualStyle] || VISUAL_STYLES.dark_tech;
  const targetScenes = sceneCount || Math.max(4, Math.min(14, Math.round(durationSeconds / 6.5)));
  const avgSec = Math.max(4, Math.min(12, Math.round(durationSeconds / targetScenes)));

  return `You are an expert technical director designing an animated 9:16 system-design & architecture explainer video for Remotion (${theme.label} theme).
Break the input script into ${targetScenes} tight, visually distinct animated scenes (~${avgSec}s each, total ~${durationSeconds}s).

INPUT SCRIPT:
"""
${script}
"""

DUAL-TRACK SPEECH & CAPTION REQUIREMENT (CRITICAL FOR NATURAL PRONUNCIATION):
Every scene object MUST contain BOTH:
1. "narration": Clean Roman Hinglish (or original English) line used ONLY for crisp on-screen WordCaptions (e.g., "Socho aapne UPI se ₹500 bheje, aur 2 second mein IMPS se fast confirm ho gaya.").
2. "ttsText": Natural spoken Devanagari Hindi phonetics of the EXACT SAME line for Neural TTS voiceover:
   - Convert ALL Hindi/Hinglish words cleanly into natural spoken Devanagari.
   - Spell out tech acronyms letter-by-letter phonetically so TTS never slurs or mispronounces them (e.g., "IMPS" -> "आई एम पी एस", "UPI" -> "यू पी आई", "API" -> "ए पी आई", "DNS" -> "डी एन एस", "SQL" -> "एस क्यू एल", "ACID" -> "एसिड", "H3" -> "एच थ्री").
   - Transliterate tricky English loanwords phonetically (e.g., "naive" -> "नाइव", "latency" -> "लेटेंसी", "shard" -> "शार्ड", "cache" -> "कैश", "router" -> "राउटर").
   - Spell out numbers naturally in spoken Hindi (e.g., "500" -> "पांच सौ", "2 second" -> "दो सेकंड", "10M" -> "दस मिलियन", "₹500" -> "पांच सौ रुपये").
   - Include natural commas (,) for crisp conversational micro-pauses!

AVAILABLE SCENE TYPES (STRICTLY vary sceneType across consecutive scenes so visuals NEVER repeat back-to-back!):
- "hook_card": High-impact opening stat, question, or production challenge card (best for Scene 1).
- "architecture_flow": 2-4 system nodes connected by animated data-packet arrows with a short uppercase "connectorLabel" (e.g., "ROUTES TO", "VERIFIES", "PUBLISHES").
- "layer_stack": Stacked vertical architecture tiers sliding in sequentially with layer badges (e.g., L1 Edge, L2 Cache, L3 DB).
- "lookup_table": Monospace routing / shard / index lookup table rows with highlighted active match.
- "comparison_split": Contrasts Naive/Problem vs Production/Solution. For "comparison_split", ALWAYS return DISTINCT, NON-DUPLICATE arrays:
  * "problemItems": 1-2 items showing why the naive approach fails (each with "accent": "red")
  * "solutionItems": 1-2 DIFFERENT items showing how the production architecture solves it (each with "accent": "emerald")
  * NEVER copy or repeat the same item title across problemItems and solutionItems!
- "recap_list": Numbered key architectural takeaways popping in one by one (best for final scene).

AVAILABLE ICONS (use ONLY values from this list):
${JSON.stringify(TECH_ICON_NAMES)}

AVAILABLE ACCENTS (use ONLY values from this list):
${JSON.stringify(VALID_ITEM_ACCENTS)}

STRICT OUTPUT RULES:
1. "scenes" length must be between 3 and 16. Each "targetSeconds" must be between 3 and 20.
2. Every scene MUST include: "index", "narration", "ttsText", "targetSeconds", and "motionPlan":
   - "sceneType": one of ${JSON.stringify(VALID_SCENE_TYPES)} (NEVER use the same sceneType on two consecutive scenes!)
   - "pillTag": short UPPERCASE badge, 1-3 words (e.g., "INTERVIEW Q", "BOTTLENECK", "LAYER STACK", "SHARD LOOKUP", "CORE FLOW", "RECAP")
   - "headline": bold 3-7 word technical title for the top stage
   - "takeaway": short 4-9 word highlight strip shown below the diagram
   - "connectorLabel": short uppercase verb between nodes (used in architecture_flow, optional otherwise)
   - For non-comparison scenes: provide "items" (2 to 4 distinct visual cards with title, subtitle, badge, accent, icon).
   - For "comparison_split": provide BOTH "problemItems" (red) and "solutionItems" (emerald) with ZERO overlapping/duplicate titles!
3. Output STRICTLY valid JSON ONLY (no markdown backticks, no prose before or after JSON):

{
  "title": "Short project title",
  "hookText": "Catchy 3-7 word hook headline",
  "scenes": [
    {
      "index": 1,
      "narration": "Socho aapne UPI se ₹500 bheje aur 2 second mein confirm ho gaya.",
      "ttsText": "सोचो आपने यू पी आई से पांच सौ रुपये भेजे, और दो सेकंड में कन्फर्म हो गया!",
      "targetSeconds": ${avgSec},
      "motionPlan": {
        "sceneType": "hook_card",
        "pillTag": "SYSTEM DESIGN",
        "headline": "How UPI Settles in 2 Seconds",
        "takeaway": "Real-time switch handles 500M+ daily txns",
        "connectorLabel": "TRIGGERS",
        "items": [
          { "title": "₹500 Instant Transfer", "subtitle": "Confirmed in under 2 seconds", "badge": "LIVE", "accent": "cyan", "icon": "rocket" },
          { "title": "500+ Banks Synced", "subtitle": "Zero manual clearing delay", "badge": "SCALE", "accent": "amber", "icon": "globe" }
        ]
      }
    }
  ]
}`;
};
