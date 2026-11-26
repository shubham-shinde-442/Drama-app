module.exports = {
  preset: "jest-expo",
  testMatch: ["<rootDir>/src/__tests__/**/*.test.ts?(x)"],
  moduleNameMapper: { "\\.(mp4|vtt)$": "<rootDir>/src/testing/fileStub.js" },
};
