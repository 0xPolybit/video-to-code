import * as z from 'zod/v4';

/** Seconds from the start of the video. Numbers, so ranges can be checked and compared. */
const Seconds = z.number().nonnegative();

export const TimeRangeSchema = z
  .object({ startSeconds: Seconds, endSeconds: Seconds })
  .refine((range) => range.endSeconds >= range.startSeconds, { message: 'endSeconds is before startSeconds' });

const IdSchema = z.string().min(1).max(20);
const NoteSchema = z.string().min(1).max(500);

const SOURCE_TYPES = ['frames', 'on_screen_text', 'speech', 'captions', 'title', 'description', 'inference'] as const;
type SourceType = (typeof SOURCE_TYPES)[number];

// Each source type fixes the label, so a claim cannot be labeled as more certain than its source.
const LABEL_FOR_SOURCE: Record<SourceType, 'visually_observed' | 'stated' | 'inferred'> = {
  frames: 'visually_observed',
  on_screen_text: 'stated',
  speech: 'stated',
  captions: 'stated',
  title: 'stated',
  description: 'stated',
  inference: 'inferred',
};
const UNTIMED_SOURCES: string[] = ['title', 'description'];

export const EvidenceSchema = z
  .object({
    sourceType: z.enum(SOURCE_TYPES).describe('Where the claim comes from.'),
    label: z
      .enum(['visually_observed', 'stated', 'inferred'])
      .describe(
        'visually_observed: seen in the frames. stated: said or written (speech, captions, on-screen text, title, description). inferred: the model concluded it.',
      ),
    timeRange: TimeRangeSchema.nullable().describe(
      'Required for frames, on_screen_text, speech and captions. Null for title and description. Optional for inference.',
    ),
    refs: z.array(IdSchema).max(10).describe('IDs of transcript segments or media references that support this item.'),
    note: NoteSchema,
  })
  .refine((evidence) => LABEL_FOR_SOURCE[evidence.sourceType] === evidence.label, {
    message: 'label does not match sourceType',
  })
  .refine(
    (evidence) =>
      evidence.sourceType === 'inference' ||
      (evidence.timeRange === null) === UNTIMED_SOURCES.includes(evidence.sourceType),
    { message: 'timeRange does not fit this sourceType' },
  );

export const ConceptSchema = z.object({
  name: z.string().min(1).max(120),
  summary: z.string().min(1).max(600),
  confidence: z.enum(['high', 'medium', 'low']),
  evidence: z.array(EvidenceSchema).min(1).max(10),
});

export const TranscriptSegmentSchema = z.object({
  id: IdSchema,
  source: z.enum(['speech', 'captions']),
  timeRange: TimeRangeSchema,
  text: z.string().min(1).max(1000),
});

export const MediaReferenceSchema = z.discriminatedUnion('kind', [
  z.object({ id: IdSchema, kind: z.literal('frame'), atSeconds: Seconds, note: NoteSchema }),
  z.object({ id: IdSchema, kind: z.literal('clip'), timeRange: TimeRangeSchema, note: NoteSchema }),
]);

export const OpenQuestionSchema = z.object({
  question: z.string().min(1).max(300),
  timeRange: TimeRangeSchema.nullable(),
});

export const SourceSchema = z.object({
  kind: z.enum(['youtube', 'local']),
  id: z.string().min(1).describe('The YouTube video ID, or the local file name.'),
  url: z.string().nullable().describe('Canonical watch URL for YouTube. Null for local files.'),
  mimeType: z.enum(['video/mp4', 'video/webm']).nullable(),
  durationSeconds: z.number().positive().nullable().describe('Null until a duration is measured.'),
});

const InputStatusSchema = z.enum(['sent_to_model', 'not_fetched', 'unavailable']);

export const InputsSchema = z.object({
  frames: InputStatusSchema,
  speech: InputStatusSchema,
  captions: InputStatusSchema,
  title: InputStatusSchema,
  description: InputStatusSchema,
});

export const AnalyzerNameSchema = z.enum(['gemini', 'mock']);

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

type IdBearing = {
  transcript: { id: string }[];
  references: { id: string }[];
  concepts: { evidence: { refs: string[] }[] }[];
};

/** IDs must be unique, and every evidence ref must name a transcript segment or a media reference. */
function refsResolve(body: IdBearing): boolean {
  const ids = [...body.transcript, ...body.references].map((item) => item.id);
  const known = new Set(ids);
  return (
    known.size === ids.length &&
    body.concepts.every((concept) => concept.evidence.every((item) => item.refs.every((ref) => known.has(ref))))
  );
}

const REFS_MESSAGE = 'IDs must be unique, and evidence refs must name a transcript segment or media reference';

const analysisBody = {
  summary: z.string().min(1).max(1000),
  transcript: z.array(TranscriptSegmentSchema).max(200),
  references: z.array(MediaReferenceSchema).max(100),
  concepts: z.array(ConceptSchema).min(1).max(10),
  openQuestions: z.array(OpenQuestionSchema).max(10),
  limitations: z.array(z.string().min(1).max(300)).max(10),
};

/** What the media model returns. The engine adds the analyzer, source, inputs and goal. */
export const ModelAnalysisSchema = z.object(analysisBody).refine(refsResolve, { message: REFS_MESSAGE });

export const AnalysisResultSchema = z
  .object({
    analyzer: AnalyzerNameSchema,
    source: SourceSchema,
    goal: z.string().nullable(),
    inputs: InputsSchema,
    ...analysisBody,
  })
  .refine(refsResolve, { message: REFS_MESSAGE });

/** Input for inspect_segment: an analysisId from analyze_video, and a range in seconds. */
export const InspectRequestSchema = z.object({
  analysisId: z.string().min(1).max(64).describe('The analysisId that analyze_video returned.'),
  startSeconds: Seconds.describe('Start of the range, in seconds from the start of the video.'),
  endSeconds: Seconds.describe('End of the range. At most 60 seconds after startSeconds.'),
});

/** What analyze_video returns: an ID for later inspection, and the structured brief. */
export const AnalyzeOutputSchema = z.object({
  analysisId: z.string().min(1).max(64),
  brief: AnalysisResultSchema,
});

/** Detailed evidence for one re-sampled range of a local file. */
export const SegmentDetailSchema = z
  .object({
    analysisId: z.string().min(1).max(64),
    timeRange: TimeRangeSchema,
    ...ModelAnalysisSchema.shape,
  })
  .refine(refsResolve, { message: REFS_MESSAGE });

export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;
export type AnalyzerName = z.infer<typeof AnalyzerNameSchema>;
export type ModelAnalysis = z.infer<typeof ModelAnalysisSchema>;
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;
