// Our minimum WebKit and Chromium targets already implement ES2015 generators.
// Probe the syntax directly instead of compiling a string under a strict CSP.
module.exports = function hasGeneratorSupport() {
  return typeof function* () {} === "function";
};
