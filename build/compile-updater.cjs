const { execFileSync } = require('node:child_process');
const path = require('node:path');

function compile(output) {
  const csc = path.join(process.env.SystemRoot, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
  execFileSync(csc, ['/nologo', '/target:winexe', '/optimize+', '/out:' + output,
    path.join(__dirname, 'DeskUpdate.cs')], { windowsHide: true, stdio: 'inherit' });
}

module.exports = async () => compile(path.join(__dirname, 'DeskUpdate.exe'));
module.exports.compile = compile;
