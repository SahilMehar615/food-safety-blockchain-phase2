// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title FoodSafetyRecall
 * @dev Blockchain-based 4-stage food supply chain tracking and instant automated recall system.
 *      Supply Chain Stages: Farm (0) -> Factory (1) -> Delivery Truck (2) -> Store (3)
 */
contract FoodSafetyRecall {
    enum Stage {
        Farm,
        Factory,
        DeliveryTruck,
        Store
    }

    enum SafetyStatus {
        Safe,
        Recalled
    }

    struct StageRecord {
        Stage stage;
        string location;
        string handlerName;
        int256 temperatureTenthsC; // e.g. 42 represents 4.2 C
        string notes;
        uint256 timestamp;
        address recordedBy;
    }

    struct FoodBatch {
        string batchId;
        string productName;
        string farmLocation;
        string harvestDate;
        string parentBatchId; // Optional link to origin/parent batch for cascade recalls
        Stage currentStage;
        SafetyStatus status;
        string recallReason;
        uint256 recallTimestamp;
        address recalledBy;
        uint256 createdAt;
        bool exists;
    }

    address public admin;
    mapping(address => bool) public inspectors;
    mapping(address => bool) public authorizedHandlers;

    mapping(string => FoodBatch) private batches;
    mapping(string => StageRecord[]) private batchHistory;
    mapping(string => string[]) private childBatches;
    string[] private allBatchIds;

    event BatchCreated(
        string indexed batchIdIndexed,
        string batchId,
        string productName,
        string farmLocation,
        string parentBatchId,
        uint256 timestamp
    );

    event StageUpdated(
        string indexed batchIdIndexed,
        string batchId,
        Stage newStage,
        string location,
        int256 temperatureTenthsC,
        uint256 timestamp
    );

    event BatchRecalled(
        string indexed batchIdIndexed,
        string batchId,
        string reason,
        address indexed inspector,
        uint256 timestamp,
        bool cascadedFromParent
    );

    event RoleUpdated(address indexed account, string role, bool enabled);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin allowed");
        _;
    }

    modifier onlyInspector() {
        require(msg.sender == admin || inspectors[msg.sender], "Only food inspector allowed");
        _;
    }

    modifier onlyAuthorizedHandler() {
        require(
            msg.sender == admin || inspectors[msg.sender] || authorizedHandlers[msg.sender],
            "Not an authorized supply chain handler"
        );
        _;
    }

    modifier batchExists(string memory batchId) {
        require(batches[batchId].exists, "Batch does not exist");
        _;
    }

    constructor() {
        admin = msg.sender;
        inspectors[msg.sender] = true;
        authorizedHandlers[msg.sender] = true;
    }

    function setInspector(address account, bool enabled) external onlyAdmin {
        inspectors[account] = enabled;
        emit RoleUpdated(account, "inspector", enabled);
    }

    function setHandler(address account, bool enabled) external onlyAdmin {
        authorizedHandlers[account] = enabled;
        emit RoleUpdated(account, "handler", enabled);
    }

    /**
     * @dev Register a new food batch at Stage 0 (Farm).
     *      If linked to a parentBatchId that is already recalled, this batch inherits RECALLED status immediately.
     */
    function createBatch(
        string memory batchId,
        string memory productName,
        string memory farmLocation,
        string memory harvestDate,
        string memory handlerName,
        int256 temperatureTenthsC,
        string memory notes,
        string memory parentBatchId
    ) external onlyAuthorizedHandler {
        require(bytes(batchId).length > 0, "Batch ID required");
        require(bytes(productName).length > 0, "Product name required");
        require(!batches[batchId].exists, "Batch ID already exists");

        bool parentRecalled = false;
        if (bytes(parentBatchId).length > 0) {
            require(batches[parentBatchId].exists, "Parent batch does not exist");
            childBatches[parentBatchId].push(batchId);
            if (batches[parentBatchId].status == SafetyStatus.Recalled) {
                parentRecalled = true;
            }
        }

        batches[batchId] = FoodBatch({
            batchId: batchId,
            productName: productName,
            farmLocation: farmLocation,
            harvestDate: harvestDate,
            parentBatchId: parentBatchId,
            currentStage: Stage.Farm,
            status: parentRecalled ? SafetyStatus.Recalled : SafetyStatus.Safe,
            recallReason: parentRecalled ? batches[parentBatchId].recallReason : "",
            recallTimestamp: parentRecalled ? block.timestamp : 0,
            recalledBy: parentRecalled ? batches[parentBatchId].recalledBy : address(0),
            createdAt: block.timestamp,
            exists: true
        });

        batchHistory[batchId].push(
            StageRecord({
                stage: Stage.Farm,
                location: farmLocation,
                handlerName: handlerName,
                temperatureTenthsC: temperatureTenthsC,
                notes: notes,
                timestamp: block.timestamp,
                recordedBy: msg.sender
            })
        );

        allBatchIds.push(batchId);

        emit BatchCreated(batchId, batchId, productName, farmLocation, parentBatchId, block.timestamp);

        if (parentRecalled) {
            emit BatchRecalled(
                batchId,
                batchId,
                batches[parentBatchId].recallReason,
                batches[parentBatchId].recalledBy,
                block.timestamp,
                true
            );
        }
    }

    /**
     * @dev Advance a food batch to the next stage in the 4-step chain:
     *      Farm (0) -> Factory (1) -> DeliveryTruck (2) -> Store (3)
     */
    function advanceStage(
        string memory batchId,
        Stage nextStage,
        string memory location,
        string memory handlerName,
        int256 temperatureTenthsC,
        string memory notes
    ) external onlyAuthorizedHandler batchExists(batchId) {
        FoodBatch storage batch = batches[batchId];
        require(batch.status == SafetyStatus.Safe, "Cannot move a RECALLED batch");
        require(uint8(nextStage) == uint8(batch.currentStage) + 1, "Must follow Farm -> Factory -> DeliveryTruck -> Store order");

        batch.currentStage = nextStage;

        batchHistory[batchId].push(
            StageRecord({
                stage: nextStage,
                location: location,
                handlerName: handlerName,
                temperatureTenthsC: temperatureTenthsC,
                notes: notes,
                timestamp: block.timestamp,
                recordedBy: msg.sender
            })
        );

        emit StageUpdated(batchId, batchId, nextStage, location, temperatureTenthsC, block.timestamp);
    }

    /**
     * @dev Instant smart contract recall. Marks the target batch AND all derived/child batches as RECALLED.
     */
    function triggerRecall(
        string memory batchId,
        string memory reason
    ) external onlyInspector batchExists(batchId) {
        require(bytes(reason).length > 0, "Recall reason required");
        _recallRecursive(batchId, reason, msg.sender, false);
    }

    function _recallRecursive(
        string memory batchId,
        string memory reason,
        address inspector,
        bool cascaded
    ) internal {
        FoodBatch storage batch = batches[batchId];
        if (batch.status != SafetyStatus.Recalled) {
            batch.status = SafetyStatus.Recalled;
            batch.recallReason = reason;
            batch.recallTimestamp = block.timestamp;
            batch.recalledBy = inspector;

            emit BatchRecalled(batchId, batchId, reason, inspector, block.timestamp, cascaded);
        }

        string[] storage children = childBatches[batchId];
        for (uint256 i = 0; i < children.length; i++) {
            _recallRecursive(children[i], reason, inspector, true);
        }
    }

    struct SafetyReport {
        bool isSafe;
        string statusLabel;
        string productName;
        Stage currentStage;
        string recallReason;
        uint256 recallTimestamp;
        uint256 historyCount;
    }

    /**
     * @dev Public safety verification for store cashiers and consumers.
     */
    function verifyBatchSafety(string memory batchId)
        external
        view
        batchExists(batchId)
        returns (SafetyReport memory)
    {
        FoodBatch storage batch = batches[batchId];
        bool safe = batch.status == SafetyStatus.Safe;
        return SafetyReport({
            isSafe: safe,
            statusLabel: safe ? "SAFE TO CONSUME / SELL" : "RECALLED - DO NOT SELL OR CONSUME",
            productName: batch.productName,
            currentStage: batch.currentStage,
            recallReason: batch.recallReason,
            recallTimestamp: batch.recallTimestamp,
            historyCount: batchHistory[batchId].length
        });
    }

    function getBatch(string memory batchId)
        external
        view
        batchExists(batchId)
        returns (FoodBatch memory)
    {
        return batches[batchId];
    }

    function getBatchHistory(string memory batchId)
        external
        view
        batchExists(batchId)
        returns (StageRecord[] memory)
    {
        return batchHistory[batchId];
    }

    function getChildBatches(string memory batchId)
        external
        view
        batchExists(batchId)
        returns (string[] memory)
    {
        return childBatches[batchId];
    }

    function getAllBatchIds() external view returns (string[] memory) {
        return allBatchIds;
    }

    function getTotalBatches() external view returns (uint256) {
        return allBatchIds.length;
    }
}
