import { isAddress } from './address.js';
import { analyseMint, describeHolder } from './analyse.js';

export const DEFAULT_RPC = 'https://solana-rpc.publicnode.com';

export async function getAccounts(addresses, { rpc = DEFAULT_RPC, fetchFn = fetch, wait = 1500 } = {}) {
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'getMultipleAccounts',
    params: [addresses, { encoding: 'jsonParsed' }],
  });
  for (let attempt = 1; ; attempt++) {
    const response = await fetchFn(rpc, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      signal: AbortSignal.timeout(20000),
    });
    const reply = await response.json().catch(() => ({}));
    if (Array.isArray(reply.result?.value)) return reply.result.value;
    const reason = reply.error?.message ?? `HTTP ${response.status}`;
    const busy = response.status === 429 || /rate limit|too many/i.test(reason);
    if (!busy) throw new Error(`RPC error: ${reason}`);
    if (attempt === 3) throw new Error('The RPC is rate limiting. Try again later or use your own RPC URL.');
    await new Promise((done) => setTimeout(done, wait * attempt));
  }
}

export async function checkMint(input, options = {}) {
  const address = input.trim();
  if (!isAddress(address)) throw new Error('That is not a Solana address');
  const [mint] = await getAccounts([address], options);
  const report = analyseMint(address, mint);
  const holders = [...new Set(report.active.map((item) => item.holder))];
  const accounts = holders.length ? await getAccounts(holders, options) : [];
  report.holders = holders.map((holder, i) => ({
    address: holder,
    ...describeHolder(holder, accounts[i]),
    powers: report.active.filter((item) => item.holder === holder),
  }));
  return report;
}
