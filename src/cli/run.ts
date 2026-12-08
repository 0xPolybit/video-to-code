import { parseArgs } from 'node:util';
import { analyzeVideo } from '../analysis/analyze.js';
import { type AnalysisResult, AnalyzeRequestSchema } from '../analysis/schema.js';
import { type AnalyzerKind, createAnalyzer } from '../analysis/select.js';
import { EngineError } from '../errors.js';

const USAGE = `Usage: video-to-code analyze <video> [options]

  <video>            A public YouTube link, or an absolute path to a local .mp4 or .webm file.
  --goal <text>      Idea to explore, such as "debounced search input".
  --analyzer <name>  gemini (default; needs GEMINI_API_KEY) or mock (offline, fixed output).
  --json             Print the result as JSON.
  -h, --help         Show this help.
`;

const ANALYZER_LABELS: Record<AnalysisResult['analyzer'], string> = {
  gemini: 'gemini (video frames and audio were sent to the model)',
  mock: 'mock (no media was read; fixed example output)',
};

export interface CliIo {
  env: NodeJS.ProcessEnv;
  stdout: { write(text: string): unknown };
  stderr: { write(text: string): unknown };
}

function parseCliArgs(argv: string[]) {
  return parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      goal: { type: 'string' },
      analyzer: { type: 'string', default: 'gemini' },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
}

function isAnalyzerKind(name: string): name is AnalyzerKind {
  return name === 'gemini' || name === 'mock';
}

export function formatResult(result: AnalysisResult): string {
  const lines = [
    `Analyzer: ${ANALYZER_LABELS[result.analyzer]}`,
    `Source:   ${result.source.kind} ${result.source.id}`,
    `Inputs:   frames ${result.inputs.frames}, speech ${result.inputs.speech}, title ${result.inputs.title}, description ${result.inputs.description}`,
  ];
  if (result.goal) lines.push(`Goal:     ${result.goal}`);
  lines.push('', result.summary, '', 'Concepts');
  result.concepts.forEach((concept, index) => {
    lines.push(`${index + 1}. ${concept.name} (confidence: ${concept.confidence})`, `   ${concept.summary}`);
    for (const item of concept.evidence) {
      const range = item.timeRange ? ` ${item.timeRange.startSeconds}-${item.timeRange.endSeconds}s` : '';
      lines.push(`   - ${item.label} (${item.sourceType}${range}): ${item.note}`);
    }
  });
  if (result.openQuestions.length > 0) {
    lines.push('', 'Open questions', ...result.openQuestions.map((item) => `- ${item.question}`));
  }
  lines.push('', 'Limitations', ...result.limitations.map((limitation) => `- ${limitation}`));
  return `${lines.join('\n')}\n`;
}

/** Runs one command. Returns the exit code: 0 success, 1 analysis error, 2 usage error. */
export async function run(argv: string[], io: CliIo): Promise<number> {
  let args: ReturnType<typeof parseCliArgs>;
  try {
    args = parseCliArgs(argv);
  } catch (error) {
    io.stderr.write(`${(error as Error).message}\n${USAGE}`);
    return 2;
  }
  const { values, positionals } = args;
  if (values.help) {
    io.stdout.write(USAGE);
    return 0;
  }
  const [command, video] = positionals;
  const request = AnalyzeRequestSchema.safeParse({ video, goal: values.goal });
  if (command !== 'analyze' || !request.success || !isAnalyzerKind(values.analyzer)) {
    io.stderr.write(`Invalid arguments.\n${USAGE}`);
    return 2;
  }
  try {
    const result = await analyzeVideo(createAnalyzer(values.analyzer, io.env), request.data);
    io.stdout.write(values.json ? `${JSON.stringify(result, null, 2)}\n` : formatResult(result));
    return 0;
  } catch (error) {
    if (error instanceof EngineError) {
      io.stderr.write(`error: ${error.code}: ${error.message}\n`);
      return 1;
    }
    throw error;
  }
}
