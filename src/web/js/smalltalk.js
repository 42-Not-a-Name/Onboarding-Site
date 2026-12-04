// Everyday small talk in the common space, once today's real conversation with a colleague is done.
// Two questions per colleague; no resources change. All people and details are fictional.
const T = (en, cs) => ({ en, cs });
export const SMALLTALK = {
  jana: [
    [T('How is the planning week going?', 'Jak jde plánovací týden?'), T('Busy but under control. Friday’s line plan is almost locked – I just need the material numbers from logistics.', 'Rušný, ale pod kontrolou. Páteční plán linky je skoro hotový – chybí mi jen čísla materiálu od logistiky.')],
    [T('Any tip for the coffee machine?', 'Nějaká rada ke kávovaru?'), T('Press the button twice and wait. Don’t ask why, it just works.', 'Zmáčkni tlačítko dvakrát a počkej. Neptej se proč, prostě to funguje.')],
  ],
  petr: [
    [T('How is the line running today?', 'Jak dnes běží linka?'), T('Smoothly so far. We had a short stop at station 4 this morning, maintenance fixed it in twenty minutes.', 'Zatím v klidu. Ráno jsme měli krátkou zastávku na stanici 4, údržba to opravila za dvacet minut.')],
    [T('When is the next shift handover?', 'Kdy je další předávka směny?'), T('Two o’clock, as always. I keep it to ten minutes – the board does most of the talking.', 'Ve dvě, jako vždy. Držím ji na deseti minutách – většinu řekne tabule.')],
  ],
  radek: [
    [T('Are the deliveries on time?', 'Jsou dodávky včas?'), T('Mostly. One supplier is a day late with seat frames, but we have buffer stock until Thursday.', 'Většinou. Jeden dodavatel má den zpoždění s rámy sedadel, ale do čtvrtka máme zásobu.')],
    [T('What are you working on today?', 'Na čem dnes pracuješ?'), T('Re-routing two trucks so they don’t arrive at the same gate at 7:00. Small thing, big difference.', 'Přeplánovávám dva kamiony, aby nepřijely v 7:00 ke stejné bráně. Drobnost, ale velký rozdíl.')],
  ],
  lucie: [
    [T('How are you settling in?', 'Jak si zvykáš?'), T('Better every day. The system still surprises me, but Jana showed me her shortcuts.', 'Každý den líp. Systém mě pořád překvapuje, ale Jana mi ukázala své zkratky.')],
    [T('Is there anything you need from me?', 'Potřebuješ ode mě něco?'), T('Maybe ten minutes on Thursday to go through the vacation plan? Then I’m good.', 'Možná deset minut ve čtvrtek na projití plánu dovolených? Pak budu v pohodě.')],
  ],
  karel: [
    [T('How is your team doing?', 'Jak se daří tvému týmu?'), T('Good week. Two people are on training, so we are a bit thin, but nothing dramatic.', 'Dobrý týden. Dva lidi jsou na školení, takže nás je méně, ale nic dramatického.')],
    [T('Any advice for a new team lead?', 'Nějaká rada pro nového vedoucího?'), T('Walk the floor every morning. Five minutes there saves an hour of emails.', 'Každé ráno projdi provoz. Pět minut tam ušetří hodinu e-mailů.')],
  ],
  ivana: [
    [T('Any quality issues this week?', 'Nějaké problémy s kvalitou tento týden?'), T('A few paint defects on Monday – we found the cause in the booth humidity. It’s back in range now.', 'V pondělí pár vad laku – příčina byla ve vlhkosti v kabině. Teď je to zpět v normě.')],
    [T('What does quality need from team leads?', 'Co potřebuje kvalita od vedoucích?'), T('Report early. A small issue at 8:00 is a note; at 15:00 it’s a meeting.', 'Hlásit včas. Drobnost v 8:00 je poznámka, v 15:00 už porada.')],
  ],
  eva: [
    [T('Any HR news this week?', 'Nějaké novinky z HR tento týden?'), T('The new training calendar is out on the intranet. Leadership modules fill up fast, so book early.', 'Na intranetu je nový kalendář školení. Moduly pro vedoucí se rychle plní, tak se přihlas brzy.')],
    [T('When can I reach you for questions?', 'Kdy tě můžu zastihnout s dotazy?'), T('My door is open Tuesday and Thursday afternoons. Otherwise just send me a message.', 'Dveře mám otevřené v úterý a ve čtvrtek odpoledne. Jinak mi stačí napsat.')],
  ],
  martin: [
    [T('How is your week, Martin?', 'Jak se máš tento týden, Martine?'), T('Full of budget meetings, honestly. Good to see you out here – that’s exactly where leads should be.', 'Upřímně plný porad o rozpočtu. Rád tě tu vidím – přesně tady mají vedoucí být.')],
    [T('Is our 1:1 still on Friday?', 'Platí naše 1:1 v pátek?'), T('Yes, ten o’clock. Bring one win and one thing that worries you.', 'Ano, v deset. Přines jeden úspěch a jednu věc, která tě trápí.')],
  ],
  tomas: [
    [T('What are you working on?', 'Na čem pracuješ?'), T('Cleaning up the capacity sheet. Half the formulas were from 2021.', 'Čistím tabulku kapacit. Polovina vzorců byla z roku 2021.')],
    [T('Got any plans for the weekend?', 'Máš plány na víkend?'), T('Cycling around Mladá Boleslav if the weather holds. You should join some time.', 'Pokud vydrží počasí, kolo kolem Mladé Boleslavi. Někdy se přidej.')],
  ],
  ondrej: [
    [T('How was the night shift?', 'Jaká byla noční směna?'), T('Quiet. We even finished the 5S check early.', 'Klidná. Dokonce jsme dřív dokončili kontrolu 5S.')],
    [T('Anything slowing you down at the station?', 'Zdržuje tě něco na stanici?'), T('The torque tool cable is too short. I put it on the improvement board yesterday.', 'Kabel momentového klíče je moc krátký. Včera jsem to napsal na tabuli zlepšení.')],
  ],
};
const GENERIC = [
  [T('How is your day going?', 'Jak ti dnes jde den?'), T('Pretty good, thanks. Busy morning, calmer afternoon – hopefully.', 'Docela dobře, díky. Rušné ráno, snad klidnější odpoledne.')],
  [T('Anything I should know about today?', 'Mám dnes o něčem vědět?'), T('Nothing urgent. The canteen has svíčková today, though – that’s news.', 'Nic naléhavého. V jídelně je ale dnes svíčková – to je novinka.')],
];
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');
export const smalltalkFor = who => SMALLTALK[slug(who?.name)] || GENERIC;

