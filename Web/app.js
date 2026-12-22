// KĽÚČE PRE LOCALSTORAGE
const STORAGE_KEY_QUIZ = 'slow_slovak_quiz_state_v2';
const STORAGE_KEY_LANG = 'slow_slovak_lang_v1';

const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw6m1G4Rm4D_zkECRnzYIc9l6_WoJ7gH3B2lStNd_B4iWL2l-YvI_8zqhj1iefPM0lW/exec';
const BETA_DISABLE_PAYMENTS = true;  // predaj dočasne vypnutý do spustenia kurzov (jan. 2027)

// STAVOVÉ PREMENNÉ
let activeQuizType = 'diagnostic'; // 'diagnostic' alebo kľúč z A1_TESTS_DATA
let activeQuestions = [];
let currentQuestionIndex = 0;
let userAnswers = [];
let quizLengthMode = 30;
let selectedCourseKey = 'prvapomoc';
let selectedPackagePrice = 29;
let selectedPackageId = 'minikurz';
let selectedPackageName = '';

// AKCIE TLAČIDIEL A FORMULÁROV
// Namiesto onclick="..." v HTML (to by vyžadovalo 'unsafe-inline' v CSP) majú prvky
//   data-click="názovFunkcie" [data-arg="hodnota"] [data-prevent] [data-self-only]
//   data-submit="názovFunkcie"   (funkcia dostane event)
// Volať sa dajú len funkcie z tohto zoznamu.
function uiActions() {
    return {
        toggleLangDropdown, setLangHelper, showView, startQuizFlow, startA1Test,
        openCourseModal, selectWaitlistTopic, goToWaitlist, toggleFaq, setQuizLengthMode,
        toggleQuestionHint, prevQuizQuestion, handleQuizAnswer, toggleMistakesReview,
        restartQuizFresh, closeCourseModal, closeBetaModal,
        handleWaitlistSubmit, handleWeb3FormsSubmit, processSimulatedPayment
    };
}

document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-click]');
    if (!el) return;
    if (el.hasAttribute('data-self-only') && e.target !== el) return; // klik na pozadie modalu
    const fn = uiActions()[el.dataset.click];
    if (!fn) return;
    if (el.hasAttribute('data-prevent')) e.preventDefault();
    const arg = el.dataset.arg;
    if (arg === undefined) fn();
    else fn(/^-?\d+$/.test(arg) ? Number(arg) : arg);
});

document.addEventListener('submit', (e) => {
    const fn = uiActions()[e.target.dataset && e.target.dataset.submit];
    if (fn) fn(e);
});

// INICIALIZÁCIA PO NAČÍTANÍ STRÁNKY
document.addEventListener('DOMContentLoaded', () => {
    if (window.lucide) lucide.createIcons();

    const savedLang = localStorage.getItem(STORAGE_KEY_LANG);
    if (savedLang) {
        setLangHelper(savedLang);
    }

    updateHeroCtaIfSavedProgress();
    initBetaModal();

    document.addEventListener('click', (e) => {
        const wrapper = document.getElementById('lang-dropdown-wrapper');
        const menu = document.getElementById('lang-dropdown-menu');
        if (wrapper && menu && !wrapper.contains(e.target)) {
            menu.classList.add('hidden');
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeCourseModal();
            closeBetaModal();
        }
    });
});

// ==========================================
// 0. BETA UVÍTACÍ MODAL
// ==========================================
function initBetaModal() {
    if (!sessionStorage.getItem('slow_slovak_beta_seen')) {
        const modal = document.getElementById('beta-modal');
        if (modal) {
            modal.classList.remove('hidden');
            if (window.lucide) lucide.createIcons();
        }
    }
}

function closeBetaModal() {
    sessionStorage.setItem('slow_slovak_beta_seen', '1');
    const modal = document.getElementById('beta-modal');
    if (modal) modal.classList.add('hidden');
}

// ==========================================
// 1. JAZYKOVÝ DROPDOWN (SK / UA / RU / EN)
// ==========================================
function toggleLangDropdown() {
    const menu = document.getElementById('lang-dropdown-menu');
    if (menu) menu.classList.toggle('hidden');
}

function setLangHelper(lang) {
    document.body.classList.remove('lang-ua', 'lang-ru', 'lang-en');

    const normalized = (lang === 'none' || !lang) ? 'sk' : lang;
    localStorage.setItem(STORAGE_KEY_LANG, normalized);

    const labels = {
        sk: '🇸🇰 Iba SK',
        ua: '🇺🇦 + UA (Ukrajinčina)',
        ru: '🇷🇺 + RU (Ruština)',
        en: '🇬🇧 + EN (Angličtina)'
    };

    if (normalized === 'ua') document.body.classList.add('lang-ua');
    if (normalized === 'ru') document.body.classList.add('lang-ru');
    if (normalized === 'en') document.body.classList.add('lang-en');

    const currentLabel = document.getElementById('lang-current-label');
    if (currentLabel) currentLabel.textContent = labels[normalized] || labels.sk;

    ['sk', 'ua', 'ru', 'en'].forEach(key => {
        const check = document.getElementById('lang-check-' + key);
        if (check) {
            if (key === normalized) check.classList.remove('opacity-0');
            else check.classList.add('opacity-0');
        }
    });

    const menu = document.getElementById('lang-dropdown-menu');
    if (menu) menu.classList.add('hidden');
}

