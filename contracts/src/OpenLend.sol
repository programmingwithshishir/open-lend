// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title OpenLend
 * @notice Minimal on-chain document anchor for P2P microloan agreements.
 *
 *         The backend server (relayer) calls `storeAgreement()` once a loan
 *         is finalized off-chain. This permanently records the SHA-256 hash
 *         of the agreement PDF on the blockchain.
 *
 *         Anyone holding the PDF can verify its authenticity by calling
 *         `verifyDocument()` with the loan ID and the hash of their copy.
 *
 *         All money movement (₹ balances, disbursement, repayment) happens
 *         entirely in the Web2 backend database — not on-chain.
 */
contract OpenLend {
    // -----------------------------------------------------------------------
    // State
    // -----------------------------------------------------------------------

    /// @notice The backend relayer address that is allowed to store agreements.
    address public owner;

    /// @notice Total number of agreements stored on-chain.
    uint256 public agreementCounter;

    struct Agreement {
        uint256 loanId;       // Off-chain loan ID (numeric, passed by backend)
        bytes32 pdfHash;      // SHA-256 hash of the agreement PDF
        uint256 timestamp;    // Block timestamp when stored
    }

    /// @notice loanId => Agreement
    mapping(uint256 => Agreement) public agreements;

    // -----------------------------------------------------------------------
    // Events
    // -----------------------------------------------------------------------

    event AgreementStored(
        uint256 indexed loanId,
        bytes32 pdfHash,
        uint256 timestamp
    );

    // -----------------------------------------------------------------------
    // Modifiers
    // -----------------------------------------------------------------------

    modifier onlyOwner() {
        require(msg.sender == owner, "Only the relayer can call this");
        _;
    }

    // -----------------------------------------------------------------------
    // Constructor
    // -----------------------------------------------------------------------

    constructor() {
        owner = msg.sender;
    }

    // -----------------------------------------------------------------------
    // External functions
    // -----------------------------------------------------------------------

    /**
     * @notice Stores the SHA-256 hash of a finalized loan agreement PDF.
     *         Only callable by the backend relayer wallet (owner).
     * @param loanId  The off-chain numeric loan identifier.
     * @param pdfHash SHA-256 hash of the agreement PDF (as bytes32).
     */
    function storeAgreement(uint256 loanId, bytes32 pdfHash) external onlyOwner {
        require(pdfHash != bytes32(0), "PDF hash cannot be empty");
        require(agreements[loanId].pdfHash == bytes32(0), "Agreement already stored for this loan");

        agreements[loanId] = Agreement({
            loanId: loanId,
            pdfHash: pdfHash,
            timestamp: block.timestamp
        });

        agreementCounter++;

        emit AgreementStored(loanId, pdfHash, block.timestamp);
    }

    /**
     * @notice Verifies whether a given PDF hash matches the on-chain record.
     *         Anyone can call this — no wallet or login required on the
     *         frontend (the frontend can use a public RPC read-call).
     * @param loanId    The off-chain loan identifier.
     * @param checkHash SHA-256 hash of the PDF the user wants to verify.
     * @return          True if hashes match, false otherwise.
     */
    function verifyDocument(uint256 loanId, bytes32 checkHash) external view returns (bool) {
        return agreements[loanId].pdfHash == checkHash;
    }

    /**
     * @notice Returns the stored hash for a given loan (for display purposes).
     * @param loanId The off-chain loan identifier.
     * @return       The stored pdfHash (bytes32(0) if none exists).
     */
    function getAgreementHash(uint256 loanId) external view returns (bytes32) {
        return agreements[loanId].pdfHash;
    }
}
