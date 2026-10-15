// TODO (Task 3): Fetch loan requests from GET /api/loans and render cards.
// Each card should have a "Negotiate" button linking to /negotiate/:id.

export default function Marketplace() {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Loan Marketplace</h1>
      <p className="text-gray-500">No open loan requests yet. Be the first to post one!</p>
    </div>
  );
}
