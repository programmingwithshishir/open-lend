// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../src/OpenLend.sol";

/**
 * @notice Deploys OpenLend to the configured RPC endpoint.
 *
 * Usage (from contracts/ dir, in Git Bash):
 *   forge script script/DeployOpenLend.s.sol \
 *     --rpc-url anvil \
 *     --broadcast \
 *     --private-key <ANVIL_PRIVATE_KEY>
 *
 * The deployer wallet becomes the contract "owner" (the relayer).
 * Use the SAME private key in your backend .env as RELAYER_PRIVATE_KEY.
 */
contract DeployOpenLend is Script {
    function run() external {
        vm.startBroadcast();
        OpenLend openLend = new OpenLend();
        vm.stopBroadcast();

        console.log("OpenLend deployed at:", address(openLend));
        console.log("Owner (relayer):", openLend.owner());
    }
}
