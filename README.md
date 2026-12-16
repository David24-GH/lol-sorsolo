# LoL Champion Sorsoló

Szerencsekerék a League of Legendshez: válaszd ki a lane-ed, pörgesd ki a championod, majd egy második keréken egy hozzá illő **fun buildet** – teljes rúnaoldallal, idézői varázslatokkal és tárgyakkal vásárlási sorrendben.

**Élő oldal: https://lol-sorsolo.vercel.app/**

Tisztán statikus weboldal (HTML + CSS + JavaScript): nincs build lépés, nincs telepítendő függőség, bármilyen statikus tárhelyen fut.

## Funkciók

### Champion kerék
- **Lane-választás** (Top, Jungle, Mid, ADC, Support) a pörgetés előtt; az oldal megjegyzi.
- Az adott lane-en **játszhatatlan championok kimaradnak** a kerékről (pl. Yuumi jungle-ben); a „kizárva” feliratra víve az egeret felugrik a listájuk.
- **Szűrés szerepkörre** a játék ikonjaival (Harcos, Tank, Mágus, Orgyilkos, Lövész, Támogató); több is kijelölhető.
- Mindig friss champion lista: a Riot hivatalos adataiból töltődik be, az új championok maguktól megjelennek.
- Sorsoláskor megszólal a champion **angol nyelvű választási hangja**, mint a játékban (kikapcsolható).
- **Kerékhang** pörgés közben (mindkét keréken), a League kliens eredeti champion-választó hangjaival: induláskor az ARAM újrasorsolás hangja, minden szeletnél a champion-rács kattanása (lassulva egyre ritkábban), megálláskor a lock-in gomb hangja. A hangerő-csúszka és a némítás erre is vonatkozik.
- Látványos eredmény: teljes képernyős bemutató, fénysugarak, csillogás, részecske-effekt.
- **Keret-kihívások**: a keretek alapból zárva vannak, mindegyik egy kihívás teljesítésével oldódik fel (pl. Piltover: 10 győzelem piltoveri championnal, Hódítók: 10 győzelem, Örökkévaló: az összes többi keret). A kihívásokba csak a győzelmek számítanak, kivéve a kezdő Hextech kihívást (5 lejátszott meccs). A kisorsolt build kártyáján a **Győzelem / Vereség** gombbal jelölhető a lejátszott meccs (becsületalapon, mert a Riot meccsadatai statikus oldalról nem érhetők el); a választóban látszik a haladás. Feloldáskor teljes képernyős animáció jön: a lakat megremeg, kinyílik és lehull, a keret szürkéből színessé válik a saját témaszínében, fénysugarakkal, részecskékkel és a lock-in hanggal; a „Használom” gomb rögtön be is állítja.
- **Győzelem/vereség számláló** bal fent, a „Keret” gomb alatt: győzelmi arány gyűrűvel (zöld = győzelem, piros = vereség), mellette a győzelmek és vereségek száma (pl. „10Gy 2V”), a rögzített meccsekből.
- **Kihívás kerék**: amíg egy régiós keret (Piltover, Zaun, Árny-szigetek, Shurima, Lunari, Freljord, Ionia, Bilgewater, Noxus, Az Üresség) zárva van, a választóban rákattintva a champion kerékre csak az adott régió championjai kerülnek (a lane-t ugyanúgy választani kell, a lane-tiltások és szerepkör-szűrők érvényesek). A kerék fölötti sáv mutatja a haladást; a keret feloldásakor a kihívás kerék magától kikapcsol. A championok régiója a Riot Universe adataiból (`REGION_CHAMPS`), a kihívások: `CHALLENGES` (`script.js`). Ha ezek közül valamelyik keret van beállítva, a bal felső „Keret” gombon a régió játékbeli címere látszik (a kliens régiós idézői ikonja, CommunityDragon: `REGION_LOGOS`; a Bilgewaternél a játék címeréből a téma színeire festett saját kép, `bilgewater-logo.png`). A régió nélküli 11 keretnek ugyanilyen stílusban generált saját logója van (`<téma>-logo.png`, `FRAME_LOGOS`), így mind a 21 keret gombján a saját logója látszik.
- **Keret a kerék körül**: bal felül választható a játék 21 szintkerete közül (Piltover, Zaun, Hextech … Örökkévaló), vagy keret nélkül. Mindkét kerékre érvényes, az oldal megjegyzi. A keretek a CommunityDragonról töltődnek, és mindig teljes egészében látszanak (a kerék mérete igazodik hozzájuk).
- **Kerettéma**: a keret színvilága az egész oldalra átterjed (háttér, dobozok, gombok, szövegek, kerékszeletek, részecskék) – pl. a Noxus kerettel vörös–acélszürke, a Freljorddal jégkék lesz az oldal. A palettákat a keretképek fő színeiből kevertük ki (`themes.js`); keret nélkül és a Hextech keretnél az eredeti színek maradnak.
- **Zaun téma**: a Zaun keretnél az oldal saját dizájnt is kap – zauni városkép mérgező zöld füsttel a háttérben (`zaun-bg.jpg`, képgenerátorral készült), izzó zöld üvegcsöves réz-vas címtábla, szakaszcímkék és panelkeret (build kártya, előzmények), szelepes sárgaréz csőkeret a champion banner körül zöld kémcsővel (a splash kép átlátszik rajta), nyolcszögű sárgaréz lane-csempék zölden izzó fiolával (a kiválasztottnál a keret belseje izzik) (`zaun-ui-*.png`, GPT image-dzsel készült, CSS `border-image`-ként nyúlnak a tartalomhoz), szegecselt szerepkör-gombok, fogaskerekes „Keret” gomb (`style.css`, „Zaun téma”).
- **Piltover téma**: a Piltover keretnél a Haladás Városa éjjel a háttérben (`piltover-bg.jpg`, képgenerátorral készült), a kerék keretéhez illő, szálcsiszolt ónszürke acélkeretek tompa pezsgőszínű rézzel és halványkék kristályokkal (a korábbi élénksárga arany helyett; a téma `--gold` színe is acélos pezsgőszín lett): acél címtábla a négy sarkán rézfogaskerékkel, fent-lent kristállyal, vékony acélrúd címkék a két végükön hatszögletű rézanyával, letört sarkú acél lane gombok kis kristállyal (a kiválasztottnak csak a belseje izzik kéken), karcsú, lépcsős sarkú art deco panelkeret rézlegyezővel és kristállyal (build kártya, előzmények), vékony acél banner keret rézfogaskerekes sarkokkal és fent-lent szegecselt acéllappal a champion körül (a splash kép átlátszik rajta). A képkeretek GPT image-dzsel készültek (`piltover-ui-*.png`, CSS `border-image`); a középső díszek külön rétegen ülnek, így a keret nyúlásakor sem torzulnak (`style.css`, „Piltover téma”).
- **Hextech, Tűz és Fényív téma**: ezek is saját, képgenerátorral készült hátteret és stílust kapnak – Hextech: bronz gépezet, hatszögek, kék energiacsíkok (`hextech-bg.jpg`), kristálycsokros címtábla rúnagyűrűvel, hegyes végű áramköri címkék, hatszögletű lane gombok (a kiválasztottnak csak a belseje izzik), áramköri panelkeret és kristályos banner keret (`hextech-ui-*.png`, a kiválasztott javaslatok alapján GPT image-dzsel külön megrajzolva; mobilon a címtábla arányos marad, az alcím alá kerül); Tűz: kovácsolt vas, lángnyelvek, parázsló izzás (`tuz-bg.jpg`), lángnyelves bronz címtábla tűzrúnás medalionnal, parázsköves obszidián címkék, tüskés lávavas lane gombok (a kiválasztott belseje narancsosan izzik), lángindás sarkú panelkeret és főnixes banner keret (`tuz-ui-*.png`, ugyanígy GPT image-dzsel külön megrajzolva; mobilon a címtábla arányos marad); Fényív: fehér arany égi katedrális (`fenyiv-bg.jpg`), angyalszárnyas címtábla fénygyűrűs csillaggal, fénygyűrűs végű arany címkék, csillagos-kristályos lane gombok (a kiválasztott belseje türkizen izzik), gótikus tornyos panelkeret türkiz fényvonallal, angyalszárnyas banner keret és a kerekek fölött háromszög helyett karcsú arany toronymutató türkiz csillagkővel (`fenyiv-ui-*.png`, ugyanígy GPT image-dzsel külön megrajzolva; mobilon a címtábla arányos marad).
- **A többi 16 keret** (Átitatott … Örökkévaló) szintén saját, képgenerátorral készült hátteret (`bg-6.jpg` … `bg-21.jpg`) és saját ikont kap (pl. hold, hópehely, horgony, korona). A díszítésük motívumcsaládokból áll – tüskék, kristályok, levelek, hullámok, sugarak, rúnák –, ezek adják a címtábla szárnyait, a címkék, gombok és panelek formáját (`themes.js`: `DECOR`, `style.css`: „Díszített témák – 6–21”). A kerekek fölötti háromszög helyett saját, GPT image-dzsel rajzolt mutató áll a Piltover (hatszögletű rézanya hosszú, elvékonyodó acéltüskén), a Zaun (fecskendőszerű kemtech injektor zöld folyadékkal), a Hextech (karcsú arany penge kék rúnagyűrűvel és kristálybetéttel), a Tűz (lángoló főnix, a farktolla a hegy), a Fényív és az Átitatott témában (`*-ui-pointer.png`). Az Átitatott (6) ezen felül saját képkereteket kapott (`atitatott-ui-*.png`, GPT image-dzsel külön megrajzolva, mint a Fényív): bíbor homokórás címtábla gömblombikkal és ívelt üvegcsövekkel, bíbor üvegcsöves bronz címkék, fiolás sarkú réz lane gombok (a kiválasztott belseje bíborban izzik), íves bronz panelkeret bíbor üvegbetétekkel, csőkönyökös banner keret szárnyas homokórával és oldalsó fiolákkal, a kerekek fölött pedig nyílhegy alakú bíbor fiola a háromszög helyett; mobilon a címtábla arányos marad. Az Árnyszigetek (7) is saját képkereteket kapott (`arnyszigetek-ui-*.png`): gótikus ónezüst címtábla csuklyás csúcsívben lógó szellemlámpással és kékeszöld lidércfüsttel (a csúcsíves széle miatt egyben, a kép arányában méreteződik), faágas végű tüskés vasrúd címkék, csúcsíves lane gombok kékeszöld kristállyal (a kiválasztott belseje kékeszöldben izzik), tornyos sarkú panelkeret csúcsívben szellemlámpással, láncos oszlopú banner keret denevérszárnyas címerrel és szellemlánggal (a láncok függőlegesen ismétlődnek), a kerekek fölött pedig csuklyás lidérc a háromszög helyett. A Shurima (8) is saját képkereteket kapott (`shurima-ui-*.png`): homokkő címtábla smaragdtollú sólyomszárnyakkal és smaragdcsúcsokkal (függőlegesen nem nyúlik, mobilon a cím két sorba kerül), napkorong-medalionos homokkő címkék (mobilon a zárójeles megjegyzés a tábla alá kerül), homokkő lane gombok smaragddal (a kiválasztott belseje smaragdzölden izzik), obeliszkes sarkú panelkeret sugaras félnappal és hieroglifás oldaloszlopokkal, banner keret két hieroglifás aranyobeliszkkel és szárnyas smaragddíszekkel (a hieroglifák a panelen és a banneren is függőlegesen ismétlődnek, így nem nyúlnak meg), a kerekek fölött pedig szárnyas napkorong smaragd szárral a háromszög helyett. A Lunari (9) is saját képkereteket kapott (`lunari-ui-*.png`): holdezüst címtábla levendula betétekkel, a két végén nagy félholddal, fent-lent holdkővel (íves széle miatt egyben, a kép arányában méreteződik), félholdas-holdköves ezüst rúd címkék, csavart indás ezüst lane gombok hold-medállal és halványkék peremfénnyel (a kiválasztott belseje halványkéken izzik), levendula zománcos panelkeret félhold sarkokkal, fent holdfázis-sorral és rombusz holdkövekkel, banner keret két karcsú templomoszloppal, a tetejükön holdkővel, a kerekek fölött pedig karcsú ezüst tőr félhold-kereszttel a háromszög helyett. A Hódítók (10) is saját képkereteket kapott (`hoditok-ui-*.png`): bronz címtábla két tekergő, jádepikkelyes sárkánnyal és jádekoronggal (egyben, a kép arányában méreteződik), pagodaeresz-végű bronz címkék jádecserepekkel, felhőspirálos sarkú lane gombok jádecsíkkal (a kiválasztott belseje jádezölden izzik), meandermintás panelkeret jádés sarokkockákkal és fent jádekoronggal (a minta egész szakaszokban ismétlődik, nem nyúlik), banner keret két pagodasapkás oszloppal, jádemedállal és sárkány-domborművel (a sárkány teste ismétlődik, így az oszlop nem torzul), a kerekek fölött pedig jádekorongos hosszú penge a háromszög helyett. A Freljord (11) is saját képkereteket kapott (`freljord-ui-*.png`): ezüstacél címtábla a két végén izzó jégkristály-csokorral, fent-lent kristállyal (egyben, a kép arányában méreteződik), hópelyhes ezüstrúd címkék jégkristály-szárnyakkal, gleccserjég lane gombok jégcsapokkal (a kiválasztott belseje jégkéken izzik), ezüstacél panelkeret kristálycsokros sarkokkal, fent-lent kristállyal és az oldalakon végigfutó izzó rúnákkal (a rúnasor ismétlődik, nem nyúlik), gleccserjég banner keret hópelyhes kristálycsokorral, alul jégcsapsorral (a felső szilánkos rúd és a jégcsapsor ismétlődik, így nem nyúlik), a kerekek fölött pedig hópelyhes ezüst lándzsahegy jégszilánk heggyel a háromszög helyett. A Csatagép (12) is saját képkereteket kapott (`csatagep-ui-*.png`): lilás-szürke páncél címtábla a két végén négycsövű rakétakilövővel, fent izzó energiamaggal (egyben, a kép arányában méreteződik), páncélrúd címkék hátracsapott, izzó élű uszonyokkal és V-jellel, levágott sarkú páncél lane gombok izzó szellőzőkkel (a kiválasztott belseje magmavörösen izzik), szegecselt panelkeret csavaros sarokkockákkal, fent szellőzőlemezzel, lent izzó lemezzel és az oldalakon izzó hidraulikus dugattyúkkal (a dugattyús szakasz ismétlődik, így hosszú kártyán sem nyúlik), banner keret páncéltüskés sarkokkal és izzó V-jellel, a kerekek fölött pedig izzó csavarmenetes fúrófej a háromszög helyett. Az Ionia (13) is saját képkereteket kapott (`ionia-ui-*.png`): halvány ezüst címtábla türkiz gömbbel, a két végén körbefonódó cseresznyeággal és lila selyemmel (egyben, a kép arányában méreteződik), ezüstrúd címkék ívelt levélpengékkel és türkiz gömbökkel, ívelt ezüst lane gombok türkiz gömbökkel és lila selyemmel (a kiválasztott belseje türkizen izzik), vékony ezüst panelkeret türkiz belső vonallal, a bal felső és a jobb alsó sarokban cseresznyeággal, banner keret kék csempés templomtető-ívvel, türkiz lótusszal és a sarkokban lelógó lila selyemmel (magasabb bannernél a selyem hosszabbodik), a kerekek fölött pedig lila-ezüst lótuszvirág hosszú ezüst tüskeheggyel a háromszög helyett. A Bilgewater (14) is saját képkereteket kapott (`bilgewater-ui-*.png`): sárgaréz címtábla, amelynek két végét izzó zöld csápok fonják körbe, fent iránytűrózsával (egyben, a kép arányában méreteződik), sárgaréz címkék kötéltekerccsel és lelógó, rojtos kötélvégekkel, szegecselt sárgaréz lane gombok (a kiválasztott belseje tengerzölden izzik), sárgaréz panelkeret a sarkokban zöld csápokkal, fent-lent zöld kristállyal, hajódeszka banner keret horgonyos orommal, vaskapcsokkal és oldalt egy-egy kötéllel rögzített ágyúval (magasabb bannernél a kötél alatti deszkás oszlop hosszabbodik), a kerekek fölött pedig csáppal körbefont sárgaréz tüske a háromszög helyett. A Rúna (15) keret is saját képkereteket kapott (`runa-ui-*.png`): faragott kőtábla izzó rúnakörrel és két rúnás kőoszloppal (egyben, a kép arányában méreteződik; a címtábla oszlopain, a címkék végkövein és a lane gombokon ugyanaz a 20 saját rajzolású rúnajel fut, mint a panel tábláin, véletlen sorrendben), vékony, cián szegélyű címkék, a két végükön rúnás kőtömbbel és lebegő kőszilánkokkal, kő lane gombok rúnakörökkel és oldalt rúnákkal (a kiválasztott belseje ciánkéken izzik), repedezett kő panelkeret izzó cián repedésekkel, fent-lent kőcsúccsal, oldalt a panel teljes hosszában futó rúnás kőtáblával (rajta 20 különböző, véletlen sorrendű rúnajel, a két oldalon eltérő sorrendben), ezüstrudas banner keret oldalt rúnás kőmonolitokkal és lebegő szilánkokkal, fent kék kristállyal (magasabb bannernél a monolit rúnaoszlopa hosszabbodik), a kerekek fölött pedig izzó rúnakör hosszú ezüst tüskével a háromszög helyett. A Noxus (16) keret is saját képkereteket kapott (`noxus-ui-*.png`): várfal lőrésekkel, két saroktoronnyal és három vörös hadizászlóval (egyben, a kép arányában méreteződik), szegecselt vascímkék tüskés foglalatú vörös kristállyal a két végükön, karmos, tüskés vas lane gombok (a kiválasztott belseje vörösen izzik), vas panelkeret tüskés sarokoszlopokkal, rövid vörös szalagokkal és fent-lent vörös kristállyal, oldalt ismétlődő lánccal (hosszú panelen több láncszem jelenik meg, nem nyúlik), vasrudas banner keret oldalt tüskés oszlopokkal és lógó hadizászlókkal, fent-lent tüskés címerrel, a kerekek fölött pedig kétpengéjű vasmutató izzó vörös maggal. A zászlókon a hivatalos noxusi címer formája látható (a CommunityDragon „Noxus Icon” profilikonjából, id 3368, sötét, beleszőtt jelként). Az Égi (17) keret is saját képkereteket kapott (`egi-ui-*.png`): ovális rózsaarany címtábla keresztező pályagyűrűkkel, a két végén és fent csillaggal, lent rombusz kristállyal (egyben, a kép arányában méreteződik; a gyűrűk közti rések átlátszók), vékony rózsaarany címkék, a két végükön csillagképpé ágazó rombusszal és középen kis csillaggal, rózsaarany lane gombok lila kristályszegéllyel és csillagokkal (a kiválasztott belseje ciánkéken izzik), rózsaarany panelkeret cián belső vonallal, csillagos sarkokkal, fent-lent csillaggal gyűrűben, oldalt csillagképes kék sávval és pályagyűrűs gömbbel (a sáv a gömbbel együtt ismétlődik, hosszú panelen több gömb jelenik meg, nem nyúlik), banner keret csillagos felső-alsó sávval (ismétlődő szakaszból, nem csíkosodik), fent holdsarlóval, lent csillaggal, oldalt kristályoszlop körül csavarodó, befelé csúcsosodó szalagokkal (magasabb bannernél, mobilon a szalag cikcakkban több csúccsal fut le), a kerekek fölött pedig karcsú csillagtőr cián csillaggal a markolatán. A Kerekerdő (18) keret is saját képkereteket kapott (`kerekerdo-ui-*.png`): ovális rózsaszínes fém címtábla indákkal, fent cián kristályszemmel, lent kis cián kővel, a két végén csavart ágakkal, lila levelekkel és egy-egy világító gombával (egyben, a kép arányában méreteződik), vékony rózsaszínes címkék, a két végükön spirálba csavarodó indával cián spórafénnyel (az inda csak a sín szélén fut, a feliratba nem lóg bele), rózsaszínes fém lane gombok cián belső vonallal, a sarkokon levélpengékkel és cián kristállyal (a kiválasztott belseje ciánkéken izzik), fonott indakeret panel lila levelekkel, gombákkal és lelógó mohával a sarkokban, fent cián szemmel (az oldalak és a felső-alsó sáv fonott szakasza ismétlődik, hosszú panelen sem nyúlik), vékony, kunkorodó sarkú indás banner keret, fent középen nagy világító gombával, lent cián fénygömbbel, az alsó sarkokban kis gombákkal (minden oldala ismétlődő szakaszból áll, így magasabb bannernél sem nyúlik), a kerekek fölött pedig rózsaszínes levélpenge cián kővel a háromszög helyett. Az Üresség (19) keret is saját képkereteket kapott (`uresseg-ui-*.png`): sötét ibolya kitinpáncél címtábla, a két végén nagy, ívelt karmokkal, fent középen izzó bíbor szemmel, lent tüskével (egyben, a kép arányában méreteződik), vékony kitinsín címkék, a két végükön kunkorodó, bíborban izzó csápokkal, páncélos lane gombok ezüstös karmokkal a sarkokon és bíbor nyílásokkal az oldalakon (a kiválasztott belseje bíborban izzik), kitinkeret panel nagy karmokkal a sarkokon, fent bíbor szemmel, lent tüskével (a sima kitinrúd nyúlik, a díszek nem torzulnak), csavart csápokból font banner keret, fent és lent középen bíbor gyűrűs fekete gömbbel (a csápos sávok egy szakaszból és a tükörképéből állnak, így ismétlődve sem szakadnak meg), a kerekek fölött pedig páncélos nyílhegy ezüstös szarvakkal és izzó bíbor szemmel a háromszög helyett. A Vérhold (20) keret is saját képkereteket kapott (`verhold-ui-*.png`): torii kapu címtábla felfelé ívelő tetőgerendával, fent vérhold két arany szarv között, oldalt fekete gyöngyökkel és vörös bojtokkal (egyben, a kép arányában méreteződik), vékony aranyszegélyes címkék, a két végükön kis torii kapuval, vörös lakk lane gombok arany felhőcsigás sarkokkal (a kiválasztott belseje karmazsinban izzik), torii kapu panel vérholddal és arany felhőcsigákkal a gerendán, izzó lampionokkal és bojtokkal az oszlopokon, nagy torii kapu banner keret vérholddal a gerendán és izzó lampionokkal az oszlopok mellett (a gerenda középső szakasza nyúlik, így az íve sima marad; a vérhold és a lampionok külön rétegen vannak, nem torzulnak), a kerekek fölött pedig arany kunai vörös zsinórral és rubinnal a háromszög helyett. Az Örökkévaló (21) keret is saját képkereteket kapott (`orokkevalo-ui-*.png`): lekerekített arany címtábla, a két végén nagy, kék-lila kristálybetétes szárnypengékkel, fent és lent kristállyal (egyben, a kép arányában méreteződik), vékony aranyszegélyes címkék, a két végükön felfelé ívelő kristályos szárnypengével, csúcsíves, gótikus tetejű arany lane gombok lila kristállyal (a kiválasztott belseje indigókékben izzik), panelkeret gótikus aranytornyokkal a felső sarkokon, üvegablakszerű kristálybetétekkel a gerendán, oldalt aranyrácsos kristálybetéttel és kis rombusz-díszekkel (a minta ismétlődik, hosszú panelen sem nyúlik), fent nyolcágú csillaggal, lent kis kristállyal, banner keret a felső sarkokból lefutó nagy szárnypengékkel, fent kristálykoronával, lent kis csúccsal (a gerenda középső szakasza nyúlik, a díszek külön rétegen vannak, nem torzulnak), a kerekek fölött pedig karcsú arany penge glóriával, csillaggal és kék-lila kristállyal a háromszög helyett.

