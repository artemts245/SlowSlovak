// ==========================================
// SKÚŠKOVÝ TEST (A1 zadarmo, A2 platený) – spoločný engine
// initExam(data, opts) – data = { id, title, level, passPct, sections: [...] }
//   opts.grade(answers) – nepovinné; async funkcia, ktorá vyhodnotí odpovede
//   na serveri (A2: správne odpovede nie sú v prehliadači). Vracia
//   { key: { points, note, correct, exp } }. Bez nej sa hodnotí lokálne.
// Všetko sa vykresľuje cez DOM (bez innerHTML z dát),
// odpovede sa priebežne ukladajú do localStorage.
// ==========================================
(function () {
    'use strict';

    let exam = null;
    let answers = {};      // kľúč "sekcia:index" -> odpoveď (index / true/false / text)
    let plays = {};        // počet prehratí audia v sekcii
    let current = 0;       // index aktuálnej sekcie
    let finished = false;
    let graded = null;     // výsledok vyhodnotenia { key: {points, note, correct, exp} }
    let opts = {};

    const storageKey = () => 'ss_exam_' + exam.id;

    function el(tag, cls, text) {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }

    function icons() { if (window.lucide) window.lucide.createIcons(); }

    function save() {
        try {
            localStorage.setItem(storageKey(), JSON.stringify({ answers, plays, current, finished, graded }));
        } catch (e) {}
    }

    function load() {
        try {
            const raw = localStorage.getItem(storageKey());
            if (!raw) return;
            const s = JSON.parse(raw);
            answers = s.answers || {};
            plays = s.plays || {};
            current = Math.min(s.current || 0, exam.sections.length - 1);
            graded = s.graded || null;
            finished = !!s.finished && !!graded;
        } catch (e) {}
    }

    // ---------- porovnávanie odpovedí ----------
    function norm(s) {
        return String(s || '').toLowerCase()
            .replace(/[.,!?;:„“"']/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }
    function stripDia(s) {
        return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    }

    // vráti { points: 0 | 0.5 | 1, note }
    function scoreItem(item, ans) {
        if (ans === undefined || ans === null || ans === '') return { points: 0, note: 'bez odpovede' };
        if (item.type === 'mc' || item.type === 'tf') {
            return { points: ans === item.correct ? 1 : 0 };
        }
        const a = norm(ans);
        const ok = item.answers.map(norm);
        if (ok.includes(a)) return { points: 1 };
        if (ok.map(stripDia).includes(stripDia(a))) return { points: 0.5, note: 'pozor na dĺžne a mäkčene' };
        return { points: 0 };
    }

    const fmt = n => String(Math.round(n * 10) / 10).replace('.', ',');

    function answerText(item, ans) {
        if (ans === undefined || ans === null || ans === '') return '—';
        if (item.type === 'mc') return item.options[ans];
        if (item.type === 'tf') return ans ? 'Pravda' : 'Nepravda';
        return ans;
    }
    function correctText(item) {
        if (item.type === 'mc') return item.options[item.correct];
        if (item.type === 'tf') return item.correct ? 'Pravda' : 'Nepravda';
        return item.answers.join(' / ');
    }

    function localGrade() {
        const out = {};
        exam.sections.forEach(sec => sec.items.forEach((item, j) => {
            const key = sec.id + ':' + j;
            const sc = scoreItem(item, answers[key]);
            out[key] = { points: sc.points, note: sc.note || null, correct: correctText(item), exp: item.exp || null };
        }));
        return out;
    }

    function finish(foot) {
        if (!opts.grade) {
            graded = localGrade(); finished = true; save(); render();
            return;
        }
        const msg = el('p', 'w-full text-right text-sm text-stone-500', 'Vyhodnocujem…');
        foot.appendChild(msg);
        foot.querySelectorAll('button').forEach(b => { b.disabled = true; });
        opts.grade(answers).then(res => {
            graded = res; finished = true; save(); render();
        }).catch(err => {
            foot.querySelectorAll('button').forEach(b => { b.disabled = false; });
            msg.className = 'w-full text-right text-sm text-terracotta font-medium';
            msg.textContent = (err && err.message) || 'Vyhodnotenie sa nepodarilo. Skontrolujte internet a skúste znova.';
        });
    }

    // ---------- navigácia sekcií ----------
    function renderNav() {
        const nav = document.getElementById('exam-nav');
        nav.textContent = '';
        exam.sections.forEach((sec, i) => {
            const total = sec.items.length;
            const done = sec.items.filter((_, j) => {
                const v = answers[sec.id + ':' + j];
                return v !== undefined && v !== '';
            }).length;
            const active = i === current && !finished;
            const b = el('button',
                'flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-sm font-semibold transition border-2 ' +
                (active ? 'border-terracotta bg-amber-50 text-indigo-950' : 'border-stone-200 bg-white text-stone-600 hover:border-terracotta'));
            b.type = 'button';
            const ic = el('i', 'w-4 h-4');
            ic.setAttribute('data-lucide', sec.icon || 'circle');
            b.appendChild(ic);
            b.appendChild(el('span', '', sec.title));
            b.appendChild(el('span', 'text-xs font-normal ' + (done === total ? 'text-emerald-600' : 'text-stone-400'), done + '/' + total));
            b.addEventListener('click', () => { finished = false; current = i; save(); render(); });
            nav.appendChild(b);
        });
    }

    // ---------- úlohy ----------
    function renderItem(sec, item, j, n) {
        const key = sec.id + ':' + j;
        const box = el('div', 'p-4 sm:p-5 rounded-2xl border border-stone-200 bg-white');
        const head = el('div', 'flex gap-3 items-start mb-3');
        head.appendChild(el('span', 'w-7 h-7 rounded-lg bg-stone-100 text-indigo-950 text-sm font-bold flex items-center justify-center shrink-0', String(n)));

        if (item.type === 'gap') {
            const p = el('p', 'text-base sm:text-lg text-indigo-950 leading-relaxed');
            const parts = item.q.split('___');
            p.appendChild(document.createTextNode(parts[0]));
            const inp = el('input', 'inline-block mx-1 my-1 px-2 py-1 w-48 max-w-full rounded-lg border-2 border-stone-300 focus:border-terracotta focus:outline-none bg-cream text-indigo-950 font-medium');
            inp.type = 'text';
            inp.autocomplete = 'off';
            inp.spellcheck = false;
            inp.setAttribute('autocapitalize', 'off');
            inp.value = answers[key] || '';
            inp.addEventListener('input', () => { answers[key] = inp.value; save(); renderNav(); icons(); });
            p.appendChild(inp);
            p.appendChild(document.createTextNode(parts[1] || ''));
            if (item.hint) p.appendChild(el('span', 'block sm:inline sm:ml-1 text-sm text-stone-500', '(' + item.hint + ')'));
            head.appendChild(p);
            box.appendChild(head);
            return box;
        }

        head.appendChild(el('p', 'text-base sm:text-lg text-indigo-950 font-medium leading-relaxed', item.q));
        box.appendChild(head);
        const opts = item.type === 'tf' ? [[true, 'Pravda'], [false, 'Nepravda']] : item.options.map((o, idx) => [idx, o]);
        const row = el('div', 'flex flex-wrap gap-2 sm:pl-10');
        opts.forEach(([val, label]) => {
            const sel = answers[key] === val;
            const b = el('button', 'px-4 py-2 rounded-xl border-2 text-sm sm:text-base font-medium transition ' +
                (sel ? 'border-terracotta bg-terracotta text-white' : 'border-stone-200 text-indigo-950 hover:border-terracotta hover:bg-amber-50/50'), label);
            b.type = 'button';
            b.dataset.val = String(val);
            b.addEventListener('click', () => {
                answers[key] = val; save();
                row.querySelectorAll('button').forEach(x => {
                    const on = x.dataset.val === String(val);
                    x.className = 'px-4 py-2 rounded-xl border-2 text-sm sm:text-base font-medium transition ' +
                        (on ? 'border-terracotta bg-terracotta text-white' : 'border-stone-200 text-indigo-950 hover:border-terracotta hover:bg-amber-50/50');
                });
                renderNav(); icons();
            });
            row.appendChild(b);
        });
        box.appendChild(row);
        return box;
    }

    function renderAudio(sec, wrap) {
        const used = plays[sec.id] || 0;
        const left = Math.max(0, (sec.maxPlays || 2) - used);
        const box = el('div', 'flex flex-wrap items-center gap-3 p-4 rounded-2xl bg-indigo-950 text-white mb-6');
        const audio = document.getElementById('exam-audio');
        const b = el('button', 'inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold transition ' +
            (left ? 'bg-terracotta hover:bg-terracottaHover' : 'bg-stone-500 cursor-not-allowed'));
        b.type = 'button';
        const ic = el('i', 'w-4 h-4'); ic.setAttribute('data-lucide', 'play');
        b.appendChild(ic);
        b.appendChild(el('span', '', left ? 'Prehrať nahrávku' : 'Nahrávku ste už počuli 2×'));
        b.disabled = !left || !audio.paused;
        const info = el('span', 'text-sm text-indigo-200', 'Zostáva prehratí: ' + left);
        b.addEventListener('click', () => {
            if (!left || !audio.paused) return;
            audio.src = sec.audio;
            audio.currentTime = 0;
            b.disabled = true;
            info.textContent = 'Načítava sa…';
            audio.onended = () => render(false);
            // prehratie sa započíta, až keď sa naozaj spustí
            audio.play().then(() => {
                plays[sec.id] = used + 1;
                save();
                info.textContent = 'Prehráva sa…';
            }).catch(() => {
                b.disabled = false;
                info.textContent = 'Nahrávku sa nepodarilo spustiť, skúste znova.';
            });
        });
        box.appendChild(b);
        box.appendChild(info);
        wrap.appendChild(box);
    }

    function renderSection() {
        const wrap = document.getElementById('exam-body');
        wrap.textContent = '';
        const sec = exam.sections[current];
        wrap.appendChild(el('h2', 'font-serif text-2xl sm:text-3xl font-bold text-indigo-950', (current + 1) + '. ' + sec.title));
        wrap.appendChild(el('p', 'mt-2 text-indigo-950', sec.instr));
        // preklad zadania sa zobrazí len pri zvolenom pomocnom jazyku (triedy lang-* v styles.css)
        const tr = el('div', 'mt-1 mb-5 text-sm text-stone-500');
        if (sec.instrRu) tr.appendChild(el('div', 'lang-ru', sec.instrRu));
        if (sec.instrUa) tr.appendChild(el('div', 'lang-ua', sec.instrUa));
        if (sec.instrEn) tr.appendChild(el('div', 'lang-en', sec.instrEn));
        wrap.appendChild(tr);

        if (sec.audio) renderAudio(sec, wrap);
        if (sec.text) {
            const t = el('div', 'p-5 sm:p-6 rounded-2xl bg-warmgray/70 border border-stone-200 mb-6 space-y-3 text-indigo-950 leading-relaxed');
            sec.text.forEach(par => {
                const p = el('p');
                par.split('<br>').forEach((line, k) => { if (k) p.appendChild(el('br')); p.appendChild(document.createTextNode(line)); });
                t.appendChild(p);
            });
            wrap.appendChild(t);
        }

        const list = el('div', 'space-y-3');
        sec.items.forEach((item, j) => list.appendChild(renderItem(sec, item, j, j + 1)));
        wrap.appendChild(list);

        const foot = el('div', 'flex flex-wrap justify-between gap-3 mt-8');
        const prev = el('button', 'px-5 py-3 rounded-xl border-2 border-stone-200 font-semibold text-indigo-950 hover:border-terracotta transition', '← Späť');
        prev.type = 'button';
        prev.style.visibility = current ? 'visible' : 'hidden';
        prev.addEventListener('click', () => { current--; save(); render(); });
        foot.appendChild(prev);
        const last = current === exam.sections.length - 1;
        const next = el('button', 'px-6 py-3 rounded-xl font-semibold text-white transition ' +
            (last ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-indigo-950 hover:bg-indigo-900'),
            last ? 'Vyhodnotiť test ✓' : 'Ďalej: ' + exam.sections[current + 1].title + ' →');
        next.type = 'button';
        next.addEventListener('click', () => {
            if (last) {
                const missing = countMissing();
                if (missing && !confirmInline(foot, missing)) return;
                finish(foot);
                return;
            }
            current++;
            save(); render();
        });
        foot.appendChild(next);
        wrap.appendChild(foot);
    }

    function countMissing() {
        let m = 0;
        exam.sections.forEach(sec => sec.items.forEach((_, j) => {
            const v = answers[sec.id + ':' + j];
            if (v === undefined || v === '') m++;
        }));
        return m;
    }

    // Upozornenie bez alert/confirm: prvé kliknutie zobrazí varovanie, druhé vyhodnotí
    let warned = false;
    function confirmInline(foot, missing) {
        if (warned) return true;
        warned = true;
        const w = el('p', 'w-full text-right text-sm text-terracotta font-medium',
            'Neodpovedali ste na ' + missing + ' úloh. Kliknite ešte raz, ak chcete test aj tak vyhodnotiť.');
        foot.appendChild(w);
        return false;
    }

    // ---------- výsledky ----------
    function renderResults() {
        const wrap = document.getElementById('exam-body');
        wrap.textContent = '';
        let got = 0, max = 0;
        const per = exam.sections.map(sec => {
            let g = 0;
            sec.items.forEach((item, j) => { const r = graded[sec.id + ':' + j]; g += r ? r.points : 0; });
            got += g; max += sec.items.length;
            return { sec, g, m: sec.items.length };
        });
        const pct = Math.round(got / max * 100);
        const passed = pct >= exam.passPct;

        const top = el('div', 'p-6 sm:p-8 rounded-3xl text-white mb-6 ' + (passed ? 'bg-emerald-600' : 'bg-indigo-950'));
        top.appendChild(el('p', 'text-sm uppercase tracking-wider opacity-80', exam.title));
        top.appendChild(el('p', 'font-serif text-5xl font-bold mt-2', pct + ' %'));
        top.appendChild(el('p', 'mt-1 opacity-90', fmt(got) + ' z ' + max + ' bodov'));
        top.appendChild(el('p', 'mt-4 text-lg font-semibold', passed
            ? 'Úroveň ' + exam.level + ' zvládate. Gratulujeme!'
            : 'Na úroveň ' + exam.level + ' treba aspoň ' + exam.passPct + ' %. Pozrite si chyby nižšie a skúste to znova.'));
        wrap.appendChild(top);

        const bars = el('div', 'grid sm:grid-cols-2 gap-3 mb-8');
        per.forEach(({ sec, g, m }) => {
            const p = Math.round(g / m * 100);
            const c = el('div', 'p-4 rounded-2xl bg-white border border-stone-200');
            const r = el('div', 'flex justify-between text-sm font-semibold text-indigo-950');
            r.appendChild(el('span', '', sec.title));
            r.appendChild(el('span', '', fmt(g) + ' / ' + m));
            c.appendChild(r);
            const bg = el('div', 'h-2 rounded-full bg-stone-100 mt-2 overflow-hidden');
            const fg = el('div', 'h-2 rounded-full ' + (p >= exam.passPct ? 'bg-emerald-500' : 'bg-terracotta'));
            fg.style.width = p + '%';
            bg.appendChild(fg); c.appendChild(bg);
            bars.appendChild(c);
        });
        wrap.appendChild(bars);

        const actions = el('div', 'flex flex-wrap gap-3 mb-8');
        const again = el('button', 'px-5 py-3 rounded-xl bg-terracotta hover:bg-terracottaHover text-white font-semibold transition', 'Začať test odznova');
        again.type = 'button';
        again.addEventListener('click', () => {
            answers = {}; plays = {}; current = 0; finished = false; warned = false; graded = null;
            save(); render();
        });
        actions.appendChild(again);
        const home = el('a', 'px-5 py-3 rounded-xl border-2 border-stone-200 font-semibold text-indigo-950 hover:border-terracotta transition', 'Späť na hlavnú stránku');
        home.href = 'index.html#kurzy';
        actions.appendChild(home);
        wrap.appendChild(actions);

        wrap.appendChild(el('h3', 'font-serif text-xl font-bold text-indigo-950 mb-3', 'Prehľad odpovedí'));
        per.forEach(({ sec }) => {
            wrap.appendChild(el('h4', 'mt-6 mb-2 font-semibold text-indigo-950', sec.title));
            sec.items.forEach((item, j) => {
                const ans = answers[sec.id + ':' + j];
                const s = graded[sec.id + ':' + j] || { points: 0 };
                const color = s.points === 1 ? 'border-emerald-200 bg-emerald-50/60' : s.points ? 'border-amber-200 bg-amber-50/60' : 'border-rose-200 bg-rose-50/60';
                const row = el('div', 'p-3 rounded-xl border mb-2 text-sm ' + color);
                const qtext = item.type === 'gap' ? item.q.replace('___', '…') + (item.hint ? ' (' + item.hint + ')' : '') : item.q;
                row.appendChild(el('p', 'font-medium text-indigo-950', (j + 1) + '. ' + qtext));
                const a = el('p', 'mt-1 text-stone-700');
                a.appendChild(document.createTextNode('Vaša odpoveď: '));
                a.appendChild(el('b', '', answerText(item, ans)));
                if (s.points < 1) {
                    a.appendChild(document.createTextNode(' · Správne: '));
                    a.appendChild(el('b', 'text-emerald-700', s.correct || ''));
                }
                if (s.note && s.points) a.appendChild(el('span', 'ml-2 text-amber-700', '(' + s.note + ', ½ bodu)'));
                row.appendChild(a);
                if (s.points < 1 && s.exp) row.appendChild(el('p', 'mt-1 text-stone-500', s.exp));
                wrap.appendChild(row);
            });
        });
    }

    function render(scroll) {
        renderNav();
        if (finished) renderResults(); else renderSection();
        icons();
        if (scroll !== false) window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    window.initExam = function (data, options) {
        exam = data;
        opts = options || {};
        load();
        document.getElementById('exam-title').textContent = exam.title;
        render();
    };
})();
