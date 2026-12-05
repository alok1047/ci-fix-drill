const { formatCurrency } = require('./formatCurrency');

test('formats currency correctly', () => {
  // Fixed matcher: toBe checks strict reference equality (Object.is), which always fails
  // for newly returned object instances; toEqual checks deep value equality on the object.
  expect(formatCurrency(10.005, 'USD')).toEqual({ amount: 10.01, currency: 'USD' });
});
