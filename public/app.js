const STAGE_NAMES = ['Farm', 'Factory', 'Delivery Truck', 'Store'];

const DEFAULT_STAGE_PRESETS = {
  1: {
    location: 'FreshPack Processing Facility #1',
    handlerName: 'FreshPack QA & Packaging',
    temperatureC: 3.5,
    notes: 'Washed, quality screened, and vacuum sealed',
  },
  2: {
    location: 'Cold-Chain Reefer Truck #TRK-502',
    handlerName: 'SwiftCold Logistics',
    temperatureC: 3.8,
    notes: 'Cold-chain telemetry verified during highway transit',
  },
  3: {
    location: 'City Fresh Supermarket (Aisle 3)',
    handlerName: 'Retail Produce Inspection Team',
    temperatureC: 4.0,
    notes: 'Received at store cold room and placed on display',
  },
};

let allBatches = [];

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.add('hidden'), 4500);
}

function formatDateTime(unixSec) {
  if (!unixSec) return '—';
  return new Date(unixSec * 1000).toLocaleString();
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

async function loadStatsAndBatches() {
  const [stats, batchesRes] = await Promise.all([
    apiJson('/api/stats'),
    apiJson('/api/batches'),
  ]);
  allBatches = batchesRes.batches || [];

  document.getElementById('chainStatusText').textContent =
    `${stats.network} • Block #${stats.blockNumber}`;
  document.getElementById('kpiTotal').textContent = stats.totalBatches;
  document.getElementById('kpiSafe').textContent = stats.safeBatches;
  document.getElementById('kpiRecalled').textContent = stats.recalledBatches;
  document.getElementById('kpiBlock').textContent = `#${stats.blockNumber}`;

  document.getElementById('contractAddr').textContent = stats.contractAddress;
  document.getElementById('networkName').textContent = stats.network;

  const walletList = document.getElementById('walletList');
  walletList.innerHTML = Object.entries(stats.accounts)
    .map(
      ([role, addr]) => `
        <li>
          <span class="wallet-role">${escapeHtml(role)}</span>
          <code>${escapeHtml(addr)}</code>
        </li>
      `
    )
    .join('');

  renderQuickChips();
  renderBatchesTable();
}

function renderQuickChips() {
  const container = document.getElementById('quickChips');
  const label = '<span class="muted">Quick select:</span>';
  const chips = allBatches
    .map(
      (b) => `
      <button
        type="button"
        class="chip ${b.isSafe ? '' : 'recalled'}"
        data-batch-id="${escapeHtml(b.batchId)}"
      >
        ${escapeHtml(b.batchId)} (${b.isSafe ? 'SAFE' : 'RECALLED'})
      </button>
    `
    )
    .join('');
  container.innerHTML = label + chips;

  container.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.batchId;
      document.getElementById('verifyInput').value = id;
      verifyBatch(id);
    });
  });
}

function renderBatchesTable() {
  const tbody = document.getElementById('batchesTableBody');
  if (allBatches.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted">No batches recorded yet.</td></tr>';
    return;
  }

  tbody.innerHTML = allBatches
    .map((b) => {
      const latest = b.history[b.history.length - 1];
      const tempWarn = latest && latest.temperatureC > 4.5;
      const canAdvance = b.isSafe && b.currentStageIndex < 3;
      const parentInfo = b.parentBatchId
        ? `<div class="muted" style="font-size:0.76rem;margin:0">Child of ${escapeHtml(b.parentBatchId)}</div>`
        : '';
      const childInfo =
        b.childBatches && b.childBatches.length > 0
          ? `<div class="muted" style="font-size:0.76rem;margin:0">Derived: ${escapeHtml(b.childBatches.join(', '))}</div>`
          : '';

      return `
        <tr>
          <td>
            <strong>${escapeHtml(b.batchId)}</strong>
            ${parentInfo}
            ${childInfo}
          </td>
          <td>${escapeHtml(b.productName)}</td>
          <td>${escapeHtml(b.currentStageName)} (${b.currentStageIndex + 1}/4)</td>
          <td>
            <span class="${tempWarn ? 'temp-warn' : 'temp-ok'}">
              ${latest ? latest.temperatureC.toFixed(1) : '—'} °C
            </span>
          </td>
          <td>
            <span class="badge ${b.isSafe ? 'badge-safe' : 'badge-recalled'}">
              ${b.isSafe ? 'SAFE' : 'RECALLED'}
            </span>
          </td>
          <td class="actions-cell">
            <button class="btn btn-secondary btn-sm" onclick="inspectBatch('${escapeHtml(b.batchId)}')">
              Inspect
            </button>
            ${
              canAdvance
                ? `<button class="btn btn-primary btn-sm" onclick="openAdvanceModal('${escapeHtml(b.batchId)}')">
                    Move &rarr; ${escapeHtml(STAGE_NAMES[b.currentStageIndex + 1])}
                  </button>`
                : ''
            }
            ${
              b.isSafe
                ? `<button class="btn btn-danger btn-sm" onclick="openRecallModal('${escapeHtml(b.batchId)}')">
                    Trigger Recall
                  </button>`
                : ''
            }
          </td>
        </tr>
      `;
    })
    .join('');
}

