import { TECH_ICON_NAMES, VALID_ITEM_ACCENTS, VALID_SCENE_TYPES, VISUAL_STYLES } from './aiReels.constants.js';

/**
 * @file aiReels.prompts.js
 * @description System-design & tech explainer Gemini prompt builders for scriptwriting and Remotion motionPlan storyboarding.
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
  const approxWords = Math.round(durationSeconds * 2.3);
  const langRule =
    language === 'hinglish'
      ? 'Write in crisp natural conversational Hinglish (Roman Hindi + real English tech terms like latency, database, cache, API, throughput — e.g., "Socho aapne UPI se ₹500 bheje aur 2 second mein payment confirm ho gaya..."), easy to pronounce clearly for neural TTS.'
      : language === 'hindi'
        ? 'Write in modern spoken Hindi (Devanagari script) keeping standard technical terms natural and readable for neural voiceover.'
        : 'Write in crisp, high-retention conversational Indian Tech English suitable for system-design Reels and YouTube Shorts.';

  return `You are a top tech & system-design short-form creator (style: punchy visual explainers like ByteByteGo / Saurabh at Scale).
Write a ${durationSeconds}-second vertical Reel/Short voiceover script explaining: "${topic}".

Narrative Structure (STRICTLY follow this arc):
1. Real-World Hook (first 3-5 seconds): relatable scenario, surprising scale number, or real engineering failure.
2. Why the Naive Approach Fails: pinpoint the exact bottleneck (locking, O(N) scan, single DB overload, cold start, etc.).
3. Core Architecture Solution: explain step-by-step how real production systems solve it cleanly using clear layers/flows/lookup mechanisms.
4. Crisp Takeaway: memorable 1-line engineering insight or interview punchline.

Requirements:
- Target word count: strictly around ${approxWords} words (spoken naturally in ~${durationSeconds}s).
- Delivery tone: ${tone}.
- ${langRule}
- Output ONLY the spoken narration script text (NO stage directions, NO "[Scene 1]", NO markdown headings, NO hashtags, NO emojis).`;
};

/**
 * Builds a strict JSON storyboard planner prompt outputting Remotion-ready `motionPlan` cards per scene.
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
  const targetScenes = sceneCount || Math.max(4, Math.min(14, Math.round(durationSeconds / 7)));
  const avgSec = Math.max(4, Math.min(12, Math.round(durationSeconds / targetScenes)));

  return `You are an expert technical director designing an animated 9:16 system-design & architecture explainer video for Remotion (${theme.label} dark-tech theme).
Break the input script into ${targetScenes} tight, visually distinct animated scenes (~${avgSec}s each, total ~${durationSeconds}s).

INPUT SCRIPT:
"""
${script}
"""

AVAILABLE SCENE TYPES (STRICTLY vary sceneType across consecutive scenes so visuals NEVER repeat the same layout back-to-back!):
- "hook_card": High-impact opening stat, question, or production challenge card (best for Scene 1).
- "architecture_flow": 2-4 system nodes connected by animated data-packet arrows with a short uppercase "connectorLabel" (e.g., "ROUTES TO", "VERIFIES", "PUBLISHES").
- "layer_stack": Stacked vertical architecture tiers sliding in sequentially with layer badges (e.g., L1 Edge, L2 Cache, L3 DB).
- "lookup_table": Monospace routing / shard / index lookup table rows with highlighted active match.
- "comparison_split": Left vs Right cards contrasting Naive/Problem ("red") vs Production/Solution ("emerald").
- "recap_list": Numbered key architectural takeaways popping in one by one (best for final scene).

AVAILABLE ICONS (use ONLY values from this list):
${JSON.stringify(TECH_ICON_NAMES)}

AVAILABLE ACCENTS (use ONLY values from this list):
${JSON.stringify(VALID_ITEM_ACCENTS)}

STRICT OUTPUT RULES:
1. Preserve the spoken script faithfully across "scenes[].narration" in natural chronological chunks (no stage directions inside narration).
2. "scenes" length must be between 3 and 16. Each "targetSeconds" must be between 3 and 20.
3. Every scene MUST include a complete "motionPlan":
   - "sceneType": one of ${JSON.stringify(VALID_SCENE_TYPES)} (NEVER use the same sceneType on two consecutive scenes!)
   - "pillTag": short UPPERCASE badge, 1-3 words (e.g., "INTERVIEW Q", "PROBLEM", "LAYER STACK", "SHARD LOOKUP", "CORE FLOW", "RECAP")
   - "headline": bold 3-7 word technical title for the top stage
   - "takeaway": short 4-9 word highlight strip shown below the diagram
   - "connectorLabel": short uppercase verb between nodes (used in architecture_flow, optional otherwise)
   - "items": 2 to 5 structured visual cards, each with:
     - "title": concise component/point name (2-5 words)
     - "subtitle": crisp detail/metric/explanation (2-8 words)
     - "badge": short tag like "L1", "O(1)", "FAILS", "FAST", "SYNC" (1-2 words, optional)
     - "accent": "cyan" | "amber" | "emerald" | "red" | "violet"
     - "icon": one of the allowed icons above
4. Output STRICTLY valid JSON ONLY (no markdown backticks, no prose before or after JSON):

{
  "title": "Short project title",
  "hookText": "Catchy 3-7 word hook headline",
  "scenes": [
    {
      "index": 1,
      "narration": "Exact spoken lines for scene 1",
      "targetSeconds": ${avgSec},
      "motionPlan": {
        "sceneType": "hook_card",
        "pillTag": "SYSTEM DESIGN",
        "headline": "Why 10M Requests Crash Single DB",
        "takeaway": "One DB cannot scale past 5K writes/sec",
        "connectorLabel": "OVERLOADS",
        "items": [
          { "title": "10M Active Users", "subtitle": "Peak spike hits checkout", "badge": "TRAFFIC", "accent": "cyan", "icon": "globe" },
          { "title": "Single SQL Master", "subtitle": "Lock contention & CPU 100%", "badge": "BOTTLENECK", "accent": "red", "icon": "warning" }
        ]
      }
    }
  ]
}`;
};
