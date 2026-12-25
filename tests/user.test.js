import { expect, test } from 'bun:test';
import { getData } from '../support/user.js';

test('a new demo profile survives refreshes using its ID from a URL', () => {
  const user = getData();
  expect(getData(String(user.userId))).toEqual(user);
});

test('refreshes preserve numeric zero counts and a populated profile', () => {
  expect(getData('1111')).toMatchObject({
    userId: 1111, firstName: 'Teddy', cartItems: 0, wishlistItems: 0,
  });
  expect(getData('2222').totalPoints).toBe(0);
});
