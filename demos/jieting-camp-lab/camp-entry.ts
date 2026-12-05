if (new URLSearchParams(location.search).has('legacy')) {
  await import('./app.ts');
} else {
  await import('./two-round-app.ts');
}
export {};
