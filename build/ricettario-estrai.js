/**
 * RECUPERA I DATI DEL RICETTARIO DALLA PAGINA CIFRATA
 * ------------------------------------------------------------
 * Uso:  BFD_PW_RICETTARIO=... node build/ricettario-estrai.js <cartella-dati>
 *
 * La pagina ricettario/index.html è l'unica copia delle ricette (cifrata).
 * Questo script la decifra con la password e ricrea, FUORI dal repository:
 *   <cartella-dati>/ricette.json, <cartella-dati>/foto/<id>.jpg e copertina.jpg (se c'è)
 * Poi si aggiungono/modificano le ricette e si rigenera con build/ricettario.js.
 *
 * Funzioni usate:
 * - execFileSync: lancia "staticrypt --decrypt", che rimette la pagina in chiaro in una cartella temporanea.
 * - String.indexOf / slice: trovano il blocco "const DATI = {...};" nella pagina in chiaro.
 * - JSON.parse: trasforma quel testo in dati.
 * - Buffer.from(testo, 'base64'): ritrasforma ogni foto da testo a byte, per salvarla come .jpg.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const RADICE = path.join(__dirname, '..');
const OUT = process.argv[2];
const PW = process.env.BFD_PW_RICETTARIO;
if (!OUT) throw new Error('Manca la cartella di destinazione');
if (!PW) throw new Error('Manca la password BFD_PW_RICETTARIO');
if (path.resolve(OUT).startsWith(path.resolve(RADICE))) throw new Error('La cartella dati non può stare nel repository');

const tmp = path.join(os.tmpdir(), 'bfd-ricettario-chiaro');
fs.rmSync(tmp, { recursive: true, force: true });
execFileSync(path.join(RADICE, 'node_modules', '.bin', 'staticrypt'),
  [path.join(RADICE, 'ricettario', 'index.html'), '-p', PW, '--decrypt', '-d', tmp], { stdio: 'inherit' });

const html = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
const inizio = html.indexOf('const DATI = ') + 'const DATI = '.length;
const fine = html.indexOf(';\n', inizio);
const dati = JSON.parse(html.slice(inizio, fine));
fs.rmSync(tmp, { recursive: true, force: true });

fs.mkdirSync(path.join(OUT, 'foto'), { recursive: true });
let foto = 0;
for (const r of dati.ricette) {
  if (r.img) {
    fs.writeFileSync(path.join(OUT, 'foto', r.id + '.jpg'), Buffer.from(r.img.split(',')[1], 'base64'));
    delete r.img;
    foto++;
  }
}
if (dati.copertina) fs.writeFileSync(path.join(OUT, 'copertina.jpg'), Buffer.from(dati.copertina.split(',')[1], 'base64'));
fs.writeFileSync(path.join(OUT, 'ricette.json'), JSON.stringify(dati.ricette, null, 0));
console.log('Recuperate ' + dati.ricette.length + ' ricette e ' + foto + ' foto in ' + OUT);
