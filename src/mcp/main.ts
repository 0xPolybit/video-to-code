import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createAnalyzer } from '../analysis/select.js';
import { createVideoToCodeServer } from './server.js';

const handle = serveStdio(() => createVideoToCodeServer(createAnalyzer('gemini', process.env)));
process.on('SIGINT', () => void handle.close());
