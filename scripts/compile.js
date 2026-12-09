const fs = require('fs');
const path = require('path');
const solc = require('solc');

function compileContract() {
  const contractPath = path.resolve(__dirname, '..', 'contracts', 'FoodSafetyRecall.sol');
  const buildDir = path.resolve(__dirname, '..', 'build');
  const outputPath = path.join(buildDir, 'FoodSafetyRecall.json');

  const source = fs.readFileSync(contractPath, 'utf8');

  const input = {
    language: 'Solidity',
    sources: {
      'FoodSafetyRecall.sol': {
        content: source,
      },
    },
    settings: {
      evmVersion: 'paris',
      optimizer: {
        enabled: true,
        runs: 200,
      },
      outputSelection: {
        '*': {
          '*': ['abi', 'evm.bytecode.object'],
        },
      },
    },
  };

  const compiled = JSON.parse(solc.compile(JSON.stringify(input)));

  if (compiled.errors) {
    const fatalErrors = compiled.errors.filter((err) => err.severity === 'error');
    for (const err of compiled.errors) {
      if (err.severity === 'error') {
        console.error(err.formattedMessage);
      } else {
        console.warn(err.formattedMessage);
      }
    }
    if (fatalErrors.length > 0) {
      throw new Error('Solidity compilation failed');
    }
  }

  const contractOutput = compiled.contracts['FoodSafetyRecall.sol']['FoodSafetyRecall'];
  const artifact = {
    contractName: 'FoodSafetyRecall',
    abi: contractOutput.abi,
    bytecode: '0x' + contractOutput.evm.bytecode.object,
    compiledAt: new Date().toISOString(),
  };

  fs.mkdirSync(buildDir, { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(artifact, null, 2));
  return artifact;
}

if (require.main === module) {
  const artifact = compileContract();
  console.log(\`Compiled ${artifact.contractName} successfully -> build/FoodSafetyRecall.json\`);
}

module.exports = { compileContract };
