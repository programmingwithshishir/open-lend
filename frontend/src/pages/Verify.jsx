// TODO (Task 3): Accept a PDF file via drag-and-drop or file picker.
// 1. Read the file as ArrayBuffer.
// 2. Compute SHA-256 hash in the browser using crypto-js or SubtleCrypto.
// 3. Convert the hex string to bytes32 and call verifyDocumentHash() on the contract
//    via useReadContract (viem/wagmi).
// 4. Display ✅ Verified or ❌ Not Found result.

export default function Verify() {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Verify Loan Agreement</h1>
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-16 text-center text-gray-400">
        Drag &amp; drop your PDF here, or click to select
      </div>
    </div>
  );
}
