// Úloha balíka PLUS: zadanie a odovzdanie cez Apps Script s osobným odkazom (#t=TOKEN)
(function () {
    'use strict';
    const API = 'https://script.google.com/macros/s/AKfycbw6m1G4Rm4D_zkECRnzYIc9l6_WoJ7gH3B2lStNd_B4iWL2l-YvI_8zqhj1iefPM0lW/exec';
    const m = location.hash.match(/[#&]t=([A-Za-z0-9_\-.]+)/);
    const token = m ? m[1] : '';
    const $ = id => document.getElementById(id);

    function call(payload) {
        return fetch(API, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
        }).then(r => r.json());
    }
    function show(id) {
        ['hw-loading', 'hw-locked', 'hw-app'].forEach(x => $(x).classList.toggle('hidden', x !== id));
    }
    function locked(reason) {
        if (reason === 'expired') $('hw-locked-msg').textContent = 'Platnosť odkazu vypršala. Odpíš na e-mail s úlohou a pošleme ti nový.';
        show('hw-locked');
    }
    function attempts(done, max) {
        $('hw-attempts').textContent = done ? `Odovzdané ${done}× (najviac ${max}×). Novým odovzdaním pošleš opravenú verziu.` : '';
        if (done >= max) { $('hw-form').classList.add('hidden'); $('hw-done').classList.remove('hidden'); }
    }

    if (!token) { locked(); return; }
    const draftKey = 'ss_hw_' + token.slice(-16);
    let maxChars = 4000, maxSubmits = 3;

    call({ type: 'plus_task_get', token }).then(res => {
        if (!res || res.status !== 'ok') { locked(res && res.reason); return; }
        maxChars = res.maxChars; maxSubmits = res.maxSubmits;
        $('hw-title').textContent = `Úloha č. ${res.n}: ${res.title}`;
        $('hw-text').textContent = res.text;
        $('hw-answer').maxLength = maxChars;
        try { $('hw-answer').value = localStorage.getItem(draftKey) || ''; } catch (e) {}
        updateCount();
        attempts(res.submitted, maxSubmits);
        show('hw-app');
    }).catch(() => { $('hw-loading-msg').textContent = 'Úlohu sa nepodarilo načítať. Skontroluj internet a obnov stránku.'; });

    function updateCount() { $('hw-count').textContent = `${$('hw-answer').value.length} / ${maxChars} znakov`; }
    $('hw-answer').addEventListener('input', () => {
        updateCount();
        try { localStorage.setItem(draftKey, $('hw-answer').value); } catch (e) {}
    });

    $('hw-form').addEventListener('submit', e => {
        e.preventDefault();
        const text = $('hw-answer').value.trim();
        const err = $('hw-error');
        err.classList.add('hidden');
        if (text.length < 20) { err.textContent = 'Text je príliš krátky.'; err.classList.remove('hidden'); return; }
        const btn = $('hw-submit');
        btn.disabled = true; btn.textContent = 'Odosielam…';
        call({ type: 'plus_task_submit', token, text }).then(r => {
            if (!r || r.status !== 'ok') {
                const msg = { limit: 'Túto úlohu si už odovzdal(a) maximálny počet krát.', expired: 'Platnosť odkazu vypršala.',
                              invalid: 'Odkaz na úlohu nie je platný.', long: 'Text je príliš dlhý.', short: 'Text je príliš krátky.' };
                throw new Error(msg[r && r.reason] || 'Odoslanie sa nepodarilo, skús znova.');
            }
            try { localStorage.removeItem(draftKey); } catch (e) {}
            $('hw-form').classList.add('hidden');
            $('hw-done').classList.remove('hidden');
        }).catch(ex => {
            err.textContent = ex.message; err.classList.remove('hidden');
        }).finally(() => { btn.disabled = false; btn.textContent = 'Odovzdať úlohu'; });
    });
})();
