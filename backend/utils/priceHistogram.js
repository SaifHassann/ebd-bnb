// Inclusive integer-cent bounds keep equal prices together, including a one-price catalogue.
export function priceHistogram(prices) {
  if (!prices.length) return [];
  let minimum = Infinity,
    maximum = -Infinity;
  for (const price of prices) {
    minimum = Math.min(minimum, price);
    maximum = Math.max(maximum, price);
  }
  const width = Math.ceil((maximum - minimum + 1) / 8);
  const bins = [];
  for (let min = minimum; min <= maximum; min += width)
    bins.push({ min, max: Math.min(maximum, min + width - 1), count: 0 });
  for (const price of prices) bins[Math.floor((price - minimum) / width)].count++;
  return bins;
}
