import { useParams } from "react-router-dom";

// TODO (Task 3): Load loan details for :id, display existing counter-offers,
// allow lender to submit a new counter-offer via POST /api/loans/:id/negotiate,
// and allow borrower to accept via POST /api/loans/:id/finalize.

export default function Negotiation() {
  const { id } = useParams();

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Negotiation Portal</h1>
      <p className="text-gray-500">Loan ID: {id}</p>
    </div>
  );
}
