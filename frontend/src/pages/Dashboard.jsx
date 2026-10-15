// TODO (Task 3): Use useAccount() from wagmi to get the connected wallet address.
// Fetch active loans where borrower or lender == walletAddress.
// Borrowers can repay via the repayLoan() contract call (useWriteContract).

export default function Dashboard() {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">My Dashboard</h1>
      <p className="text-gray-500">Connect your wallet to view active loans.</p>
    </div>
  );
}
