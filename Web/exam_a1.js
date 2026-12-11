// ÚPLNÝ TEST A1 (bezplatný) – počúvanie, čítanie, gramatika, slovná zásoba.
// Typy úloh:
//   mc  – výber z možností (correct = index)
//   tf  – pravda / nepravda (correct = true / false)
//   gap – doplňovačka; v texte „___“ je medzera, answers = všetky správne tvary
//         (porovnáva sa bez ohľadu na veľké písmená a medzery; chyba len v diakritike = pol bodu)
const EXAM_A1 = {
    id: 'a1_full',
    title: 'Test A1 – úplný',
    level: 'A1',
    passPct: 60,
    sections: [
        {
            id: 'listening',
            title: 'Počúvanie',
            icon: 'headphones',
            instr: 'Vypočujte si rozhovor v kaviarni. Nahrávku môžete prehrať dvakrát. Potom odpovedzte na otázky.',
            instrRu: 'Прослушайте диалог в кафе (можно 2 раза) и ответьте на вопросы.',
            instrUa: 'Прослухайте діалог у кав\'ярні (можна 2 рази) і дайте відповіді на запитання.',
            instrEn: 'Listen to the dialogue in a café (you can play it twice) and answer the questions.',
            audio: 'audio/kafe-a1.mp3',
            maxPlays: 2,
            items: [
                { type: 'mc', q: 'Kde sú ľudia v rozhovore?', options: ['v obchode', 'v kaviarni', 'na stanici'], correct: 1, exp: 'Čašník sa pýta „Čo si dáte?“ a zákazníčka si objednáva kávu a koláč.' },
                { type: 'mc', q: 'Čo si zákazníčka objedná na pitie?', options: ['čaj a vodu', 'kávu a minerálku', 'kávu a džús'], correct: 1, exp: '„Prosím si jednu kávu a minerálku.“' },
                { type: 'mc', q: 'Akú kávu chce?', options: ['s mliekom a s cukrom', 'bez mlieka a bez cukru', 's mliekom a bez cukru'], correct: 2, exp: '„Áno. S mliekom a bez cukru.“' },
                { type: 'mc', q: 'Čo si dá ešte?', options: ['čokoládový koláč', 'jablkový koláč', 'zmrzlinu'], correct: 0, exp: '„Jeden čokoládový koláč.“' },
                { type: 'mc', q: 'Koľko to stojí spolu?', options: ['5,60 eura', '6,50 eura', '3,50 eura'], correct: 1, exp: '„Bude to 6,50 eur.“' },
                { type: 'mc', q: 'Koľko peňazí dá zákazníčka čašníkovi?', options: ['6,50 eura', '10 eur', '20 eur'], correct: 1, exp: '„Tu je 10 eur.“' },
                { type: 'mc', q: 'Koľko peňazí dostane späť?', options: ['3,50 eura', '4,50 eura', '3,15 eura'], correct: 0, exp: '„Výdavok 3,50 eur.“ Výdavok = peniaze, ktoré dostanete späť.' },
                { type: 'tf', q: 'Zákazníčka si objedná dva koláče.', correct: false, exp: 'Objedná si jeden čokoládový koláč.' }
            ]
        },
        {
            id: 'reading',
            title: 'Čítanie',
            icon: 'book-open',
            instr: 'Prečítajte si e-mail a odpovedzte na otázky.',
            instrRu: 'Прочитайте письмо и ответьте на вопросы.',
            instrUa: 'Прочитайте лист і дайте відповіді на запитання.',
            instrEn: 'Read the e-mail and answer the questions.',
            text: [
                'Ahoj Katka,',
                'ako sa máš? Ja sa mám dobre. Už dva mesiace bývam v Bratislave. Bývam v malom byte v Ružinove. Byt má jednu izbu, kuchyňu a kúpeľňu. Nie je veľký, ale je pekný a lacný.',
                'Pracujem v kaviarni v centre. Každý deň vstávam o šiestej, raňajkujem a o siedmej idem do práce. Do práce cestujem električkou, cesta trvá dvadsať minút. Pracujem od ôsmej do štvrtej. Popoludní mám kurz slovenčiny. Slovenčina je ťažká, ale učiteľka je veľmi milá a vysvetľuje pomaly.',
                'Večer varím, čítam alebo telefonujem s mamou. Cez víkend nepracujem. V sobotu chodím na nákup a v nedeľu sa prechádzam pri Dunaji. Tento víkend ideme s kolegyňou Martinou do Trenčína. Chceme vidieť hrad.',
                'Kedy prídeš na návštevu? Môžeš spať u mňa na gauči!',
                'Píš!<br>Olena'
            ],
            items: [
                { type: 'mc', q: 'Ako dlho býva Olena v Bratislave?', options: ['dva týždne', 'dva mesiace', 'dva roky'], correct: 1, exp: '„Už dva mesiace bývam v Bratislave.“' },
                { type: 'mc', q: 'Aký je jej byt?', options: ['veľký a drahý', 'malý, pekný a lacný', 'nový, ale drahý'], correct: 1, exp: '„Nie je veľký, ale je pekný a lacný.“' },
                { type: 'mc', q: 'Kde Olena pracuje?', options: ['v obchode', 'v kaviarni', 'v škole'], correct: 1, exp: '„Pracujem v kaviarni v centre.“' },
                { type: 'mc', q: 'Ako cestuje do práce?', options: ['autobusom', 'pešo', 'električkou'], correct: 2, exp: '„Do práce cestujem električkou.“' },
                { type: 'mc', q: 'Čo robí popoludní?', options: ['má kurz slovenčiny', 'varí', 'telefonuje s mamou'], correct: 0, exp: '„Popoludní mám kurz slovenčiny.“ Varí a telefonuje večer.' },
                { type: 'mc', q: 'Kam ide Olena tento víkend?', options: ['do Košíc', 'do Trenčína', 'k Dunaju'], correct: 1, exp: '„Tento víkend ideme s kolegyňou Martinou do Trenčína.“' },
                { type: 'tf', q: 'Olena vstáva o šiestej.', correct: true, exp: '„Každý deň vstávam o šiestej.“' },
                { type: 'tf', q: 'Olena pracuje aj v sobotu.', correct: false, exp: '„Cez víkend nepracujem.“' },
                { type: 'tf', q: 'Učiteľka hovorí veľmi rýchlo.', correct: false, exp: '„Učiteľka … vysvetľuje pomaly.“' },
                { type: 'tf', q: 'Katka môže u Oleny spať.', correct: true, exp: '„Môžeš spať u mňa na gauči!“' }
            ]
        },
        {
            id: 'grammar',
            title: 'Gramatika',
            icon: 'pencil-line',
            instr: 'Doplňte slovo v zátvorke v správnom tvare alebo vyberte správnu možnosť.',
            instrRu: 'Вставьте слово в скобках в правильной форме или выберите правильный вариант.',
            instrUa: 'Вставте слово в дужках у правильній формі або виберіть правильний варіант.',
            instrEn: 'Put the word in brackets into the correct form or choose the correct option.',
            items: [
                // Lokál (kde?)
                { type: 'gap', q: 'Katka je z Ukrajiny, ale teraz býva na ___.', hint: 'Slovensko', answers: ['Slovensku'], exp: 'Kde? na Slovensku (lokál).' },
                { type: 'gap', q: 'Býva v ___.', hint: 'Banská Bystrica', answers: ['Banskej Bystrici'], exp: 'Kde? v Banskej Bystrici – ženský rod v lokáli: -ej, -i.' },
                { type: 'gap', q: 'Študent študuje na ___.', hint: 'slovenská univerzita', answers: ['slovenskej univerzite'], exp: 'Lokál ženského rodu: slovenskej univerzite.' },
                { type: 'gap', q: 'Herec hrá v ___.', hint: 'národné divadlo', answers: ['národnom divadle'], exp: 'Lokál stredného rodu: národnom divadle.' },
                { type: 'gap', q: 'Mama varí vo ___.', hint: 'vlastná kuchyňa', answers: ['vlastnej kuchyni'], exp: 'Slová na -ňa majú v lokáli -i: v kuchyni.' },
                { type: 'gap', q: 'Učitelia pracujú na ___.', hint: 'základné školy', answers: ['základných školách'], exp: 'Lokál plurálu: -ých, -ách.' },
                { type: 'gap', q: 'Lekári liečia v ___.', hint: 'drahé nemocnice', answers: ['drahých nemocniciach'], exp: 'Lokál plurálu: drahých nemocniciach.' },
                { type: 'gap', q: 'Dnes som čítal o ___.', hint: 'slovenský prezident', answers: ['slovenskom prezidentovi'], exp: 'Mužský životný rod v lokáli: -ovi (o prezidentovi).' },
                { type: 'gap', q: 'Včera som čítal o ___.', hint: 'poľská kolegyňa', answers: ['poľskej kolegyni'], exp: 'o poľskej kolegyni.' },
                // Akuzatív plurálu (2, 3, 4)
                { type: 'gap', q: 'Cez víkend musím ísť na nákup. Potrebujeme 2 ___.', hint: 'kniha', answers: ['knihy'], exp: 'Po číslach 2, 3, 4: knihy.' },
                { type: 'gap', q: 'Potrebujeme aj 4 ___.', hint: 'šampón', answers: ['šampóny'], exp: '4 šampóny.' },
                { type: 'gap', q: 'Máme oslavu. Dáme si 3 ___.', hint: 'cesnaková polievka', answers: ['cesnakové polievky'], exp: '3 cesnakové polievky.' },
                { type: 'mc', q: 'Naša firma je veľká. Pracujú tu dvaja ___.', options: ['programátory', 'programátori', 'programátorov'], correct: 1, exp: 'Mužský životný rod v pluráli: programátori.' },
                { type: 'mc', q: 'Bol som hladný. Zjedol som dve ___.', options: ['suché žemle', 'suchá žemľa', 'suchých žemlí'], correct: 0, exp: 'dve suché žemle.' },
                // Inštrumentál (s kým?)
                { type: 'gap', q: 'Nechcem ísť von sám. Chcem ísť s ___.', hint: 'moja nová priateľka', answers: ['mojou novou priateľkou'], exp: 'S kým? Inštrumentál ženského rodu: -ou.' },
                { type: 'gap', q: 'Idem do kina so ___.', hint: 'známy športovec', answers: ['známym športovcom'], exp: 'Inštrumentál mužského rodu: známym športovcom.' },
                // Minulý čas
                { type: 'mc', q: 'Ako dieťa som ___ dobre čítať, ale teraz to už neviem.', options: ['vedol', 'vedel', 'vedal'], correct: 1, exp: 'vedieť → vedel.' },
                { type: 'mc', q: 'Predtým som ___ veľa ovocia, ale teraz jem veľa zeleniny.', options: ['jedol', 'jedel', 'jesť'], correct: 0, exp: 'jesť → jedol.' },
                { type: 'mc', q: 'Včera ___ do centra, ale dnes nejdem.', options: ['išiel som', 'som išiel', 'som išol'], correct: 1, exp: 'Pomocné „som“ stojí na druhom mieste: Včera som išiel.' },
                { type: 'mc', q: 'Predtým ___ chudobný, ale teraz som bohatý.', options: ['bol som', 'som bol', 'som byl'], correct: 1, exp: 'Predtým som bol – „som“ na druhom mieste.' },
                { type: 'mc', q: 'Predtým som ___ po slovensky, teraz rozumiem.', options: ['nerozumel', 'nerozumal', 'nerozumil'], correct: 0, exp: 'rozumieť → rozumel, zápor nerozumel.' },
                { type: 'mc', q: 'Predtým som si ___, že Miška je pekná.', options: ['myslil', 'myslel', 'myslal'], correct: 1, exp: 'myslieť → myslel.' },
                { type: 'mc', q: 'Nešiel som von, ___ som študoval.', options: ['lebo', 'ale', 'alebo'], correct: 0, exp: 'Príčina: lebo / pretože.' },
                // je / sú
                { type: 'gap', q: 'Mestá na Slovensku ___ veľmi čisté.', hint: 'byť', answers: ['sú'], exp: 'Mestá (ony) sú.' },
                { type: 'gap', q: 'V centre mesta ___ dve vysoké veže.', hint: 'byť', answers: ['sú'], exp: 'dve veže → sú.' },
                { type: 'gap', q: 'Moja škola ___ na Slovensku.', hint: 'byť', answers: ['je'], exp: 'škola (ona) je.' },
                { type: 'gap', q: 'Dnes ___ škola, lebo je sviatok.', hint: 'byť, zápor', answers: ['nie je'], exp: 'Zápor: nie je (dve slová).' },
                { type: 'gap', q: 'Slovenčina je ťažká. Ale všetky jazyky ___ ťažké.', hint: 'byť', answers: ['sú'], exp: 'jazyky (oni) sú.' }
            ]
        },
        {
            id: 'vocab',
            title: 'Slovná zásoba',
            icon: 'sofa',
            instr: 'Doplňte jedno slovo (niekde dve), ktoré chýba.',
            instrRu: 'Вставьте пропущенное слово.',
            instrUa: 'Вставте пропущене слово.',
            instrEn: 'Fill in the missing word.',
            items: [
                { type: 'gap', q: 'Izba, v ktorej nevaríme, iba jeme, je ___.', answers: ['jedáleň'], exp: 'jedáleň' },
                { type: 'gap', q: 'Izba, v ktorej oddychujeme s kamarátmi, je ___.', answers: ['obývačka', 'obývacia izba'], exp: 'obývačka / obývacia izba' },
                { type: 'gap', q: 'Vec, na ktorej varíme jedlo, sa volá ___.', answers: ['sporák', 'varič', 'platňa', 'indukcia', 'kachle'], exp: 'sporák (aj varič)' },
                { type: 'gap', q: 'Prístroj, ktorý nám uvarí vodu na čaj, je ___.', answers: ['kanvica', 'rýchlovarná kanvica', 'varná kanvica', 'rýchlovarka'], exp: 'rýchlovarná kanvica' },
                { type: 'gap', q: 'Riad nám umyje ___.', answers: ['umývačka', 'umývačka riadu', 'myčka'], exp: 'umývačka (riadu)' },
                { type: 'gap', q: 'Potraviny budú studené v ___.', answers: ['chladničke', 'mrazničke', 'mrazáku'], exp: 'v chladničke' },
                { type: 'gap', q: 'Smeti ležia v ___.', answers: ['koši', 'smetnom koši', 'odpadkovom koši', 'smetiaku'], exp: 'v koši' },
                { type: 'gap', q: 'Na ulicu sa pozeráme cez ___.', answers: ['okno'], exp: 'cez okno' },
                { type: 'gap', q: 'Oblečenie máme v izbe v ___.', answers: ['skrini', 'šatníku', 'šatnej skrini'], exp: 'v skrini' },
                { type: 'gap', q: 'Spíme v ___.', answers: ['posteli'], exp: 'v posteli' },
                { type: 'gap', q: 'Jedna hodina slovenčiny ___ 45 minút.', answers: ['trvá', 'má'], exp: 'trvá' },
                { type: 'gap', q: 'Maťo nie je ženatý, je ___.', answers: ['slobodný'], exp: 'slobodný' },
                { type: 'gap', q: 'Jeho sestra je už ___, má manžela a tri deti.', answers: ['vydatá'], exp: 'vydatá (žena) × ženatý (muž)' },
                { type: 'gap', q: 'Mobil je úplne ___, batéria má len 1 %.', answers: ['vybitý'], exp: 'vybitý' },
                { type: 'gap', q: 'Nemôžem pracovať na počítači, lebo je ___, nefunguje.', answers: ['pokazený', 'rozbitý'], exp: 'pokazený' },
                { type: 'gap', q: 'Moja posteľ je tvrdá, ale tvoja je ___.', answers: ['mäkká'], exp: 'mäkká' },
                { type: 'gap', q: 'Zabudol som si ___ a teraz neviem, koľko je hodín.', answers: ['hodinky', 'mobil', 'telefón'], exp: 'hodinky' },
                { type: 'gap', q: 'Nechoď doprava ani doľava, choď ___.', answers: ['rovno', 'priamo'], exp: 'rovno' },
                { type: 'gap', q: 'Padajú mi nohavice, potrebujem ___.', answers: ['opasok', 'remeň', 'traky'], exp: 'opasok' },
                { type: 'gap', q: 'Po byte nesmieme nosiť tenisky, musíme mať ___.', answers: ['papuče', 'domáce papuče', 'prezuvky'], exp: 'papuče' },
                { type: 'gap', q: 'Nemám tu kartu, budem platiť ___.', answers: ['v hotovosti', 'hotovosťou', 'hotovo'], exp: 'v hotovosti' },
                { type: 'gap', q: 'Necháme čašníkovi ___ päť eur.', answers: ['prepitné'], exp: 'prepitné' },
                { type: 'mc', q: 'Máme štyri ročné obdobia: jar, leto, jeseň a ___.', options: ['zima', 'zimu', 'sneh'], correct: 0, exp: 'jar, leto, jeseň, zima' },
                { type: 'gap', q: 'Ak chceš otvoriť e-mail, musíš sa najprv ___.', answers: ['prihlásiť'], exp: 'prihlásiť sa' }
            ]
        }
    ]
};