function showView(viewName) {
    ['home', 'quiz', 'results'].forEach(v => {
        const el = document.getElementById('view-' + v);
        if (el) el.classList.add('hidden');
    });

    const target = document.getElementById('view-' + viewName);
    if (target) target.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (window.lucide) lucide.createIcons();

    if (viewName === 'home') {
        updateHeroCtaIfSavedProgress();
    }
}

// ==========================================
// 2. ČASTÉ OTÁZKY (FAQ AKORDEÓN) A WAITLIST
// ==========================================
function toggleFaq(id) {
    const content = document.getElementById('faq-content-' + id);
    const icon = document.getElementById('faq-icon-' + id);
    if (!content) return;

    const isHidden = content.classList.contains('hidden');
    if (isHidden) {
        content.classList.remove('hidden');
        if (icon) icon.style.transform = 'rotate(180deg)';
    } else {
        content.classList.add('hidden');
        if (icon) icon.style.transform = 'rotate(0deg)';
    }
}

function selectWaitlistTopic(topic) {
    const label = document.getElementById('waitlist-selected-label');
    const input = document.getElementById('waitlist-email');
    if (label) label.textContent = 'Vybraná téma: ' + topic;
    if (input) input.focus();
}

function goToWaitlist(topic) {
    showView('home');
    selectWaitlistTopic(topic);
    const input = document.getElementById('waitlist-email');
    if (input) input.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function handleWaitlistSubmit(e) {
    e.preventDefault();
    const input = document.getElementById('waitlist-email');
    const selectedLabel = document.getElementById('waitlist-selected-label');
    const success = document.getElementById('waitlist-success');
    
    const email = input.value.trim();
    const topic = selectedLabel ? selectedLabel.textContent : 'Všetky pripravované kurzy';

    if (!email) return;

    fetch(GOOGLE_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
            type: 'waitlist',
            email: email,
            topic: topic
        })
    }).catch(err => console.error("Chyba pri čakacej listine:", err));

    if (success) success.classList.remove('hidden');
    if (input) input.value = '';
}

// ==========================================
// 3. UKLADANIE PRIEBEHU KVÍZU DO LOCALSTORAGE
// ==========================================
function saveQuizProgress() {
    if (activeQuizType !== 'diagnostic') return;
    try {
        const state = {
            quizLengthMode: quizLengthMode,
            currentQuestionIndex: currentQuestionIndex,
            answersMap: userAnswers.map(a => ({
                qId: a.qObj.id,
                selectedIndex: a.selectedIndex
            }))
        };
        localStorage.setItem(STORAGE_KEY_QUIZ, JSON.stringify(state));
    } catch (e) {}
}

function clearQuizProgress() {
    try {
        localStorage.removeItem(STORAGE_KEY_QUIZ);
    } catch (e) {}
    updateHeroCtaIfSavedProgress();
}

function updateHeroCtaIfSavedProgress() {
    const ctaTextEl = document.getElementById('hero-cta-text');
    if (!ctaTextEl) return;

    try {
        const raw = localStorage.getItem(STORAGE_KEY_QUIZ);
        if (!raw) {
            ctaTextEl.textContent = 'Zisti svoju úroveň (Test zdarma)';
            return;
        }
        const saved = JSON.parse(raw);
        if (saved && Array.isArray(saved.answersMap) && saved.answersMap.length > 0 && saved.currentQuestionIndex < saved.quizLengthMode) {
            ctaTextEl.textContent = `Pokračovať v teste (Otázka ${saved.currentQuestionIndex + 1} z ${saved.quizLengthMode})`;
        } else {
            ctaTextEl.textContent = 'Zisti svoju úroveň (Test zdarma)';
        }
    } catch (e) {
        ctaTextEl.textContent = 'Zisti svoju úroveň (Test zdarma)';
    }
}

// ==========================================
// 4. DIAGNOSTICKÝ KVÍZ A A1 TESTY
// ==========================================
function buildActiveQuestionsList(mode) {
    if (mode === 10) {
        const cats = ['sasi', 'pady', 'slovesa', 'predlozky', 'slovna_zasoba'];
        const list = [];
        cats.forEach(c => {
            const catQs = ALL_QUESTIONS.filter(q => q.cat === c).slice(0, 2);
            list.push(...catQs);
        });
        return list;
    }
    return [...ALL_QUESTIONS];
}

function updateModeButtonsUI(count) {
    const btn30 = document.getElementById('mode-btn-30');
    const btn10 = document.getElementById('mode-btn-10');
    if (!btn30 || !btn10) return;

    if (count === 30) {
        btn30.className = 'px-2 py-0.5 rounded font-semibold bg-indigo-950 text-white';
        btn10.className = 'px-2 py-0.5 rounded font-semibold text-stone-600 hover:bg-stone-100';
    } else {
        btn10.className = 'px-2 py-0.5 rounded font-semibold bg-indigo-950 text-white';
        btn30.className = 'px-2 py-0.5 rounded font-semibold text-stone-600 hover:bg-stone-100';
    }
}

