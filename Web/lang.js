// Beta pruh + pomocný preklad pre samostatné stránky (test-a1, test-a2).
// Rovnaký kľúč v localStorage ako app.js, takže voľba jazyka platí na celom webe.
(function () {
    'use strict';
    const KEY = 'slow_slovak_lang_v1';
    const LABELS = { sk: '🇸🇰 Iba SK', ua: '🇺🇦 + UA (Ukrajinčina)', ru: '🇷🇺 + RU (Ruština)', en: '🇬🇧 + EN (Angličtina)' };

    function apply(lang) {
        const l = LABELS[lang] ? lang : 'sk';
        document.body.classList.remove('lang-ua', 'lang-ru', 'lang-en');
        if (l !== 'sk') document.body.classList.add('lang-' + l);
        try { localStorage.setItem(KEY, l); } catch (e) {}
        const label = document.getElementById('lang-current-label');
        if (label) label.textContent = LABELS[l];
        document.querySelectorAll('[data-lang-check]').forEach(c => {
            c.classList.toggle('opacity-0', c.getAttribute('data-lang-check') !== l);
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        let saved = 'sk';
        try { saved = localStorage.getItem(KEY) || 'sk'; } catch (e) {}
        apply(saved);

        const menu = document.getElementById('lang-dropdown-menu');
        const trigger = document.getElementById('lang-dropdown-trigger');
        const wrapper = document.getElementById('lang-dropdown-wrapper');
        if (trigger && menu) trigger.addEventListener('click', () => menu.classList.toggle('hidden'));
        document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
            apply(b.getAttribute('data-lang'));
            if (menu) menu.classList.add('hidden');
        }));
        document.addEventListener('click', e => {
            if (menu && wrapper && !wrapper.contains(e.target)) menu.classList.add('hidden');
        });
    });
})();
