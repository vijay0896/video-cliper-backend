import { Router } from 'express';
import { asyncHandler } from '../../core/utils/asyncHandler.js';
import { validate } from '../../core/middlewares/validate.js';
import { aiGenerationLimiter, heavyJobLimiter } from '../../config/rate-limit.js';
import { AiReelsController } from './aiReels.controller.js';
import {
  generateScriptSchema,
  generateStoryboardSchema,
  generateReelSchema,
} from './aiReels.validation.js';

const router = Router();

router.get('/presets', asyncHandler(AiReelsController.getPresets));

router.post(
  '/script',
  aiGenerationLimiter,
  validate(generateScriptSchema),
  asyncHandler(AiReelsController.generateScript)
);

router.post(
  '/storyboard',
  aiGenerationLimiter,
  validate(generateStoryboardSchema),
  asyncHandler(AiReelsController.createStoryboard)
);

router.post(
  '/generate',
  heavyJobLimiter,
  validate(generateReelSchema),
  asyncHandler(AiReelsController.generateReel)
);

router.get('/status/:id', asyncHandler(AiReelsController.getReelStatus));

export default router;
