// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/OpenLend.sol";

contract OpenLendTest is Test {
    OpenLend public openLend;

    address public relayer  = address(this); // Test contract is the deployer/owner
    address public stranger = address(0xBEEF);

    bytes32 constant PDF_HASH   = keccak256("test-agreement-pdf");
    bytes32 constant WRONG_HASH = keccak256("forged-agreement-pdf");

    function setUp() public {
        openLend = new OpenLend();
    }

    // ------------------------------------------------------------------
    // storeAgreement
    // ------------------------------------------------------------------

    function test_StoreAgreement_Success() public {
        openLend.storeAgreement(1, PDF_HASH);

        (uint256 loanId, bytes32 storedHash, uint256 ts) = openLend.agreements(1);
        assertEq(loanId, 1);
        assertEq(storedHash, PDF_HASH);
        assertGt(ts, 0);
        assertEq(openLend.agreementCounter(), 1);
    }

    event AgreementStored(
        uint256 indexed loanId,
        bytes32 pdfHash,
        uint256 timestamp
    );

    function test_StoreAgreement_EmitsEvent() public {
        vm.expectEmit(true, false, false, true);
        emit AgreementStored(1, PDF_HASH, block.timestamp);

        openLend.storeAgreement(1, PDF_HASH);
    }

    function test_StoreAgreement_RevertIfNotOwner() public {
        vm.prank(stranger);
        vm.expectRevert("Only the relayer can call this");
        openLend.storeAgreement(1, PDF_HASH);
    }

    function test_StoreAgreement_RevertIfEmptyHash() public {
        vm.expectRevert("PDF hash cannot be empty");
        openLend.storeAgreement(1, bytes32(0));
    }

    function test_StoreAgreement_RevertIfDuplicateLoan() public {
        openLend.storeAgreement(1, PDF_HASH);

        vm.expectRevert("Agreement already stored for this loan");
        openLend.storeAgreement(1, keccak256("another-pdf"));
    }

    function test_StoreMultipleAgreements() public {
        openLend.storeAgreement(1, PDF_HASH);
        openLend.storeAgreement(2, keccak256("second-pdf"));
        openLend.storeAgreement(99, keccak256("third-pdf"));

        assertEq(openLend.agreementCounter(), 3);
    }

    // ------------------------------------------------------------------
    // verifyDocument
    // ------------------------------------------------------------------

    function test_VerifyDocument_MatchReturnsTrue() public {
        openLend.storeAgreement(1, PDF_HASH);
        assertTrue(openLend.verifyDocument(1, PDF_HASH));
    }

    function test_VerifyDocument_MismatchReturnsFalse() public {
        openLend.storeAgreement(1, PDF_HASH);
        assertFalse(openLend.verifyDocument(1, WRONG_HASH));
    }

    function test_VerifyDocument_NonExistentLoanReturnsFalse() public view {
        // No agreement stored for loan 42
        assertFalse(openLend.verifyDocument(42, PDF_HASH));
    }

    function test_VerifyDocument_AnyoneCanCall() public {
        openLend.storeAgreement(1, PDF_HASH);

        // Stranger (non-owner) should be able to verify
        vm.prank(stranger);
        assertTrue(openLend.verifyDocument(1, PDF_HASH));
    }

    // ------------------------------------------------------------------
    // getAgreementHash
    // ------------------------------------------------------------------

    function test_GetAgreementHash_ReturnsStoredHash() public {
        openLend.storeAgreement(1, PDF_HASH);
        assertEq(openLend.getAgreementHash(1), PDF_HASH);
    }

    function test_GetAgreementHash_ReturnsZeroIfNotStored() public view {
        assertEq(openLend.getAgreementHash(999), bytes32(0));
    }
}
