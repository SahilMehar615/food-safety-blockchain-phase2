const assert = require('assert');
const { FoodSafetyBlockchain } = require('../scripts/blockchain');

async function runTests() {
  const bc = new FoodSafetyBlockchain();
  await bc.init({ seedDemoData: false });

  try {
    console.log('1. Testing batch creation at Stage 0 (Farm)...');
    await bc.createBatch({
      batchId: 'TEST-BATCH-01',
      productName: 'Fresh Romaine Lettuce',
      farmLocation: 'Salinas Valley Farm',
      harvestDate: '2026-12-09',
      handlerName: 'Salinas Growers',
      temperatureC: 3.5,
      notes: 'Harvested fresh',
    });

    let verification = await bc.verifyBatchSafety('TEST-BATCH-01');
    assert.strictEqual(verification.isSafe, true);
    assert.strictEqual(verification.currentStageName, 'Farm');
    assert.strictEqual(verification.historyCount, 1);

    console.log('2. Testing sequential 4-step stage progression (Factory -> Delivery Truck -> Store)...');
    await bc.advanceStage({
      batchId: 'TEST-BATCH-01',
      nextStage: 1,
      location: 'PackHouse A',
      handlerName: 'FreshPack',
      temperatureC: 3.2,
      notes: 'Washed and bagged',
    });
    await bc.advanceStage({
      batchId: 'TEST-BATCH-01',
      nextStage: 2,
      location: 'Cold Truck #12',
      handlerName: 'ColdHaul',
      temperatureC: 3.9,
      notes: 'In transit',
    });
    await bc.advanceStage({
      batchId: 'TEST-BATCH-01',
      nextStage: 3,
      location: 'City Supermarket',
      handlerName: 'Produce Dept',
      temperatureC: 4.1,
      notes: 'Shelved for sale',
    });

    verification = await bc.verifyBatchSafety('TEST-BATCH-01');
    assert.strictEqual(verification.currentStageName, 'Store');
    assert.strictEqual(verification.historyCount, 4);

    console.log('3. Testing invalid stage order rejection...');
    await bc.createBatch({
      batchId: 'TEST-PARENT-01',
      productName: 'Raw Apple Lot',
      farmLocation: 'Swat Orchard',
      harvestDate: '2026-12-09',
      handlerName: 'Orchard Co',
      temperatureC: 4.0,
      notes: 'Picked',
    });

    let stageOrderRejected = false;
    try {
      await bc.advanceStage({
        batchId: 'TEST-PARENT-01',
        nextStage: 3, // Skipping Factory & Delivery Truck
        location: 'Store',
        handlerName: 'Store',
        temperatureC: 4.0,
        notes: 'Should fail',
      });
    } catch (err) {
      stageOrderRejected = true;
    }
    assert.strictEqual(stageOrderRejected, true, 'Contract must enforce Farm -> Factory -> DeliveryTruck -> Store order');

    console.log('4. Testing parent-child cascade recall...');
    await bc.createBatch({
      batchId: 'TEST-CHILD-01A',
      productName: 'Cold-Pressed Apple Juice',
      farmLocation: 'Swat Orchard',
      harvestDate: '2026-12-09',
      handlerName: 'Juice Plant',
      temperatureC: 3.6,
      notes: 'Derived from TEST-PARENT-01',
      parentBatchId: 'TEST-PARENT-01',
    });

    const recallResult = await bc.triggerRecall({
      batchId: 'TEST-PARENT-01',
      reason: 'Contamination detected during routine lab screening (Patulin)',
    });
    assert.strictEqual(recallResult.cascadedChildren.includes('TEST-CHILD-01A'), true);

    const parentVerify = await bc.verifyBatchSafety('TEST-PARENT-01');
    const childVerify = await bc.verifyBatchSafety('TEST-CHILD-01A');
    assert.strictEqual(parentVerify.isSafe, false);
    assert.strictEqual(childVerify.isSafe, false);
    assert.strictEqual(childVerify.statusLabel, 'RECALLED - DO NOT SELL OR CONSUME');

    console.log('5. Testing that recalled batches cannot advance further...');
    let recalledMoveBlocked = false;
    try {
      await bc.advanceStage({
        batchId: 'TEST-CHILD-01A',
        nextStage: 1,
        location: 'Factory',
        handlerName: 'Plant',
        temperatureC: 3.5,
        notes: 'Blocked',
      });
    } catch (err) {
      recalledMoveBlocked = true;
    }
    assert.strictEqual(recalledMoveBlocked, true, 'Recalled batches must be locked from further movement');

    console.log('6. Testing unauthorized recall rejection...');
    let unauthorizedRejected = false;
    try {
      const consumerContract = bc.getContractForRole('consumer');
      const tx = await consumerContract.triggerRecall('TEST-BATCH-01', 'Fake recall');
      await tx.wait();
    } catch (err) {
      unauthorizedRejected = true;
    }
    assert.strictEqual(unauthorizedRejected, true, 'Non-inspector accounts must not trigger recalls');

    console.log('ALL SMART CONTRACT TESTS PASSED (6/6).');
  } finally {
    await bc.close();
  }
}

runTests().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
