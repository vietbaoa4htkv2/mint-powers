import { checkMint, DEFAULT_RPC } from './src/check.js';

const form = document.querySelector('#form');
const input = document.querySelector('#mint');
const rpc = document.querySelector('#rpc');
const out = document.querySelector('#out');
const submit = form.querySelector('button');

// Token names are untrusted, so all text goes in through textContent.
function el(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text ?? '';
  if (className) node.className = className;
  return node;
}

function render(report) {
  const count = report.active.length;
  const title = count ? `${count} ${count === 1 ? 'power' : 'powers'} still active` : 'No powers left on this mint';
  const facts = [report.name && `${report.name} (${report.symbol})`, report.program, `supply ${report.supply}`];
  out.replaceChildren(el('h2', title), el('p', facts.filter(Boolean).join(', '), 'mute'));
  for (const holder of report.holders) {
    const card = el('div', '', 'holder');
    const list = el('ul');
    for (const item of holder.powers) list.append(el('li', item.label, item.level));
    card.append(el('code', holder.address), el('div', holder.text, 'mute'), list);
    out.append(card);
  }
  if (report.removed.length) {
    out.append(el('p', `Nobody can: ${report.removed.map((item) => item.label.toLowerCase()).join('; ')}.`));
  }
  for (const note of report.notes) out.append(el('p', note));
  if (report.unread.length) out.append(el('p', `Extensions not analysed: ${report.unread.join(', ')}.`, 'error'));
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  submit.disabled = true;
  out.replaceChildren(el('p', 'Reading the mint…', 'mute'));
  try {
    render(await checkMint(input.value, { rpc: rpc.value || DEFAULT_RPC }));
  } catch (error) {
    out.replaceChildren(el('p', error.message, 'error'));
  }
  submit.disabled = false;
});

for (const button of document.querySelectorAll('[data-mint]')) {
  button.addEventListener('click', () => {
    input.value = button.dataset.mint;
    form.requestSubmit();
  });
}
