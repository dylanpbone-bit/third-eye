// Decided once at load. A touch screen gets on-screen controls and the band
// they live in; a machine with a mouse and keys does not.
export const IS_TOUCH =
  typeof window !== 'undefined' &&
  window.matchMedia('(any-pointer: coarse)').matches;
