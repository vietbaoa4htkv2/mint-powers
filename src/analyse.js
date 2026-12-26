import { isOnCurve } from './address.js';

export const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const TOKEN_PROGRAMS = [TOKEN_PROGRAM, TOKEN_2022];
const SYSTEM_PROGRAM = '11111111111111111111111111111111';

// Names and symbols are chosen by the token's creator: drop control and bidirectional characters.
export function clean(text, max = 60) {
  return String(text ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, '')
    .slice(0, max);
}

const power = (label, holder, level) => ({ label, holder: holder || null, level });
const percent = (basisPoints) => `${basisPoints / 100}%`;

// One reader per Token-2022 extension. A power is something its holder can still do.
const READERS = {
  permanentDelegate: (s) => ({
    powers: [power('Move or burn tokens in any holder account', s.delegate, 'high')],
  }),
  transferHook: (s) => ({
    powers: [power('Choose the program that runs on every transfer', s.authority, 'high')],
    notes: s.programId ? [`Every transfer calls ${s.programId}, which can reject it.`] : [],
  }),
  transferFeeConfig: (s) => {
    const older = s.olderTransferFee?.transferFeeBasisPoints ?? 0;
    const newer = s.newerTransferFee?.transferFeeBasisPoints ?? 0;
    return {
      powers: [
        power('Change the transfer fee', s.transferFeeConfigAuthority, 'high'),
        power('Collect withheld transfer fees', s.withdrawWithheldAuthority, 'low'),
      ],
      notes: [
        older === newer
          ? `Transfer fee: ${percent(newer)}.`
          : `Transfer fee: ${percent(older)} before epoch ${s.newerTransferFee.epoch}, ${percent(newer)} from then on.`,
      ],
    };
  },
  pausableConfig: (s) => ({
    powers: [power('Pause all transfers, mints and burns', s.authority, 'high')],
    notes: s.paused ? ['The token is paused right now.'] : [],
  }),
  defaultAccountState: (s) => ({
    notes: s.accountState === 'frozen' ? ['New holder accounts start frozen until someone thaws them.'] : [],
  }),
  mintCloseAuthority: (s) => ({
    powers: [power('Close the mint once supply is zero', s.closeAuthority, 'low')],
  }),
  nonTransferable: () => ({ notes: ['Holders cannot transfer this token.'] }),
  interestBearingConfig: (s) => ({
    powers: [power('Change the interest rate shown in balances', s.rateAuthority, 'low')],
  }),
  scaledUiAmountConfig: (s) => ({
    powers: [power('Change the multiplier shown in balances', s.authority, 'low')],
  }),
  tokenMetadata: (s) => ({
    powers: [power('Change the name, symbol and link', s.updateAuthority, 'low')],
  }),
  metadataPointer: (s) => ({
    powers: [power('Point the token at different metadata', s.authority, 'low')],
  }),
  confidentialTransferMint: (s) => ({
    powers: [power('Change confidential transfer settings', s.authority, 'low')],
    notes: ['This token supports confidential transfers, which hide amounts.'],
  }),
  confidentialTransferFeeConfig: () => ({}),
};

export function analyseMint(address, account) {
  if (!account) throw new Error('No account at this address on mainnet');
  if (!TOKEN_PROGRAMS.includes(account.owner) || account.data?.parsed?.type !== 'mint') {
    throw new Error('This address is not a token mint. Paste the mint, not a wallet or a pool.');
  }
  const info = account.data.parsed.info;
  const report = {
    address,
    name: '',
    symbol: '',
    program: account.owner === TOKEN_2022 ? 'Token-2022' : 'SPL Token',
    supply: wholeTokens(info.supply, info.decimals),
    active: [],
    removed: [],
    notes: [],
    unread: [],
  };
  const powers = [
    power('Create more tokens', info.mintAuthority, 'high'),
    power('Freeze any holder account', info.freezeAuthority, 'high'),
  ];
  for (const { extension, state = {} } of info.extensions ?? []) {
    if (!Object.hasOwn(READERS, extension)) {
      report.unread.push(clean(extension));
      continue;
    }
    const result = READERS[extension](state);
    powers.push(...(result.powers ?? []));
    report.notes.push(...(result.notes ?? []));
    if (extension === 'tokenMetadata') {
      report.name = clean(state.name);
      report.symbol = clean(state.symbol, 16);
    }
  }
  for (const item of powers) (item.holder ? report.active : report.removed).push(item);
  return report;
}

export function wholeTokens(raw, decimals) {
  const digits = String(raw).padStart(decimals + 1, '0');
  return digits.slice(0, digits.length - decimals).replace(/\B(?=(\d{3})+$)/g, ',');
}

// Describe a holder, claiming only what the account data shows.
export function describeHolder(address, account) {
  const parsed = account?.data?.parsed;
  if (parsed?.type === 'multisig' && TOKEN_PROGRAMS.includes(account.owner)) {
    const { numRequiredSigners, numValidSigners } = parsed.info;
    return { kind: 'multisig', text: `Token multisig, ${numRequiredSigners} of ${numValidSigners} signers` };
  }
  if (!isOnCurve(address)) return { kind: 'program', text: 'Off-curve address: controlled by a program, not a plain key' };
  if (!account || account.owner === SYSTEM_PROGRAM) return { kind: 'key', text: 'Ordinary key pair' };
  return { kind: 'account', text: `Account owned by ${account.owner}` };
}
