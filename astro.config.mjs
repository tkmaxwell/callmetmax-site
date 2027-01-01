// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // Keep the spaces between words in neighboring tags. Astro 7 strips them by
  // default, which would turn "Reading Lonesome Dove" into "ReadingLonesome Dove".
  compressHTML: true,
});
