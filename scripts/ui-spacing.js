// Shared by the lint command and unit tests; no parser/dependency required.
export function uiSpacingViolations(source) {
  const issues = [];
  const text = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const utility =
    /\b(?:p[xytrblse]?|m[xytrblse]?|gap(?:-[xy])?|space-[xy]|scroll-[mp][xytrblse]?)-(\[[^\]]+\]|\d+(?:\.\d+)?)/g;
  for (const match of text.matchAll(utility)) {
    if (match[1].startsWith('[') || !Number.isInteger(Number(match[1])))
      issues.push(`Use a 4 px scale utility instead of ${match[0]}`);
  }
  const property =
    /\b((?:margin|padding|scroll-margin|scroll-padding)(?:-(?:top|right|bottom|left|inline|block|start|end|inline-start|inline-end|block-start|block-end))?|(?:row-|column-)?gap|(?:margin|padding)(?:Top|Right|Bottom|Left|Inline|Block)|rowGap|columnGap)\s*:\s*([^;}\n]+)/g;
  for (const match of text.matchAll(property)) {
    const value = match[2];
    for (const dimension of value.matchAll(/(-?\d*\.?\d+)(px|rem)\b/g)) {
      const pixels = Number(dimension[1]) * (dimension[2] === 'rem' ? 16 : 1);
      if (Math.abs(pixels / 4 - Math.round(pixels / 4)) > 0.00001)
        issues.push(`${match[1]}: ${dimension[0]} is outside the 4 px scale`);
    }
    // React numeric inline styles are pixels. CSS unitless zero is valid too.
    const numeric = value.match(/^(-?\d+(?:\.\d+)?)(?:\s*[,}]|\s*$)/);
    if (numeric && Number(numeric[1]) % 4 !== 0)
      issues.push(`${match[1]}: ${numeric[1]} is outside the 4 px scale`);
  }
  return [...new Set(issues)];
}
