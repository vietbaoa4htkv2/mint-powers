#!/usr/bin/env node
import { checkMint } from './src/check.js';

const args = process.argv.slice(2);
const mint = args.find((arg) => !arg.startsWith('--'));
if (!mint) {
  console.error('Usage: node cli.mjs <mint> [--json]\nSet SOLANA_RPC_URL to use your own RPC.');
  process.exit(2);
}
try {
  const rpc = process.env.SOLANA_RPC_URL;
  const report = await checkMint(mint, rpc ? { rpc } : {});
  if (args.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`${report.symbol || report.address} (${report.program}), supply ${report.supply}`);
    console.log(`Active powers: ${report.active.length}`);
    for (const holder of report.holders) {
      console.log(`\n${holder.address}\n  ${holder.text}`);
      for (const item of holder.powers) console.log(`  [${item.level}] ${item.label}`);
    }
    if (report.removed.length) console.log(`\nNobody can: ${report.removed.map((item) => item.label.toLowerCase()).join('; ')}`);
    for (const note of report.notes) console.log(`Note: ${note}`);
    if (report.unread.length) console.log(`Not analysed: ${report.unread.join(', ')}`);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
