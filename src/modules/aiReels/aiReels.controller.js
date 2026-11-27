import { ApiResponse } from '../../core/utils/apiResponse.js';
import { extractGeminiKey } from '../jobs/jobs.utils.js';
import { AiReelsService } from './aiReels.service.js';
import { VOICE_PRESETS, VISUAL_STYLES } from './aiReels.constants.js';

export class AiReelsController {
  /**
   * Returns available voices & visual styles metadata
   */
  static async getPresets(req, res) {
    return ApiResponse.success(res, 'AI Reels presets retrieved', {
      voices: VOICE_PRESETS,
      styles: Object.keys(VISUAL_STYLES),
    });
  }

  /**
   * Generate a duration-calibrated Reels script from a topic
   */
  static async generateScript(req, res) {
    const customApiKey = extractGeminiKey(req);
    const result = await AiReelsService.generateScript(req.body, customApiKey);
    return ApiResponse.success(res, 'Script generated successfully', result);
  }

  /**
   * Convert script into an editable scene-by-scene storyboard
   */
  static async createStoryboard(req, res) {
    const customApiKey = extractGeminiKey(req);
    const result = await AiReelsService.createStoryboard(req.body, customApiKey);
    return ApiResponse.success(res, 'Storyboard generated successfully', result);
  }

  /**
   * Submit async AI Reel rendering job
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
   * Poll AI Reel generation status and result
   */
  static async getReelStatus(req, res) {
    const { id } = req.params;
    const job = AiReelsService.getJobById(id);
    return ApiResponse.success(res, 'AI Reel status retrieved', job);
  }
}
