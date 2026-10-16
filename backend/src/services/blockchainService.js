import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { localhost } from "viem/chains";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ABI for OpenLend notary contract
export const OPEN_LEND_ABI = [
  {
    type: "function",
    name: "storeAgreement",
    stateMutability: "nonpayable",
    inputs: [
      { name: "loanId", type: "uint256" },
      { name: "pdfHash", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "verifyDocument",
    stateMutability: "view",
    inputs: [
      { name: "loanId", type: "uint256" },
      { name: "checkHash", type: "bytes32" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "getAgreementHash",
    stateMutability: "view",
    inputs: [{ name: "loanId", type: "uint256" }],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "agreementCounter",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "owner",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "event",
    name: "AgreementStored",
    inputs: [
      { name: "loanId", type: "uint256", indexed: true },
      { name: "pdfHash", type: "bytes32", indexed: false },
      { name: "timestamp", type: "uint256", indexed: false },
    ],
  },
];

const RPC_URL = process.env.RPC_URL || "http://127.0.0.1:8545";
const DEFAULT_CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const RELAYER_PRIVATE_KEY =
  process.env.RELAYER_PRIVATE_KEY ||
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

/**
 * Checks if the local Anvil / EVM RPC is responsive
 * @returns {Promise<boolean>}
 */
export async function isChainReachable() {
  try {
    const publicClient = createPublicClient({
      chain: localhost,
      transport: http(RPC_URL, { timeout: 2000 }),
    });
    await publicClient.getBlockNumber();
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks if the contract bytecode exists at target address.
 * If not (e.g. fresh Anvil restart), auto-deploys OpenLend automatically!
 * @returns {Promise<string|null>} Active contract address
 */
export async function ensureContractDeployed() {
  const reachable = await isChainReachable();
  if (!reachable) return null;

  const publicClient = createPublicClient({
    chain: localhost,
    transport: http(RPC_URL),
  });

  const contractAddress =
    process.env.CONTRACT_ADDRESS || DEFAULT_CONTRACT_ADDRESS;

  let code = "0x";
  try {
    code = await publicClient.getBytecode({ address: contractAddress });
  } catch {
    code = "0x";
  }

  // Bytecode already exists at target address
  if (code && code !== "0x") {
    return contractAddress;
  }

  console.log(
    `[Blockchain] No bytecode at ${contractAddress}. Auto-deploying OpenLend to local Anvil node...`
  );

  try {
    const artifactPath = path.resolve(
      __dirname,
      "../../../contracts/out/OpenLend.sol/OpenLend.json"
    );

    let bytecode = null;
    if (fs.existsSync(artifactPath)) {
      const art = JSON.parse(fs.readFileSync(artifactPath, "utf-8"));
      bytecode = art.bytecode?.object;
    }

    if (!bytecode) {
      console.warn(
        "[Blockchain] Artifact OpenLend.json bytecode not found for auto-deploy."
      );
      return null;
    }

    const account = privateKeyToAccount(RELAYER_PRIVATE_KEY);
    const walletClient = createWalletClient({
      account,
      chain: localhost,
      transport: http(RPC_URL),
    });

    const hash = await walletClient.deployContract({
      abi: OPEN_LEND_ABI,
      bytecode,
    });

    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    console.log(
      `[Blockchain] OpenLend auto-deployed successfully at ${receipt.contractAddress}!`
    );
    process.env.CONTRACT_ADDRESS = receipt.contractAddress;
    return receipt.contractAddress;
  } catch (err) {
    console.error("[Blockchain] Auto-deploy failed:", err.message);
    return null;
  }
}

/**
 * Anchors the PDF SHA-256 hash permanently on-chain using the relayer account.
 *
 * @param {number|string} loanId - Numeric loan identifier
 * @param {string} pdfHash - 64-character SHA-256 hex string (with or without 0x)
 * @returns {Promise<{ success: boolean, txHash: string | null, skipped?: boolean, error?: string }>}
 */
export async function anchorAgreementOnChain(loanId, pdfHash) {
  const reachable = await isChainReachable();
  if (!reachable) {
    console.warn(
      `[Blockchain] Anvil node at ${RPC_URL} is unreachable. Skipping on-chain anchoring for loan #${loanId}.`
    );
    return {
      success: false,
      txHash: null,
      skipped: true,
      error: `EVM RPC at ${RPC_URL} is offline`,
    };
  }

  // Ensure contract is deployed (handles fresh Anvil restarts automatically)
  const contractAddress = await ensureContractDeployed();
  if (!contractAddress) {
    return {
      success: false,
      txHash: null,
      skipped: true,
      error: "CONTRACT_ADDRESS not configured or deployable",
    };
  }

  try {
    const account = privateKeyToAccount(RELAYER_PRIVATE_KEY);
    const publicClient = createPublicClient({
      chain: localhost,
      transport: http(RPC_URL),
    });

    const walletClient = createWalletClient({
      account,
      chain: localhost,
      transport: http(RPC_URL),
    });

    const formattedHash = pdfHash.startsWith("0x") ? pdfHash : `0x${pdfHash}`;

    // Execute storeAgreement transaction
    const txHash = await walletClient.writeContract({
      address: contractAddress,
      abi: OPEN_LEND_ABI,
      functionName: "storeAgreement",
      args: [BigInt(loanId), formattedHash],
    });

    // Wait for local block inclusion
    const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });

    console.log(
      `[Blockchain] Agreement for loan #${loanId} anchored on-chain! Tx: ${txHash} (Block ${receipt.blockNumber})`
    );

    return {
      success: true,
      txHash,
      blockNumber: Number(receipt.blockNumber),
      contractAddress,
    };
  } catch (err) {
    console.error(`[Blockchain] Failed to anchor agreement on-chain:`, err.message);
    return {
      success: false,
      txHash: null,
      error: err.message,
    };
  }
}

/**
 * Queries the smart contract to verify if the given PDF hash matches the on-chain anchor.
 *
 * @param {number|string} loanId
 * @param {string} checkHash
 * @returns {Promise<{ verified: boolean, contractHash?: string, error?: string }>}
 */
export async function verifyOnChain(loanId, checkHash) {
  const contractAddress = process.env.CONTRACT_ADDRESS || DEFAULT_CONTRACT_ADDRESS;
  if (!contractAddress) {
    return { verified: false, error: "Contract address not configured" };
  }

  try {
    const publicClient = createPublicClient({
      chain: localhost,
      transport: http(RPC_URL),
    });

    const formattedHash = checkHash.startsWith("0x") ? checkHash : `0x${checkHash}`;

    const [verified, storedHash] = await Promise.all([
      publicClient.readContract({
        address: contractAddress,
        abi: OPEN_LEND_ABI,
        functionName: "verifyDocument",
        args: [BigInt(loanId), formattedHash],
      }),
      publicClient.readContract({
        address: contractAddress,
        abi: OPEN_LEND_ABI,
        functionName: "getAgreementHash",
        args: [BigInt(loanId)],
      }),
    ]);

    return {
      verified: Boolean(verified),
      storedHash,
    };
  } catch (err) {
    return {
      verified: false,
      error: err.message,
    };
  }
}
