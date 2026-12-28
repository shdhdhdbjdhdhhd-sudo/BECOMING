'use strict';

// Trace runtime packages & compiled NestJS bundle under Vercel NFT (pnpm monorepo)
require('@prisma/client');
require('@myday/types');
require('@myday/validators');
// Trace ESM-only web-push via static dynamic import for Vercel NFT without triggering ERR_REQUIRE_ESM
void import('web-push');
const { getServerlessHandler } = require('../dist/main');

module.exports = async function handler(req, res) {
  const appHandler = await getServerlessHandler();
  return appHandler(req, res);
};
