# mint-powers

Who still controls this Solana token? Paste a mint and see every power that somebody still holds over it.

**Try it:** https://vietbaoa4htkv2.github.io/mint-powers/ (no wallet, no sign-up)

Many checkers stop at the mint and freeze authority. Token-2022 adds more: a permanent delegate can move tokens out of any account, a transfer hook can block transfers, and a fee authority can change the transfer fee. This tool reads those too and groups them by holder, so you can see when one key holds most of them.

## Command line

Node 20 or newer, nothing to install:

```
node cli.mjs 2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo
node cli.mjs EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v --json
```

Set `SOLANA_RPC_URL` to use your own RPC. The default is a public one and has rate limits.

## What it reads

- Mint and freeze authority
- Token-2022: permanent delegate, transfer hook, transfer fee, pausable, default account state, mint close authority, non-transferable, interest-bearing, scaled UI amount, metadata, metadata pointer, confidential transfers
- Each holder: token multisig (with its threshold), off-curve address controlled by a program, or ordinary key pair

An extension it does not know is listed as "not analysed" instead of being skipped.

## Limits

- An active power is not proof of bad intent. Regulated stablecoins keep several on purpose.
- An ordinary key pair may still be protected off-chain, for example by a custody provider. The chain does not show that.
- It does not look at liquidity, how tokens are spread, or the code of a transfer hook.
- It does not read metadata stored outside the mint, so older tokens show no name.

## Tests

```
node --test
```

The tests run offline on account data recorded from mainnet (PYUSD, USDC, BONK).

Built with AI coding assistance. MIT license.