function setQuizLengthMode(count) {
    activeQuizType = 'diagnostic';
    quizLengthMode = count;
    clearQuizProgress();
    updateModeButtonsUI(count);

    const switcher = document.getElementById('quiz-mode-switcher');
    if (switcher) switcher.classList.remove('hidden');

    activeQuestions = buildActiveQuestionsList(quizLengthMode);
    currentQuestionIndex = 0;
    userAnswers = [];
    showView('quiz');
    renderCurrentQuestion();
}

function startQuizFlow() {
    activeQuizType = 'diagnostic';
    const switcher = document.getElementById('quiz-mode-switcher');
    if (switcher) switcher.classList.remove('hidden');

    try {
        const raw = localStorage.getItem(STORAGE_KEY_QUIZ);
        if (raw) {
            const saved = JSON.parse(raw);
            if (saved && (saved.quizLengthMode === 10 || saved.quizLengthMode === 30)) {
                quizLengthMode = saved.quizLengthMode;
                updateModeButtonsUI(quizLengthMode);
                activeQuestions = buildActiveQuestionsList(quizLengthMode);

                userAnswers = [];
                (saved.answersMap || []).forEach(item => {
                    const qObj = activeQuestions.find(q => q.id === item.qId);
                    if (qObj) {
                        userAnswers.push({
                            qObj: qObj,
                            selectedIndex: item.selectedIndex,
                            isCorrect: item.selectedIndex === qObj.correct,
                            cat: qObj.cat
                        });
                    }
                });

                currentQuestionIndex = Math.min(saved.currentQuestionIndex || 0, activeQuestions.length - 1);
                showView('quiz');
                renderCurrentQuestion();
                return;
            }
        }
    } catch (e) {}

    updateModeButtonsUI(quizLengthMode);
    activeQuestions = buildActiveQuestionsList(quizLengthMode);
    currentQuestionIndex = 0;
    userAnswers = [];
    showView('quiz');
    renderCurrentQuestion();
}

function startA1Test(testKey) {
    if (typeof A1_TESTS_DATA === 'undefined' || !A1_TESTS_DATA[testKey]) return;
    const testData = A1_TESTS_DATA[testKey];

    activeQuizType = testKey;
    activeQuestions = [...testData.questions];
    currentQuestionIndex = 0;
    userAnswers = [];

    const switcher = document.getElementById('quiz-mode-switcher');
    if (switcher) switcher.classList.add('hidden');

    showView('quiz');
    renderCurrentQuestion();
}

function restartQuizFresh() {
    if (activeQuizType !== 'diagnostic') {
        startA1Test(activeQuizType);
        return;
    }
    clearQuizProgress();
    activeQuestions = buildActiveQuestionsList(quizLengthMode);
    currentQuestionIndex = 0;
    userAnswers = [];
    showView('quiz');
    renderCurrentQuestion();
}

function startQuiz() {
    startQuizFlow();
}

function renderCurrentQuestion() {
    const qObj = activeQuestions[currentQuestionIndex];
    const total = activeQuestions.length;
    const hintEl = document.getElementById('quiz-question-hint');
    const hintBtn = document.getElementById('quiz-hint-toggle-btn');
    const hintBtnText = document.getElementById('quiz-hint-btn-text');

    if (hintEl && hintBtn && hintBtnText) {
        if (qObj.hint) {
            hintBtn.classList.remove('hidden');
            hintEl.textContent = '💡 Kontekst: ' + qObj.hint;
            hintEl.classList.add('hidden');
            hintBtnText.textContent = 'Zobraziť kontext / nápovedu';
        } else {
            hintBtn.classList.add('hidden');
            hintEl.classList.add('hidden');
        }
    }

    document.getElementById('quiz-current-num').textContent = currentQuestionIndex + 1;
    document.getElementById('quiz-total-num').textContent = total;
    document.getElementById('quiz-cat-badge').textContent = qObj.catName;
    document.getElementById('quiz-level-badge').textContent = 'Úroveň ' + qObj.level;

    const pct = ((currentQuestionIndex + 1) / total) * 100;
    document.getElementById('quiz-progress-bar').style.width = pct + '%';

    document.getElementById('quiz-question-text').textContent = qObj.q;

    const prevBtn = document.getElementById('quiz-prev-btn');
    if (prevBtn) {
        if (currentQuestionIndex > 0) prevBtn.classList.remove('hidden');
        else prevBtn.classList.add('hidden');
    }

    const existingAnswer = userAnswers[currentQuestionIndex];
    const container = document.getElementById('quiz-options-container');
    container.innerHTML = '';

    const letters = ['A', 'B', 'C', 'D'];
    qObj.options.forEach((optText, idx) => {
        const isSelected = existingAnswer && existingAnswer.selectedIndex === idx;
        const btn = document.createElement('button');
        btn.className = isSelected
            ? 'w-full text-left p-4 sm:p-5 rounded-2xl border-2 border-terracotta bg-amber-50/70 transition flex items-center gap-4 group'
            : 'w-full text-left p-4 sm:p-5 rounded-2xl border-2 border-stone-200 hover:border-terracotta hover:bg-amber-50/40 transition flex items-center gap-4 group';
        btn.onclick = () => handleQuizAnswer(idx);

        btn.innerHTML = `
            <span class="w-9 h-9 rounded-xl ${isSelected ? 'bg-terracotta text-white' : 'bg-stone-100 text-indigo-950'} group-hover:bg-terracotta group-hover:text-white font-bold text-sm flex items-center justify-center shrink-0 transition">
                ${letters[idx]}
            </span>
            <span class="font-medium text-base sm:text-lg text-indigo-950">${optText}</span>
        `;
        container.appendChild(btn);
    });

    if (window.lucide) lucide.createIcons();
}

