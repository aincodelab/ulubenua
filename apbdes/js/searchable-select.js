import { esc, cleanKode } from './utils.js';

export const ALL_SS = new Set();

export class SearchableSelect {
  constructor(host, opts = {}){
    this.host = host; this.opts = opts;
    this.items = []; this.selected = null;
    this.visible = []; this.activeIndex = -1;
    this.disabled = false; this._docHandler = null;

    host.classList.add('ss');
    host.innerHTML = `
      <input class="ss-input" type="text" autocomplete="off" spellcheck="false"
             placeholder="${esc(opts.placeholder || 'Ketik untuk mencari…')}">
      <button class="ss-clear" type="button" hidden title="Hapus pilihan">×</button>
      <div class="ss-panel" hidden>
        <div class="ss-list" role="listbox"></div>
        <div class="ss-empty" hidden>Tidak ada hasil</div>
      </div>`;
    this.input = host.querySelector('.ss-input');
    this.clearBtn = host.querySelector('.ss-clear');
    this.panel = host.querySelector('.ss-panel');
    this.list = host.querySelector('.ss-list');
    this.empty = host.querySelector('.ss-empty');
    this._bind();
    ALL_SS.add(this);
  }
  _bind(){
    this.input.addEventListener('focus', () => {
      if (this.disabled) return;
      this.open(); this.input.select();
    });
    this.input.addEventListener('input', () => { this.open(); this._filter(this.input.value); });
    this.input.addEventListener('keydown', e => this._onKey(e));
    this.clearBtn.addEventListener('click', e => { e.stopPropagation(); this.clear(); });
    this.list.addEventListener('mousedown', e => {
      const itemEl = e.target.closest('.ss-item');
      if (!itemEl) return;
      e.preventDefault();
      const item = this.visible[Number(itemEl.dataset.i)];
      if (item) this._select(item);
    });
  }
  _onKey(e){
    if (e.key === 'ArrowDown')      { e.preventDefault(); this._move(1); }
    else if (e.key === 'ArrowUp')   { e.preventDefault(); this._move(-1); }
    else if (e.key === 'Enter')     {
      e.preventDefault();
      if (this.activeIndex >= 0 && this.visible[this.activeIndex])
        this._select(this.visible[this.activeIndex]);
    }
    else if (e.key === 'Escape')    { e.preventDefault(); this.close(); }
  }
  setOptions(items){
    this.items = items.map(it => ({
      value:String(it.value),
      kode:String(it.kode ?? ''),
      uraian:String(it.uraian ?? ''),
      label:String(it.label ?? '')
    }));
    this.visible = this.items.slice();
    this.activeIndex = -1;
    if (!this.panel.hidden) this._render();
  }
  setDisabled(d){
    this.disabled = !!d; this.input.disabled = !!d;
    if (d) this.close();
  }
  getValue(){ return this.selected ? this.selected.value : ''; }
  setValue(value){
    if (value === null || value === undefined || value === ''){
      this.clear({ silent:true }); return;
    }
    const v = String(value);
    let it = this.items.find(x => x.value === v);
    if (!it) it = this.items.find(x => x.label === v);
    if (!it) it = this.items.find(x => x.kode && x.kode === cleanKode(v));
    if (it){ this.selected = it; this.input.value = it.label; this.clearBtn.hidden = false; }
    else this.clear({ silent:true });
  }
  clear(opts = {}){
    const had = !!this.selected;
    this.selected = null; this.input.value = ''; this.clearBtn.hidden = true;
    this.close();
    if (had && !opts.silent && this.opts.onChange) this.opts.onChange(null);
  }
  open(){
    if (this.disabled || !this.panel.hidden) return;
    this.panel.hidden = false;
    this.visible = this.items.slice();
    if (this.selected){
      const i = this.visible.findIndex(it => it.value === this.selected.value);
      this.activeIndex = i >= 0 ? i : -1;
    } else {
      this.activeIndex = this.visible.length ? 0 : -1;
    }
    this._render();
    this._docHandler = e => { if (!this.host.contains(e.target)) this.close(); };
    document.addEventListener('mousedown', this._docHandler);
  }
  close(){
    if (this.panel.hidden) return;
    this.panel.hidden = true; this.activeIndex = -1;
    if (this._docHandler){
      document.removeEventListener('mousedown', this._docHandler);
      this._docHandler = null;
    }
    this.input.value = this.selected ? this.selected.label : '';
  }
  _filter(q){
    const query = String(q || '').trim().toLowerCase();
    this.visible = !query
      ? this.items.slice()
      : this.items.filter(it =>
          it.kode.toLowerCase().includes(query) ||
          it.uraian.toLowerCase().includes(query));
    this.activeIndex = this.visible.length ? 0 : -1;
    if (!this.panel.hidden) this._render();
  }
  _render(){
    if (!this.visible.length){
      this.list.innerHTML = ''; this.empty.hidden = false; return;
    }
    this.empty.hidden = true;
    this.list.innerHTML = this.visible.map((it, i) => {
      const cls = 'ss-item' +
        (i === this.activeIndex ? ' ss-active' : '') +
        (this.selected && this.selected.value === it.value ? ' ss-selected' : '');
      const kodeHtml = it.kode ? `<span class="ss-kode">${esc(it.kode)}</span>` : '';
      return `<div class="${cls}" data-i="${i}" role="option">
        ${kodeHtml}<span class="ss-uraian">${esc(it.uraian)}</span>
      </div>`;
    }).join('');
    const active = this.list.querySelector('.ss-active');
    if (active) active.scrollIntoView({ block:'nearest' });
  }
  _move(delta){
    if (!this.visible.length) return;
    this.activeIndex = (this.activeIndex + delta + this.visible.length) % this.visible.length;
    this._render();
  }
  _select(item){
    this.selected = item; this.input.value = item.label; this.clearBtn.hidden = false;
    this.close();
    if (this.opts.onChange) this.opts.onChange(item);
  }
  destroy(){ this.close(); ALL_SS.delete(this); }
}