// Relationship hearts: good conversations build trust (0–5). At 3 hearts a colleague shares a
// personal leadership tip; at 5 you have a trusted colleague (achievement).
export const BOND_MAX = 5;
export const BOND_TIP_AT = 3;
export const TIPS = {
  jana: T('Between us: before you change any plan, ask me why it looks the way it does. Half of the “strange” steps protect us from a supplier who is often late.', 'Mezi námi: než změníš jakýkoli plán, zeptej se mě, proč vypadá tak, jak vypadá. Polovina „divných“ kroků nás chrání před dodavatelem, který často mešká.'),
  petr: T('The line trusts leaders who come to the shop floor when nothing is wrong. Five minutes at the start of the shift is worth more than a long e-mail.', 'Linka věří vedoucím, kteří přijdou do provozu, i když se nic neděje. Pět minut na začátku směny má větší cenu než dlouhý e-mail.'),
  radek: T('If you need budget, bring me the problem, not the solution. We find the money faster when I understand what hurts.', 'Když potřebuješ rozpočet, přines mi problém, ne řešení. Peníze najdeme rychleji, když pochopím, co bolí.'),
  lucie: T('I learn fastest when someone shows me once and then lets me try. Please don’t take tasks back when I am slow at first.', 'Nejrychleji se učím, když mi to někdo jednou ukáže a pak mě nechá zkusit. Prosím, neber mi úkoly zpátky, když jsem ze začátku pomalejší.'),
  karel: T('Thirty years here taught me one thing: say what you will do, then do it. People forgive a lot, but not broken promises.', 'Třicet let tady mě naučilo jednu věc: řekni, co uděláš, a pak to udělej. Lidé odpustí hodně, ale ne nedodržené slovo.'),
  ivana: T('Call HR early. A five-minute question in January saves a week of fixing vacation plans in July.', 'Volej HR včas. Pětiminutová otázka v lednu ušetří týden oprav plánu dovolených v červenci.'),
  eva: T('Give feedback within a day, even if it is short. Old feedback feels like criticism, fresh feedback feels like help.', 'Dávej zpětnou vazbu do druhého dne, i kdyby krátkou. Stará zpětná vazba zní jako kritika, čerstvá jako pomoc.'),
  martin: T('I don’t expect you to know everything. I expect you to tell me early when something is going wrong – then we fix it together.', 'Nečekám, že budeš vědět všechno. Čekám, že mi včas řekneš, když se něco nedaří – a pak to spolu vyřešíme.'),
  tomas: T('Share the numbers with the team, not just the targets. When we see the whole picture, we suggest better solutions.', 'Sdílej s týmem čísla, ne jen cíle. Když vidíme celý obrázek, navrhujeme lepší řešení.'),
  ondrej: T('Safety first is not a slogan for us. If you stop the line for safety once, the team will trust you for years.', 'Bezpečnost na prvním místě pro nás není heslo. Když jednou zastavíš linku kvůli bezpečnosti, tým ti bude věřit roky.'),
};
export const bondKey = who => slug(who?.name);
export const tipFor = who => TIPS[slug(who?.name)] || null;
