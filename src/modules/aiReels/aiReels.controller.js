import { env } from '../../config/env.js';
import { ApiResponse } from '../../core/utils/apiResponse.js';
import { extractGeminiKey } from '../jobs/jobs.utils.js';
import { AiReelsService } from './aiReels.service.js';
import {
  AI_REELS_MODES,
  DEFAULT_BRAND_HANDLE,
  DEFAULT_VISUAL_STYLE,
  DIORAMA_ENVIRONMENTS,
  VOICE_PRESETS,
  VOICE_STYLE_OPTIONS,
  VISUAL_STYLES,
} from './aiReels.constants.js';

/**
 * @file aiReels.controller.js
 * @description HTTP controller for AI Tech Explainer Reels endpoints.
 */
export class AiReelsController {
  /**
   * Returns available voices (Gemini Studio + Edge fallback pairs), delivery tones, 2D Remotion themes, and 3D diorama environments.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async getPresets(req, res) {
    return ApiResponse.success(res, 'AI Reels presets retrieved', {
      modes: [
        {
          id: AI_REELS_MODES.TECH_EXPLAINER,
          label: '2D Card Explainer',
          subtitle: 'Dark-Blueprint interactive simulators & animated flows · Fast render',
        },
        {
          id: AI_REELS_MODES.ISOMETRIC_3D,
          label: '3D Isometric Diorama',
          badge: 'NEW · 3D WORLD',
          subtitle: 'Low-poly 3D stage, moving packets/buckets & floating HUD',
        },
      ],
      defaultVisualStyle: DEFAULT_VISUAL_STYLE,
      defaultBrandHandle: env.AI_REELS_BRAND_HANDLE || DEFAULT_BRAND_HANDLE,
      voices: VOICE_PRESETS,
      voiceStyles: VOICE_STYLE_OPTIONS,
      styles: Object.entries(VISUAL_STYLES).map(([id, theme]) => ({
        id,
        ...theme,
      })),
      dioramaEnvironments: Object.entries(DIORAMA_ENVIRONMENTS).map(([id, envConfig]) => ({
        id,
        ...envConfig,
      })),
    });
  }

  /**
   * Generate a duration-calibrated Tech Explainer script from a topic.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async generateScript(req, res) {
    const customApiKey = extractGeminiKey(req);
    const result = await AiReelsService.generateScript(req.body, customApiKey);
    return ApiResponse.success(res, 'Script generated successfully', result);
  }

  /**
   * Convert script into an editable scene-by-scene storyboard with Remotion motion plans.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async createStoryboard(req, res) {
    const customApiKey = extractGeminiKey(req);
    const result = await AiReelsService.createStoryboard(req.body, customApiKey);
    return ApiResponse.success(res, 'Storyboard generated successfully', result);
  }

  /**
   * Submit async AI Reel rendering job.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async generateReel(req, res) {
    const customApiKey = extractGeminiKey(req);
    const job = await AiReelsService.submitReelJob(req.body, customApiKey);
    return ApiResponse.created(res, 'AI Reel generation queued', {
      job_id: job.id,
      status: job.status,
    });
  }

  /**
   * Poll AI Reel generation status and result.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async getReelStatus(req, res) {
    const { id } = req.params;
    const job = AiReelsService.getJobById(id);
    return ApiResponse.success(res, 'AI Reel status retrieved', job);
  }
}
