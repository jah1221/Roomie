import {
  AiScheduleExtractionPreviewSchema,
  type AiScheduleExtractionPreview,
} from '@roomie/shared';
import type { ApiEnv } from '../config/env.js';
import { AppError } from './errors.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface ExtractScheduleImageInput {
  mimeType: string;
  base64Data: string;
}

export interface ScheduleExtractor {
  extractFromImage(input: ExtractScheduleImageInput): Promise<AiScheduleExtractionPreview>;
}

export class FallbackMockScheduleExtractor implements ScheduleExtractor {
  async extractFromImage(input: ExtractScheduleImageInput): Promise<AiScheduleExtractionPreview> {
    if (!ALLOWED_MIME_TYPES.has(input.mimeType)) {
      throw new AppError(400, 'UNSUPPORTED_IMAGE_TYPE', 'Please upload a JPEG, PNG, or WebP schedule image.');
    }
    return AiScheduleExtractionPreviewSchema.parse({
      blocks: [
        { dayOfWeek: 1, startMinute: 540, endMinute: 660, privateLabel: 'Morning Lecture', confidence: 0.9 },
        { dayOfWeek: 3, startMinute: 540, endMinute: 660, privateLabel: 'Morning Lecture', confidence: 0.9 },
        { dayOfWeek: 2, startMinute: 780, endMinute: 900, privateLabel: 'Afternoon Lab', confidence: 0.85 },
        { dayOfWeek: 4, startMinute: 780, endMinute: 900, privateLabel: 'Afternoon Lab', confidence: 0.85 },
      ],
      warnings: [
        'Running in local preview mode (GEMINI_API_KEY not set). Review and edit these sample blocks before saving.',
      ],
    });
  }
}

export class GeminiScheduleExtractor implements ScheduleExtractor {
  constructor(private readonly apiKey: string) {}

  async extractFromImage(input: ExtractScheduleImageInput): Promise<AiScheduleExtractionPreview> {
    if (!ALLOWED_MIME_TYPES.has(input.mimeType)) {
      throw new AppError(400, 'UNSUPPORTED_IMAGE_TYPE', 'Please upload a JPEG, PNG, or WebP schedule image.');
    }

    const prompt = [
      'Extract all recurring weekly class or busy time blocks from this student schedule image.',
      'Return strictly JSON matching:',
      '{ "blocks": [{ "dayOfWeek": 0..6 (0=Sunday..6=Saturday), "startMinute": 0..1439, "endMinute": 1..1440, "privateLabel": string | null, "confidence": 0..1 }], "warnings": string[] }',
      'For privateLabel, ALWAYS include BOTH the course/class code AND the full subject name when visible (e.g., "CS 101 - Data Structures & Algorithms", "MATH 102 - Calculus II"). Never return only the code if the subject title is also shown.',
      'Convert all 12-hour AM/PM times accurately into minutes from midnight (e.g., 9:00 AM = 540, 1:30 PM = 810).',
      'If any time, day, or subject name is ambiguous, include a short note in warnings and lower confidence.',
    ].join('\n');

    const models = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
    const body = JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: input.mimeType, data: input.base64Data } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    let res: Response | null = null;
    for (let attempt = 0; attempt < models.length; attempt += 1) {
      const model = models[attempt];
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(this.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        },
      );
      if (res.ok || (res.status !== 503 && res.status !== 429 && res.status !== 500)) {
        break;
      }
      if (attempt < models.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 900));
      }
    }

    if (!res || !res.ok) {
      const status = res?.status ?? 503;
      const detail = res ? await res.text().catch(() => '') : '';
      throw new AppError(
        502,
        'AI_EXTRACTION_FAILED',
        `AI schedule extraction failed (${status}). You can retry or enter your schedule manually.`,
        detail.slice(0, 300),
      );
    }

    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new AppError(502, 'AI_EMPTY_RESPONSE', 'AI returned an empty schedule preview.');
    }

    try {
      const parsedJson = JSON.parse(rawText);
      return AiScheduleExtractionPreviewSchema.parse(parsedJson);
    } catch {
      throw new AppError(
        502,
        'AI_PARSE_FAILED',
        'Could not parse AI schedule response. Please try a clearer image or enter blocks manually.',
      );
    }
  }
}

export function createScheduleExtractor(env: ApiEnv): ScheduleExtractor {
  if (env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0) {
    return new GeminiScheduleExtractor(env.GEMINI_API_KEY.trim());
  }
  return new FallbackMockScheduleExtractor();
}
