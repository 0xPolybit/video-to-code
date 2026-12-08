import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The planning fixture repo has its own tests. CI runs them with node --test.
    exclude: [...configDefaults.exclude, 'tests/fixtures/**'],
  },
});
