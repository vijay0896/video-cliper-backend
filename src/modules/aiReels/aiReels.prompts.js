import { VISUAL_STYLES } from './aiReels.constants.js';

/**
 * Prompt builders for Gemini script writing and scene-by-scene visual storyboarding.
 */

/**
 * Builds prompt for generating a duration-calibrated viral Reels script from a topic.
 */
export const buildScriptWriterPrompt = ({ topic, durationSeconds = 45, language = 'hinglish', tone = 'energetic' }) => {
  const approxWords = Math.round(durationSeconds * 2.2);
  const langRule =
    language === 'hinglish'
      ? 'Write in natural conversational Hinglish (Roman Hindi + everyday English words, e.g., "Kya aap jaante ho..."), easy to read aloud for TTS.'
      : language === 'hindi'
        ? 'Write in crisp modern spoken Hindi (Devanagari script) suitable for viral Reels voiceover.'
        : 'Write in punchy, conversational modern English suitable for YouTube Shorts / Instagram Reels.';

  return `You are a viral short-form video scriptwriter.
Write a ${durationSeconds}-second vertical Reel/Short voiceover script about: "${topic}".

Requirements:
- Target length: strictly around ${approxWords} words (so it takes ~${durationSeconds} seconds when spoken aloud).
- Tone: ${tone}.
- ${langRule}
- Start immediately with a high-retention 3-second scroll-stopping hook.
- End with a punchy closing line or question.
- Output ONLY the spoken narration script text (no stage directions, no "[Scene 1]" labels, no markdown, no hashtags).`;
};

/**
 * Builds prompt to convert a raw script into timed visual scenes for 9:16 vertical Reel generation.
 */
export const buildStoryboardPrompt = ({ script, durationSeconds = 45, visualStyle = 'cinematic', sceneCount }) => {
  const styleDesc = VISUAL_STYLES[visualStyle] || VISUAL_STYLES.cinematic;
  const targetScenes = sceneCount || Math.max(3, Math.min(8, Math.round(durationSeconds / 8)));
  const avgSec = Math.max(4, Math.min(12, Math.round(durationSeconds / targetScenes)));

  return `You are an expert vertical short-film director and AI storyboard planner.
Convert the user's input script into a structured JSON storyboard for a 9:16 vertical Reel.

INPUT SCRIPT:
"""
${script}
"""

VISUAL STYLE DIRECTION (apply unless user's shot prompts already specify camera/lighting style):
${styleDesc}

INSTRUCTIONS (HANDLE BOTH INPUT TYPES):
- CASE A — Pre-structured Shot/Scene script (contains labels like "Shot 1:", "Scene 1:", "Image Prompt:", "Video + Audio Prompt:", timestamps like "(0-7 sec)", or quoted dialogues):
  * Keep the EXACT number of Shots/Scenes defined by the user.
  * For "narration": extract ONLY the spoken voiceover/character dialogues (e.g., quoted Hindi/English speech lines). NEVER include camera directions, "Image Prompt", "Audio:", or SFX descriptions inside "narration". If a shot has multiple dialogues, combine them naturally as spoken lines.
  * For "visualPrompt": preserve and merge the user's rich Image Prompt + Video visual/motion description into a vivid 9:16 scene prompt (without text/subtitles).
  * For "targetSeconds": use the duration implied by the shot's timestamp range (clamped 3-15 seconds).
- CASE B — Plain voiceover script (paragraph of spoken text):
  * Split smoothly into ~${targetScenes} sequential scenes (~${avgSec}s each, total ~${durationSeconds}s) preserving the exact spoken words in "narration".
  * Write detailed 9:16 visual descriptions in English for "visualPrompt" keeping characters & mood cohesive.
- ALSO ALWAYS generate a "sketchPlan" object for every scene so whiteboard/sketch animated explainer videos work seamlessly:
  * "layout": "flow" | "compare" | "checklist"
  * "headerLabel": bold 2-4 word UPPERCASE step title (e.g., "PACKETS & NUMBERING")
  * "connectorLabel": short uppercase verb between nodes (e.g., "SPLITS INTO", "SENDS ACK", "VERIFIES")
  * "takeaway": crisp 4-7 word highlight takeaway under the diagram
  * "nodes": 2 or 3 sequential visual concept boxes, each with:
    - "icon": strictly one of ["laptop","server","envelope","packet","person","shield","lock","bank","cloud","globe","rocket","lightbulb","warning","check","chart","phone","handshake","database","brain","clock"]
    - "label": concise bold label (max 22 chars)
    - "sublabel": short explanation snippet (max 32 chars)
    - "color": "blue" | "orange" | "teal" | "yellow" | "red"

STRICT OUTPUT RULES:
1. "motion" must be one of: "zoom_in", "zoom_out", "pan_up", "pan_down".
2. "targetSeconds" must be an integer between 3 and 15.
3. "hookText" must be a catchy 3–7 word headline suitable for the top of the reel.
4. Output STRICTLY valid JSON ONLY (no markdown fences, no commentary):

{
  "title": "Short project title",
  "hookText": "Catchy 3-7 word hook headline",
  "scenes": [
    {
      "index": 1,
      "narration": "Only the spoken dialogue/voiceover for scene 1",
      "visualPrompt": "Vertical 9:16 cinematic shot of ...",
      "motion": "zoom_in",
      "targetSeconds": ${avgSec},
      "sketchPlan": {
        "layout": "flow",
        "headerLabel": "PACKETS & NUMBERING",
        "connectorLabel": "SPLITS INTO",
        "takeaway": "Zero data loss — Sahi order!",
        "nodes": [
          { "icon": "laptop", "label": "Your Request", "sublabel": "Photo ya download start", "color": "blue" },
          { "icon": "packet", "label": "Numbered Packets", "sublabel": "#1, #2, #3 sent safely", "color": "orange" },
          { "icon": "shield", "label": "TCP Guarantee", "sublabel": "Destination par order", "color": "teal" }
        ]
      }
    }
  ]
}`;
};
