import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Reads the shared skill from the repository. Only tests use it; the server never reads the file. */
export function readSkill(): string {
  return readFileSync(path.join(root, 'skills/video-to-code/SKILL.md'), 'utf8');
}
