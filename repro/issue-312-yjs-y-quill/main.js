import Quill from 'quill';
import TableUp, { defaultCustomSelect, TableAlign, TableMenuContextmenu, TableResizeLine, TableResizeScale, TableSelection, TableVirtualScrollbar } from 'quill-table-up';
import { QuillBinding } from 'y-quill';
import * as Y from 'yjs';
import 'quill/dist/quill.snow.css';
import 'quill-table-up/index.css';
import 'quill-table-up/table-creator.css';

Quill.register({ [`modules/${TableUp.moduleName}`]: TableUp }, true);

const toolbar = [
  ['bold', 'italic', 'underline'],
  [{ [TableUp.toolName]: [] }],
  ['clean'],
];

let docA;
let docB;
let quillA;
let quillB;
let bindingA;
let bindingB;

const logEl = document.getElementById('log');
function log(msg) {
  logEl.textContent += `${msg}\n`;
  logEl.scrollTop = logEl.scrollHeight;
}

function makeEditor(selector) {
  return new Quill(selector, {
    theme: 'snow',
    modules: {
      toolbar,
      history: {
        delay: 200,
        userOnly: true,
      },
      [TableUp.moduleName]: {
        full: false,
        autoMergeCell: false,
        customSelect: defaultCustomSelect,
        customBtn: true,
        fullSwitch: true,
        pasteStyleSheet: true,
        pasteDefaultTagStyle: false,
        modules: [
          { module: TableVirtualScrollbar },
          { module: TableAlign },
          { module: TableResizeLine },
          { module: TableResizeScale },
          { module: TableSelection },
          { module: TableMenuContextmenu },
        ],
      },
    },
  });
}

function connectDocs(a, b) {
  a.on('update', (u, origin) => {
    if (origin === 'from-b') return;
    Y.applyUpdate(b, u, 'from-a');
  });
  b.on('update', (u, origin) => {
    if (origin === 'from-a') return;
    Y.applyUpdate(a, u, 'from-b');
  });
}

function resetAll() {
  if (bindingA) bindingA.destroy();
  if (bindingB) bindingB.destroy();
  document.getElementById('editorA').innerHTML = '';
  document.getElementById('editorB').innerHTML = '';

  docA = new Y.Doc();
  docB = new Y.Doc();
  connectDocs(docA, docB);

  quillA = makeEditor('#editorA');
  quillB = makeEditor('#editorB');

  bindingA = new QuillBinding(docA.getText('quill'), quillA);
  bindingB = new QuillBinding(docB.getText('quill'), quillB);

  logEl.textContent = '';
  log('reset complete');
}

function getCellInnerBlot(quill, rowIdx1, colIdx1) {
  const table = quill.root.querySelector('table');
  if (!table) throw new Error('table not found');
  const tr = table.querySelector(`tr:nth-child(${rowIdx1})`);
  if (!tr) throw new Error(`row ${rowIdx1} not found`);
  const td = tr.querySelector(`td:nth-child(${colIdx1}),th:nth-child(${colIdx1})`);
  if (!td) throw new Error(`col ${colIdx1} not found in row ${rowIdx1}`);
  const inner = td.querySelector('.ql-table-up-cell-inner') || td.firstElementChild;
  const blot = Quill.find(inner);
  if (!blot) throw new Error('cell inner blot not found');
  return blot;
}

function checkColIdIntegrity(quill, name) {
  const delta = quill.getContents();
  const colIds = new Set();
  const usedColIds = new Set();

  for (const op of delta.ops || []) {
    const attrs = op.attributes || {};
    const col = attrs['table-up-col'];
    const cell = attrs['table-up-cell-inner'];
    if (col?.colId) colIds.add(col.colId);
    if (cell?.colId) usedColIds.add(cell.colId);
  }

  const orphans = [...usedColIds].filter(id => !colIds.has(id));
  if (orphans.length > 0) {
    log(`[${name}] ORPHAN colId found: ${orphans.join(', ')}`);
  }
  else {
    log(`[${name}] colId integrity OK`);
  }
}

function dumpBoth() {
  log('==== DUMP A ====');
  log(JSON.stringify(quillA.getContents(), null, 2));
  checkColIdIntegrity(quillA, 'A');
  log('==== DUMP B ====');
  log(JSON.stringify(quillB.getContents(), null, 2));
  checkColIdIntegrity(quillB, 'B');
}

document.getElementById('init').addEventListener('click', () => {
  const tableA = quillA.getModule(TableUp.moduleName);
  quillA.setSelection(quillA.getLength(), 0, 'user');
  tableA.insertTable(3, 3);
  log('[1] A inserted 3x3 table');
  dumpBoth();
});

document.getElementById('a-row2').addEventListener('click', () => {
  const tableA = quillA.getModule(TableUp.moduleName);
  const targetCell = getCellInnerBlot(quillA, 2, 1);
  tableA.removeRow([targetCell]);
  log('[2] A removed row 2');
  dumpBoth();
});

document.getElementById('b-col2').addEventListener('click', () => {
  const tableB = quillB.getModule(TableUp.moduleName);
  const targetCell = getCellInnerBlot(quillB, 1, 2);
  tableB.removeCol([targetCell]);
  log('[3] B removed col 2');
  dumpBoth();
});

document.getElementById('a-undo').addEventListener('click', () => {
  quillA.history.undo();
  log('[4] A undo');
  dumpBoth();
});

document.getElementById('dump').addEventListener('click', dumpBoth);
document.getElementById('reset').addEventListener('click', resetAll);

resetAll();
