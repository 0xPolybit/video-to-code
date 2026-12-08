import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { McpServer } from '@modelcontextprotocol/server';
import { analyzeVideo, type VideoAnalyzer } from '../analysis/analyze.js';
import { inspectSegment } from '../analysis/inspect.js';
import {
  AnalyzeOutputSchema,
  AnalyzeRequestSchema,
  InspectRequestSchema,
  SegmentDetailSchema,
} from '../analysis/schema.js';
import { EngineError } from '../errors.js';
import { probe } from '../media/ffmpeg.js';
import { ANALYZE_TOOL, INSPECT_TOOL } from '../skill/contract.js';
import { resolveVideoSource, type VideoSource } from '../sources/index.js';

/** Analyses kept for inspect_segment. The oldest is dropped first, so memory stays bounded. */
const MAX_STORED_ANALYSES = 20;

interface StoredAnalysis {
  goal: string | null;
  source: VideoSource;
  durationSeconds: number | null;
}

function toolError(error: EngineError) {
  return { content: [{ type: 'text' as const, text: `${error.code}: ${error.message}` }], isError: true };
}

/** Builds the MCP server: analyze_video returns an analysisId and a brief, and inspect_segment re-samples one range. */
export function createVideoToCodeServer(analyzer: VideoAnalyzer): McpServer {
  const server = new McpServer({ name: 'video-to-code', version: '0.1.0' });
  const analyses = new Map<string, StoredAnalysis>();

  server.registerTool(
    ANALYZE_TOOL,
    {
      title: 'Analyze video',
      description:
        'Analyze a public YouTube link or a local MP4/WebM file. Returns an analysisId and a brief: concepts with evidence labels, inputs, open questions and limitations. Does not read or change the repository.',
      inputSchema: AnalyzeRequestSchema,
      outputSchema: AnalyzeOutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (args) => {
      try {
        const source = await resolveVideoSource(args.video);
        const brief = await analyzeVideo(analyzer, args);
        const analysisId = randomUUID();
        analyses.set(analysisId, { goal: brief.goal, source, durationSeconds: brief.source.durationSeconds });
        const oldest = analyses.keys().next().value;
        if (analyses.size > MAX_STORED_ANALYSES && oldest !== undefined) analyses.delete(oldest);
        const output = { analysisId, brief };
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(output, null, 2) }],
          structuredContent: output,
        };
      } catch (error) {
        if (error instanceof EngineError) return toolError(error);
        throw error;
      }
    },
  );

  server.registerTool(
    INSPECT_TOOL,
    {
      title: 'Inspect segment',
      description:
        'Re-sample a range of at most 60 seconds from a local file analyzed earlier, and return detailed evidence for that range. Not available for YouTube links.',
      inputSchema: InspectRequestSchema,
      outputSchema: SegmentDetailSchema,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ analysisId, startSeconds, endSeconds }) => {
      try {
        const stored = analyses.get(analysisId);
        if (!stored) {
          throw new EngineError(
            'unknown_analysis',
            'No analysis has this ID in this session. Run analyze_video again.',
          );
        }
        if (stored.source.kind !== 'local' || stored.durationSeconds === null) {
          throw new EngineError(
            'reinspection_unsupported',
            'YouTube links cannot be re-sampled. Use a local .mp4 or .webm copy instead.',
          );
        }
        if (!existsSync(stored.source.path)) {
          throw new EngineError('file_not_found', 'The local video file is no longer there.');
        }
        const { hasAudio } = await probe(stored.source.path);
        const detail = await inspectSegment(
          analyzer,
          stored.source,
          stored.goal,
          stored.durationSeconds,
          { startSeconds, endSeconds },
          hasAudio,
        );
        const output = { analysisId, ...detail };
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(output, null, 2) }],
          structuredContent: output,
        };
      } catch (error) {
        if (error instanceof EngineError) return toolError(error);
        throw error;
      }
    },
  );
  return server;
}
