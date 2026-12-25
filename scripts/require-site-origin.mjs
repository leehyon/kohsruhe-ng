// Preflight for `npm run build:release` (ADR-006): validates SITE_URL through the same resolver
// as the build itself so a release never falls back to the local default origin.
import { requireSiteOrigin } from './site-origin.ts';

try {
  requireSiteOrigin();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