function prevQuizQuestion() {
    if (currentQuestionIndex > 0) {
        currentQuestionIndex--;
        saveQuizProgress();
        renderCurrentQuestion();
    }
}

function handleQuizAnswer(selectedIndex) {
    const qObj = activeQuestions[currentQuestionIndex];
    const isCorrect = selectedIndex === qObj.correct;

    userAnswers[currentQuestionIndex] = {
        qObj: qObj,
        selectedIndex: selectedIndex,
        isCorrect: isCorrect,
        cat: qObj.cat || 'a1'
    };

    if (currentQuestionIndex + 1 < activeQuestions.length) {
        currentQuestionIndex++;
        saveQuizProgress();
        renderCurrentQuestion();
    } else {
        if (activeQuizType === 'diagnostic') {
            clearQuizProgress();
        }
        calculateAndShowResults();
    }
}

function toggleQuestionHint() {
    const hintEl = document.getElementById('quiz-question-hint');
    const hintBtnText = document.getElementById('quiz-hint-btn-text');
    if (!hintEl) return;

    const isHidden = hintEl.classList.contains('hidden');
    if (isHidden) {
        hintEl.classList.remove('hidden');
        if (hintBtnText) hintBtnText.textContent = 'Skryť kontext';
    } else {
        hintEl.classList.add('hidden');
        if (hintBtnText) hintBtnText.textContent = 'Zobraziť kontext / nápovedu';
    }
}

