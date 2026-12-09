const express = require('express');
const path = require('path');
const { FoodSafetyBlockchain } = require('../scripts/blockchain');

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const blockchain = new FoodSafetyBlockchain();
  await blockchain.init({ seedDemoData: true });

  const app = express();
  app.use(express.json());
  app.use(express.static(path.resolve(__dirname, '..', 'public')));

  app.get('/api/stats', async (req, res) => {
    try {
      const stats = await blockchain.getChainStats();
      res.json(stats);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/batches', async (req, res) => {
    try {
      const batches = await blockchain.getAllBatches();
      res.json({ batches });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/verify/:batchId', async (req, res) => {
    try {
      const result = await blockchain.verifyBatchSafety(req.params.batchId.trim());
      res.json(result);
    } catch (err) {
      const message = err.reason || err.shortMessage || err.message || 'Batch not found';
      res.status(404).json({ error: message });
    }
  });

  app.post('/api/batches', async (req, res) => {
    try {
      const {
        batchId,
        productName,
        farmLocation,
        harvestDate,
        handlerName,
        temperatureC,
        notes,
        parentBatchId,
      } = req.body;

      if (!batchId || !productName || !farmLocation || !harvestDate || !handlerName) {
        return res.status(400).json({ error: 'All required batch fields must be provided.' });
      }

      const txResult = await blockchain.createBatch({
        batchId: batchId.trim(),
        productName: productName.trim(),
        farmLocation: farmLocation.trim(),
        harvestDate: harvestDate.trim(),
        handlerName: handlerName.trim(),
        temperatureC: temperatureC ?? 4.0,
        notes: (notes || '').trim(),
        parentBatchId: (parentBatchId || '').trim(),
      });

      const batch = await blockchain.getBatchDetails(batchId.trim());
      res.status(201).json({ tx: txResult, batch });
    } catch (err) {
      res.status(400).json({ error: err.reason || err.shortMessage || err.message });
    }
  });

  app.post('/api/batches/:batchId/advance', async (req, res) => {
    try {
      const batchId = req.params.batchId.trim();
      const { nextStage, location, handlerName, temperatureC, notes } = req.body;

      if (nextStage === undefined || !location || !handlerName) {
        return res.status(400).json({ error: 'nextStage, location, and handlerName are required.' });
      }

      const txResult = await blockchain.advanceStage({
        batchId,
        nextStage,
        location: location.trim(),
        handlerName: handlerName.trim(),
        temperatureC: temperatureC ?? 4.0,
        notes: (notes || '').trim(),
      });

      const batch = await blockchain.getBatchDetails(batchId);
      res.json({ tx: txResult, batch });
    } catch (err) {
      res.status(400).json({ error: err.reason || err.shortMessage || err.message });
    }
  });

  app.post('/api/batches/:batchId/recall', async (req, res) => {
    try {
      const batchId = req.params.batchId.trim();
      const { reason } = req.body;
      if (!reason || !reason.trim()) {
        return res.status(400).json({ error: 'Recall reason is required.' });
      }

      const recallResult = await blockchain.triggerRecall({
        batchId,
        reason: reason.trim(),
      });
      const batch = await blockchain.getBatchDetails(batchId);
      res.json({ recall: recallResult, batch });
    } catch (err) {
      res.status(400).json({ error: err.reason || err.shortMessage || err.message });
    }
  });

  const server = app.listen(PORT, () => {
    console.log(`\nFood Safety Blockchain Prototype running at http://localhost:${PORT}`);
    console.log(`Smart Contract Address: ${blockchain.contractAddress}`);
  });

  const shutdown = async () => {
    server.close();
    await blockchain.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
