'use strict';

// Trace runtime packages & compiled NestJS bundle under Vercel NFT (pnpm monorepo)
require('@prisma/client');
require('@myday/types');
require('@myday/validators');
const { getServerlessHandler } = require('../dist/main');

module.exports = async function handler(req, res) {
  const appHandler = await getServerlessHandler();
  return appHandler(req, res);
};

