const ganache = require('ganache');
const { ethers } = require('ethers');
const { compileContract } = require('./compile');

const STAGE_NAMES = ['Farm', 'Factory', 'Delivery Truck', 'Store'];

function getStageIndex(stageInput) {
  if (typeof stageInput === 'number') return stageInput;
  const normalized = String(stageInput).trim().toLowerCase();
  if (normalized === 'farm' || normalized === '0') return 0;
  if (normalized === 'factory' || normalized === '1') return 1;
  if (normalized === 'deliverytruck' || normalized === 'delivery truck' || normalized === '2') return 2;
  if (normalized === 'store' || normalized === '3') return 3;
  throw new Error(`Invalid stage: ${stageInput}`);
}

class FoodSafetyBlockchain {
  constructor() {
    this.ganacheProvider = null;
    this.ethersProvider = null;
    this.contract = null;
    this.contractAddress = null;
    this.accounts = {};
    this.signers = {};
    this.abi = null;
  }

  async init({ seedDemoData = false } = {}) {
    const artifact = compileContract();
    this.abi = artifact.abi;

    this.ganacheProvider = ganache.provider({
      wallet: {
        mnemonic: 'food safety blockchain recall supply chain phase two project term',
        totalAccounts: 6,
        defaultBalance: 1000,
      },
      logging: {
        quiet: true,
      },
      chain: {
        chainId: 1337,
      },
    });

    this.ethersProvider = new ethers.BrowserProvider(this.ganacheProvider);

    const roleNames = ['inspector', 'farm', 'factory', 'truck', 'store', 'consumer'];
    for (let i = 0; i < roleNames.length; i++) {
      const signer = await this.ethersProvider.getSigner(i);
      const role = roleNames[i];
      this.signers[role] = signer;
      this.accounts[role] = await signer.getAddress();
    }

    const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, this.signers.inspector);
    const deployed = await factory.deploy();
    await deployed.waitForDeployment();
    this.contractAddress = await deployed.getAddress();
    this.contract = deployed;

    // Authorize supply chain participants on-chain
    for (const role of ['farm', 'factory', 'truck', 'store']) {
      const tx = await this.contract.setHandler(this.accounts[role], true);
      await tx.wait();
    }

    if (seedDemoData) {
      await this.seedInitialBatches();
    }