### Fun build kerék
- A kisorsolt champion **fejlécként** megmarad, alatta egy második kerék jelenik meg.
- 14 build típus: Teljes AP, AP on-hit, AP tank, Lethality, Kritikus csapás, On-hit, Bruiser, Teljes tank, HP-halmozás, Vámpír, Enchanter, Mozgási sebesség, Képesség-gyorsítás, Gyógyító mágus.
- A **Gyógyító mágus** a sebzést a csapat gyógyítására váltja (Zwagmo „gyógyító tűz” Brand buildje alapján): Helia visszhangja, Suttogó fejdísz, Liandry gyötrelme, Holdkőmegújító, Fekete fáklya, Kriptavirág, fő rúnának A Pusztítótűz érintése. Csak a folyamatosan, sokszor sebző mágusok kapják (pl. Brand, Zyra, Vel'Koz, Anivia, Nidalee).
- Minden champion **csak olyan buildet kap, amivel játszható** – a Riot adataiból (sebzéstípus, szerepkör, harctávolság) számolva, kézi javításokkal.

### Teljes build a lane szerint
| Lane | Tárgyak |
|---|---|
| Top | cipő + 5 tárgy |
| Jungle | kezdő pet tárgy + cipő + 5 tárgy, Sújtás |
| Mid | fejlesztett cipő + 5 tárgy |
| ADC | cipő + 6 tárgy (7 tárgy) |
| Support | support tárgy + cipő + 4 tárgy |

- **Idézői varázslatok** a lane és a build szerint.
- **Képességsorrend** nyilakkal (pl. Q → E → W → R): a szokásos maxolási sorrend championonként (`SKILL_ORDER`), néhány AP buildnél eltérő (`AP_SKILL_ORDER`). Általános javaslat, nem patch-statisztika.
- **Rúnaoldal**: a buildhez illő fő rúna, teljes és szabályos oldal, plusz az **alap értékek** (shardok).
- **Tárgyak vásárlási sorrendben**; a speciális tárgyak (kezdő pet, support tárgy, cipő) külön, elválasztva.
- **+1 csere opció**: minden build alatt külön egy plusz tárgy ugyanabból a build típusból, ami nincs a buildben és egyik tárgyával sem ütközik – ha valamelyik tárgy nem tetszik, ez vehető helyette.
- A tárgyak az aktuális patch tárgylistájából jönnek: ha egy tárgyat kivesznek a játékból, magától kimarad.
- **Tárgy-tooltip**: ha az egeret egy tárgy fölé viszed (build kártya, előzmények, build-javasló), megmutatja az árát, a statjait és a passzív / aktív képességeit, a játékbelihez hasonló színekkel.

### Előzmények, kedvencek, ötletek
- **Előzmények**: az utolsó 10 sorsolás, kattintásra pontosan visszahívható (ugyanaz a build, rúnák, tárgyak).
- **Kedvencek**: a jól bevált buildek ☆ csillaggal elmenthetők (legfeljebb 30).
- **Ötletek**: javaslat-űrlap a további fejlesztésekhez (lásd lent: [Ötletek fogadása](#ötletek-fogadása-formspree)).
- **Build javaslása**: a látogatók ikononként összerakhatják a saját buildjüket – champion, lane, tárgyak sorrendben, teljes rúnaoldal alap értékekkel, idézői varázslatok –, és elküldhetik. A szerkesztő a játék szabályait követi (ADC-n 7 tárgyhely, egy cipő / support tárgy / jungle pet, egymást kizáró tárgyak, szabályos rúnaoldal). Az Ötletek fülről, illetve a build kártyáról (előre kitöltve) nyitható meg, és ugyanoda érkezik, ahová az ötletek.

Az előzmények és a kedvencek a böngészőben tárolódnak (`localStorage`).

### Nyelv: magyar és angol
- Jobb felül a **zászlókkal** váltható az oldal nyelve; a választást megjegyzi. Első látogatáskor a böngésző nyelve dönt (magyar böngészőnél magyar, egyébként angol).
- Váltáskor a Riot adatai (championok, tárgyak, rúnák, varázslatok) is az új nyelven töltődnek be, és az épp látott build megmarad.
- Az oldal szövegei az `i18n.js` fájlban vannak, mindkét nyelven. A beküldött ötletek és buildek mezőnevei mindig magyarok, a `nyelv` mező mutatja, milyen nyelven küldték.

## Helyi futtatás

Windows alatt a mellékelt kis szerverrel:

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Majd nyisd meg: http://localhost:8792

Bármilyen más statikus szerver is jó, pl. `npx serve .` vagy `python -m http.server`.

## Közzététel weboldalként

Az oldal a **Vercelen** fut, ami össze van kötve ezzel a GitHub-tárolóval: minden `main` ágra feltöltött változás pár percen belül magától élesedik a https://lol-sorsolo.vercel.app/ címen.

Máshol is közzétehető, mert csak ezek a fájlok kellenek hozzá: `index.html`, `style.css`, `themes.js`, `i18n.js`, `script.js` (a `serve.ps1` csak helyi teszteléshez kell). Például Netlifyon: húzd rá a mappát a https://app.netlify.com/drop oldalra.

## Ötletek fogadása (Formspree)

Az **Ötletek** fülön a látogatók javaslatokat küldhetnek. Alapból ezek csak az adott böngészőben tárolódnak. Hogy minden látogató ötlete hozzád érkezzen:

1. Regisztrálj ingyen a https://formspree.io oldalon, és hozz létre egy új űrlapot (*New Form*).
2. Másold ki az űrlap címét, pl. `https://formspree.io/f/abcdwxyz`.
3. Írd be a `script.js` elején az `IDEA_ENDPOINT` értékének:
   ```js
   const IDEA_ENDPOINT = 'https://formspree.io/f/abcdwxyz';
   ```
4. Töltsd fel újra az oldalt. Az ötletek ezután e-mailben és a Formspree felületén is megjelennek (kategória, javaslat, név).

## Testreszabás

A szabályok mind a `script.js` elején, jól elkülönítve találhatók:

| Mit | Hol |
|---|---|
| Lane-enként kizárt championok | `LANE_BANS` |
| Build típusok (tárgyak sorrendje, cipő, fő rúnák, alap értékek, kinek jár) | `BUILDS` |
| Kézi javítások a champion profilokhoz (pl. ki számít AP-nak / AD-nak) | `AP_EXTRA`, `AP_EXCLUDE`, `AD_EXTRA`, `AD_EXCLUDE`, `CRIT_EXTRA`, `AP_ONHIT_EXTRA`, `INFO_FIX` |
| Közösségi fun build ötletek: champion → plusz build típusok (a [funleaguebuilds.de](https://funleaguebuilds.de/) buildjei alapján, csak az ötlet) | `EXTRA_BUILDS` |
| Kik kapják a Mozgási sebesség / Vámpír / Képesség-gyorsítás / Teljes tank / HP-halmozás / Gyógyító mágus buildet | `MS_CHAMPS`, `LIFESTEAL_CHAMPS`, `HASTE_CHAMPS`, `TANK_CHAMPS`, `HP_CHAMPS`, `HEAL_CHAMPS` |
| Tárgyszám lane-enként | `LANES` |
| Support tárgy és jungle pet a build szerint | `SUPPORT_ITEM`, `JUNGLE_PET` |
| Egymást kizáró tárgyak | `GROUP_COMPONENTS`, `MANUAL_GROUPS` |
| Az oldal szövegei (magyar és angol), a buildek angol neve | `i18n.js` |
| A kerettémák színei (keretenként) | `themes.js` |

## Felépítés

```
index.html   az oldal szerkezete
style.css    megjelenés (sötét, LoL-stílusú téma, mobilon is)
i18n.js      az oldal szövegei magyarul és angolul
themes.js    a kerettémák színei (a <head>-ben töltődik, hogy ne villanjon)
script.js    adatbetöltés, kerekek, build-összeállítás, előzmények, kedvencek, ötletek
serve.ps1    kis helyi szerver teszteléshez (Windows PowerShell)
```

## Adatforrások

- [Riot Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon) – championok, tárgyak, rúnák, idézői varázslatok, képek (magyarul és angolul).
- [CommunityDragon](https://www.communitydragon.org/) – szerepkör- és lane-ikonok, a rúnák alap értékei, a champion-választás hangjai, a kerék hangjai (champion-választó kliens hangok).

Az oldal futás közben tölti be az adatokat, ezért internetkapcsolat kell hozzá.

## Licenc

Minden jog fenntartva. A kód megtekinthető, de engedély nélkül nem használható fel.

## Jogi nyilatkozat

A LoL Champion Sorsoló nem a Riot Games terméke, és nem tükrözi a Riot Games vagy a League of Legends létrehozásában és kezelésében hivatalosan részt vevő személyek nézeteit. A League of Legends és a Riot Games a Riot Games, Inc. védjegyei vagy bejegyzett védjegyei.
