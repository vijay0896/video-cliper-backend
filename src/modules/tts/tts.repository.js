/**
 * @file src/modules/tts/tts.repository.js
 * @description Persistent JSON-backed repository for Voice Studio custom voice metadata and synthesized audio history.
 */
import fs from 'fs';
import path from 'path';
import { env } from '../../config/env.js';

const TTS_DIR = path.join(env.OUTPUT_DIR, 'tts');
const VOICES_META_PATH = path.join(TTS_DIR, 'voices.json');
const HISTORY_META_PATH = path.join(TTS_DIR, 'history.json');

const ensureDir = () => {
  if (!fs.existsSync(TTS_DIR)) {
    fs.mkdirSync(TTS_DIR, { recursive: true });
  }
};

const readJsonFile = (filePath, fallback) => {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
};

const writeJsonFile = (filePath, data) => {
  ensureDir();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
};

class TtsRepository {
  /**
   * Returns all locally stored custom voice metadata records.
   * @returns {Array<object>}
   */
  getSavedVoices() {
    return readJsonFile(VOICES_META_PATH, []);
  }

  /**
   * Finds a locally stored custom voice by Gemini voice ID or preset key.
   * @param {string} idOrKey
   * @returns {object|null}
   */
  findVoice(idOrKey) {
    const voices = this.getSavedVoices();
    return voices.find((v) => v.id === idOrKey || v.presetKey === idOrKey) || null;
  }

  /**
   * Upserts a custom voice record into local metadata store.
   * @param {object} voiceRecord
   * @returns {object}
   */
  saveVoice(voiceRecord) {
    const voices = this.getSavedVoices();
    const idx = voices.findIndex((v) => v.id === voiceRecord.id);
    const updated = {
      ...voiceRecord,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) {
      voices[idx] = { ...voices[idx], ...updated };
    } else {
      voices.unshift({
        createdAt: new Date().toISOString(),
        ...updated,
      });
    }
    writeJsonFile(VOICES_META_PATH, voices);
    return updated;
  }

  /**
   * Removes a custom voice metadata record by ID.
   * @param {string} voiceId
   */
  removeVoice(voiceId) {
    const voices = this.getSavedVoices().filter((v) => v.id !== voiceId);
    writeJsonFile(VOICES_META_PATH, voices);
  }

  /**
   * Returns recent TTS synthesis history (max 30 items).
   * @returns {Array<object>}
   */
  getHistory() {
    return readJsonFile(HISTORY_META_PATH, []);
  }

  /**
   * Prepends a synthesized audio record to history (retaining latest 30 items).
   * @param {object} item
   * @returns {object}
   */
  addHistoryItem(item) {
    const history = this.getHistory();
    const record = {
      createdAt: new Date().toISOString(),
      ...item,
    };
    history.unshift(record);
    writeJsonFile(HISTORY_META_PATH, history.slice(0, 30));
    return record;
  }
}

export const ttsRepository = new TtsRepository();
export { TTS_DIR };
