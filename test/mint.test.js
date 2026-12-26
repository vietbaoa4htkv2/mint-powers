import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isAddress, isOnCurve } from '../src/address.js';
import { analyseMint, clean, describeHolder, TOKEN_2022, TOKEN_PROGRAM, wholeTokens } from '../src/analyse.js';
import { checkMint, getAccounts } from '../src/check.js';

// Account data recorded from Solana mainnet on 2026-12-26.
const chain = JSON.parse(readFileSync(new URL('./fixtures/mainnet.json', import.meta.url), 'utf8'));
const PYUSD = '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

const reply = (body, status = 200) => ({ status, json: async () => body });
const recorded = async (_url, { body }) =>
  reply({ result: { value: JSON.parse(body).params[0].map((address) => chain[address] ?? null) } });
const token2022 = (extensions) => ({
  owner: TOKEN_2022,
  data: { parsed: { type: 'mint', info: { supply: '0', decimals: 0, extensions } } },
});

test('BONK has given up both classic powers', async () => {
  const report = await checkMint(BONK, { fetchFn: recorded });
  assert.deepEqual(report.active, []);
  assert.equal(report.removed.length, 2);
});

test('USDC can still be minted and frozen', async () => {
  const report = await checkMint(` ${USDC} `, { fetchFn: recorded });
  assert.deepEqual(report.active.map((item) => item.label), ['Create more tokens', 'Freeze any holder account']);
  assert.equal(report.holders.length, 2);
});

test('PYUSD exposes its Token-2022 powers and leaves nothing unread', async () => {
  const report = await checkMint(PYUSD, { fetchFn: recorded });
  const labels = report.active.map((item) => item.label);
  assert.ok(labels.includes('Move or burn tokens in any holder account'));
  assert.ok(labels.includes('Change the transfer fee'));
  assert.equal(report.symbol, 'PYUSD');
  assert.deepEqual(report.unread, []);
});

test('unknown extensions are listed, never skipped silently', () => {
  const report = analyseMint('x', token2022([{ extension: 'brandNew', state: {} }, { extension: 'constructor' }]));
  assert.deepEqual(report.unread, ['brandNew', 'constructor']);
});

test('a scheduled fee change shows both fees', () => {
  const state = { olderTransferFee: { transferFeeBasisPoints: 0 }, newerTransferFee: { transferFeeBasisPoints: 250, epoch: 900 } };
  const report = analyseMint('x', token2022([{ extension: 'transferFeeConfig', state }]));
  assert.match(report.notes[0], /0% before epoch 900, 2.5% from then on/);
});

test('rejects wallets, missing accounts and bad input', async () => {
  assert.throws(() => analyseMint('x', null), /No account/);
  assert.throws(() => analyseMint('x', { owner: TOKEN_PROGRAM, data: { parsed: { type: 'account' } } }), /not a token mint/);
  await assert.rejects(checkMint('hello', { fetchFn: recorded }), /not a Solana address/);
  assert.equal(isAddress('0'.repeat(40)), false);
});

test('tells key pairs from program-derived addresses', () => {
  // Ed25519 test key 1 from RFC 8032.
  assert.equal(isOnCurve('FVen3X669xLzsi6N2V91DoiyzHzg1uAgqiT8jZ9nS96Z'), true);
  // Metaplex metadata account of USDC, derived by a program.
  assert.equal(isOnCurve('5x38Kp4hvdomTCnCrAny4UtMUt5rQBdB6px2K1Ui45Wq'), false);
});

test('describes multisig holders by their threshold', () => {
  const account = { owner: TOKEN_PROGRAM, data: { parsed: { type: 'multisig', info: { numRequiredSigners: 2, numValidSigners: 3 } } } };
  assert.match(describeHolder(USDC, account).text, /2 of 3/);
});

test('strips characters that can disguise a token name', () => {
  assert.equal(clean('US\u202eDC\u200b\u001b[31m'), 'USDC[31m');
});

test('formats supply without losing precision', () => {
  assert.equal(wholeTokens('8799417130209952627', 5), '87,994,171,302,099');
  assert.equal(wholeTokens('5', 6), '0');
});

test('retries when rate limited, then gives a clear error', async () => {
  let calls = 0;
  const limited = async () => (calls++, reply({ error: { message: 'Rate limit exceeded' } }, 429));
  await assert.rejects(getAccounts([USDC], { fetchFn: limited, wait: 0 }), /your own RPC/);
  assert.equal(calls, 3);
});
