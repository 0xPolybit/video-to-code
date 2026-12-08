import { McpServer } from '@modelcontextprotocol/server';
import { analyzeVideo, type VideoAnalyzer } from '../analysis/analyze.js';
import { AnalysisResultSchema, AnalyzeRequestSchema } from '../analysis/schema.js';
import { EngineError } from '../errors.js';
import { ANALYZE_TOOL } from '../skill/contract.js';

/** Builds the MCP server that exposes one read-only tool, analyze_video. */
export function createVideoToCodeServer(analyzer: VideoAnalyzer): McpServer {
  const server = new McpServer({ name: 'video-to-code', version: '0.1.0' });
  server.registerTool(
    ANALYZE_TOOL,
    {
      title: 'Analyze video',
      description:
        'Analyze a public YouTube link or a local MP4/WebM file and return timestamped concepts with evidence labels. ' +
        'Does not read or change the repository; the coding client maps the concepts to code.',
      inputSchema: AnalyzeRequestSchema,
      outputSchema: AnalysisResultSchema,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (args) => {
      try {
        const result = await analyzeVideo(analyzer, args);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: result,
        };
      } catch (error) {
        if (error instanceof EngineError) {
          return { content: [{ type: 'text', text: `${error.code}: ${error.message}` }], isError: true };
        }
        throw error;
      }
    },
  );
  return server;
}
