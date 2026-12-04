import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Send,
  Check,
  IndianRupee,
  Percent,
  Clock,
  User as UserIcon,
  MessageSquare,
  ShieldCheck,
  Download,
  ExternalLink,
  Copy,
  AlertCircle,
  FileText,
  Tag,
  CheckCircle2,
  RefreshCw,
  Loader2,
  ArrowRight,
  X,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchLoanById,
  submitNegotiation,
  finalizeLoan,
  cancelLoan,
  rejectNegotiation,
  getAgreementDownloadUrl,
} from '../services/api';
import {
  formatCurrency,
  formatDateTime,
  calculateInterest,
  calculateTotalRepayment,
  truncateHash,
} from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import CreditScoreBadge from '../components/CreditScoreBadge';
import EmptyState from '../components/EmptyState';
import RepayModal from '../components/RepayModal';

export default function Negotiation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [loan, setLoan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedHash, setCopiedHash] = useState(false);

  // Counter-offer form
  const [offerForm, setOfferForm] = useState({
    proposedInterestRate: '',
    proposedTenureDays: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Finalize / Cancel / Reject state
  const [finalizingId, setFinalizingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  // Repay Modal
  const [showRepayModal, setShowRepayModal] = useState(false);

  useEffect(() => {
    loadLoan();
  }, [id]);

  const loadLoan = async () => {
    try {
      setLoading(true);
      const data = await fetchLoanById(id);
      setLoan(data);
      if (data) {
        setOfferForm({
          proposedInterestRate: String(data.interestRate),
          proposedTenureDays: String(data.tenureDays),
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const isBorrower = user?.id === loan?.borrowerId;
  const isLender = user?.id === loan?.lenderId;
  const isFinalized = loan?.status === 'FINALIZED';
  const isRepaid = loan?.status === 'REPAID';
  const isOpenOrNegotiating =
    loan?.status === 'OPEN' || loan?.status === 'NEGOTIATING';

  // Earnings calculation for the counter-offer form
  const proposedApr = parseFloat(offerForm.proposedInterestRate) || loan?.interestRate || 0;
  const proposedDays = parseInt(offerForm.proposedTenureDays) || loan?.tenureDays || 0;
  const lenderEstInterest = calculateInterest(loan?.amount || 0, proposedApr, proposedDays);

  const handleSubmitOffer = async (e) => {
    e.preventDefault();
    if (!user) {
      setSubmitError('Please sign in to make a counter-offer');
      return;
    }
    if (user.role !== 'LENDER' && user.role !== 'ADMIN') {
      setSubmitError('Access Denied: Only registered Lenders can propose counter-offers. Borrowers cannot fund loans.');
      return;
    }
    setSubmitError('');
    setSubmitting(true);

    try {
      await submitNegotiation(id, {
        lenderId: user.id,
        proposedInterestRate: parseFloat(offerForm.proposedInterestRate),
        proposedTenureDays: parseInt(offerForm.proposedTenureDays),
      });
      await loadLoan();
    } catch (err) {
      setSubmitError(err.message || 'Failed to submit counter-offer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptOffer = async (negotiation) => {
    if (!user || user.id !== loan.borrowerId || (user.role !== 'BORROWER' && user.role !== 'ADMIN')) {
      alert('Access Denied: Only the borrower who requested this loan can accept an offer.');
      return;
    }

    if (
      !confirm(
        `Accept this counter-offer of ${negotiation.proposedInterestRate}% APR for ${negotiation.proposedTenureDays} days?\n\nThis will:\n1. Disburse ${formatCurrency(loan.amount)} to your in-app wallet\n2. Generate a tamper-proof Loan Agreement PDF\n3. Permanently anchor its SHA-256 hash to the EVM blockchain.`
      )
    ) {
      return;
    }

    setFinalizingId(negotiation.id);
    try {
      await finalizeLoan(id, {
        negotiationId: negotiation.id,
        borrowerId: user.id,
      });
      await refreshUser();
      await loadLoan();
    } catch (err) {
      alert(`Failed to finalize loan: ${err.message}`);
    } finally {
      setFinalizingId(null);
    }
  };

  const handleRejectOffer = async (neg) => {
    if (!user || user.id !== loan.borrowerId) return;
    setRejectingId(neg.id);
    try {
      await rejectNegotiation(id, neg.id, user.id);
      await loadLoan();
    } catch (err) {
      alert(`Failed to decline offer: ${err.message}`);
    } finally {
      setRejectingId(null);
    }
  };

  const handleCancelLoan = async () => {
    if (!user || user.id !== loan.borrowerId) return;
    if (!confirm('Cancel this loan request? Note that frequent cancellations may affect your AI credit score.')) {
      return;
    }
    setCancelling(true);
    try {
      await cancelLoan(id, user.id);
      await loadLoan();
    } catch (err) {
      alert(`Failed to cancel request: ${err.message}`);
    } finally {
      setCancelling(false);
    }
  };

  const copyHash = () => {
    if (!loan?.pdfHash) return;
    navigator.clipboard.writeText(loan.pdfHash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="card animate-pulse h-48" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 card animate-pulse h-80" />
          <div className="card animate-pulse h-80" />
        </div>
      </div>
    );
  }

  if (error || !loan) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="Loan request not found"
        description={error || 'This loan request may have expired or been removed.'}
        action={
          <Link to="/marketplace" className="btn-primary text-xs">
            Back to Marketplace
          </Link>
        }
      />
    );
  }

  const principal = loan.amount;
  const agreedInterest = calculateInterest(principal, loan.interestRate, loan.tenureDays);
  const totalRepayable = calculateTotalRepayment(principal, loan.interestRate, loan.tenureDays);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Breadcrumb & Actions */}
      <div className="flex items-center justify-between">
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Marketplace
        </Link>

        <button
          onClick={loadLoan}
          className="btn-ghost text-xs flex items-center gap-1.5"
          title="Refresh loan status"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Main Loan Header Card */}
      <div className="card relative overflow-hidden p-6 sm:p-8 bg-slate-900/70">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-6 pb-6 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-mono text-slate-500">#{loan.id}</span>
              <StatusBadge status={loan.status} size="sm" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              {loan.purpose || 'Peer-to-Peer Microloan Request'}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1.5">
              <span>
                Created {formatDateTime(loan.createdAt)} by{' '}
                <span className="text-white font-semibold">
                  {loan.borrower?.name || 'Anonymous Borrower'}
                </span>
              </span>
              <CreditScoreBadge creditScore={loan.borrower?.creditScore} size="sm" />
            </div>
          </div>

          {/* Quick status callout for Finalized loans */}
          {isFinalized && (
            <div className="flex flex-col items-end gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-300 bg-indigo-500/15 border border-indigo-500/30 px-3 py-1.5 rounded-xl">
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
                Anchored On-Chain #{loan.onChainLoanId}
              </span>
              {isBorrower && (
                <button
                  onClick={() => setShowRepayModal(true)}
                  className="btn-success text-xs px-4 py-2 flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Repay Loan ({formatCurrency(totalRepayable)})
                </button>
              )}
            </div>
          )}

          {isRepaid && (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-300 bg-teal-500/15 border border-teal-500/30 px-3.5 py-2 rounded-xl">
              <CheckCircle2 className="w-4 h-4 text-teal-400" />
              Fully Repaid &amp; Settled
            </div>
          )}
        </div>

        {/* Loan Financial Parameters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-950/70 border border-slate-800/80">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block mb-1">
              Principal Amount
            </span>
            <p className="text-xl sm:text-2xl font-extrabold text-white font-mono">
              {formatCurrency(loan.amount)}
            </p>
          </div>

          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block mb-1">
              Interest Rate
            </span>
            <p className="text-xl sm:text-2xl font-extrabold text-indigo-400 font-mono">
              {loan.interestRate}% <span className="text-xs font-normal text-slate-400">APR</span>
            </p>
          </div>

          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block mb-1">
              Duration / Tenure
            </span>
            <p className="text-xl sm:text-2xl font-extrabold text-white font-mono">
              {loan.tenureDays} <span className="text-xs font-normal text-slate-400">days</span>
            </p>
          </div>

          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block mb-1">
              Total Repayment
            </span>
            <p className="text-xl sm:text-2xl font-extrabold text-emerald-400 font-mono">
              {formatCurrency(totalRepayable)}
            </p>
          </div>
        </div>
      </div>

      {/* Finalized Blockchain Notary & Agreement Section */}
      {(isFinalized || isRepaid) && (
        <div className="card p-6 sm:p-8 bg-gradient-to-br from-indigo-950/40 via-slate-900 to-slate-950 border-indigo-500/30">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-indigo-500/20">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <span>Cryptographic Blockchain Notary</span>
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                This agreement has been signed by both parties and permanently anchored to the EVM blockchain.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={getAgreementDownloadUrl(loan.id)}
                download
                className="btn-primary text-xs px-4 py-2.5 flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Download Signed PDF
              </a>

              <Link
                to={`/verify?loanId=${loan.onChainLoanId}`}
                className="btn-secondary text-xs px-4 py-2.5 flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Verify Authenticity
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6">
            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold block mb-1">
                On-Chain Anchor ID
              </span>
              <p className="text-lg font-bold text-white font-mono">
                Loan #{loan.onChainLoanId}
              </p>
            </div>

            <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                  SHA-256 PDF Hash (Recorded on Blockchain)
                </span>
                <button
                  onClick={copyHash}
                  className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-sans"
                >
                  {copiedHash ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedHash ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <p className="font-mono text-xs text-indigo-300 break-all select-all">
                {loan.pdfHash || 'Generating hash…'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Dual Column Layout: Counter-Offers on Left, Action on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Counter-Offers List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-indigo-400" />
              <span>Negotiation Timeline &amp; Offers</span>
              <span className="text-xs font-mono bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full">
                {loan.negotiations?.length || 0}
              </span>
            </h2>
          </div>

          {!loan.negotiations?.length ? (
            <div className="card text-center py-12 border-dashed">
              <MessageSquare className="w-10 h-10 text-slate-700 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-300">No counter-offers yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                {isBorrower
                  ? 'Lenders will review your terms and propose custom rates or tenure shortly.'
                  : 'Be the first lender to propose your terms for this microloan.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {loan.negotiations.map((neg) => {
                const isAccepted = neg.isAcceptedByBorrower;
                const negEstInterest = calculateInterest(
                  loan.amount,
                  neg.proposedInterestRate,
                  neg.proposedTenureDays
                );
                const rateDiff = (neg.proposedInterestRate - loan.interestRate).toFixed(1);
                const daysDiff = neg.proposedTenureDays - loan.tenureDays;

                return (
                  <div
                    key={neg.id}
                    className={`card p-5 transition-all ${
                      isAccepted
                        ? 'border-emerald-500/40 bg-emerald-950/15 shadow-emerald-950/20 shadow-md'
                        : 'hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-slate-300">
                          {neg.lender?.name?.charAt(0)?.toUpperCase() || 'L'}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white">
                            {neg.lender?.name || 'Anonymous Lender'}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Offered {formatDateTime(neg.createdAt)}
                          </p>
                        </div>
                      </div>

                      {isAccepted || neg.status === 'ACCEPTED' ? (
                        <span className="badge bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          Accepted Deal
                        </span>
                      ) : neg.status === 'REJECTED' ? (
                        <span className="badge bg-rose-500/10 text-rose-300 border-rose-500/30">
                          <X className="w-3.5 h-3.5 text-rose-400" />
                          Declined
                        </span>
                      ) : neg.status === 'EXPIRED' ? (
                        <span className="badge bg-slate-800 text-slate-500 border-slate-700">
                          Expired
                        </span>
                      ) : (
                        <span className="badge bg-slate-800 text-slate-400 border-slate-700">
                          Pending Review
                        </span>
                      )}
                    </div>

                    {/* Proposal Details Grid */}
                    <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 mb-4 text-xs">
                      <div>
                        <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                          Proposed APR
                        </span>
                        <div className="flex items-baseline gap-1 mt-0.5">
                          <span className="text-base font-bold text-indigo-400 font-mono">
                            {neg.proposedInterestRate}%
                          </span>
                          {parseFloat(rateDiff) !== 0 && (
                            <span
                              className={`text-[10px] font-mono ${
                                parseFloat(rateDiff) > 0 ? 'text-amber-400' : 'text-emerald-400'
                              }`}
                            >
                              ({parseFloat(rateDiff) > 0 ? `+${rateDiff}` : rateDiff}%)
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                          Proposed Tenure
                        </span>
                        <div className="flex items-baseline gap-1 mt-0.5">
                          <span className="text-base font-bold text-white font-mono">
                            {neg.proposedTenureDays}d
                          </span>
                          {daysDiff !== 0 && (
                            <span className="text-[10px] font-mono text-slate-400">
                              ({daysDiff > 0 ? `+${daysDiff}` : daysDiff}d)
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                          Lender Yield
                        </span>
                        <p className="text-base font-bold text-emerald-400 font-mono mt-0.5">
                          +₹{Math.round(negEstInterest)}
                        </p>
                      </div>
                    </div>

                    {/* Borrower Accept / Decline Buttons */}
                    {isBorrower && !isAccepted && neg.status === 'PENDING' && isOpenOrNegotiating && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleAcceptOffer(neg)}
                          disabled={finalizingId === neg.id || rejectingId === neg.id}
                          className="btn-success flex-1 py-2.5 text-xs flex items-center justify-center gap-2"
                        >
                          {finalizingId === neg.id ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Anchoring Agreement to Blockchain…
                            </>
                          ) : (
                            <>
                              <Check className="w-4 h-4" />
                              Accept Offer &amp; Finalize Deal
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => handleRejectOffer(neg)}
                          disabled={finalizingId === neg.id || rejectingId === neg.id}
                          className="btn-secondary px-3.5 py-2.5 text-xs text-rose-300 hover:text-rose-200 border-rose-500/20 flex items-center gap-1"
                          title="Decline counter-offer"
                        >
                          {rejectingId === neg.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <X className="w-3.5 h-3.5" />
                          )}
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Make Counter-Offer or Context Card */}
        <div className="space-y-4">
          {loan.borrower?.creditScore && !isBorrower && (
            <div className="card space-y-3 border-slate-800 bg-slate-900/60">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  Borrower AI Credit Profile
                </span>
                <CreditScoreBadge creditScore={loan.borrower.creditScore} size="sm" />
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-950/70 p-2.5 rounded-xl border border-slate-800/80">
                <div>
                  <span className="text-slate-500 block">Est. Default Risk</span>
                  <span className="font-mono font-bold text-slate-200">
                    {((loan.borrower.creditScore.defaultProbability || 0) * 100).toFixed(1)}%
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Data Confidence</span>
                  <span className="font-mono font-bold text-slate-200">
                    {loan.borrower.creditScore.confidence || 'MEDIUM'}
                  </span>
                </div>
              </div>
              {Array.isArray(loan.borrower.creditScore.topFactors) &&
                loan.borrower.creditScore.topFactors.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold block">
                      Key Behavioral Signals
                    </span>
                    {loan.borrower.creditScore.topFactors.slice(0, 3).map((f, i) => (
                      <div key={i} className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300 truncate pr-2">{f.label}</span>
                        <span
                          className={`font-mono font-bold shrink-0 ${
                            f.direction === 'POSITIVE'
                              ? 'text-emerald-400'
                              : f.direction === 'NEGATIVE'
                              ? 'text-rose-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {f.impactPoints > 0 ? `+${f.impactPoints}` : f.impactPoints || 'Prior'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
            </div>
          )}

          {isOpenOrNegotiating && user && (user.role === 'LENDER' || user.role === 'ADMIN') && !isBorrower ? (
            <div className="card sticky top-24 space-y-4 border-indigo-500/30">
              <div className="pb-3 border-b border-slate-800">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>Propose Counter-Offer</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Adjust the interest rate and duration to match your lending criteria.
                </p>
              </div>

              <form onSubmit={handleSubmitOffer} className="space-y-4">
                <div>
                  <label className="label">Proposed APR (% Interest)</label>
                  <input
                    type="number"
                    className="input font-mono"
                    placeholder="11.5"
                    min="1"
                    max="50"
                    step="0.5"
                    value={offerForm.proposedInterestRate}
                    onChange={(e) =>
                      setOfferForm({ ...offerForm, proposedInterestRate: e.target.value })
                    }
                    required
                  />
                </div>

                <div>
                  <label className="label">Proposed Tenure (Days)</label>
                  <input
                    type="number"
                    className="input font-mono"
                    placeholder="30"
                    min="7"
                    max="180"
                    value={offerForm.proposedTenureDays}
                    onChange={(e) =>
                      setOfferForm({ ...offerForm, proposedTenureDays: e.target.value })
                    }
                    required
                  />
                </div>

                {/* Return Projection */}
                <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs space-y-1.5">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Principal Required:</span>
                    <span className="font-mono text-white font-semibold">
                      {formatCurrency(loan.amount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Your Projected Profit:</span>
                    <span className="font-mono text-emerald-400 font-bold">
                      +₹{Math.round(lenderEstInterest)}
                    </span>
                  </div>
                </div>

                {submitError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
                    {submitError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary w-full py-2.5 text-xs font-semibold flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Submitting Offer…
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      Submit Counter-Offer
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : isOpenOrNegotiating && user && user.role === 'BORROWER' && !isBorrower ? (
            <div className="card space-y-3 border-indigo-500/20 bg-slate-900/50">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-indigo-400" />
                <span>Borrower Portal</span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                You are currently signed in as a <strong className="text-indigo-300">Borrower</strong>. Submitting lender counter-offers and deploying capital is available only to <strong className="text-amber-300">Lenders</strong>.
              </p>
              <p className="text-[11px] text-slate-500">
                To fund this microloan, switch to a Lender account.
              </p>
            </div>
          ) : isBorrower && isOpenOrNegotiating ? (
            <div className="card space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-400" />
                <span>Your Active Request</span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                As the borrower, review incoming counter-offers from lenders in the timeline.
                Accepting an offer will disburse the loan principal directly to your wallet
                and generate the official smart contract agreement.
              </p>
              <button
                type="button"
                onClick={handleCancelLoan}
                disabled={cancelling}
                className="btn-secondary w-full py-2 text-xs text-rose-300 hover:text-rose-200 border-rose-500/20 flex items-center justify-center gap-1.5"
              >
                {cancelling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
                Cancel Loan Request
              </button>
            </div>
          ) : !user ? (
            <div className="card text-center py-8 space-y-3">
              <UserIcon className="w-8 h-8 text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">Sign In to Fund or Offer</h3>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Sign in as a lender to submit custom interest and tenure proposals on this microloan.
              </p>
              <button
                onClick={() => navigate('/marketplace')}
                className="btn-primary text-xs px-4 py-2"
              >
                Sign In Now
              </button>
            </div>
          ) : (
            <div className="card space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Agreement Active</span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                This loan was finalized between{' '}
                <span className="text-white font-semibold">{loan.borrower?.name}</span> and{' '}
                <span className="text-white font-semibold">{loan.lender?.name}</span>. The terms
                are locked permanently on-chain.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Repay Modal */}
      <RepayModal
        isOpen={showRepayModal}
        onClose={() => setShowRepayModal(false)}
        loan={loan}
        user={user}
        onRepaid={async () => {
          await refreshUser();
          await loadLoan();
        }}
      />
    </div>
  );
}
