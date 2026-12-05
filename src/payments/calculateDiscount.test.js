const { calculateDiscount } = require('./calculateDiscount');

test('applies no discount when percent is 0', () => {
  expect(calculateDiscount(100, 0)).toBe(100); // This passes
});

test('applies 10 percent discount correctly', () => {
  // Fixed assertion: calculateDiscount(100, 10) correctly returns 90 (100 - 10%),
  // so the function implementation is correct and the test expected value was wrong (was 100).
  expect(calculateDiscount(100, 10)).toBe(90);
});