    return this;
  }

  async seedInitialBatches() {
    // Batch 1: Complete 4-step journey (Farm -> Factory -> Delivery Truck -> Store), Safe
    await this.createBatch({
      batchId: 'BATCH-ORG-101',
      productName: 'Organic Baby Spinach (500g)',
      farmLocation: 'Green Valley Farm, Punjab',
      harvestDate: '2026-12-01',
      handlerName: 'Al-Rehman Organic Farms',
      temperatureC: 3.8,
      notes: 'Harvested at dawn, washed and pre-cooled within 45 mins',
      parentBatchId: '',
    });
    await this.advanceStage({
      batchId: 'BATCH-ORG-101',
      nextStage: 1,
      location: 'FreshPack Processing Plant #2, Lahore',
      handlerName: 'FreshPack Agri-Processing',
      temperatureC: 3.4,
      notes: 'Triple-washed, quality tested (E. coli negative), sealed',
    });
    await this.advanceStage({
      batchId: 'BATCH-ORG-101',
      nextStage: 2,
      location: 'Cold-Chain Truck #TRK-408 (M-2 Motorway)',
      handlerName: 'SwiftCold Logistics',
      temperatureC: 3.6,
      notes: 'GPS cold-chain telemetry normal throughout 4h transit',
    });
    await this.advanceStage({
      batchId: 'BATCH-ORG-101',
      nextStage: 3,
      location: 'Metro Fresh Supermarket, Islamabad',
      handlerName: 'Metro Cold Produce Aisle 4',
      temperatureC: 4.0,
      notes: 'Received and stocked in chilled retail display',
    });

    // Batch 2: Parent raw milk batch + 2 child dairy batches (demonstrates instant cascade recall!)
    await this.createBatch({
      batchId: 'BATCH-DAIRY-200',
      productName: 'Raw Whole Milk Tanker (5,000L)',
      farmLocation: 'Sargodha Dairy Co-op',
      harvestDate: '2026-12-03',
      handlerName: 'Sargodha Milk Collective',
      temperatureC: 4.1,
      notes: 'Morning collection stored in stainless insulated tank',
      parentBatchId: '',
    });
    await this.advanceStage({
      batchId: 'BATCH-DAIRY-200',
      nextStage: 1,
      location: 'PureDairy Pasteurization Unit, Faisalabad',
      handlerName: 'PureDairy Foods Ltd.',
      temperatureC: 4.2,
      notes: 'Split into retail yogurt and cheese product batches',
    });

    // Child Batch 2A (derived from BATCH-DAIRY-200)
    await this.createBatch({
      batchId: 'BATCH-YOGURT-201A',
      productName: 'Greek Natural Yogurt (400g)',
      farmLocation: 'Sargodha Dairy Co-op (via PureDairy)',
      harvestDate: '2026-12-03',
      handlerName: 'PureDairy Foods Ltd.',
      temperatureC: 3.9,
      notes: 'Cultured from raw milk lot BATCH-DAIRY-200',
      parentBatchId: 'BATCH-DAIRY-200',
    });
    await this.advanceStage({
      batchId: 'BATCH-YOGURT-201A',
      nextStage: 1,
      location: 'PureDairy Packaging Line B',
      handlerName: 'PureDairy Packaging',
      temperatureC: 3.7,
      notes: 'Packed in sealed 400g cups',
    });
    await this.advanceStage({
      batchId: 'BATCH-YOGURT-201A',
      nextStage: 2,
      location: 'Reefer Van #RV-19',
      handlerName: 'ColdLink Express',
      temperatureC: 3.8,
      notes: 'Dispatched to city retail stores',
    });

    // Child Batch 2B (also derived from BATCH-DAIRY-200)
    await this.createBatch({
      batchId: 'BATCH-CHEESE-201B',
      productName: 'Artisan Cheddar Blocks (250g)',
      farmLocation: 'Sargodha Dairy Co-op (via PureDairy)',
      harvestDate: '2026-12-03',
      handlerName: 'PureDairy Foods Ltd.',
      temperatureC: 4.5,
      notes: 'Produced from raw milk lot BATCH-DAIRY-200',
      parentBatchId: 'BATCH-DAIRY-200',
    });
    await this.advanceStage({
      batchId: 'BATCH-CHEESE-201B',
      nextStage: 1,
      location: 'PureDairy Creamery Line C',
      handlerName: 'PureDairy Creamery',
      temperatureC: 4.3,
      notes: 'Vacuum-sealed cheddar blocks ready for transit',
    });

    // Batch 3: Poultry batch currently in Delivery Truck with high temperature warning
    await this.createBatch({
      batchId: 'BATCH-POULTRY-305',
      productName: 'Fresh Chicken Breast Fillets (1kg)',
      farmLocation: 'K&N Partner Farm #14, Kasur',
      harvestDate: '2026-12-05',
      handlerName: 'Kasur Poultry Farms',
      temperatureC: 2.1,
      notes: 'Chilled immediately after processing',
      parentBatchId: '',
    });
    await this.advanceStage({
      batchId: 'BATCH-POULTRY-305',
      nextStage: 1,
      location: 'SafeMeat Processing Facility',
      handlerName: 'SafeMeat QA Team',
      temperatureC: 2.4,
      notes: 'Inspected and vacuum packed',
    });
    await this.advanceStage({
      batchId: 'BATCH-POULTRY-305',
      nextStage: 2,
      location: 'Refrigerated Truck #TRK-902',
      handlerName: 'Northern Cold Freight',
      temperatureC: 9.8,
      notes: 'WARNING: Refrigeration unit fluctuation detected (9.8 C > 4.0 C threshold)',
    });
  }

  getContractForRole(role = 'inspector') {
    const signer = this.signers[role] || this.signers.inspector;
    return this.contract.connect(signer);
  }

  async createBatch({
    batchId,
    productName,
    farmLocation,
    harvestDate,
    handlerName,
    temperatureC,
    notes = '',
    parentBatchId = '',
  }) {
    const tempTenths = Math.round(Number(temperatureC) * 10);
    const contract = this.getContractForRole('farm');
    const tx = await contract.createBatch(
      batchId,
      productName,
      farmLocation,
      harvestDate,
      handlerName,
      tempTenths,
      notes,
      parentBatchId
    );
    const receipt = await tx.wait();
    return { txHash: receipt.hash, blockNumber: Number(receipt.blockNumber) };
  }

  async advanceStage({ batchId, nextStage, location, handlerName, temperatureC, notes = '' }) {
    const stageIdx = getStageIndex(nextStage);
    const roleMap = { 1: 'factory', 2: 'truck', 3: 'store' };
    const role = roleMap[stageIdx] || 'inspector';
    const tempTenths = Math.round(Number(temperatureC) * 10);

    const contract = this.getContractForRole(role);
    const tx = await contract.advanceStage(
      batchId,
      stageIdx,
      location,
      handlerName,
      tempTenths,
      notes
    );
    const receipt = await tx.wait();
    return { txHash: receipt.hash, blockNumber: Number(receipt.blockNumber) };
  }

  async triggerRecall({ batchId, reason }) {
    const startMs = Date.now();
    const contract = this.getContractForRole('inspector');
    const tx = await contract.triggerRecall(batchId, reason);
    const receipt = await tx.wait();
    const elapsedMs = Date.now() - startMs;

    const childIds = await this.contract.getChildBatches(batchId);
    return {
      txHash: receipt.hash,
      blockNumber: Number(receipt.blockNumber),
      elapsedMs,
      cascadedChildren: Array.from(childIds),
    };
  }

  async verifyBatchSafety(batchId) {
    const report = await this.contract.verifyBatchSafety(batchId);
    const batch = await this.getBatchDetails(batchId);
    return {
      batchId,
      isSafe: report.isSafe,
      statusLabel: report.statusLabel,
      productName: report.productName,
      currentStageIndex: Number(report.currentStage),
      currentStageName: STAGE_NAMES[Number(report.currentStage)],
      recallReason: report.recallReason,
      recallTimestamp: Number(report.recallTimestamp),
      historyCount: Number(report.historyCount),
      batch,
    };
  }

  async getBatchDetails(batchId) {
    const raw = await this.contract.getBatch(batchId);
    const historyRaw = await this.contract.getBatchHistory(batchId);
    const childrenRaw = await this.contract.getChildBatches(batchId);

    const history = historyRaw.map((item) => ({
      stageIndex: Number(item.stage),
      stageName: STAGE_NAMES[Number(item.stage)],
      location: item.location,
      handlerName: item.handlerName,
      temperatureC: Number(item.temperatureTenthsC) / 10,
      notes: item.notes,
      timestamp: Number(item.timestamp),
      recordedBy: item.recordedBy,
    }));

    return {
      batchId: raw.batchId,
      productName: raw.productName,
      farmLocation: raw.farmLocation,
      harvestDate: raw.harvestDate,
      parentBatchId: raw.parentBatchId,
      childBatches: Array.from(childrenRaw),
      currentStageIndex: Number(raw.currentStage),
      currentStageName: STAGE_NAMES[Number(raw.currentStage)],
      isSafe: Number(raw.status) === 0,
      statusText: Number(raw.status) === 0 ? 'SAFE' : 'RECALLED',
      recallReason: raw.recallReason,
      recallTimestamp: Number(raw.recallTimestamp),
      recalledBy: raw.recalledBy,
      createdAt: Number(raw.createdAt),
      history,
    };
  }

  async getAllBatches() {
    const ids = await this.contract.getAllBatchIds();
    const results = [];
    for (const id of ids) {
      results.push(await this.getBatchDetails(id));
    }
    return results;
  }

  async getChainStats() {
    const blockNumber = await this.ethersProvider.getBlockNumber();
    const batches = await this.getAllBatches();
    const recalledCount = batches.filter((b) => !b.isSafe).length;
    return {
      network: 'Local Ganache EVM (Chain ID 1337)',
      contractAddress: this.contractAddress,
      blockNumber: Number(blockNumber),
      totalBatches: batches.length,
      safeBatches: batches.length - recalledCount,
      recalledBatches: recalledCount,
      accounts: this.accounts,
    };
  }

  async close() {
    if (this.ganacheProvider && typeof this.ganacheProvider.disconnect === 'function') {
      await this.ganacheProvider.disconnect();
    }
  }
}

module.exports = { FoodSafetyBlockchain, STAGE_NAMES, getStageIndex };
