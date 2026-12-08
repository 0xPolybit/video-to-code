import * as z from 'zod/v4';

// MM:SS or H:MM:SS, optionally as a range such as 01:05-01:20.
const clock = String.raw`\d{1,2}:\d{2}(?::\d{2})?`;
const timestampRange = new RegExp(`^${clock}(?:-${clock})?$`);

export const AnalyzeRequestSchema = z.object({
  video: z
    .string()
    .trim()
    .min(1)
    .max(2048)
    .describe('A public YouTube link (youtube.com or youtu.be), or an absolute path to a local .mp4 or .webm file.'),
  goal: z
    .string()
    .trim()
    .max(500)
    .optional()
    .describe('Optional idea to explore, such as "debounced search input". Focuses the concepts.'),
});

export const EvidenceSchema = z
  .object({
    basis: z
      .enum(['shows', 'says', 'inferred'])
      .describe('shows: visible in the video. says: spoken or on-screen text. inferred: the model concluded it.'),
    timestamp: z
      .string()
      .regex(timestampRange)
      .nullable()
      .describe('Time range such as 01:05-01:20. Null only when basis is inferred.'),
    note: z.string().min(1).max(500),
  })
  .refine((evidence) => evidence.basis === 'inferred' || evidence.timestamp !== null, {
    message: 'shows and says evidence needs a timestamp',
  });

export const ConceptSchema = z.object({
  name: z.string().min(1).max(120),
  summary: z.string().min(1).max(600),
  confidence: z.enum(['high', 'medium', 'low']),
  evidence: z.array(EvidenceSchema).min(1).max(10),
});

/** What the media model returns. The engine adds the source, goal and coverage itself. */
export const ModelAnalysisSchema = z.object({
  summary: z.string().min(1).max(1000),
  concepts: z.array(ConceptSchema).min(1).max(10),
  limitations: z.array(z.string().min(1).max(300)).max(10),
});

export const InputCoverageSchema = z.enum(['sent_to_model', 'not_fetched']);

/** gemini: a model read the video. mock: fixed example output; no media was read. */
export const AnalyzerNameSchema = z.enum(['gemini', 'mock']);

export const AnalysisResultSchema = z.object({
  analyzer: AnalyzerNameSchema,
  source: z.object({
    kind: z.enum(['youtube', 'local']),
    id: z.string().describe('The YouTube video ID, or the local file name.'),
  }),
  goal: z.string().nullable(),
  coverage: z.object({
    frames: InputCoverageSchema,
    speech: InputCoverageSchema,
    title: InputCoverageSchema,
    description: InputCoverageSchema,
    captions: InputCoverageSchema,
  }),
  summary: z.string(),
  concepts: z.array(ConceptSchema),
  limitations: z.array(z.string()),
});

export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;
export type ModelAnalysis = z.infer<typeof ModelAnalysisSchema>;
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;
export type AnalyzerName = z.infer<typeof AnalyzerNameSchema>;
