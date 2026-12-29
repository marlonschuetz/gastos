{
const ANO = 2027;
const $ = i => document.getElementById(i);
const MESES = ['jan','fev','mar','abri','maio','jun','jul','ago','set','out','nov','dez'];
const NOMES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const PAG = ['Débito','Débito Itaú','Crédito','NuBank','Master','Ticket','Pix','Amazon'];
const CAT = ['Alimentação','Lazer','Transporte','Residência/Fixos','Outros'];
const QUEM = ['Marlon','Letícia'];
const FIXOS = ['Aluguel','Condomínio + água','Luz','Gás','Internet'];
const st = { pag: 'Pix', cat: 'Alimentação', quem: 'Marlon', abertos: 0, mes: '' };

const store = {
  get(k){ try { return localStorage.getItem(k) || ''; } catch(e){ return ''; } },
  set(k,v){ try { localStorage.setItem(k,v); } catch(e){} },
  del(k){ try { localStorage.removeItem(k); } catch(e){} }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hoje = () => { const d = new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const brl = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = s => { s = String(s).trim().replace(/\s|R\$/g,''); if (s.includes(',')) s = s.replace(/\./g,'').replace(',','.'); const n = parseFloat(s); return isFinite(n) ? n : NaN; };

async function api(corpo){
  const url = store.get('gastos.url'), token = store.get('gastos.token');
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ token }, corpo)), redirect: 'follow' });
  if (!r.ok) throw new Error('O script respondeu ' + r.status + '.');
  let j; try { j = await r.json(); } catch(e) { throw new Error('Resposta inesperada do script. Confira o endereço.'); }
  if (j.auth === false) { sair(); $('msg-login').textContent = 'Token inválido. Entre de novo.'; $('msg-login').classList.add('err'); throw new Error('Token inválido.'); }
  if (!j.ok) throw new Error(j.erro || 'Não deu certo.');
  return j;
}

