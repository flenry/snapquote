export function demoOnly() {
  const mode = process.env.SNAPQUOTE_DEMO_ONLY;
  return mode !== undefined && mode !== '0';
}
