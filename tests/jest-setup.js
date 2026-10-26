'use strict';

// pg 8 uses TextEncoder (Node 15 and later) when it loads, and Jest 23's test
// environments don't expose it. Without this, the suites that require pg fail with
// "ReferenceError: TextEncoder is not defined".
const { TextEncoder, TextDecoder } = require('util');

global.TextEncoder = global.TextEncoder || TextEncoder;
global.TextDecoder = global.TextDecoder || TextDecoder;