async function verifyBatch(batchId) {
  const container = document.getElementById('verifyResult');
  try {
    const data = await apiJson(`/api/verify/${encodeURIComponent(batchId)}`);
    const b = data.batch;

    const stepsHtml = STAGE_NAMES.map((stageName, idx) => {
      const record = b.history.find((h) => h.stageIndex === idx);
      let stateClass = '';
      if (!b.isSafe && record) stateClass = 'recalled';
      else if (record && idx === b.currentStageIndex) stateClass = 'current';
      else if (record) stateClass = 'completed';

      if (!record) {
        return `
          <div class="step-box">
            <div class="step-num">Stage ${idx + 1}</div>
            <div class="step-name">${escapeHtml(stageName)}</div>
            <div class="step-detail">Pending arrival</div>
          </div>
        `;
      }

      const tempWarning = record.temperatureC > 4.5;
      return `
        <div class="step-box ${stateClass}">
          <div class="step-num">Stage ${idx + 1} &bull; Recorded</div>
          <div class="step-name">${escapeHtml(stageName)}</div>
          <div class="step-detail">
            <div><strong>Location:</strong> ${escapeHtml(record.location)}</div>
            <div><strong>Handler:</strong> ${escapeHtml(record.handlerName)}</div>
            <div><strong>Time:</strong> ${escapeHtml(formatDateTime(record.timestamp))}</div>
            <div class="${tempWarning ? 'temp-warn' : 'temp-ok'}">
              Temp: ${record.temperatureC.toFixed(1)} °C ${tempWarning ? '(HIGH!)' : '(Normal)'}
            </div>
            <div style="margin-top:4px">${escapeHtml(record.notes)}</div>
          </div>
        </div>
      `;
    }).join('');

    const recallBlock = !data.isSafe
      ? `
        <div class="verdict-meta">
          <strong>Recall Reason:</strong> ${escapeHtml(data.recallReason)}<br />
          <strong>Recall Timestamp:</strong> ${escapeHtml(formatDateTime(data.recallTimestamp))}
        </div>
      `
      : `
        <div class="verdict-meta">
          Verified on Ethereum smart contract. No recall alerts on this batch or its origin.
        </div>
      `;

    const relationsHtml =
      b.parentBatchId || (b.childBatches && b.childBatches.length > 0)
        ? `
          <div class="muted" style="margin-top:8px">
            ${b.parentBatchId ? `<strong>Origin Parent Batch:</strong> ${escapeHtml(b.parentBatchId)} &nbsp;` : ''}
            ${b.childBatches.length ? `<strong>Derived Child Batches:</strong> ${escapeHtml(b.childBatches.join(', '))}` : ''}
          </div>
        `
        : '';

    container.innerHTML = `
      <div class="verdict-banner ${data.isSafe ? 'verdict-safe' : 'verdict-recalled'}">
        <div>
          <h3 class="verdict-title">
            ${data.isSafe ? '✅' : '🚨'} ${escapeHtml(data.statusLabel)}
          </h3>
          <div><strong>Product:</strong> ${escapeHtml(data.productName)} &bull; <strong>Stage:</strong> ${escapeHtml(data.currentStageName)}</div>
          ${recallBlock}
        </div>
        <div class="qr-badge">
          <div>BATCH CODE</div>
          <strong>${escapeHtml(data.batchId)}</strong>
          <div>Harvest: ${escapeHtml(b.harvestDate)}</div>
        </div>
      </div>

      <div class="card">
        <h2>4-Step Immutable Supply Chain History</h2>
        <p class="muted">Origin Farm: ${escapeHtml(b.farmLocation)}</p>
        ${relationsHtml}
        <div class="stepper">${stepsHtml}</div>
      </div>
    `;
    container.classList.remove('hidden');
  } catch (err) {
    container.innerHTML = `<div class="card"><strong>Not Found:</strong> ${escapeHtml(err.message)}</div>`;
    container.classList.remove('hidden');
  }
}

window.inspectBatch = function (batchId) {
  document.getElementById('tabBtnVerify').click();
  document.getElementById('verifyInput').value = batchId;
  verifyBatch(batchId);
};

