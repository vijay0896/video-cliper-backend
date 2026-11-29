import { TECH_ICON_NAMES, VALID_ITEM_ACCENTS, VALID_SCENE_TYPES, VISUAL_STYLES } from './aiReels.constants.js';

/**
 * @file aiReels.prompts.js
 * @description Founder/ad-rhythm tech scriptwriting & dual-track Devanagari/Roman Remotion storyboard prompts.
 */

/**
 * Builds a punchy product-ad / founder-explainer Reels script prompt calibrated to target spoken duration.
 * Uses short 6-10 word conversational urban Hinglish beats with zero long flat paragraphs.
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
      ? 'Write in natural urban conversational Hinglish (Hindi grammar + everyday English tech words — e.g., "Pehla... server load dekho. Doosra... cache hit kaise hota hai. Na line, na wait!").'
      : language === 'hindi'
        ? 'Write in crisp spoken Hindi (Devanagari script) keeping modern tech words natural and punchy.'
        : 'Write in crisp, punchy conversational Indian Tech English suitable for system-design Reels and Shorts.';

  return `You are a sharp Indian tech founder and ad-style explainer creator (inspired by Saurabh at Scale / ByteByteGo).
Write a ${durationSeconds}-second vertical Reel voiceover script explaining: "${topic}".

Rhythm & Pacing Style (CRITICAL):
- Write in punchy product-ad / founder-explainer rhythm: short 6 to 10 word conversational beats!
- Use crisp rhythmic transitions ("Pehla...", "Doosra...", "Na line, na wait...", "Seedha ek lookup!").
- ZERO long flat paragraphs or boring textbook definitions.
- Arc:
  1. Scroll-stopping real-world hook (3-4s)
  2. Exact naive bottleneck (why it breaks)
  3. Core architecture flow in crisp steps
  4. Punchy closing engineering takeaway

Requirements:
- Target length: strictly around ${approxWords} words (~${durationSeconds} seconds spoken).
- Delivery vibe: ${tone}.
- ${langRule}
- Output ONLY the spoken narration script text (NO stage directions, NO "[Scene 1]", NO markdown headings, NO hashtags, NO emojis).`;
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

DUAL-TRACK SPEECH & CAPTION REQUIREMENT (CRITICAL):
Every scene object MUST contain BOTH:
1. "narration": Clean Roman Hinglish (or original English) used strictly for on-screen WordCaptions (e.g., "Socho aapne UPI se ₹500 bheje, aur 2 second mein IMPS confirm ho gaya.").
2. "ttsText": Natural spoken version optimized for realistic Indian TTS pronunciation:
   - Write Hindi words in crisp Devanagari script while keeping common natural English tech words comfortable to speak (e.g., browser, server, cache, API gateway) OR phonetic Devanagari where needed.
   - Spell out tricky acronyms phonetically (e.g., "UPI" -> "यू पी आई", "IMPS" -> "आई एम पी एस", "DNS" -> "डी एन एस", "SQL" -> "एस क्यू एल").
   - Spell out numbers in spoken Hindi (e.g., "500" -> "पांच सौ", "₹500" -> "पांच सौ रुपये", "2 second" -> "दो सेकंड", "10M" -> "दस मिलियन").
   - Use commas (,) and dashes (—) for natural breathing micro-pauses and ad-explainer emphasis!

AVAILABLE SCENE TYPES (STRICTLY vary sceneType across consecutive scenes so visuals NEVER repeat back-to-back!):
- "hook_card": High-impact opening stat, question, or production challenge card (best for Scene 1).
- "architecture_flow": 2-4 system nodes connected by animated data-packet arrows with a short uppercase "connectorLabel" (e.g., "ROUTES TO", "VERIFIES", "PUBLISHES").
- "layer_stack": Stacked vertical architecture tiers sliding in sequentially with layer badges (e.g., L1 Edge, L2 Cache, L3 DB).
- "lookup_table": Monospace routing / shard / index lookup table rows with highlighted active match.
- "comparison_split": Contrasts Naive/Problem vs Production/Solution. ALWAYS return DISTINCT, NON-DUPLICATE arrays:
  * "problemItems": 1-2 items showing why the naive approach fails (each with "accent": "red")
  * "solutionItems": 1-2 DIFFERENT items showing how the production architecture solves it (each with "accent": "emerald")
  * NEVER duplicate identical titles across problemItems and solutionItems!
- "recap_list": Numbered key architectural takeaways popping in one by one (best for final scene).

AVAILABLE ICONS (use ONLY values from this list):
${JSON.stringify(TECH_ICON_NAMES)}

AVAILABLE ACCENTS (use ONLY values from this list):
${JSON.stringify(VALID_ITEM_ACCENTS)}

STRICT OUTPUT RULES:
1. "scenes" length must be between 3 and 16. Each "targetSeconds" must be between 3 and 20.
2. Every scene MUST include: "index", "narration", "ttsText", "targetSeconds", and "motionPlan":
   - "sceneType": one of ${JSON.stringify(VALID_SCENE_TYPES)} (NEVER use the same sceneType on two consecutive scenes!)
   - "pillTag": short UPPERCASE badge, 1-3 words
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
      "narration": "Socho aapne UPI se ₹500 bheje, aur 2 second mein confirm!",
      "ttsText": "सोचो — आपने यू पी आई से पांच सौ रुपये भेजे, और दो सेकंड में कन्फर्म!",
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
