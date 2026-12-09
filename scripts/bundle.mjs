import { build } from 'esbuild';

/**
 * Bundles the MCP server into one CommonJS file that needs no node_modules.
 * Plugin installs copy the repository without installing dependencies, so the
 * committed bundle is what Claude Code and Codex start.
 */
await build({
  entryPoints: ['src/mcp/main.ts'],
  outfile: 'server/mcp-server.cjs',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  legalComments: 'none',
  logLevel: 'warning',
});
