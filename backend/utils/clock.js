let readTime = () => new Date();
export function now() {
  return new Date(readTime());
}
// Tests own their clock; production code only reads it.
export function setClock(reader) {
  readTime = reader;
}
export function resetClock() {
  readTime = () => new Date();
}
