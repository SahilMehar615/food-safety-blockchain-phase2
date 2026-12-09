const { FoodSafetyBlockchain } = require('./blockchain');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function simulatedTemp(base, variance = 0.6) {
  return Number((base + (Math.random() * 2 - 1) * variance).toFixed(1));
}

async function runSimulation() {
  console.log('==============================================================');
  console.log('  Food Safety Tracking & Fast Recall Blockchain Simulation');
  console.log('==============================================================\n');

  const bc = new FoodSafetyBlockchain();
  await bc.init({ seedDemoData: false });

  try {
    console.log(`Contract deployed at: ${bc.contractAddress}`);
    console.log(`Farm Wallet:          ${bc.accounts.farm}`);
    console.log(`Factory Wallet:       ${bc.accounts.factory}`);
    console.log(`Delivery Truck:       ${bc.accounts.truck}`);
    console.log(`Store Wallet:         ${bc.accounts.store}`);
    console.log(`Inspector Wallet:     ${bc.accounts.inspector}\n`);

    const batchId = 'SIM-SPINACH-900';
    const childBatchId = 'SIM-SALAD-900A';

    console.log(`[Stage 0 - FARM] Creating batch ${batchId}...`);
    let tx = await bc.createBatch({
      batchId,
      productName: 'Fresh Spinach Harvest Lot',
      farmLocation: 'Green Acre Farm, Multan',
      harvestDate: new Date().toISOString().slice(0, 10),
      handlerName: 'Green Acre Growers',
      temperatureC: simulatedTemp(3.5),
      notes: 'Simulated sensor log: ambient humidity 62%, cold pre-wash complete',
    });
    console.log(`  -> Recorded on-chain (Block #${tx.blockNumber}, Tx: ${tx.txHash.slice(0, 18)}...)`);
    await sleep(300);

    console.log(`\n[Stage 1 - FACTORY] Processing ${batchId} and creating child batch ${childBatchId}...`);
    tx = await bc.advanceStage({
      batchId,
      nextStage: 1,
      location: 'AgriPack Plant #4, Lahore',
      handlerName: 'AgriPack QA',
      temperatureC: simulatedTemp(3.2),
      notes: 'Washed, sanitized, and packaged for cold distribution',
    });
    console.log(`  -> Stage updated (Block #${tx.blockNumber}, Tx: ${tx.txHash.slice(0, 18)}...)`);

    const childTx = await bc.createBatch({
      batchId: childBatchId,
      productName: 'Ready-to-Eat Spinach Salad Bowl (300g)',
      farmLocation: 'AgriPack Plant #4, Lahore',
      harvestDate: new Date().toISOString().slice(0, 10),
      handlerName: 'AgriPack ReadyMeals',
      temperatureC: simulatedTemp(3.4),
      notes: `Derived from parent harvest batch ${batchId}`,
      parentBatchId: batchId,
    });
    console.log(`  -> Child batch ${childBatchId} linked to ${batchId} (Block #${childTx.blockNumber})`);

    tx = await bc.advanceStage({
      batchId: childBatchId,
      nextStage: 1,
      location: 'AgriPack ReadyMeals Line 2, Lahore',
      handlerName: 'AgriPack ReadyMeals',
      temperatureC: simulatedTemp(3.5),
      notes: 'Packaged and sealed in cold room',
    });
    console.log(`  -> Child batch ${childBatchId} processed at Factory (Block #${tx.blockNumber})`);
    await sleep(300);

    console.log(`\n[Stage 2 - DELIVERY TRUCK] Moving ${childBatchId} via Cold-Chain Truck...`);
    tx = await bc.advanceStage({
      batchId: childBatchId,
      nextStage: 2,
      location: 'Reefer Truck #PK-771 (GT Road)',
      handlerName: 'ColdFleet Transport',
      temperatureC: simulatedTemp(4.0),
      notes: 'Simulated GPS + IoT temperature telemetry logged',
    });
    console.log(`  -> Stage updated (Block #${tx.blockNumber}, Tx: ${tx.txHash.slice(0, 18)}...)`);
    await sleep(300);

    console.log(`\n[Stage 3 - STORE] Stocking ${childBatchId} at Retail Supermarket...`);
    tx = await bc.advanceStage({
      batchId: childBatchId,
      nextStage: 3,
      location: 'HyperMart Branch #3, Islamabad',
      handlerName: 'HyperMart Produce Team',
      temperatureC: simulatedTemp(4.1),
      notes: 'Placed on refrigerated retail shelf',
    });
    console.log(`  -> Stage updated (Block #${tx.blockNumber}, Tx: ${tx.txHash.slice(0, 18)}...)`);

    let check = await bc.verifyBatchSafety(childBatchId);
    console.log(`\n[CASHIER CHECK BEFORE RECALL] ${childBatchId} -> ${check.statusLabel}`);

    console.log(`\n[INSPECTOR ACTION] E. coli detected on ${batchId}! Triggering instant smart contract recall...`);
    const recall = await bc.triggerRecall({
      batchId,
      reason: 'E. coli O157:H7 contamination confirmed by Food Safety Lab',
    });
    console.log(`  -> Recall executed in ${recall.elapsedMs} ms (Block #${recall.blockNumber})`);
    console.log(`  -> Automatically cascaded to child batches: ${recall.cascadedChildren.join(', ')}`);

    check = await bc.verifyBatchSafety(childBatchId);
    console.log(`\n[CASHIER CHECK AFTER RECALL]  ${childBatchId} -> ${check.statusLabel}`);
    console.log(`  -> Recall Reason: ${check.recallReason}\n`);
  } finally {
    await bc.close();
  }
}

runSimulation().catch((err) => {
  console.error('Simulation failed:', err);
  process.exit(1);
});
