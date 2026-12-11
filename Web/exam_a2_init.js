// Platený test A2: otázky aj vyhodnotenie idú cez Apps Script s osobným odkazom (#t=TOKEN)
(function () {
    'use strict';
    const API = 'https://script.google.com/macros/s/AKfycbw6m1G4Rm4D_zkECRnzYIc9l6_WoJ7gH3B2lStNd_B4iWL2l-YvI_8zqhj1iefPM0lW/exec';
    const TOKEN_KEY = 'ss_exam_a2_token';

    // token z adresy (#t=...) si zapamätáme a z adresy ho odstránime
    let token = '';
    const m = location.hash.match(/[#&]t=([A-Za-z0-9_\-.]+)/);
    if (m) {
        token = m[1];
        try { localStorage.setItem(TOKEN_KEY, token); } catch (e) {}
        history.replaceState(null, '', location.pathname);
    } else {
        try { token = localStorage.getItem(TOKEN_KEY) || ''; } catch (e) {}
    }

    function call(payload) {
        return fetch(API, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
        }).then(r => r.json());
    }

    function show(id) {
        ['exam-loading', 'exam-locked', 'exam-app'].forEach(x => {
            document.getElementById(x).classList.toggle('hidden', x !== id);
        });
    }

    function locked(reason) {
        if (reason === 'expired') {
            document.getElementById('locked-msg').textContent =
                'Platnosť tvojho odkazu vypršala. Napíš nám cez formulár na hlavnej stránke a pošleme ti nový.';
        }
        try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
        show('exam-locked');
    }

    if (!token) { locked(); return; }

    call({ type: 'exam_get', token }).then(res => {
        if (!res || res.status !== 'ok') { locked(res && res.reason); return; }
        show('exam-app');
        initExam(res.exam, {
            grade: answers => call({ type: 'exam_submit', token, answers }).then(r => {
                if (!r || r.status !== 'ok') {
                    if (r && r.reason === 'limit') throw new Error('Dnes ste test vyhodnotili už veľakrát. Skúste to zajtra.');
                    if (r && (r.reason === 'expired' || r.reason === 'invalid')) throw new Error('Odkaz na test už neplatí.');
                    throw new Error('Vyhodnotenie sa nepodarilo, skúste znova.');
                }
                return r.items;
            })
        });
    }).catch(() => {
        document.getElementById('loading-msg').textContent = 'Test sa nepodarilo načítať. Skontrolujte internet a obnovte stránku.';
    });
})();
