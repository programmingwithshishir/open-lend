import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldX,
  Search,
  Hash,
  Loader2,
  FileCheck2,
  Sparkles,
  HelpCircle,
  Copy,
  Check,
  Download,
  AlertTriangle,
} from 'lucide-react';
import { createPublicClient, http } from 'viem';
import { localhost } from 'viem/chains';
import { OPEN_LEND_ABI, CONTRACT_ADDRESS } from '../abi/OpenLend';
import FileDropzone from '../components/FileDropzone';
import { fetchLoans, getAgreementDownloadUrl } from '../services/api';

const ZERO_HASH = '0x0000000000000000000000000000000000000000000000000000000000000000';

export default function Verify() {
  const [searchParams] = useSearchParams();
  const [file, setFile] = useState(null);
  const [loanId, setLoanId] = useState(searchParams.get('loanId') || '1');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedField, setCopiedField] = useState('');

  // Sample finalized loan for testing
  const [sampleLoan, setSampleLoan] = useState(null);

  useEffect(() => {
    const urlLoanId = searchParams.get('loanId');
    if (urlLoanId) {
      setLoanId(urlLoanId);
    }

    // Fetch a finalized loan to offer as quick sample
    fetchLoans('FINALIZED')
      .then((loans) => {
        if (loans && loans.length > 0) {
          setSampleLoan(loans[0]);
          // Automatically sync the input box to the available sample loan ID
          if (!urlLoanId && loans[0].onChainLoanId) {
            setLoanId(String(loans[0].onChainLoanId));
          }
        }
      })
      .catch(() => {});
  }, [searchParams]);

  const handleVerify = async () => {
    if (!file || !loanId) return;
    setLoading(true);
    setError('');
    setResult(null);

    try {
      // 1. Read binary ArrayBuffer & compute binary SHA-256 hash using native Web Crypto
      const arrayBuffer = await file.arrayBuffer();
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', arrayBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const computedHash = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
      const formattedHash = `0x${computedHash.toLowerCase()}`;

      if (!CONTRACT_ADDRESS) {
        setError(
          'Smart contract address not configured. Set CONTRACT_ADDRESS in frontend/src/abi/OpenLend.js'
        );
        setLoading(false);
        return;
      }

      // 2. Query Anvil EVM node directly via viem publicClient (read-only, no gas/wallet required)
      const client = createPublicClient({
        chain: localhost,
        transport: http('http://127.0.0.1:8545', { timeout: 3000 }),
      });

      // Verify contract bytecode exists at target address
      const bytecode = await client.getBytecode({ address: CONTRACT_ADDRESS }).catch(() => null);
      if (!bytecode || bytecode === '0x') {
        setError(
          `No contract is deployed at ${CONTRACT_ADDRESS} on your local Anvil blockchain (returned 0x). If you recently restarted Anvil, please deploy the contract with "forge script script/DeployOpenLend.s.sol" or click "Reset Demo Database" in the top Demo Personas menu.`
        );
        setLoading(false);
        return;
      }

      const numericId = BigInt(loanId);

      const [verified, storedHash] = await Promise.all([
        client.readContract({
          address: CONTRACT_ADDRESS,
          abi: OPEN_LEND_ABI,
          functionName: 'verifyDocument',
          args: [numericId, formattedHash],
        }),
        client.readContract({
          address: CONTRACT_ADDRESS,
          abi: OPEN_LEND_ABI,
          functionName: 'getAgreementHash',
          args: [numericId],
        }),
      ]);

      const storedLower = String(storedHash).toLowerCase();
      const isZero = storedLower === ZERO_HASH;

      setResult({
        verified: Boolean(verified),
        isZero,
        storedHash: storedLower,
        computedHash: formattedHash,
        loanId,
      });
    } catch (err) {
      console.error(err);
      if (err.message?.includes('returned no data') || err.message?.includes('0x')) {
        setError(
          `The address ${CONTRACT_ADDRESS} is not a deployed contract on this Anvil session. Please deploy the contract using "forge script" or click "Reset Demo Database" in the top Demo Personas menu.`
        );
      } else if (err.message?.includes('fetch') || err.message?.includes('failed to fetch')) {
        setError('Cannot reach local Anvil node at http://127.0.0.1:8545. Please ensure Anvil is running.');
      } else {
        setError(err.message || 'Verification failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text, field) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(''), 2000);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      {/* Page Header */}
      <div className="text-center space-y-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          Web3 Trustless Notary
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
          Verify Loan Agreement
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto leading-relaxed">
          Upload any loan agreement PDF to verify its authenticity. We compute its
          SHA-256 hash locally in your browser and check it against the immutable EVM ledger.
        </p>
      </div>

      {/* Main Verification Container */}
      <div className="card p-6 sm:p-8 space-y-6 bg-slate-900/70 border-slate-800">
        {/* Sample helper banner */}
        {sampleLoan && (
          <div className="p-3.5 rounded-2xl bg-indigo-950/30 border border-indigo-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
              <span className="text-slate-300">
                Want to test? Download the anchored PDF for{' '}
                <strong className="text-white">Loan #{sampleLoan.onChainLoanId}</strong>
              </span>
            </div>
            <a
              href={getAgreementDownloadUrl(sampleLoan.id)}
              download
              onClick={() => {
                if (sampleLoan.onChainLoanId) {
                  setLoanId(String(sampleLoan.onChainLoanId));
                }
              }}
              className="btn-secondary text-[11px] py-1.5 px-3 flex items-center gap-1.5 self-start sm:self-auto shrink-0 text-indigo-300 border-indigo-500/30"
            >
              <Download className="w-3.5 h-3.5" />
              Download Sample PDF (Loan #{sampleLoan.onChainLoanId})
            </a>
          </div>
        )}

        {/* Dropzone */}
        <FileDropzone
          file={file}
          onFileSelected={(f) => {
            setFile(f);
            setResult(null);
            setError('');
          }}
          onClear={() => {
            setFile(null);
            setResult(null);
          }}
        />

        {/* Loan ID Input */}
        <div>
          <label className="label">On-Chain Loan ID</label>
          <input
            type="number"
            className="input font-mono text-base"
            placeholder="e.g. 1"
            min="1"
            value={loanId}
            onChange={(e) => {
              setLoanId(e.target.value);
              setResult(null);
            }}
          />
          <span className="text-[10px] text-slate-500 mt-1.5 block">
            The numeric identifier stamped onto the smart contract during loan finalization.
          </span>
        </div>

        {/* Verify Action Button */}
        <button
          onClick={handleVerify}
          disabled={!file || !loanId || loading}
          className="btn-primary w-full py-3.5 text-sm font-semibold flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Querying EVM Ledger…
            </>
          ) : (
            <>
              <Search className="w-4 h-4" />
              Cryptographically Verify Document
            </>
          )}
        </button>

        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-3">
            <ShieldX className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-rose-300">Verification Error</p>
              <p className="text-rose-400/80 mt-1 leading-relaxed">{error}</p>
            </div>
          </div>
        )}

        {/* Verification Result Card */}
        {result && (
          <div
            className={`p-6 rounded-2xl border transition-all ${
              result.isZero
                ? 'bg-amber-500/10 border-amber-500/30'
                : result.verified
                ? 'bg-emerald-500/10 border-emerald-500/30 shadow-lg shadow-emerald-950/20'
                : 'bg-rose-500/10 border-rose-500/30 shadow-lg shadow-rose-950/20'
            }`}
          >
            {/* Header Banner */}
            <div className="flex items-center gap-3.5 mb-5 pb-5 border-b border-white/10">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  result.isZero
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    : result.verified
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                }`}
              >
                {result.isZero ? (
                  <AlertTriangle className="w-6 h-6" />
                ) : result.verified ? (
                  <ShieldCheck className="w-6 h-6" />
                ) : (
                  <ShieldX className="w-6 h-6" />
                )}
              </div>

              <div>
                <h3
                  className={`text-lg font-extrabold ${
                    result.isZero
                      ? 'text-amber-300'
                      : result.verified
                      ? 'text-emerald-300'
                      : 'text-rose-300'
                  }`}
                >
                  {result.isZero
                    ? 'No Anchor Found on Blockchain'
                    : result.verified
                    ? 'Document Authentic & Verified ✓'
                    : 'Document Tampered or Unverified ✗'}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  {result.isZero
                    ? `No agreement hash has been recorded yet for Loan #${result.loanId}.`
                    : result.verified
                    ? 'The SHA-256 hash of this PDF file exactly matches the immutable on-chain record.'
                    : 'The binary hash of this PDF does NOT match the on-chain anchor. The document may have been altered or forged.'}
                </p>
              </div>
            </div>

            {/* Hash Comparison Table */}
            <div className="space-y-3 text-xs">
              {/* Computed Hash */}
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
                    <Hash className="w-3 h-3 text-indigo-400" />
                    Computed File Hash (From your upload)
                  </span>
                  <button
                    onClick={() => copyToClipboard(result.computedHash, 'computed')}
                    className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1 font-mono"
                  >
                    {copiedField === 'computed' ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                    {copiedField === 'computed' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="font-mono text-xs text-white break-all select-all">
                  {result.computedHash}
                </p>
              </div>

              {/* Stored On-Chain Hash */}
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
                    <Hash className="w-3 h-3 text-emerald-400" />
                    On-Chain Stored Hash (EVM Smart Contract)
                  </span>
                  <button
                    onClick={() => copyToClipboard(result.storedHash, 'stored')}
                    className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1 font-mono"
                  >
                    {copiedField === 'stored' ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                    {copiedField === 'stored' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p
                  className={`font-mono text-xs break-all select-all ${
                    result.verified ? 'text-emerald-400 font-semibold' : 'text-slate-400'
                  }`}
                >
                  {result.storedHash}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Educational Explanation Box */}
      <div className="card p-6 bg-slate-950/60 border-slate-800/70 text-xs space-y-3">
        <h3 className="font-bold text-white flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-indigo-400" />
          <span>How does OpenLend Document Verification work?</span>
        </h3>
        <p className="text-slate-400 leading-relaxed">
          1. When both parties agree on loan terms, OpenLend generates an official loan agreement
          document and computes its 256-bit cryptographic digest.
        </p>
        <p className="text-slate-400 leading-relaxed">
          2. The backend relayer wallet calls <code className="text-indigo-300 font-mono">storeAgreement(loanId, pdfHash)</code> on
          the Ethereum smart contract, committing the hash to the blockchain ledger permanently.
        </p>
        <p className="text-slate-400 leading-relaxed">
          3. When you upload a document here, your browser computes its SHA-256 digest locally and performs a
          free public RPC read call against the smart contract. If even a single letter, number, or interest rate
          in the PDF has been tampered with, the checksum will fail completely.
        </p>
      </div>
    </div>
  );
}