window.openAdvanceModal = function (batchId) {
  const batch = allBatches.find((b) => b.batchId === batchId);
  if (!batch) return;
  const nextStage = batch.currentStageIndex + 1;
  const preset = DEFAULT_STAGE_PRESETS[nextStage];

  document.getElementById('advBatchId').value = batchId;
  document.getElementById('advNextStage').value = nextStage;
  document.getElementById('advNextStageLabel').value = `Stage ${nextStage + 1}: ${STAGE_NAMES[nextStage]}`;
  document.getElementById('advLocation').value = preset.location;
  document.getElementById('advHandler').value = preset.handlerName;
  document.getElementById('advTempC').value = preset.temperatureC;
  document.getElementById('advNotes').value = preset.notes;
  document.getElementById('advanceModalTitle').textContent = `Advance ${batchId}`;
  document.getElementById('advanceModal').classList.remove('hidden');
};

window.openRecallModal = function (batchId) {
  const batch = allBatches.find((b) => b.batchId === batchId);
  if (!batch) return;
  document.getElementById('recBatchId').value = batchId;
  const childrenNote =
    batch.childBatches && batch.childBatches.length > 0
      ? ` This will also automatically cascade and recall derived batches: ${batch.childBatches.join(', ')}.`
      : '';
  document.getElementById('recallWarningText').textContent =
    `You are about to permanently mark ${batchId} (${batch.productName}) as RECALLED on the blockchain.${childrenNote}`;
  document.getElementById('recReason').value = '';
  document.getElementById('recallModal').classList.remove('hidden');
};

// Event Listeners
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.close).classList.add('hidden');
  });
});

document.getElementById('verifyForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const id = document.getElementById('verifyInput').value.trim();
  if (id) verifyBatch(id);
});

document.getElementById('createBatchForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const payload = {
      batchId: document.getElementById('newBatchId').value.trim(),
      productName: document.getElementById('newProductName').value.trim(),
      farmLocation: document.getElementById('newFarmLocation').value.trim(),
      harvestDate: document.getElementById('newHarvestDate').value,
      handlerName: document.getElementById('newHandlerName').value.trim(),
      temperatureC: Number(document.getElementById('newTempC').value),
      parentBatchId: document.getElementById('newParentBatchId').value.trim(),
      notes: document.getElementById('newNotes').value.trim(),
    };
    const res = await apiJson('/api/batches', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    showToast(`Batch ${res.batch.batchId} recorded on-chain (Block #${res.tx.blockNumber})`);
    e.target.reset();
    document.getElementById('newHarvestDate').value = new Date().toISOString().slice(0, 10);
    document.getElementById('newTempC').value = '3.8';
    await loadStatsAndBatches();
  } catch (err) {
    showToast(`Error: ${err.message}`);
  }
});

document.getElementById('advanceForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const batchId = document.getElementById('advBatchId').value;
  try {
    const res = await apiJson(`/api/batches/${encodeURIComponent(batchId)}/advance`, {
      method: 'POST',
      body: JSON.stringify({
        nextStage: Number(document.getElementById('advNextStage').value),
        location: document.getElementById('advLocation').value.trim(),
        handlerName: document.getElementById('advHandler').value.trim(),
        temperatureC: Number(document.getElementById('advTempC').value),
        notes: document.getElementById('advNotes').value.trim(),
      }),
    });
    document.getElementById('advanceModal').classList.add('hidden');
    showToast(`${batchId} moved to ${res.batch.currentStageName} (Block #${res.tx.blockNumber})`);
    await loadStatsAndBatches();
  } catch (err) {
    showToast(`Error: ${err.message}`);
  }
});

document.getElementById('recallForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const batchId = document.getElementById('recBatchId').value;
  const reason = document.getElementById('recReason').value.trim();
  try {
    const res = await apiJson(`/api/batches/${encodeURIComponent(batchId)}/recall`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    document.getElementById('recallModal').classList.add('hidden');
    const cascaded = res.recall.cascadedChildren.length
      ? ` + cascaded to ${res.recall.cascadedChildren.join(', ')}`
      : '';
    showToast(`RECALL EXECUTED in ${res.recall.elapsedMs} ms${cascaded}!`);
    await loadStatsAndBatches();
    if (document.getElementById('verifyInput').value.trim() === batchId) {
      verifyBatch(batchId);
    }
  } catch (err) {
    showToast(`Error: ${err.message}`);
  }
});

document.getElementById('refreshBatchesBtn').addEventListener('click', loadStatsAndBatches);

// Init
document.getElementById('newHarvestDate').value = new Date().toISOString().slice(0, 10);
loadStatsAndBatches()
  .then(() => {
    document.getElementById('verifyInput').value = 'BATCH-ORG-101';
    verifyBatch('BATCH-ORG-101');
  })
  .catch((err) => {
    showToast(`Failed to connect: ${err.message}`);
  });