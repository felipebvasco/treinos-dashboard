// API local para testar o site sem o Google: roda o Code.gs de verdade com serviços simulados em memória.
//   node scripts/fake-api.js   e, em outro terminal:
//   VITE_API_URL=http://localhost:8787 npm run dev      (senha: senha-de-teste)
import { createServer } from 'node:http';
import { loadGas } from '../tests/gas.js';

const gas = loadGas();
createServer((req, res) => {
  let contents = '';
  req.on('data', chunk => { contents += chunk; });
  req.on('end', () => {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end((req.method === 'POST' ? gas.doPost({ postData: { contents } }) : gas.doGet()).text);
  });
}).listen(8787, '127.0.0.1', () => console.log('API simulada em http://localhost:8787'));
