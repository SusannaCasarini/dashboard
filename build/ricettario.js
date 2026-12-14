/**
 * GENERA IL RICETTARIO CIFRATO (pagina ricettario/, solo lettura, protetta da password)
 * ------------------------------------------------------------
 * Uso:  BFD_PW_RICETTARIO=... node build/ricettario.js <cartella-dati>
 *
 * <cartella-dati> contiene:
 *   ricette.json   = elenco delle ricette (copiate dal Ricettario su Claude)
 *   foto/<id>.jpg  = foto già rimpicciolite, una per ricetta (il nome è l'id della ricetta)
 * ATTENZIONE: la cartella dati NON va mai messa nel repository (è pubblico):
 * ricette e foto sono di altri siti, per questo stanno solo dentro la pagina cifrata.
 *
 * Funzioni di Node usate:
 * - require('fs'): legge e scrive file. readFileSync legge, writeFileSync scrive,
 *   existsSync dice se un file c'è, mkdirSync crea una cartella, rmSync la cancella.
 * - require('path'): compone i percorsi dei file; join unisce i pezzi.
 * - require('child_process').execFileSync: lancia staticrypt e aspetta che finisca.
 * - Buffer.toString('base64'): trasforma i byte della foto in testo, così la foto sta dentro la pagina.
 * - JSON.parse / JSON.stringify: da testo a dati e da dati a testo.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RADICE = path.join(__dirname, '..');
const DATI_DIR = process.argv[2];
const PW = process.env.BFD_PW_RICETTARIO;
if (!DATI_DIR) throw new Error('Manca la cartella dei dati: node build/ricettario.js <cartella-dati>');
if (!PW) throw new Error('Manca la password BFD_PW_RICETTARIO');

const ricette = JSON.parse(fs.readFileSync(path.join(DATI_DIR, 'ricette.json'), 'utf8'));
let conFoto = 0;
for (const r of ricette) {
  const file = path.join(DATI_DIR, 'foto', r.id + '.jpg');
  if (fs.existsSync(file)) {
    // la foto diventa un indirizzo "data:" che il browser sa mostrare senza scaricare altro
    r.img = 'data:image/jpeg;base64,' + fs.readFileSync(file).toString('base64');
    conFoto++;
  }
}

const oggi = new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const dati = { aggiornato: oggi, ricette };
// copertina.jpg (facoltativa) = immagine grande in cima alla pagina
const fileCopertina = path.join(DATI_DIR, 'copertina.jpg');
if (fs.existsSync(fileCopertina)) dati.copertina = 'data:image/jpeg;base64,' + fs.readFileSync(fileCopertina).toString('base64');
const sicuro = (d) => JSON.stringify(d).replace(/</g, '\\u003c');   // un testo non può chiudere lo <script>

const modello = fs.readFileSync(path.join(RADICE, 'modelli', 'ricettario.html'), 'utf8');
if (!modello.includes('/*__DATI__*/null')) throw new Error('Segnaposto __DATI__ mancante');
const pagina = modello.replace('/*__DATI__*/null', () => sicuro(dati));

const tmp = path.join(require('os').tmpdir(), 'bfd-ricettario');
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
fs.writeFileSync(path.join(tmp, 'index.html'), pagina);

// staticrypt cifra la pagina (AES): senza password ricette e foto sono illeggibili.
execFileSync(path.join(RADICE, 'node_modules', '.bin', 'staticrypt'), [
  path.join(tmp, 'index.html'),
  '-p', PW,
  '-d', path.join(RADICE, 'ricettario'),
  '--short',
  '--remember', '30',
  '--template-title', 'Ricettario',
  '--template-instructions', 'Inserisci la password che ti ha dato Susanna.',
  '--template-placeholder', 'Password',
  '--template-button', 'Entra',
  '--template-remember', 'Ricordami su questo dispositivo',
  '--template-error', 'Password errata',
  '--template-toggle-show', 'Mostra password',
  '--template-toggle-hide', 'Nascondi password',
  '--template-color-primary', '#FF8A3D',
  '--template-color-secondary', '#0F1012'
], { cwd: RADICE, stdio: 'inherit' });
fs.rmSync(tmp, { recursive: true, force: true });
console.log('Fatto: ' + ricette.length + ' ricette, ' + conFoto + ' con foto.');
