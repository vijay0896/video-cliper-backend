/**
 * @file src/modules/tts/tts.routes.js
 * @description API routes for Voice Studio & Text-to-Speech synthesis.
 */
import { Router } from 'express';
import { asyncHandler } from '../../core/utils/asyncHandler.js';
import { uploadAudio } from '../../core/middlewares/upload.js';
import { validate } from '../../core/middlewares/validate.js';
import { aiGenerationLimiter } from '../../config/rate-limit.js';
import { TtsController } from './tts.controller.js';
import {
  createFromReferenceBodySchema,
  designVoiceSchema,
  replicateVoiceBodySchema,
  synthesizeSpeechSchema,
} from './tts.validation.js';

const router = Router();

router.get('/voices', asyncHandler(TtsController.listVoices));
router.get('/history', asyncHandler(TtsController.getHistory));

router.post(
  '/voices/analyze',
  aiGenerationLimiter,
  uploadAudio.single('audio'),
  asyncHandler(TtsController.analyzeReference)
);

router.post(
  '/voices/from-reference',
  aiGenerationLimiter,
  uploadAudio.single('audio'),
  validate(createFromReferenceBodySchema),
  asyncHandler(TtsController.createFromReference)
);

router.post(
  '/voices/design',
  aiGenerationLimiter,
  validate(designVoiceSchema),
  asyncHandler(TtsController.createDesignedVoice)
);

router.post(
  '/voices/replicate',
  aiGenerationLimiter,
  uploadAudio.fields([
    { name: 'sourceAudio', maxCount: 1 },
    { name: 'consentAudio', maxCount: 1 },
  ]),
  validate(replicateVoiceBodySchema),
  asyncHandler(TtsController.createReplicatedVoice)
);

router.post(
  '/voices/preset/ashtavakra',
  aiGenerationLimiter,
  asyncHandler(TtsController.ensureAshtavakraVoice)
);

router.delete('/voices/:id', asyncHandler(TtsController.deleteVoice));

router.post(
  '/synthesize',
  aiGenerationLimiter,
  validate(synthesizeSpeechSchema),
  asyncHandler(TtsController.synthesize)
);

export default router;