function chips(el, arr, key){
  el.innerHTML = arr.map(x => `<button type="button" data-v="${esc(x)}" aria-pressed="${st[key]===x}">${esc(x)}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; st[key] = b.dataset.v; chips(el, arr, key); dest(); };
}
function dest(){
  const d = $('data').value || hoje(), m = +d.split('-')[1]-1, y = d.split('-')[0];
  const v = num($('valor').value), it = $('item').value.trim();
  const fixo = FIXOS.find(f => f.toLowerCase() === it.toLowerCase());
  let t = `Vai para a aba <b>${MESES[m]}</b> (${NOMES[m]})`;
  t += fixo ? `, na linha fixa de <b>${esc(fixo)}</b>.` : ', na primeira linha livre acima da SOMA.';
  if (isFinite(v) && v > 0) t += `<br>Metade a devolver: <b>${brl(v/2)}</b>`;
  if (+y !== ANO) t += `<br><span class="err">Essa planilha é só de ${ANO}.</span>`;
  $('dest').innerHTML = t;
}
function mostraSaldo(s){
  st.abertos = s.abertos; st.mes = s.mes;
  $('mes').textContent = 'Saldo de ' + s.mes;
  const d = s.marlonDeve - s.leticiaDeve;
  $('quem-deve').innerHTML = Math.abs(d) < 0.005 ? 'Tudo certo, ninguém deve nada'
    : (d > 0 ? `Marlon deve <b>${brl(d)}</b> para Letícia` : `Letícia deve <b>${brl(-d)}</b> para Marlon`);
  $('det').textContent = `Total do mês ${brl(s.total)} · Marlon deve ${brl(s.marlonDeve)} · Letícia deve ${brl(s.leticiaDeve)}`;
  $('quitar').disabled = !s.abertos;
  $('quitar').textContent = s.abertos ? `Quitar tudo (${s.abertos} em aberto)` : 'Tudo quitado';
}
async function carregaSaldo(){
  $('quem-deve').classList.add('load');
  try { mostraSaldo((await api({ acao: 'saldo' })).saldo); }
  catch(e){ $('quem-deve').textContent = 'Não consegui ler o saldo'; $('det').textContent = e.message; }
  finally { $('quem-deve').classList.remove('load'); }
}

function entra(){
  $('login').classList.add('hide'); $('app').classList.remove('hide'); $('sair').classList.remove('hide');
  carregaSaldo();
}
function sair(){
  store.del('gastos.token');
  $('app').classList.add('hide'); $('sair').classList.add('hide'); $('login').classList.remove('hide');
  $('url').value = store.get('gastos.url'); $('token').value = '';
}

$('itens').innerHTML = [...FIXOS,'Mercado','Farmácia','Restaurante','Uber','Combustível','iFood'].map(x => `<option value="${esc(x)}">`).join('');
chips($('pag'), PAG, 'pag'); chips($('cat'), CAT, 'cat'); chips($('quem'), QUEM, 'quem');
const padrao = () => hoje().startsWith(String(ANO)) ? hoje() : ANO + '-01-01';
$('data').value = padrao();
// Máscara de moeda: os dígitos entram pela direita (1 → 0,01; 1234 → 12,34).
const mascara = el => { const d = el.value.replace(/\D/g,'').replace(/^0+/,'').slice(0,11); el.value = d ? (parseInt(d,10)/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}) : ''; };
$('valor').addEventListener('input', () => mascara($('valor')));
['valor','item','data'].forEach(i => $(i).addEventListener('input', () => {
  if (i === 'item' && FIXOS.some(f => f.toLowerCase() === $('item').value.trim().toLowerCase())) { st.cat = 'Residência/Fixos'; chips($('cat'), CAT, 'cat'); }
  dest();
}));
dest();

$('entrar').onclick = () => {
  const u = $('url').value.trim(), t = $('token').value.trim(), m = $('msg-login');
  m.classList.add('err');
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)) { m.textContent = 'Cole o endereço que termina em /exec.'; $('url').focus(); return; }
  if (!t) { m.textContent = 'Cole o token.'; $('token').focus(); return; }
  m.textContent = ''; m.classList.remove('err');
  store.set('gastos.url', u); store.set('gastos.token', t);
  entra();
};
$('sair').onclick = sair;

$('f').addEventListener('submit', async e => {
  e.preventDefault();
  const v = num($('valor').value), it = $('item').value.trim(), d = $('data').value || hoje();
  const msg = $('msg'), btn = $('enviar');
  msg.classList.remove('err');
  const erro = (t, el) => { msg.textContent = t; msg.classList.add('err'); el.focus(); };
  if (!(v > 0)) return erro('Coloque um valor.', $('valor'));
  if (!it) return erro('Diga o que foi.', $('item'));
  if (+d.split('-')[0] !== ANO) return erro('Use uma data de ' + ANO + '.', $('data'));
  btn.disabled = true; btn.textContent = 'Lançando…'; msg.textContent = '';
  try {
    const r = await api({ acao: 'lancar', gasto: { valor: Math.round(v*100)/100, item: it, data: d, venc: $('venc').value, pagamento: st.pag, categoria: st.cat, quem: st.quem, quitado: $('quitado').checked } });
    msg.textContent = `Lançado: ${it}, ${brl(v)} na aba ${r.aba}, linha ${r.linha}.`;
    $('valor').value = ''; $('item').value = ''; $('venc').value = ''; $('quitado').checked = false; dest();
    if (r.saldo) mostraSaldo(r.saldo);
  } catch(err) { msg.textContent = err.message; msg.classList.add('err'); }
  finally { btn.disabled = false; btn.textContent = 'Lançar'; }
});

$('quitar').onclick = () => {
  $('dlg-p').textContent = `Marca os ${st.abertos} lançamentos em aberto de ${st.mes} como quitados (OK na coluna Quitado). O saldo do mês vai a zero.`;
  $('dlg').classList.remove('hide'); $('dlg-n').focus();
};
$('dlg-n').onclick = () => $('dlg').classList.add('hide');
addEventListener('keydown', e => { if (e.key === 'Escape') $('dlg').classList.add('hide'); });
$('dlg-s').onclick = async () => {
  $('dlg').classList.add('hide');
  const msg = $('msg'); msg.classList.remove('err');
  $('quitar').disabled = true; $('quitar').textContent = 'Quitando…';
  try { const r = await api({ acao: 'quitar' }); mostraSaldo(r.saldo); msg.textContent = `Quitei ${r.quitados} lançamentos de ${r.saldo.mes}.`; }
  catch(err) { msg.textContent = err.message; msg.classList.add('err'); carregaSaldo(); }
};

if (store.get('gastos.url') && store.get('gastos.token')) entra(); else $('url').value = store.get('gastos.url');

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