// ==========================================
// 5. VYHODNOTENIE VÝSLEDKOV A PREHĽAD CHÝB
// ==========================================
function calculateAndShowResults() {
    const totalQs = activeQuestions.length;
    const totalCorrect = userAnswers.filter(a => a && a.isCorrect).length;
    const overallPct = Math.round((totalCorrect / totalQs) * 100);

    // Skryjeme rozbalené chyby z prípadného predchádzajúceho testu
    const reviewEl = document.getElementById('mistakes-review-container');
    const reviewBtnText = document.getElementById('toggle-review-btn-text');
    if (reviewEl) reviewEl.classList.add('hidden');
    if (reviewBtnText) reviewBtnText.textContent = 'Zobraziť správne odpovede';

    const catWrapper = document.getElementById('res-categories-wrapper');
    const recBox = document.getElementById('rec-course-box');

    // Špeciálne vyhodnotenie pre cvičné A1 testy (bez kategórií a bez odporúčania kurzu)
    if (activeQuizType !== 'diagnostic') {
        if (catWrapper) catWrapper.classList.add('hidden');
        if (recBox) recBox.classList.add('hidden');

        const testMeta = (typeof A1_TESTS_DATA !== 'undefined') ? A1_TESTS_DATA[activeQuizType] : null;
        document.getElementById('res-level-title').textContent = testMeta ? testMeta.title : 'Test A1';
        document.getElementById('res-total-percent').textContent = overallPct + ' %';
        document.getElementById('res-total-points').textContent = `${totalCorrect} / ${totalQs} správne`;

        const diagEl = document.getElementById('res-summary-diagnosis');
        if (overallPct >= 80) {
            diagEl.innerHTML = `Skvelý výsledok (${overallPct} %)! Úroveň A1 v tomto variante zvládaš výborne. Môžeš vyskúšať ďalší variant alebo diagnostický test A1–B1.`;
        } else {
            diagEl.innerHTML = `Získal/a si ${overallPct} % (${totalCorrect} z ${totalQs}). Pozri si nižšie prehľad správnych odpovedí s vysvetleniami a vyskúšaj test znova!`;
        }

        renderMistakesReview();
        showView('results');
        return;
    }

    // Štandardné vyhodnotenie pre Diagnostický test (A1–B1)
    if (catWrapper) catWrapper.classList.remove('hidden');
    if (recBox) recBox.classList.remove('hidden');

    const categoryMeta = [
        { key: 'sasi', label: 'Zvratné slovesá SA / SI a slovosled' },
        { key: 'pady', label: 'Skloňovanie a pády' },
        { key: 'slovesa', label: 'Slovesá a slovesné väzby' },
        { key: 'predlozky', label: 'Predložky (na, o, od...)' },
        { key: 'slovna_zasoba', label: 'Slovná zásoba a chytáky' }
    ];

    const catStats = categoryMeta.map(cm => {
        const qsInCat = userAnswers.filter(a => a && a.cat === cm.key);
        const correctInCat = qsInCat.filter(a => a.isCorrect).length;
        const pct = qsInCat.length > 0 ? Math.round((correctInCat / qsInCat.length) * 100) : 0;
        return {
            ...cm,
            correct: correctInCat,
            total: qsInCat.length,
            pct: pct
        };
    });

    const sortedByWeakest = [...catStats].sort((a, b) => a.pct - b.pct);
    const weakestCat = sortedByWeakest[0];
    const secondWeakest = sortedByWeakest[1];

    let levelLabel = 'A2 (Mierne pokročilý)';
    if (overallPct < 45) {
        levelLabel = 'A1 / A2- (Začiatočník)';
    } else if (overallPct >= 80) {
        levelLabel = 'A2+ / B1 (Pokročilý)';
    }

    document.getElementById('res-level-title').textContent = levelLabel;
    document.getElementById('res-total-percent').textContent = overallPct + ' %';
    document.getElementById('res-total-points').textContent = `${totalCorrect} / ${totalQs} správne`;

    const diagEl = document.getElementById('res-summary-diagnosis');
    if (overallPct >= 80) {
        diagEl.innerHTML = `Skvelá práca! Tvoja slovenčina je na výbornej úrovni (${overallPct} %). Máš pevný základ a môžeš sa posunúť na <strong>Simulátor skúšky A2</strong> alebo do <strong>skupinových kurzov</strong>.`;
    } else {
        const secondPart = secondWeakest.pct < 75
            ? ` a <strong>${secondWeakest.label.toLowerCase()} (${secondWeakest.pct} %)</strong>`
            : '';
        diagEl.innerHTML = `Najväčší priestor na zlepšenie máš v téme <strong>${weakestCat.label.toLowerCase()} (${weakestCat.pct} %)</strong>${secondPart}.`;
    }

    const barsContainer = document.getElementById('res-categories-bars');
    barsContainer.innerHTML = '';

    const sortedHighToLow = [...catStats].sort((a, b) => b.pct - a.pct);

    sortedHighToLow.forEach(stat => {
        const isWeakest = stat.key === weakestCat.key;
        let barColor = 'bg-emerald-500';
        let textColor = 'text-emerald-700';

        if (stat.pct < 55) {
            barColor = 'bg-terracotta';
            textColor = 'text-terracotta';
        } else if (stat.pct < 75) {
            barColor = 'bg-amber-500';
            textColor = 'text-amber-700';
        }

        const wrapperClass = isWeakest
            ? 'p-4 rounded-2xl bg-red-50/90 border-2 border-terracotta/50'
            : 'p-3.5 rounded-2xl bg-stone-50 border border-stone-200/80';

        const badgeHtml = isWeakest
            ? `<span class="text-[11px] font-bold uppercase tracking-wider bg-terracotta text-white px-2.5 py-0.5 rounded-full ml-2">Tvoja hlavná slabina</span>`
            : '';

        const item = document.createElement('div');
        item.className = wrapperClass;
        item.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <span class="font-semibold text-sm sm:text-base text-indigo-950 flex items-center">
                    ${stat.label} ${badgeHtml}
                </span>
                <span class="font-bold text-sm sm:text-base ${textColor}">
                    ${stat.pct} % <span class="text-xs font-normal text-stone-400">(${stat.correct}/${stat.total})</span>
                </span>
            </div>
            <div class="w-full h-3 bg-white rounded-full overflow-hidden border border-stone-200/60">
                <div class="${barColor} h-full rounded-full progress-bar-fill" style="width: ${Math.max(stat.pct, 6)}%"></div>
            </div>
        `;
        barsContainer.appendChild(item);
    });

    // Odporúčanie podľa najslabšej témy: kurz, ktorý ju naozaj pokrýva,
    // alebo čakacia listina, ak kurz na túto tému ešte len pripravujeme.
    const WAITLIST_TOPICS = {
        pady: { topic: 'Skloňovanie bez bolesti', title: 'Skloňovanie bez bolesti' },
        predlozky: { topic: 'Chyby rusky a ukrajinsky hovoriacich', title: 'Chyby slovanských študentov' },
        slovna_zasoba: { topic: 'Chyby rusky a ukrajinsky hovoriacich', title: 'Chyby slovanských študentov' }
    };
    const weakLabel = `${weakestCat.label.toLowerCase()} (${weakestCat.pct} %)`;
    let recCourseId = null;
    let waitlist = null;
    let customRecHeadline = '';
    let customRecDesc = '';

    if (overallPct >= 80) {
        recCourseId = 'a2sim';
        customRecHeadline = `Skvelý výsledok (${overallPct} %)! Tvoja slovenčina je výborná → over sa na skúške A2 nanečisto`;
        customRecDesc = COURSES_DATA.a2sim.desc;
    } else if (weakestCat.key === 'sasi' && overallPct >= 45) {
        recCourseId = 'sasi';
        customRecHeadline = `Najviac chýb máš v téme ${weakLabel} → kurz „Záhada menom SA a SI“`;
        customRecDesc = 'Za 4 živé lekcie v malej skupine si urobíš poriadok v tom, kedy povedať sa, kedy si a kam ich dať vo vete. K tomu dostaneš pracovný zošit s cvičeniami a kľúčom.';
    } else if (weakestCat.key === 'sasi') {
        recCourseId = 'prvapomoc';
        customRecHeadline = `Najviac chýb máš v téme ${weakLabel}. Začni základmi → minikurz „Slovenská prvá pomoc“`;
        customRecDesc = 'Minikurz ti upevní rod, časovanie, sloveso byť, minulý čas a slovosled (kam patrí som a sa). Keď budeš mať pevné základy, pokračuj kurzom „Záhada menom SA a SI“.';
    } else if (weakestCat.key === 'slovesa') {
        recCourseId = 'prvapomoc';
        customRecHeadline = `Najviac chýb máš v téme ${weakLabel} → minikurz „Slovenská prvá pomoc“`;
        customRecDesc = 'V 12 krátkych videách a v PDF učebnici si upevníš slovesá: časovanie a výnimky, sloveso byť, minulý čas aj typické chyby ako cestovať × ísť alebo študovať × učiť sa.';
    } else {
        waitlist = WAITLIST_TOPICS[weakestCat.key];
        customRecHeadline = `Najviac chýb máš v téme ${weakLabel} → pripravujeme kurz „${waitlist.title}“`;
        customRecDesc = 'Kurz presne na túto tému práve pripravujeme. Zapíš sa na čakaciu listinu a ozveme sa ti hneď, ako ho spustíme.';
        // Ak je slabá aj téma, ktorú už učíme, spomenieme aj hotový kurz.
        const sellable = catStats.filter(c => (c.key === 'sasi' || c.key === 'slovesa') && c.pct < 75)
            .sort((a, b) => a.pct - b.pct)[0];
        if (sellable) {
            const name = sellable.key === 'sasi' ? 'Záhada menom SA a SI' : 'Slovenská prvá pomoc';
            customRecDesc += ` Medzitým ti pomôže kurz „${name}“: v téme ${sellable.label.toLowerCase()} máš ${sellable.pct} %.`;
        }
    }

    document.getElementById('rec-course-headline').textContent = customRecHeadline;
    document.getElementById('rec-course-desc').textContent = customRecDesc;
    const recBtn = document.getElementById('rec-card-btn');
    const bulletsEl = document.getElementById('rec-course-bullets');

    if (waitlist) {
        document.getElementById('rec-card-label').textContent = 'Pripravovaný kurz';
        document.getElementById('rec-card-title').textContent = waitlist.title;
        document.getElementById('rec-card-price').textContent = 'Čoskoro';
        document.getElementById('rec-card-subprice').textContent = '';
        document.getElementById('rec-card-btn-text').textContent = 'Chcem vedieť o spustení';
        recBtn.dataset.click = 'goToWaitlist';
        recBtn.dataset.arg = waitlist.topic;
        document.getElementById('rec-card-note').textContent = 'Stačí e-mail, nič neplatíš.';
        bulletsEl.innerHTML = '';
    } else {
        const recCourse = COURSES_DATA[recCourseId];
        const notes = {
            sasi: 'Po zaplatení ťa zaradíme do skupiny a pošleme ti termíny lekcií.',
            prvapomoc: 'Prístup k videám a PDF učebnici dostaneš hneď po zaplatení.',
            a2sim: 'Odkaz na test ti príde e-mailom hneď po zaplatení.'
        };
        document.getElementById('rec-card-label').textContent = 'Odporúčaný kurz';
        document.getElementById('rec-card-title').textContent = recCourse.title;
        document.getElementById('rec-card-price').textContent = recCourse.packages[0].price + ' €';
        document.getElementById('rec-card-subprice').textContent = recCourse.subprice || '';
        document.getElementById('rec-card-btn-text').textContent = recCourseId === 'sasi' ? 'Zapísať sa do kurzu' : 'Kúpiť';
        recBtn.dataset.click = 'openCourseModal';
        recBtn.dataset.arg = recCourseId;
        document.getElementById('rec-card-note').textContent = notes[recCourseId] || '';
        bulletsEl.innerHTML = recCourse.bullets.map(b => `<li>${b}</li>`).join('');
    }

    renderMistakesReview();
    showView('results');
}

function renderMistakesReview() {
    const container = document.getElementById('mistakes-review-container');
    container.innerHTML = '';

    userAnswers.forEach((ans, idx) => {
        if (!ans) return;
        const q = ans.qObj;
        const userText = ans.selectedIndex === -1 ? 'Neviem (Preskočené)' : q.options[ans.selectedIndex];
        const correctText = q.options[q.correct];

        const card = document.createElement('div');
        card.className = `p-4 rounded-2xl border text-sm ${ans.isCorrect ? 'bg-emerald-50/40 border-emerald-200' : 'bg-red-50/40 border-red-200'}`;
        card.innerHTML = `
            <div class="flex items-start justify-between gap-2 mb-1">
                <span class="font-bold text-indigo-950">${idx + 1}. ${q.q}</span>
                <span class="text-xs font-bold px-2 py-0.5 rounded shrink-0 ${ans.isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}">
                    ${ans.isCorrect ? 'Správne' : 'Chyba'}
                </span>
            </div>
            <div class="text-xs space-y-1 mt-2">
                <p>Tvoja odpoveď: <strong class="${ans.isCorrect ? 'text-emerald-700' : 'text-red-700 line-through'}">${userText}</strong></p>
                ${!ans.isCorrect ? `<p>Správna odpoveď: <strong class="text-emerald-700">${correctText}</strong></p>` : ''}
                <p class="text-stone-600 pt-1 italic">💡 Vysvetlenie: ${q.exp}</p>
            </div>
        `;
        container.appendChild(card);
    });
}

function toggleMistakesReview() {
    const el = document.getElementById('mistakes-review-container');
    const btnText = document.getElementById('toggle-review-btn-text');
    if (el.classList.contains('hidden')) {
        el.classList.remove('hidden');
        btnText.textContent = 'Skryť správne odpovede';
    } else {
        el.classList.add('hidden');
        btnText.textContent = 'Zobraziť správne odpovede';
    }
}

// ==========================================
// 6. CHECKOUT MODAL A SŤAHOVANIE MATERIÁLOV
// ==========================================
function openCourseModal(courseKey) {
    const normalizedKey = (courseKey === 'indiv' || courseKey === 'individual') ? 'prvapomoc' : courseKey;
    selectedCourseKey = COURSES_DATA[normalizedKey] ? normalizedKey : 'prvapomoc';
    const course = COURSES_DATA[selectedCourseKey];

    if (BETA_DISABLE_PAYMENTS) {
        showView('home');
        selectWaitlistTopic(course.title);
        const waitlistInput = document.getElementById('waitlist-email');
        if (waitlistInput) {
            waitlistInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
            waitlistInput.focus();
        }
        return;
    }

    document.getElementById('modal-course-badge').textContent = course.badge;
    document.getElementById('modal-course-title').textContent = course.title;
    document.getElementById('modal-course-desc').textContent = course.desc;

    document.getElementById('modal-step-checkout').classList.remove('hidden');
    document.getElementById('modal-step-success').classList.add('hidden');

    const pkgList = document.getElementById('modal-packages-list');
    pkgList.innerHTML = '';

    course.packages.forEach((pkg, idx) => {
        if (idx === 0) {
            selectedPackagePrice = pkg.price;
            selectedPackageId = pkg.id || 'basic';
            selectedPackageName = pkg.name || '';
        }
        const card = document.createElement('div');
        card.className = `p-4 rounded-2xl border-2 cursor-pointer transition ${idx === 0 ? 'border-terracotta bg-amber-50/40' : 'border-stone-200 hover:border-stone-300'}`;
        card.onclick = () => selectModalPackage(pkg.price, card, pkg.id || (idx === 1 ? 'plus' : 'basic'), pkg.name || '');
        card.innerHTML = `
            <div class="flex items-center justify-between mb-1">
                <span class="font-bold text-sm text-indigo-950">${pkg.name}</span>
                <span class="font-serif font-bold text-lg text-terracotta">${pkg.price} €</span>
            </div>
            <p class="text-xs text-stone-500">${pkg.desc}</p>
        `;
        pkgList.appendChild(card);
    });

    document.getElementById('checkout-final-price').textContent = selectedPackagePrice + ' €';
    document.getElementById('checkout-modal').classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
}

function openCheckout(courseKey) {
    openCourseModal(courseKey);
}

function selectModalPackage(price, clickedEl, pkgId, pkgName) {
    selectedPackagePrice = price;
    if (pkgId) selectedPackageId = pkgId;
    if (pkgName) selectedPackageName = pkgName;
    document.getElementById('checkout-final-price').textContent = price + ' €';
    const children = document.getElementById('modal-packages-list').children;
    for (let c of children) {
        c.className = 'p-4 rounded-2xl border-2 cursor-pointer transition border-stone-200 hover:border-stone-300';
    }
    clickedEl.className = 'p-4 rounded-2xl border-2 cursor-pointer transition border-terracotta bg-amber-50/40';
}

function closeCourseModal() {
    const modal = document.getElementById('checkout-modal');
    if (modal) modal.classList.add('hidden');
}

function closeCheckout() {
    closeCourseModal();
}

// ==========================================
// 7. SPRACOVANIE PLATBY A PRESMEROVANIE NA STRIPE
// ==========================================
function processSimulatedPayment(event) {
    event.preventDefault();

    const name = document.getElementById('checkout-name').value.trim();
    const email = document.getElementById('checkout-email').value.trim();
    const courseTitle = document.getElementById('modal-course-title').innerText.trim();
    const price = document.getElementById('checkout-final-price').innerText.trim();

    if (!email) {
        alert('Prosím, zadaj svoju e-mailovú adresu.');
        return;
    }

    const orderPayload = {
        orderId: 'ORD-' + Date.now(),
        name: name || 'študent',
        email: email,
        course: courseTitle,
        courseKey: selectedCourseKey,
        packageId: selectedPackageId,
        packageName: selectedPackageName,
        price: price,
        consentAt: new Date().toISOString() // súhlas s VOP a so začatím plnenia (povinné checkboxy)
    };

    localStorage.setItem('slowslovak_pending_order', JSON.stringify(orderPayload));

    // Jeden Stripe Payment Link na každý balík (kľúč "kurz:balík").
    // Cena sa platí podľa odkazu, takže musí sedieť s cenou balíka v COURSES_DATA.
    const stripeLinks = {
        "prvapomoc:minikurz": "https://buy.stripe.com/8x214n6yI1NqfahgYf3F605",
        "sasi:basic":         "https://buy.stripe.com/28EdR96yIeAc7HP5fx3F600",
        "sasi:plus":          "https://buy.stripe.com/4gM4gzbT24ZC9PXdM33F602",
        "b1:standard":        "https://buy.stripe.com/8x228r5uEcs47HPbDV3F603",
        "a2sim:a2sim":        "https://buy.stripe.com/dRm3cv2iseAc7HP37p3F604"
    };

    const targetStripeUrl = stripeLinks[`${selectedCourseKey}:${selectedPackageId}`];

    if (targetStripeUrl && !targetStripeUrl.includes("TVOJ_LINK")) {
        window.location.href = `${targetStripeUrl}?prefilled_email=${encodeURIComponent(email)}&client_reference_id=${encodeURIComponent(orderPayload.orderId)}`;
    } else {
        console.error(`Chýba platný Stripe odkaz pre "${selectedCourseKey}:${selectedPackageId}" (${courseTitle}). Objednávka sa NEDOKONČUJE bez platby.`);
        alert('Platbu pre tento kurz momentálne nie je možné spracovať. Skús to prosím neskôr alebo nás kontaktuj.');
    }
}

// ==========================================
// 8. KONTROLA NÁVRATU ZO STRIPE
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('payment') === 'success') {
        const sessionId = urlParams.get('session_id');
        window.history.replaceState({}, document.title, window.location.pathname);

        if (!sessionId) {
            console.warn('Chýba session_id – platba sa nedá overiť, objednávka sa nedokončí.');
            alert('Nepodarilo sa overiť platbu. Ak si naozaj zaplatil/a a vidíš túto správu, napíš nám prosím e-mail s potvrdením platby.');
            return;
        }

        verifyStripeSessionAndCompleteOrder(sessionId);
    }
});

function verifyStripeSessionAndCompleteOrder(sessionId) {
    const savedOrder = JSON.parse(localStorage.getItem('slowslovak_pending_order') || '{}');

    // Backend si platbu overí priamo v Stripe a e-mail s materiálmi pošle sám.
    // Meno, e-mail ani kurz sa neposielajú – berú sa zo Stripe session.
    fetch(GOOGLE_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
            type: 'fulfill',
            sessionId: sessionId,
            orderId: savedOrder.orderId || ''
        })
    })
        .then(res => res.json())
        .then(result => {
            if (result && (result.status === 'ok' || result.status === 'duplicate')) {
                showOrderSuccess(result.name || savedOrder.name, result.email || savedOrder.email,
                                 result.course || savedOrder.course);
                localStorage.removeItem('slowslovak_pending_order');
            } else {
                console.warn('Backend platbu neoveril:', result);
                alert('Platbu sa nepodarilo potvrdiť. Ak si zaplatil/a, napíš nám prosím e-mail.');
            }
        })
        .catch(err => {
            console.error('Chyba pri overovaní platby:', err);
            alert('Nastala chyba pri overovaní platby. Skús to prosím znova alebo nás kontaktuj.');
        });
}

// ==========================================
// 9. ZOBRAZENIE POTVRDENIA NA WEBE
// (e-maily študentovi aj majiteľovi posiela backend po overení platby)
// ==========================================
function showOrderSuccess(studentName, studentEmail, courseTitle) {
    const modal = document.getElementById('checkout-modal');
    const stepCheckout = document.getElementById('modal-step-checkout');
    const stepSuccess = document.getElementById('modal-step-success');

    if (modal && stepCheckout && stepSuccess) {
        modal.classList.remove('hidden');
        stepCheckout.classList.add('hidden');
        stepSuccess.classList.remove('hidden');

        // Po návrate zo Stripe sa okno otvára nanovo – bez tohto by ostal predvolený názov kurzu z HTML.
        const badgeEl = document.getElementById('modal-course-badge');
        const titleEl = document.getElementById('modal-course-title');
        if (badgeEl) badgeEl.textContent = 'Zápis do kurzu';
        if (titleEl) titleEl.textContent = courseTitle || 'Tvoj kurz Slow Slovak';

        const nameEl = document.getElementById('success-student-name');
        const emailEl = document.getElementById('success-student-email');
        if (nameEl) nameEl.innerText = studentName || 'študent';
        if (emailEl) emailEl.innerText = studentEmail || '';
    }
}

function downloadSampleMaterial() {
    const courseTitle = COURSES_DATA[selectedCourseKey].title;
    const content = `SLOW SLOVAK - ŠTUDIJNÝ MATERIÁL\nKurz: ${courseTitle}\n========================================\n\nĎakujeme za prihlásenie!`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Slow-Slovak-Materialy-${selectedCourseKey}.txt`;
    a.click();
    URL.revokeObjectURL(url);
}

function downloadMaterial() {
    downloadSampleMaterial();
}

function handleWeb3FormsSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);
    const object = Object.fromEntries(formData);
    const json = JSON.stringify(object);

    const successMsg = document.getElementById('contact-success-msg');

    fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        },
        body: json
    })
    .then(async (response) => {
        let jsonRes = await response.json();
        if (response.status === 200) {
            form.classList.add('hidden');
            if (successMsg) successMsg.classList.remove('hidden');
        } else {
            alert(jsonRes.message || 'Pri odosielaní nastala chyba.');
        }
    })
    .catch(error => {
        alert('Chyba pripojenia. Skús to prosím znova.');
        console.error(error);
    });
}