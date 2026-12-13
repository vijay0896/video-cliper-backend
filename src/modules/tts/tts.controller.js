/**
 * @file src/modules/tts/tts.controller.js
 * @description HTTP controller for Voice Studio (Voice Design, Voice Replication, Reference Match & TTS Synthesis).
 */
import { ApiResponse } from '../../core/utils/apiResponse.js';
import { AppError } from '../../core/utils/appError.js';
import { extractGeminiKey } from '../jobs/jobs.utils.js';
import { cleanupFiles } from '../render/render.utils.js';
import { TtsService } from './tts.service.js';

export class TtsController {
  /**
   * List custom voices, curated studio voices, inline vocal tags, and Ashtavakra preset.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async listVoices(req, res) {
    const customApiKey = extractGeminiKey(req);
    const data = await TtsService.listVoices(customApiKey);
    return ApiResponse.success(res, 'Voices retrieved successfully', data);
  }

  /**
   * Analyze an uploaded reference audio clip for voice style & vocal persona extraction.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async analyzeReference(req, res) {
    const customApiKey = extractGeminiKey(req);
    const audioPath = req.file?.path;
    if (!audioPath) {
      throw new AppError('Please upload an audio file to analyze', 400, 'AUDIO_REQUIRED');
    }
    try {
      const analysis = await TtsService.analyzeReferenceAudio({ audioPath, customApiKey });
      return ApiResponse.success(res, 'Reference audio analyzed', analysis);
    } finally {
      await cleanupFiles([audioPath]);
    }
  }

  /**
   * Analyze uploaded reference audio and create a persistent Gemini Voice Design persona.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async createFromReference(req, res) {
    const customApiKey = extractGeminiKey(req);
    const audioPath = req.file?.path;
    if (!audioPath && !req.body.voicePersonaPrompt) {
      throw new AppError('Please upload a reference audio file', 400, 'AUDIO_REQUIRED');
    }
    try {
      const result = await TtsService.createVoiceFromReference({
        audioPath,
        originalFilename: req.file?.originalname || '',
        ...req.body,
        customApiKey,
      });
      return ApiResponse.created(res, 'Custom voice created from reference audio', result);
    } finally {
      if (audioPath) await cleanupFiles([audioPath]);
    }
  }

  /**
   * Create a custom voice from a natural-language persona description.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async createDesignedVoice(req, res) {
    const customApiKey = extractGeminiKey(req);
    const result = await TtsService.createVoiceFromPrompt({
      ...req.body,
      customApiKey,
    });
    return ApiResponse.created(res, 'Designed voice created successfully', result);
  }

  /**
   * Create an exact Gemini Voice Replication profile using clean sample + consent audio.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async createReplicatedVoice(req, res) {
    const customApiKey = extractGeminiKey(req);
    const sourceAudioPath = req.files?.sourceAudio?.[0]?.path;
    const consentAudioPath = req.files?.consentAudio?.[0]?.path;
    try {
      const result = await TtsService.createReplicatedVoice({
        sourceAudioPath,
        consentAudioPath,
        ...req.body,
        customApiKey,
      });
      return ApiResponse.created(res, 'Replicated voice created successfully', result);
    } finally {
      await cleanupFiles([sourceAudioPath, consentAudioPath].filter(Boolean));
    }
  }

  /**
   * Create or retrieve the pre-analyzed Ashtavakra Storyteller (Hindi) voice preset.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async ensureAshtavakraVoice(req, res) {
    const customApiKey = extractGeminiKey(req);
    const result = await TtsService.ensureAshtavakraPresetVoice(customApiKey);
    return ApiResponse.success(res, 'Ashtavakra Storyteller voice ready', result);
  }

  /**
   * Delete a stored custom voice by ID.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async deleteVoice(req, res) {
    const customApiKey = extractGeminiKey(req);
    const result = await TtsService.deleteVoice(req.params.id, customApiKey);
    return ApiResponse.success(res, 'Voice deleted successfully', result);
  }

  /**
   * Synthesize speech audio from text script using Gemini 3.8 TTS.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async synthesize(req, res) {
    const customApiKey = extractGeminiKey(req);
    const result = await TtsService.synthesizeSpeech({
      ...req.body,
      customApiKey,
    });
    return ApiResponse.created(res, 'Speech synthesized successfully', result);
  }

  /**
   * Retrieve recent generated TTS audio history.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  static async getHistory(req, res) {
    const history = TtsService.getHistory();
    return ApiResponse.success(res, 'TTS history retrieved', { history });
  }
}
