// Remark42 applies these to its iframe document root. Colour variables are bare "r, g, b"
// triplets because the widget wraps them in rgb(), and the iframe cannot see the site's CSS
// variables, so the values mirror the light (:root) and dark (.night) tokens in homepage.css.
// tests/comments.spec.ts compares both maps with the live tokens.
const FONT = '"IBM Plex Sans", system-ui, "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';

export const REMARK42_LIGHT_PROPERTIES: Record<string, string> = {
  '--font-family': FONT,
  '--primary-background-color': '245, 242, 233', // --paper
  '--secondary-background-color': '252, 250, 245', // --well
  '--primary-text-color': '25, 25, 29', // --ink
  '--secondary-text-color': '89, 85, 77', // --muted
  '--lighter-text-color': '130, 123, 105', // --rivet
  '--deactivated-color': '130, 123, 105', // --rivet
  '--inverse-text-color': '252, 250, 245', // --well
  '--line-color': '213, 207, 194', // --line
  '--line-brighter-color': '168, 160, 141', // --rule
  '--highlight-color': '245, 240, 226', // --light
  '--selection-color': '168, 160, 141', // --rule
  '--ghost-color': '168, 160, 141', // --rule
  '--primary-color': '25, 25, 29', // --ink: the site has no accent colour
  '--primary-brighter-color': '89, 85, 77', // --muted
  '--link-color': '25, 25, 29', // --ink
  '--link-hover-color': '89, 85, 77', // --muted
};

// The dark accent is the widget's own dark palette, set explicitly: custom_properties from the
// light map persist into the dark theme, so leaving these unset would paint light ink on the dark
// page. A monochrome accent cannot work here either: the sign-in button needs dark text on a
// bright accent while the selected tab of the sign-in dialog paints the same inverse colour over
// the accent at 40% alpha, which left that tab at 3.4:1.
export const REMARK42_DARK_PROPERTIES: Record<string, string> = {
  '--font-family': FONT,
  '--primary-background-color': '20, 20, 20', // --paper
  '--secondary-background-color': '28, 28, 28', // --well
  '--primary-text-color': '238, 234, 224', // --ink
  '--secondary-text-color': '188, 183, 170', // --muted
  '--lighter-text-color': '188, 183, 170', // --muted
  '--deactivated-color': '188, 183, 170', // --muted
  '--line-color': '67, 65, 60', // --line
  '--line-brighter-color': '95, 92, 85', // --rule
  '--highlight-color': '83, 80, 74', // --light
  '--selection-color': '95, 92, 85', // --rule
  '--ghost-color': '95, 92, 85', // --rule
  '--primary-color': '0, 153, 153', // Remark42 dark default
  '--primary-brighter-color': '0, 170, 170', // Remark42 dark default
  '--inverse-text-color': '255, 255, 255', // Remark42 dark default
  '--link-color': '0, 153, 153', // Remark42 dark default
  '--link-hover-color': '0, 170, 170', // Remark42 dark default
};
