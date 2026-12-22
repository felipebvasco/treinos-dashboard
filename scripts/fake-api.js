// API local para testar o site sem o Google: roda o Code.gs de verdade com serviços simulados em memória.
//   node scripts/fake-api.js   e, em outro terminal:
//   VITE_API_URL=http://localhost:8787 npm run dev      (senha: senha-de-teste)
import { createServer } from 'node:http';
import { loadGas } from '../tests/gas.js';

// Telegram e GitHub de mentira: nada sai do computador.
let code = '';
const fetch = (url, options) => {
  if (url.includes('api.telegram.org')) {
    const method = url.split('/').pop();
    const updates = code ? [{ message: { chat: { id: 1, type: 'private' }, text: `/start ${code}` } }] : [];
    return { data: { ok: true, result: { getMe: { username: 'bot_de_teste' }, getUpdates: updates }[method] ?? {} } };
  }
  if (!url.includes('/contents/')) return { data: { private: true } };
  return options.method === 'get' ? { status: 404, data: {} } : { status: 201, data: {} };
};
const gas = loadGas({ fetch });
Object.assign(gas.props, { TELEGRAM_TOKEN: 'teste', GITHUB_TOKEN: 'teste', GITHUB_REPO: 'teste/teste' });
createServer((req, res) => {
  let contents = '';
  req.on('data', chunk => { contents += chunk; });
  req.on('end', () => {
    const answer = (req.method === 'POST' ? gas.doPost({ postData: { contents } }) : gas.doGet()).text;
    code = JSON.parse(answer).url?.split('start=')[1] ?? code; // finge que o link do bot foi aberto
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(answer);
  });
}).listen(8787, '127.0.0.1', () => console.log('API simulada em http://localhost:8787'));
