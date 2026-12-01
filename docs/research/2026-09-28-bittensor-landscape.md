# Bittensor landscape: storage, inference, compute, launchpads (research, 2026-09-29)

**Method.** Chain facts were read live from Finney RPC (wss://entrypoint-finney.opentensor.ai, block ~9,174,919): subnet names (SubnetIdentitiesV3), pool depth (SubnetTAO), age (NetworkRegisteredAt), Crowdloan pallet, registration-cost runtime API.
TAO/USD = $308.90 from the Chainlink feed on Arbitrum 0x6aCcBB82aF71B8a576B4C05D4aF92A83A035B991 (the feed src/lib/credits/prices.ts uses; Hippius' price API agrees at $308.36: https://api.hippius.com/api/billing/latest-tao-price/).
"Pool" = TAO reserve of a subnet's dTAO pool, with rank out of 128: a market-depth proxy for maturity, not usage. Seven netuids have no on-chain identity (35, 57, 59, 70, 82, 84, 86), so my subnet lists can miss those.
UNCONFIRMED = could not verify from a primary source. Chutes SN64 is left out as asked.

## 1. Storage on Bittensor: one live subnet
- **Hippius SN75 (live, mainnet).** The only live storage subnet. Pool 33,015 TAO (~$10.2M, rank 14), registered 566 days ago, repo pushed 2026-09-25 (https://github.com/thenervelab/thebrain).
  - S3 API: https://s3.hippius.com, region `decentralized`, SigV4, path-style. Works with AWS CLI, rclone, boto3, minio. Presigned URLs (max 7 days), public buckets/ACLs, scoped sub-tokens. Keys start `hip_`, made from a Master Token in the console (https://docs.hippius.com/use/quickstart, https://docs.hippius.com/storage/s3/advanced).
  - Management REST API (Swagger https://api.hippius.com/, spec https://api.hippius.com/swagger.json, 207 paths): buckets, master/sub tokens (create/rotate/revoke), credit balance, TAO deposit address, Stripe/BTCPay billing. Docs pitch it for "a bucket and scoped token per customer from your backend" (https://docs.hippius.com/use/api).
  - Other products: Drive (client-side encrypted, free 10 GB) and Hub (model/container registry, "drop-in for the Hugging Face Hub") (https://docs.hippius.com/learn/intro).
  - VMs and managed Postgres on AMD SEV-SNP are "coming soon" in the docs, yet /compute/vms (with attestation), /databases and /network/* are already in the API spec (https://api.hippius.com/swagger.json).
  - IPFS and the old SDKs are deprecated: "Hippius switched from IPFS to Arion" (https://docs.hippius.com/llms.txt).
  - Price: $6.00/TB-month pay-as-you-go ($0.006/GB, billed hourly). Plans: $5.30/TB (10 TB, $53), $4.90 (50 TB, $245), $4.65 (100 TB, $465); $4.00/TB from 250 TB. Egress included (https://hippius.com/pricing).
  - Payment: credits, 1 credit = $1. Top up by card via Stripe ($10-10k), Bitcoin on-chain/Lightning ($20-10k), USDC on Base ($5-10k) or TAO ($20 min, credited in USD at market rate). Low balance makes S3 read-only or suspended (https://docs.hippius.com/use/console/billing).
  - Third-party integration today: yes, once a human onboards (Google/GitHub/Apple or 12-word key at https://console.hippius.com). Docs say "An agent cannot create the account or sign in" (https://docs.hippius.com/llms.txt).
  - Maturity: current TB stored and user counts UNCONFIRMED (https://hipstats.com renders no data without JS). Secondary snippet, early 2026: >120 nodes, ~600 TB (https://iq.wiki/wiki/hippius, UNCONFIRMED).
- **Gone.**
  - FileTAO (SN21): deregistered in June 2024 (announced 2024-06-12), slot went to OMEGA, now AdTAO (https://twitter.com/TAOCommunityHub/status/1800955995595645273).
  - Storb (launched Jan 2025, https://x.com/bittingthembits/status/1879275540642922953): SN26 was re-registered 146 days ago and is now "Perturb". Treat as dead; no shutdown notice found (reason UNCONFIRMED).
  - Tensorage (https://github.com/tensorage/tensorage): SN7 is now "Allways".
- **Adjacent, not file storage.** SN13 Data Universe (scraped social data, https://datauniverse.macrocosmos.ai/), SN31 rec4ll (RAG/vector search; API UNCONFIRMED), SN105 Beam (bandwidth, https://b1m.ai).

## 2. Inference beyond Chutes SN64
Chutes is rank 1 (pool 203k TAO, $62.8M) and already used in this repo (docs/research/2026-09-24-bittensor-and-tathata.md). The rest, by usefulness to an outside app:
- **Targon SN4: the serverless API is dead.** `curl https://api.targon.com/v1/models` returns HTTP 410 (checked 2026-09-29). It now sells confidential GPU VMs (section 3). Pool 135k TAO (rank 3).
- **SayGM SN28** (pool 22.6k TAO, rank 22): OpenAI-compatible gateway `https://api.saygm.com/v1`, ~60 models (Claude, GPT, Gemini plus Qwen/DeepSeek/Kimi/Gemma/Llama) (https://saygm.com/, https://docs.saygm.com).
  - TEE: the gateway runs in an Intel TDX enclave with a live public attestation; a "Confidential" tier runs open models in TEEs.
  - Price per M tokens in/out: DeepSeek-V4.1-Flash (TEE) $0.27/$1.08, Gemma-4-31B-turbo (TEE) $0.06/$0.18, Claude Opus 5.5 $3.57/$17.86 vs $4/$20 list; site claims ~33% below list (https://saygm.com/pricing).
  - Payment: "wallet payments, no top-up fees"; which tokens UNCONFIRMED. Closed-model traffic is a reseller path, not miners (UNCONFIRMED).
- **Engy SN53** (pool 37.5k TAO, rank 11): OpenAI-compatible `https://api.engy.ai/v1`, Agent API for balance/usage (https://engy.ai/docs).
  - Price per M tokens in/out: deepseek-v4.1-flash $0.04/$0.08, qwen3.8-27b $0.045/$0.32, glm-5.2 $0.68/$1.50, glm-5.3 $0.98/$3.08, kimi-k3 $1.95/$9.75; "pay as you go, no minimums" (https://engy.ai/pricing).
  - TEE: docs mention "confidential compute or proof-of-model verification"; which models UNCONFIRMED. Models carry ZDR flags. Payment methods UNCONFIRMED.
- **Verathos SN96** (pool 2.7k TAO, rank 100, 206 days old): live `https://api.verathos.ai/v1/models` lists 9 models, `num_miners` sums to 235 (miners may overlap), `tee_miners` is 0. Verification is by weight Merkle roots, not TEE. Pricing/payment UNCONFIRMED.
- **KubeTEE SN90** (pool 3.3k TAO, 77 days old): confidential inference sold through the SayGM marketplace; pays in subnet alpha now, USDC/TAO billing "coming soon" (https://kubetee.ai).
- **Green Compute SN110:** OpenAI-compatible API plus GPU rental; API pricing/payment UNCONFIRMED (https://www.green-compute.com/).
- **No outside inference API found.** Apex SN1 (agent competitions, https://apex.macrocosmos.ai), Pareton SN10 ("Coming soon", tuning, https://www.pareton.ai/), Actual SN95 (private inference on your own machines; API UNCONFIRMED, https://actual.inc), Instant SN46 (miner dashboard only), DSperse SN2 (verifiable inference; API UNCONFIRMED). Nineteen is gone: SN19 is now blockmachine, a decentralized RPC that lists Base and Robinhood Chain (https://blockmachine.io).
- **Sealed inference for outsiders today:** SayGM (gateway TDX), KubeTEE via SayGM, and Chutes. Engy and Verathos rely on proofs or policy.

## 3. GPU and compute rental
- **Lium SN51** (pool 164k TAO, $50.8M, rank 2, 723 days old).
  - API: REST with `X-API-Key`, OpenAPI 3.1 at https://lium.io/api/openapi.json (177 paths), CLI + Python SDK (`pip install lium.io`), a docs-only MCP (https://docs.lium.io/mcp), and `POST /executors/rent-by-spec` to rent the cheapest node matching a spec (https://docs.lium.io/developers).
  - Payment: billed per second in USD, charged every 5 minutes. Top up by card (Stripe), stablecoins, TAO or alpha; $10 minimum, auto top-up $20 (https://docs.lium.io/llms-full.txt). OpenAPI also has /tao/create-transfer, /stripe/*, /crypto-wallets.
  - Price: docs examples put H100 at ~$1.26-1.30/GPU-hour (examples, not a live quote). Confidential-VM nodes on H100/H200/B200. Providers are paid daily to their coldkey in alpha.
- **Targon SN4** (pool 135k TAO, $41.7M, rank 3): "Confidential Compute Cloud" with sandboxes, Intel TDX GPU VMs and bare metal (https://docs.targon.com).
  - API: REST (/tha/v3/orgs...), CLI, Python SDK; org credits in USD and an org wallet-address endpoint (https://docs.targon.com/api/orgs).
  - Price and accepted payments UNCONFIRMED (one snippet says H200 from $1.90-2.40/hr, Mar 2026).
- **Smaller, live.**
  - Nodexo SN106 (pool 5.6k): "wallet rentals or accountless x402 agents" (https://nodexo.ai).
  - Green Compute SN110 (pool 8.8k): RTX 4090 from $0.40 and 5090 from $0.70 per GPU-hour, per-minute billing (https://www.green-compute.com/).
  - ByteLeap SN128: "decentralized public cloud", details UNCONFIRMED (https://byteleap.ai). GPUForge SN47: verifiable training, pool 1.1k.
- **Gone or not for retail.** Basilica SN39 reads "deprecated" on-chain after Covenant AI left on 2026-04-09 (https://www.tao.media/covenant-ais-bittensor-exit-what-happened-how-bittensor-responded-and-whats-next-for-the-network/). ComputeHorde SN12 serves other subnets' validators (https://github.com/backend-developers-ltd/ComputeHorde). Hippius VMs: see section 1.

## 4. Launchpads, DEXes and subnet registration
**TAO on other chains (ForeverMoney, Chainlink CCIP)**
- TAO on Base since 2026-08-20 (https://forevermoney.ai/blog/tao-is-now-on-base). Robinhood Chain announced by Chainlink 2026-09-11 (https://x.com/chainlink/status/2098503538695426079), live by 09-13 per this repo's notes (https://github.com/TalismanSociety/talisman/pull/2555). Token 0xf3081494B87e8D5fb7960f066E931D1D0e6E3d67 on both.
- Mechanics: Finney to EVM secures the asset in the bridge and mints; EVM to Finney burns, then releases. Chains: Base 8453, Robinhood 4663, Bittensor EVM 964. Only TAO and SN80 alpha are bridged today (https://docs.forevermoney.ai/bridge).
- Liquidity: Aerodrome vaults on Base take a 10% performance fee (https://docs.forevermoney.ai/liquidity-manager). Pools: TAO/USDC on Base, TAO/USDG on Robinhood; Halborn audit (https://forevermoney.ai/).
- Integration: TypeScript SDK + MCP prepare unsigned plans only (https://docs.forevermoney.ai/build). DefiLlama shows CCIP holding $2.97M on Bittensor EVM (https://api.llama.fi/protocols).
- Solana: canonical wTAO via Wormhole Sunrise since 2026-05-05 (https://genfinity.io/2026/05/06/bittensor-tao-solana-wormhole-sunrise-bridge-defi/).
- Rubicon put 17 subnets' alpha on Base as xAlpha with Aerodrome xAlpha/USDC pools on 2025-11-19; current status UNCONFIRMED (https://www.prnewswire.com/news-releases/general-tao-ventures-launches-project-rubicon-to-bridge-bittensor-subnets-to-global-web3-markets-302619285.html).

**Token launchpads that can pair with TAO**
- **Bankr (Base): the closest thing to an agent launchpad.**
  - TAO (same 0xf308...3d67) is one of five allowlisted quote assets on Base besides WETH (BNKR, ba3Pump, cbHYPE, cbZEC, TAO). "Launch a token for your AI agent... This is how agents fund themselves." Creator gets 95% of a 0.7% pool fee (total fee 1.75%); 15% of supply vests to the creator by default; deploy API (https://docs.bankr.bot/token-launching/overview/).
  - The same product bundles a per-wallet persistent filesystem, an OpenAI/Anthropic-compatible LLM Gateway payable from launch fees, and x402 Cloud paid endpoints (https://docs.bankr.bot/llms.txt).
  - Its `:private` inference runs on NEAR AI Cloud (Intel TDX + Phala), not Bittensor (https://docs.bankr.bot/docs/llm-gateway/private-inference.md).
- **BaseStonk (Base + Robinhood):** every launch is a live Uniswap v4 pool; the pair is a curated stable/major/stock or any token with a real market you nominate. TAO fits in principle; UNCONFIRMED (https://docs.basestonk.io/stock-pairs.md).
- **Pons (Robinhood):** WETH-quoted only, 1B supply, 1% pool fee, 0.0005 ETH launch fee, graduates at 4.2 ETH (https://docs.ponsfamily.com/). Uniswap's Pools.trade launched 2026-08-05 with no launch fee; quote assets UNCONFIRMED (https://thedefiant.io/news/defi/uniswaps-new-launchpad-out-launched-pons-on-its-first-day-on-robinhood-chain).
- ForeverMoney's own guide names Pons, Bankr and BaseStonk as where to launch TAO pairs (https://docs.forevermoney.ai/trade-tao/launch-with-tao).
- **Bittensor-native agent launchpad: none found.** Virtuals (Base, VIRTUAL-paired) is the reference model (https://whitepaper.virtuals.io/about-virtuals/agent-tokenization-platform-launchpad). Masa's Agent Arena (agents built on Virtuals/Creator.bid compete for TAO; from an older article, current status UNCONFIRMED) (https://thedefiant.io/news/blockchains/masa-launches-ai-agent-arena-on-bittensor).

**DEXes on Bittensor EVM (964)**
- TaoFi runs Uniswap v3 with a TAO/USDC pool only (0.3% fee); its docs are a year old (https://docs.taofi.com/swap). DefiLlama: Bittensor EVM TVL $32.8k (TaoFi), Steer $398k listed (https://defillama.com/chain/bittensor-evm, https://api.llama.fi/protocols).
- No alpha pairs and "no on-ramp" (https://manifoldlabs.substack.com/p/bittensors-liquidity-has-nowhere).
- EVM contracts can call precompiles: metagraph/alpha/uid-lookup reads and staking-v2 (stake TAO into subnet alpha). Alpha is not an ERC-20 (https://www.bittensor.com/docs/guides/evm).
- SN77 "Liquidity" pays LPs on external chains via Uniswap (pool 11.7k TAO; details UNCONFIRMED, https://sn77.xyz). SN113 LongShort is "pivoting to long-short DEX of alpha token".
- Pairing with native TAO exists only as subnet alpha in the protocol's built-in AMM (DefiLlama "Bittensor dTAO" TVL $557M), so it needs a registered subnet.

**Subnet registration and crowdfunding**
- **Cost now: 1,042.7 TAO (~$322k)**, from runtime API SubnetRegistrationRuntimeApi_get_network_registration_cost at block 9,174,919. It doubles per registration and decays linearly (on-chain interval 115,200 blocks, ~16 days; last paid 628.7 TAO). This repo's note from 2026-09-24 saw 772 TAO.
- Rules (docs): the whole lock seeds the subnet pool and is not refundable; cap 128, all taken; a new registration prunes the lowest-EMA-price non-immune subnet; ~6 months immunity; about 1 registration per day; run `start-call` to earn (https://www.bittensor.com/docs/guides/subnets).
- **Native crowdloans are barely used.** Chain constants: 10 TAO minimum deposit, 0.1 TAO minimum contribution, 7-60 day duration. On chain: 17 crowdloans ever, 15 finalized for 2,926 TAO (~$0.9M) from 320 contributors, the last one ~95 days ago, 2 open at 10/500 TAO each, and 0 leased subnets (NextSubnetLeaseId = 0). Lease `emissions_share` is a share of the 18% owner cut (same docs page).
- **Products.** Bitstarter (Avark) curates milestone-based crowdloans with an advisory panel (https://www.bitstarter.ai/); raise sizes in press summaries don't match on-chain (largest single crowdloan = 525 TAO), so UNCONFIRMED. TaoFu "Subnet Seeds" tokens for the 18% owner cut: live status UNCONFIRMED (https://x.com/taofuxyz/status/1895548481181532425).

## 5. Gaps
1. **No unified billing or identity across subnets.** Each vendor has its own balance: Hippius credits, Lium USD balance, Targon org credits, SayGM wallet, Engy pay-as-you-go, KubeTEE alpha. TAO is converted to USD at each vendor's own rate, and TAO sits on three chains (Finney, Base, Robinhood). x402 is the only cross-vendor rail seen (Nodexo, Bankr x402 Cloud), and none is Bittensor-wide.
2. **Storage is a single-vendor market.** One live subnet after FileTAO, Storb and Tensorage died; IPFS dropped; confidential VMs not marketed yet; scale ~0.6 PB (secondary). Account creation needs a human, so agents can't self-provision.
3. **Sealed inference for outside apps is thin.** Targon's API is retired, Verathos has 0 TEE miners, SayGM and Engy are single gateways you must trust, and Bankr's private inference uses NEAR AI, not Bittensor. Chutes is the only large sealed lane.
4. **Nothing bundles agent launch + storage + inference on Bittensor.** Bankr bundles token + filesystem + LLM gateway + x402 but is off-Bittensor. Bittensor EVM has ~$33k of DEX liquidity and no alpha pairs. The CCIP bridge carries only TAO and SN80 alpha.
5. **Subnet slots are too expensive and too scarce for small teams.** ~$322k, 128 cap, pruning risk, and crowdloans unused (0 leases). Identities like "for sale" (SN112, SN116), "Parked" (SN73) and "Available" (SN92) point to an informal slot resale market.
6. **Governance and bridge risk.** Covenant AI's exit (2026-04-09; TAO -27% in 12 hours per https://www.kucoin.com/news/flash/bittensor-tao-price-crashes-27-as-covenant-ai-exits-ecosystem) pulled three subnets (SN39 now reads "deprecated"; SN3 moved to new management); Conviction locks reached mainnet 2026-05-13. Bridged TAO risk sits with ForeverMoney + CCIP, not Bittensor consensus.
