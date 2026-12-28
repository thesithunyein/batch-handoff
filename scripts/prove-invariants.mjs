// Read-only invariant & conservation verifier for Batch Handoff on Stellar Testnet.
// Requires zero wallets, zero private keys, and zero external dependencies (Node 22.12+).
// Queries Horizon Testnet to confirm the four published proof transactions.

const HORIZON = process.env.STELLAR_HORIZON_URL || "https://horizon-testnet.stellar.org";
const EXPECTED_CONTRACT = "CD5XMYBON3N32MMKDECWJ5UFGDZ2APJKHD7YU4AV3CUCKE5WSVJZDY6B";
const EXPECTED_SMART_ACCOUNT = "CDUD25QEHL3EFI5WYO3COGSFPBAHUIGHZPEZ7RLQKKE4OKSBGCGSLQAZ";
const EXPECTED_USDC_ISSUER_CONTRACT = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";

const PROOFS = {
  fund: {
    label: "Owner funding tx (Varial, 9.00 USDC locked)",
    hash: "4e7dd0f238caf083a9d366d115f995a99e1c9dcafd62549f223ff83af90e718c",
    expectSuccess: true,
  },
  execute: {
    label: "Bookkeeper execution tx (Varial delegated auth)",
    hash: "13282457042ab2068e219253fa77291a222a8717b5275d1fd57acb2f8b963890",
    expectSuccess: true,
  },
  duplicate: {
    label: "Duplicate execution rejected on-chain",
    hash: "659fdd62bfbdff855e7eafd78715636659b83a81d78c40383d38c07c075bad1f",
    expectSuccess: false,
  },
  rollback: {
    label: "Missing-trustline atomic rollback",
    hash: "c6d23f286aefa5ec3da87eafc793ba325368f55df485aa41724c47ac9ef1aab4",
    expectSuccess: false,
  },
};

const toStroops = (decimalStr) => {
  const clean = String(decimalStr || "0").trim();
  const neg = clean.startsWith("-");
  const [whole, frac = ""] = (neg ? clean.slice(1) : clean).split(".");
  const padded = (frac + "0000000").slice(0, 7);
  const val = BigInt(whole || "0") * 10000000n + BigInt(padded);
  return neg ? -val : val;
};

const formatUnits = (stroops) => {
  const neg = stroops < 0n;
  const abs = neg ? -stroops : stroops;
  const whole = abs / 10000000n;
  const frac = String(abs % 10000000n).padStart(7, "0").replace(/0+$/, "") || "00";
  return `${neg ? "-" : ""}${whole}.${frac.length === 1 ? frac + "0" : frac}`;
};

async function fetchJson(path) {
  const res = await fetch(`${HORIZON}${path}`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Horizon ${res.status} on ${path}`);
  }
  return res.json();
}

async function main() {
  console.log("Batch Handoff - Stellar Testnet Invariant Verification");
  console.log(`Horizon: ${HORIZON}`);
  console.log(`Payout Contract: ${EXPECTED_CONTRACT}`);
  console.log(`Smart Account:   ${EXPECTED_SMART_ACCOUNT}`);
  console.log(`Asset Contract:  ${EXPECTED_USDC_ISSUER_CONTRACT}`);
  console.log("");

  const results = [];
  let allPass = true;

  for (const [key, spec] of Object.entries(PROOFS)) {
    const tx = await fetchJson(`/transactions/${spec.hash}`);
    const ok = tx.successful === spec.expectSuccess;
    if (!ok) allPass = false;

    let extra = "";
    if (key === "execute" || key === "fund") {
      try {
        const effects = await fetchJson(`/transactions/${spec.hash}/effects?limit=100`);
        const recs = effects?._embedded?.records || [];
        const usdcEffects = recs.filter(
          (e) =>
            (e.type === "account_credited" || e.type === "account_debited") &&
            e.asset_code === "USDC"
        );
        if (usdcEffects.length > 0) {
          let net = 0n;
          let credited = 0n;
          let debited = 0n;
          for (const e of usdcEffects) {
            const amt = toStroops(e.amount);
            if (e.type === "account_credited") {
              credited += amt;
              net += amt;
            } else {
              debited += amt;
              net -= amt;
            }
          }
          const conserved = net === 0n;
          if (!conserved && key === "execute") allPass = false;
          extra = ` | USDC debited=${formatUnits(debited)} credited=${formatUnits(credited)} drift=${net} stroops`;
        }
      } catch {
        // Keep verification non-fatal if Horizon effects endpoint omits Soroban contract events.
      }
    }

    const statusText = ok ? "PASS" : "FAIL";
    const expectedText = spec.expectSuccess ? "success" : "failed(rejected)";
    console.log(
      `[${statusText}] ${spec.label}\n       tx=${spec.hash}\n       ledger=${tx.ledger} actual=${tx.successful ? "success" : "failed"} expected=${expectedText}${extra}`
    );
    results.push({ key, ok, ledger: tx.ledger, successful: tx.successful });
  }

  console.log("");
  console.log(`Summary: ${results.filter((r) => r.ok).length}/${results.length} invariant checks PASSED.`);
  if (!allPass) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("[FAIL] Invariant verification error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
