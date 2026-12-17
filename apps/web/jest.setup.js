/* global jest, global */
require('@testing-library/jest-dom');

if (!global.fetch) {
  global.fetch = jest.fn(() => Promise.reject(new Error('fetch not mocked in this test')));
}

if (!global.crypto) {
  global.crypto = {};
}
if (!global.crypto.randomUUID) {
  const { randomUUID } = require('node:crypto');
  global.crypto.randomUUID = randomUUID;
}
