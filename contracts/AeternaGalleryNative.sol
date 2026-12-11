// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title AeternaGalleryNative: the four works as limited editions on AETERNA Chain, paid in the native coin.
/// @notice The same split as the chain's base fee: 70 % of every mint is burned to 0x…dEaD, 30 % goes to the miner
///         of the block that includes the mint (block.coinbase). Prices and supplies are fixed at deployment.
///         No owner, no withdraw. Minimal ERC-1155 (single and batch transfer, approvals, receiver checks).
contract AeternaGalleryNative {
    address public constant DEAD = 0x000000000000000000000000000000000000dEaD;
    uint256 public constant BURN_BPS = 7000;
    uint256 public constant WORKS = 4;

    uint256[4] public price;
    uint256[4] public maxSupply;
    uint256[4] public minted;
    uint256 public totalBurned;
    uint256 public totalToMiners;
    string private baseUri;

    mapping(uint256 => mapping(address => uint256)) public balanceOf;
    mapping(address => mapping(address => bool)) public isApprovedForAll;

    event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value);
    event TransferBatch(address indexed operator, address indexed from, address indexed to, uint256[] ids, uint256[] values);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    event URI(string value, uint256 indexed id);
    event Minted(address indexed to, uint256 indexed id, uint256 amount, uint256 paid, uint256 burned, address indexed miner);

    constructor(uint256[4] memory prices, uint256[4] memory supplies, string memory uri_) {
        price = prices;
        maxSupply = supplies;
        baseUri = uri_;
    }

    function uri(uint256 id) external view returns (string memory) {
        return string(abi.encodePacked(baseUri, _toString(id), ".json"));
    }

    function mint(uint256 id, uint256 amount, address to) external payable {
        require(id < WORKS && amount > 0, "bad id");
        require(minted[id] + amount <= maxSupply[id], "sold out");
        uint256 cost = price[id] * amount;
        require(msg.value == cost, "wrong payment");
        minted[id] += amount;
        uint256 burned = (cost * BURN_BPS) / 10000;
        uint256 toMiner = cost - burned;
        totalBurned += burned;
        totalToMiners += toMiner;
        (bool a, ) = DEAD.call{value: burned}("");
        (bool b, ) = block.coinbase.call{value: toMiner}("");
        require(a && b, "pay failed");
        balanceOf[id][to] += amount;
        emit TransferSingle(msg.sender, address(0), to, id, amount);
        emit Minted(to, id, amount, cost, burned, block.coinbase);
        _check(msg.sender, address(0), to, id, amount, "");
    }

    function setApprovalForAll(address op, bool ok) external {
        isApprovedForAll[msg.sender][op] = ok;
        emit ApprovalForAll(msg.sender, op, ok);
    }

    function safeTransferFrom(address from, address to, uint256 id, uint256 amount, bytes calldata data) external {
        require(from == msg.sender || isApprovedForAll[from][msg.sender], "not allowed");
        require(to != address(0), "zero");
        balanceOf[id][from] -= amount;
        balanceOf[id][to] += amount;
        emit TransferSingle(msg.sender, from, to, id, amount);
        _check(msg.sender, from, to, id, amount, data);
    }

    function safeBatchTransferFrom(address from, address to, uint256[] calldata ids, uint256[] calldata amounts, bytes calldata data) external {
        require(from == msg.sender || isApprovedForAll[from][msg.sender], "not allowed");
        require(to != address(0) && ids.length == amounts.length, "bad batch");
        for (uint256 i = 0; i < ids.length; i++) {
            balanceOf[ids[i]][from] -= amounts[i];
            balanceOf[ids[i]][to] += amounts[i];
        }
        emit TransferBatch(msg.sender, from, to, ids, amounts);
        if (to.code.length > 0) {
            (bool ok, bytes memory r) = to.call(abi.encodeWithSelector(0xbc197c81, msg.sender, from, ids, amounts, data));
            require(ok && r.length >= 32 && abi.decode(r, (bytes4)) == bytes4(0xbc197c81), "receiver refused");
        }
    }

    function balanceOfBatch(address[] calldata owners, uint256[] calldata ids) external view returns (uint256[] memory out) {
        out = new uint256[](owners.length);
        for (uint256 i = 0; i < owners.length; i++) out[i] = balanceOf[ids[i]][owners[i]];
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x01ffc9a7 || id == 0xd9b67a26 || id == 0x0e89341c;
    }

    function _check(address op, address from, address to, uint256 id, uint256 amount, bytes memory data) private {
        if (to.code.length == 0) return;
        (bool ok, bytes memory r) = to.call(abi.encodeWithSelector(0xf23a6e61, op, from, id, amount, data));
        // Minerva accounts are smart accounts: accept them when they do not implement the hook.
        if (!ok || r.length < 32) return;
        require(abi.decode(r, (bytes4)) == bytes4(0xf23a6e61), "receiver refused");
    }

    function _toString(uint256 v) private pure returns (string memory s) {
        if (v == 0) return "0";
        uint256 n = v; uint256 len;
        while (n != 0) { len++; n /= 10; }
        bytes memory b = new bytes(len);
        while (v != 0) { b[--len] = bytes1(uint8(48 + (v % 10))); v /= 10; }
        s = string(b);
    }
}
