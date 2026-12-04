import { env } from '../../config/env.js';
import {
  DEFAULT_BRAND_HANDLE,
  DEFAULT_VISUAL_STYLE,
  DIORAMA_ENVIRONMENTS,
  SYSTEM_ASSET_KEYS,
  TECH_ICON_NAMES,
  VALID_ACTION_TYPES,
  VALID_ENTITY_TYPES,
  VALID_HUD_WIDGET_TYPES,
  VALID_ITEM_ACCENTS,
  VALID_SCENE_TYPES,
  VALID_VISUALIZER_TYPES,
  VISUAL_STYLES,
} from './aiReels.constants.js';

/**
 * @file aiReels.prompts.js
 * @description Analogy-first system-design storytelling prompts with conflict-solution arcs, mixed-script TTS, and strict 1:1 caption parity.
 */

/**
 * Computes snappy micro-beat scene count (~1 scene per 4.5-6.5s of audio, 6-16 scenes)
 * matching reference tech explainers so every visual transition stays dynamic.
 * @param {number} [durationSeconds=45]
 * @param {number} [explicitCount]
 * @param {string} [script='']
 * @returns {number}
 */
export const resolveTargetSceneCount = (durationSeconds = 45, explicitCount, script = '') => {
  const maxForDuration = Math.max(6, Math.min(16, Math.ceil(durationSeconds / 4.5)));
  if (explicitCount && Number.isFinite(Number(explicitCount))) {
    return Math.max(4, Math.min(maxForDuration, Math.round(Number(explicitCount))));
  }
  const paragraphCount = String(script || '')
    .split(/\n{2,}|\n/)
    .map((p) => p.trim())
    .filter(Boolean).length;
  const durationEstimate = Math.round(durationSeconds / 5.5);
  const naturalCount =
    paragraphCount >= 4 && paragraphCount <= maxForDuration && Math.abs(paragraphCount - durationEstimate) <= 2
      ? paragraphCount
      : durationEstimate;
  return Math.max(5, Math.min(maxForDuration, naturalCount));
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
const resolveBrandTokens = (brandHandle) => {
  const raw = String(brandHandle || '').trim() || env.AI_REELS_BRAND_HANDLE || DEFAULT_BRAND_HANDLE;
  const withAt = raw.startsWith('@') ? raw : `@${raw}`;
  const bare = withAt.slice(1);
  const spoken = bare.replace(/\./g, ' ');
  return { withAt, bare, upper: withAt.toUpperCase(), spoken };
};

export const buildScriptWriterPrompt = ({
  topic,
  durationSeconds = 45,
  language = 'hinglish',
  tone = 'founder_explainer',
  mode = 'tech_explainer',
  animationStyle = '',
  brandHandle,
}) => {
  const brand = resolveBrandTokens(brandHandle);
  if (mode === 'code_challenge' || animationStyle === 'code_challenge') {
    const challengeLangRule =
      language === 'english'
        ? 'Write in crisp, punchy conversational English.'
        : language === 'hindi'
          ? 'Write in punchy spoken Hindi + English code terms.'
          : 'Write 100% in punchy, natural urban Roman Hinglish (Hindi grammar + English coding terms).';

    return `You are a Staff Engineer creating a viral 15–20 second 9:16 Coding Output Challenge Reel on: "${topic}".

RULES:
- Total length: strictly 35 to 48 words (~15–20 seconds spoken).
- Beat 1 (Hook, 0–2s): Open with a bold challenge hook (e.g., "95% developers yahan fail ho jaate hain!").
- Beat 2 (Code Read, 2–8s): Briefly walk through the tricky 2–4 line code snippet in "${topic}" without giving away the answer.
- Beat 3 (Options & Suspense, 8–18s): Ask "Option A, B, C ya D — output kya hoga? Paanch second hain, comment mein apna answer daalo!"
- Delivery tone: ${tone}.
- ${challengeLangRule}
- Output ONLY the clean spoken script text (NO code blocks, NO "[Scene 1]", NO emojis, NO hashtags).`;
  }

  const approxWords = Math.round(durationSeconds * 2.4);
  const langRule =
    language === 'hinglish'
      ? 'STRICT HINGLISH RULE: Write 100% in natural urban conversational Roman Hinglish (Hindi grammar + everyday English tech words — e.g., "10,000 req/sec aa gayi toh server bina crash hue kaise bachoge?"). NEVER translate whole lines into dry textbook English.'
      : language === 'hindi'
        ? 'Write in conversational spoken Hindi (Devanagari grammar + natural English tech words like Redis, Rate Limiter, Server, Token Bucket).'
        : 'Write in crisp, engaging conversational Indian Tech English with concrete numbers and system scenarios.';

  return `You are a Staff Systems Engineer writing a viral ${durationSeconds}-second 9:16 tech reel (Under The Hood / System Design 101 style) explaining strictly ONE topic: "${topic}".

1. STRICT SINGLE-TOPIC & SINGLE-DOMAIN DISCIPLINE (ZERO CROSS-TOPIC DRIFT):
- Stay 100% focused on "${topic}" and its exact technical domain from the first word to the last word!
- Every paragraph, analogy, example identifier, and failure edge case MUST belong 100% to the requested topic's domain.
- NEVER inject banking/payment concepts (such as "T+1 reconciliation", "paise debit", "UPI switch", or "HSM") into non-payment topics like OTP Rate Limiting, DNS, Caching, Indexing, or Deployments!
- Only discuss payment/bank flows if "${topic}" itself is a payments/fintech topic; otherwise use strictly domain-native edge cases (e.g., for OTP Rate Limiting: Redis outage Fail-Open vs Fail-Closed, IP/NAT collisions, OTP expiry TTL; for Caching: Thundering Herd, stale TTL).

2. NARRATIVE ARC (Story Character Hook -> Visible Naive Break -> One-Analogy-Per-Beat -> Rule Cheat Sheet & Quiz Loop):
- Beat 1 — Concrete Human/Product Story Hook (0–5s): Open immediately inside a relatable scenario with a named character or concrete failure ("${topic}" — e.g. "Rahul Pune se Bangalore shift hua... Boss ne pucha pichle saal Pune mein kitni biryani biki?", "1 cache key expire aur 1 lakh requests seedha DB pe!", "OTP 5 baar galat daala aur app bolta hai 30 minute ruko"). NEVER start with "Aaj hum seekhenge...".
- Beat 2 — Naive Mistake with Sharp Contrast & Numbers (5–18s): Show what breaks if done naively, using 4–8 word punch contrasts ("Data galat nahi tha. Model galat tha.", "2 second mein 200 requests!", "Full scan = 1,300 ms latency, memory crash!").
- Beat 3 — Core Mechanism + Edge Case (18–45s): Explain 1 mechanism per short beat, pairing every technical concept with a 3-5 word everyday analogy ("1 letter = 1 dibba", "Strict spreadsheet", "Purani row mat chhedo, nayi add karo", "Ek fetch karega, baaki wait") and real concrete identifiers ("otp:+9198765 -> count: 3, ttl: 60s", "429 Too Many Requests", "Redis INCR + EXPIRE", "17K/s -> 1.3K/s"). Strictly ban vague filler like "System Burnout" or "Digital Diary Tracking".
- Beat 4 — Decision Cheat-Sheet + Quiz Question + CTA (45–60s): Close with a sharp 3-rule cheat-sheet or interview takeaway + ONE concrete scenario quiz question or "Follow ${brand.withAt}" CTA to drive comments (NEVER say "SUBSCRIBE", never say "Debunk", zero motivational fluff like "Keep building").

3. COPY PRECISION, RHYTHM & WORD BUDGET:
- Prefer accurate engineering verbs ("Decode", "Trace", "Visualize") — NEVER use the word "Debunk".
- Keep "${brand.bare}" / "${brand.withAt}" cleanly spaced from surrounding words if mentioned (e.g., "${brand.bare} ko follow karo" for narration captions, while "ttsText" will convert "${brand.bare}" to "${brand.spoken}" for smooth speech).
- Short 6 to 12 word punchy spoken beats with sharp contrast ("Lekin yahan trap hai...", "Ab dekho magic:", "Result? Latency 13x kam.").
- Target word count: strictly around ${approxWords} words (~${durationSeconds}s spoken).
- Delivery tone: ${tone}.
- ${langRule}
- Output ONLY the clean spoken script text (NO "[Scene 1]", NO markdown headings, NO stage directions, NO emojis).`;
};

/**
 * Builds a structured Coding Quiz / Output Challenge storyboard JSON for `code_challenge` mode.
 */
export const buildCodeChallengeStoryboardPrompt = ({
  script,
  durationSeconds = 18,
  language = 'hinglish',
  brandHandle,
}) => {
  const parityRule = buildParityRule(language, brandHandle);
  return `You are a Staff Engineer & Viral Content Director building a SINGLE-SCREEN 9:16 Coding Output Challenge Reel (${durationSeconds}s).

SCRIPT:
"""
${script}
"""

${parityRule}

OUTPUT STRICT JSON ONLY (no markdown fences):
{
  "title": "Short Quiz Title",
  "hookText": "95% of you will fail here",
  "codeChallenge": {
    "hookText": "95% of you will fail here",
    "language": "python",
    "codeLines": [
      "a = '5'",
      "b = 3",
      "print(a * b)"
    ],
    "options": [
      "A. 15",
      "B. 555",
      "C. 5555",
      "D. Error"
    ],
    "ctaText": "COMMENT A, B, C OR D",
    "revealAnswer": false
  },
  "scenes": [
    {
      "index": 1,
      "narration": "First spoken beat matching script...",
      "ttsText": "Mixed-script Devanagari + English TTS matching narration word-for-word...",
      "targetSeconds": 6,
      "motionPlan": {
        "sceneType": "hook_card",
        "pillTag": "QUIZ",
        "headline": "95% of you will fail here",
        "items": [{ "title": "Code Challenge", "subtitle": "Comment A, B, C or D", "badge": "QUIZ", "accent": "amber", "icon": "code" }]
      }
    }
  ]
}

CRITICAL NO-SPOILER & SINGLE-SCREEN RULES:
- Split the spoken script cleanly into 3–4 short voiceover segments (totalling ~${Math.min(24, Math.max(15, durationSeconds))}s).
- "codeChallenge.codeLines": 2 to 6 crisp, realistic lines of code (max 34 chars per line) extracted directly from the script/topic.
- "codeChallenge.options": ALWAYS exactly 4 options prefixed with "A. ", "B. ", "C. ", "D. ".
- STRICT NO-SPOILER RULE: NEVER reveal, hint, or print the evaluated answer anywhere in "hookText", "codeLines", "ctaText", or "scenes[].narration" / "ttsText".
- "codeChallenge.revealAnswer": ALWAYS false.`;
};

/**
 * Shared mixed-script TTS + 1:1 caption parity instructions across 2D and 3D storyboards.
 * @param {'hinglish'|'hindi'|'english'} language
 * @returns {string}
 */
const buildParityRule = (language = 'hinglish', brandHandle) => {
  const brand = resolveBrandTokens(brandHandle);
  return language === 'english'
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
   - Brand handle pronunciation rule: Keep "${brand.bare}" (with a clean trailing space before the next word, e.g. "${brand.bare} ko") intact in "narration" captions, and convert "${brand.bare}" -> "${brand.spoken}" inside "ttsText" for natural voiceover pronunciation.
   - NEVER translate "narration" into pure English when the audio is Hinglish/Hindi, and NEVER omit words between "narration" and "ttsText"!`;
};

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
  visualStyle = DEFAULT_VISUAL_STYLE,
  language = 'hinglish',
  sceneCount,
  brandHandle,
}) => {
  const brand = resolveBrandTokens(brandHandle);
  const theme = VISUAL_STYLES[visualStyle] || VISUAL_STYLES[DEFAULT_VISUAL_STYLE];
  const targetScenes = resolveTargetSceneCount(durationSeconds, sceneCount, script);
  const avgSec = Math.max(5, Math.min(12, Math.round(durationSeconds / targetScenes)));
  const parityRule = buildParityRule(language, brand.withAt);

  return `You are a Principal Product Designer & Systems Engineer directing a Minimalist Dark-Blueprint 9:16 Interactive UI Reel in Remotion (${theme.label} theme).
Map the input script into ~${targetScenes} fast-paced scenes (~8-11s per scene, e.g., 10-12 scenes for ~110s audio — NEVER stretch the final kinetic_recap longer than 10-12 seconds).

INPUT SCRIPT:
"""
${script}
"""

STRICT SCRIPT-BOUNDARY & VERBATIM PRESERVATION RULE (CRITICAL):
- Map ONLY the sentences actually present in INPUT SCRIPT across your scenes in exact chronological order.
- NEVER drop, omit, paraphrase, summarize, or rewrite ANY words from INPUT SCRIPT — concatenating all scenes' "narration" fields must reproduce EVERY SINGLE WORD of INPUT SCRIPT verbatim.
- EVERY scene split/boundary MUST fall strictly at a full sentence stop ("." / "?" / "!") — NEVER slice mid-sentence.
- ZERO FILLER SCENES RULE: NEVER create a standalone scene just for transition fluff (like "chalo example se samajhte hain", "ab shuru hota hai asli magic", or "aaiye dekhte hain kaise"). Merge any transition phrase into the start of the actual technical concept scene it introduces so every single scene teaches a concrete step!
- STOP IMMEDIATELY ONCE THE FINAL SENTENCE OF INPUT SCRIPT IS ASSIGNED: NEVER invent extra ending, recap, or duplicate CTA scenes after INPUT SCRIPT ends!
- Only use "kinetic_recap" on the final scene if the user's OWN final paragraph/sentence IS already a recap or closing CTA. Otherwise end directly on the fitting interactive simulator.

${parityRule}

STRICT SINGLE-TOPIC, LITERAL SCRIPT-TO-VISUAL MATCH & NO HALLUCINATED NUMBERS RULE:
- Stay 100% locked onto the topic and exact scenario of THAT scene's spoken sentence! Every card, title, and number MUST literally illustrate what the narrator is saying in that scene.
- ZERO HALLUCINATED METRICS: NEVER invent fake latency or throughput benchmarks (like "450ms -> 15ms" or "50,000 QPS" or "Auth Server CPU") unless those numbers or CPU/latency measurements are actually part of that scene's spoken explanation!
- Strict Sentence Boundary: Never end a scene mid-thought and leak the reveal phrase (e.g. "Is silent bodyguard ko kehte hain Rate Limiter") across two unrelated visuals — keep the reveal phrase inside the scene that renders that diagram.
- Use REAL concrete identifiers, numbers, and API/SQL strings ('user_42', 'GET /api/login', '429 BLOCKED', 'otp:+9198765 -> 3/3', 'attempt 3 of 3') inside every UI simulator. NEVER invent vague filler like "System Burnout" or "Digital Diary Tracking".
- LOGICAL METRICS GUARD: NEVER apply technical server units (such as "ms" latency, "QPS", or "MB") to non-technical metaphors or human feelings — reserve ms, QPS, and MB strictly for real network, storage, or database benchmarks.
- VERB & CTA GUARD: Prefer accurate engineering verbs ("Decode", "Trace", "Visualize") — STRICTLY BAN "Debunk" and "SUBSCRIBE". Always use Instagram-native CTAs ("FOLLOW ${brand.upper}").

CHOOSE FROM 13 LIVE INTERACTIVE UI SIMULATORS ("visualizerType" + "visualizerData" — STRICTLY NEVER repeat the same "visualizerType" consecutively!):
- LITERAL SCENE-TO-SIMULATOR MAPPING MANDATES:
  * Whenever explaining a user on a mobile phone / OTP attempts / app locking out / login screen / e-commerce order screen, YOU MUST use "phone_ui" (NOT "resource_gauge" CPU meters!).
  * Whenever explaining request limits (`3 allowed, 4th rejected`), 429 Too Many Requests, burst capacity, or token buckets, YOU MUST use "token_bucket" (do NOT repeat "code_inspector"!).
  * Whenever explaining Client <-> Server request/response timelines (Polling, Long Polling, WebSockets, SSE, Webhooks, Cache Miss Wait & Lease, HTTP handshakes), YOU MUST use "sequence_flow".
  * Whenever explaining multi-step request routing (Client -> Rate Limiter -> API Server, Root -> TLD -> Auth, UPI Switch hops), YOU MUST use "architecture_flow".
  * Whenever explaining caching, TTL countdown, or session/record expiry, YOU MUST use "cache_ttl".
  * Reserve "code_inspector" STRICTLY for AT MOST ONE scene per reel when showing actual Redis commands/code, and NEVER put "code_inspector" twice in a row.
  * Reserve "resource_gauge" ONLY for scenes explicitly describing server CPU/RAM overload crashes under load spikes.
  * Restrict "bar_comparison" STRICTLY to genuine numeric before/after comparisons grounded in real numbers from the script (e.g., "10 min" vs "30 sec", "17K/s" vs "1.3K/s", "30 MB" vs "9 MB") — NEVER invent fake ms numbers for general statements!
- ICON SELECTION ("iconKey" — REQUIRED ON EVERY NODE, CARD & COMPARISON ITEM):
  * Choose exact matching SVG slugs from SYSTEM_ASSETS: ${JSON.stringify(SYSTEM_ASSET_KEYS)}
  * Match "iconKey" directly to the spoken script's exact terminology on EVERY "architecture_flow" node, "cache_ttl" ("iconKey" & "refreshIconKey"), "resource_gauge" ("iconKey" & "clientIconKey"), "stat_counter" ("iconKey" & "impactRows[].iconKey"), "live_data_table" ("iconKey"), "code_inspector" ("iconKey"), "bar_comparison" ("beforeIconKey" & "afterIconKey"), "kinetic_recap" ("steps[].iconKey"), and "items[].iconKey" (e.g. "browser", "dns-server", "root-server", "tld-server", "auth-server", "redis", "kafka", "postgres", "load-balancer", "api-gateway", "rate-limiter", "cache-memory").
1. "architecture_flow": Multi-hop animated pipeline graph (4-5 connected nodes in serpentine flow, glowing orange active hop -> emerald visited trail & return IP badge).
   "visualizerData": { "flowTitle": "DNS RESOLUTION FLOW", "nodes": [{ "id": "browser", "label": "Browser", "subtitle": "google.com?", "iconKey": "browser", "badge": "QUERY" }, { "id": "resolver", "label": "DNS Resolver", "subtitle": "ISP Recursive", "iconKey": "dns-server", "badge": "LOOKUP" }, { "id": "root", "label": "Root (.)", "subtitle": ".com Referral", "iconKey": "root-server", "badge": "REFERRAL" }, { "id": "tld", "label": "TLD (.com)", "subtitle": "NS Lookup", "iconKey": "tld-server", "badge": "TLD" }, { "id": "auth", "label": "Auth (google.com)", "subtitle": "Final IP Record", "iconKey": "auth-server", "badge": "142.250.190.46" }], "responseBadge": "142.250.190.46" }
2. "cache_ttl": Live Key-Value Cache card with animated circular + linear TTL countdown (HIT -> DECAY -> EXPIRED/REFRESH).
   "visualizerData": { "cacheTitle": "DNS EDGE CACHE", "cacheKey": "google.com", "cacheValue": "142.250.190.46", "iconKey": "redis", "refreshIconKey": "auth-server", "initialTtlSec": 300, "midTtlSec": 120, "hitLatency": "2ms", "refreshSource": "Auth Nameserver" }
3. "stat_counter": Rolling counter + dot-matrix scale grid + impact rows. Include explicit semantic "statusBadge" & "statusTone" ("ok"|"warn"|"danger"|"info") matching the real outcome (e.g., "FAIL-OPEN ACTIVE · TRAFFIC ALLOWED" when failing open, not generic peak labels).
   "visualizerData": { "matrixTitle": "FAILED CHECKOUTS", "startValue": 0, "endValue": 900000, "valuePrefix": "", "valueSuffix": "FAILED REQUESTS", "highlightDots": 50, "totalDots": 500, "gridLabel": "50 ORANGE = CAPACITY · 450 DIM = DROPPED", "statusBadge": "THRESHOLD HIT", "statusTone": "danger", "impactRows": [{ "title": "user_42 · GET /api/pay", "subtitle": "Queue saturated at peak", "status": "danger", "badge": "503 FAIL" }] }
4. "resource_gauge": RESERVE ONLY for scenes showing actual CPU/RAM/DB overload spikes & recovery (NOT general intro/overview scenes). Set "statusBadge", "statusTone", and "fixBadge" explicitly (e.g. for Fail-Open: "statusBadge": "FAIL-OPEN", "statusTone": "warn", "fixBadge": "FAIL-OPEN ACTIVE · TRAFFIC ALLOWED", "recovers": true).
   "visualizerData": { "nodeTitle": "Auth Postgres DB", "nodeSubtitle": "Primary Write Node", "unit": "QPS", "baselinePct": 12, "spikePct": 100, "recoveredPct": 14, "baselineMetric": "450 QPS", "spikeMetric": "10,000 QPS", "recoveredMetric": "1,600 QPS", "fixLabel": "Token Bucket Shield Active", "fixBadge": "PROTECTED", "statusBadge": "STABILIZED", "statusTone": "ok", "recovers": true }
5. "live_data_table": Monospace SQL / Spreadsheet table OR Redis key/counter state rows with cell highlights, strikethrough & metric/TTL transitions (great for intro/overview architecture tables too).
   "visualizerData": { "tableTitle": "redis_rate_limits", "columns": ["key", "count", "limit", "ttl"], "rows": [{ "cells": ["otp:+9198765", "3", "5", "60s"], "highlight": true }, { "cells": ["otp:+9198765", "6", "5", "42s"], "strike": true, "refArrow": "429 BLOCKED" }], "metricBefore": "USAGE: 3 / 5", "metricAfter": "RESET IN 42s" }
6. "node_cluster": RESERVE STRICTLY ONLY for deployment, rollout, or traffic-routing topics (Blue-Green deploy, Canary rollout, Rolling deploy, Load Balancing) ("rolling_rack" | "blue_green" | "canary_grid"). NEVER use "node_cluster" for Redis counters, OTP limits, token buckets, or session TTLs — use "code_inspector" or "live_data_table" instead!
   "visualizerData": { "variant": "blue_green", "clusterTitle": "Prod Gateway", "oldLabel": "BLUE v1", "newLabel": "GREEN v2", "nodeCount": 8 }
7. "bar_comparison": Before-vs-After vertical bar chart ONLY for genuine numeric speed/size/load comparisons with explicit "metricTitle" and topic-accurate units ("beforeUnit", "afterUnit", "beforeDisplay", "afterDisplay" — e.g., "10 min" vs "30 sec", "800ms" vs "50ms", "17K/s" vs "1.3K/s").
   "visualizerData": { "metricTitle": "QUERY LATENCY", "beforeLabel": "Full Scan", "beforeValue": 800, "beforeUnit": "ms", "beforeDisplay": "800ms", "afterLabel": "B-Tree Index", "afterValue": 50, "afterUnit": "ms", "afterDisplay": "50ms", "multiplierBadge": "16x FASTER" }
8. "code_inspector": Dark terminal/JSON/Lua/Redis inspector with syntax-highlighted key/count/TTL state lines (IDEAL for Redis rate-limit buckets, OTP counters, session state, or API handlers).
   "visualizerData": { "filename": "redis_otp_guard.json", "lines": ["otp:+9198765 -> { count: 3, limit: 5, ttl: \"60s\" }", "REDIS.INCR(\"otp:+9198765\") -> 6", "IF count > 5 RETURN 429_TOO_MANY_REQUESTS"], "highlightLine": 0, "statusBadge": "429 BLOCKED", "statusTone": "danger" }
9. "interview_dialogue": Sequential Interviewer vs Candidate pushback chat bubbles.
   "visualizerData": { "interviewerName": "INTERVIEWER", "interviewerText": "10,000 req/sec aayi toh server kaise bachaoge?", "candidateName": "NAIVE FIX", "candidateText": "Har request pe ek naya OS thread spin kar denge!", "verdictBadge": "TRAP! OOM CRASH AT 10K THREADS", "verdictTone": "danger" }
10. "kinetic_recap": ALWAYS populate "steps" with exactly 3 concise rows ("01", "02", "03") so the vertical frame stays balanced + ONE Instagram-native Save/Follow CTA banner ("FOLLOW ${brand.upper}" — never "SUBSCRIBE"). Keep final scene <= 10-12s.
   "visualizerData": { "steps": [{ "number": "01", "title": "Token Bucket at Gateway", "subtitle": "Blocks bursts before DB", "badge": "O(1)" }, { "number": "02", "title": "Redis INCR + EXPIRE", "subtitle": "Atomic counter per key", "badge": "TTL 60s" }, { "number": "03", "title": "Fail-Open Fallback", "subtitle": "Allows traffic on cache drop", "badge": "RESILIENT" }], "ctaLabel": "FOLLOW ${brand.upper}", "questionText": "Tum Token Bucket choose karoge ya Sliding Window? Comment!" }
11. "sequence_flow": Client <-> Server vertical timeline with animated directional arrows & dashed hold/wait intervals (IDEAL for Long Polling, WebSockets, SSE, Webhooks, Cache Lease Wait).
   "visualizerData": { "title": "LONG POLLING FLOW", "leftLabel": "CLIENT", "rightLabel": "SERVER", "leftIconKey": "mobile-app", "rightIconKey": "server-rack", "steps": [{ "from": "left", "label": "GET /messages", "tone": "request" }, { "from": "right", "label": "held.. until update", "tone": "warn", "isHold": true }, { "from": "right", "label": "200 OK · new message ✓", "tone": "response" }], "statusBadge": "LOW DELAY", "statusTone": "ok", "footerNote": "Far fewer empty requests than 2s short polling" }
12. "phone_ui": Realistic mobile phone screen showing OTP attempts -> lockout block or live mobile app flow + companion threat strip (IDEAL for OTP limits, user actions, mobile app errors).
   "visualizerData": { "appTitle": "auth_app", "screenTitle": "Enter OTP", "screenSubtitle": "sent to +91 •••••• 210", "attempts": ["4812", "9031", "2148"], "maxAttempts": 3, "blockedTitle": "Too many attempts", "blockBadge": "LOCKED · 429", "lockTimerLabel": "30:00", "lockBadge": "RATE LIMIT ACTIVE", "threatLabel": "Without limit: bots guess 1,000 OTPs/sec", "threatBadge": "RISK", "threatTone": "danger", "iconKey": "shield" }
13. "token_bucket": Visual Token Bucket filling/draining gold tokens alongside live request log (`req #1 200` -> `req #4 429 BLOCKED`) + HTTP 429 footer (IDEAL for rate limits, quotas, 429 rejection).
   "visualizerData": { "title": "OTP TOKEN BUCKET · 3 / MIN", "capacity": 3, "refillLabel": "REFILL 3 / MIN", "requests": [{ "label": "req #1 -> 200 OK", "allowed": true }, { "label": "req #2 -> 200 OK", "allowed": true }, { "label": "req #3 -> 200 OK", "allowed": true }, { "label": "req #4 -> 429 BLOCKED", "allowed": false }], "statusBadge": "429 BLOCKED", "footerNote": "HTTP/1.1 429 Too Many Requests · Retry-After: 60s" }

STRICT JSON OUTPUT RULES:
- Every scene MUST have: "index", "narration", "ttsText", "targetSeconds" (5..12), and "motionPlan":
  * "sceneType" from ${JSON.stringify(VALID_SCENE_TYPES)} (closest semantic match)
  * "visualizerType" from ${JSON.stringify(VALID_VISUALIZER_TYPES)} (NEVER repeat back-to-back!)
  * "visualizerData": exact fields matching the chosen "visualizerType"
  * "pillTag" (1-3 uppercase words; BAN "FINIS"/"CONCLUSION")
  * "headline" (3-7 crisp words)
  * "takeaway" (4-9 intuitive words)
  * "items": compact 1-2 summary cards [{ "title", "subtitle", "badge", "accent", "icon" }] from icons ${JSON.stringify(TECH_ICON_NAMES)} & accents ${JSON.stringify(VALID_ITEM_ACCENTS)}
- Output STRICTLY valid JSON ONLY (zero markdown code fences or prose):

{
  "title": "Short intuitive project title",
  "hookText": "Sharp concrete hook headline",
  "scenes": [
    {
      "index": 1,
      "narration": "Sample sentence verbatim from INPUT SCRIPT.",
      "ttsText": "Sample sentence verbatim in mixed script.",
      "targetSeconds": ${avgSec},
      "motionPlan": {
        "sceneType": "hook_card",
        "visualizerType": "stat_counter",
        "visualizerData": {
          "matrixTitle": "PEAK TRAFFIC SURGE",
          "startValue": 0,
          "endValue": 10000,
          "valueSuffix": "REQ / SEC",
          "highlightDots": 45,
          "totalDots": 500,
          "gridLabel": "45 ORANGE = SAFE LIMIT · 455 OVERFLOW",
          "impactRows": [
            { "title": "user_42 -> GET /api/login", "subtitle": "Requests spiking on gateway", "status": "warn", "badge": "SURGE" }
          ]
        },
        "pillTag": "THE SCALE TRAP",
        "headline": "10,000 Requests Hit 1 Server",
        "takeaway": "Unbounded bursts freeze every worker thread",
        "items": [
          { "title": "10,000 req/sec", "subtitle": "Gateway saturation limit", "badge": "PEAK", "accent": "amber", "icon": "cpu" }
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
