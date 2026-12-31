import { naechster } from '../app/turnierFluss';
import { fahrer } from '../turnier/fahrer';
import { stand } from '../story/serie';
import { t } from '../core/sprache';
import { AUFTRAEGE } from '../story/kapitel';
import { FOLGE, ziel } from '../story/folge';
import { GESPRAECHE, KAPITEL, kapitelVon } from '../story/gespraeche';
import type { FocusItem } from './types';
import { el } from './dom';
import { button, kopf, list, page, row, type Screen, type ScreenContext } from './screens';

const BAU = 'Danach kannst du frei fahren, ein Turnier starten oder ein Kapitel wiederholen.';
const ERFOLGE = [
  '', 'Du kennst die erste Adresse.', 'Rudi hat sein Sandwich.', 'Rudi hat mit dir gewettet.',
  'Du bist über den Strich gesprungen.', 'Du bist auf der Marktstufe gelandet.', 'Du bist an der Wand gefahren.',
  'Du hast Rudis Wette gewonnen.', 'Du hast den letzten Auftrag angenommen.', 'Du hast den Flip gelandet.',
  'Du hast das Beet geschafft.', 'Du hast den Einstieg geschafft.', 'Du hast das ganze Geländer geschafft.',
  'Du bist am Freibad angekommen.', 'Du bist der vierte Fahrer von Block 9. Auf der Tafel steht jetzt Sub.',
  'Kaiser hält die Kinder am Tor auf.', 'Du kennst den Beckenboden.', 'Du hast den trockenen Grind geschafft.', 'Der Bademeister hat seinen Ring verloren.', 'Du kennst die drei Ringe am Rand.', 'Du stehst im Halbfinale.', 'Du hast die Riesenente geweckt.', 'Du hast das Finale erreicht.', 'Pitt hat die Fahne gefunden.', 'Der Schwamm hängt am Turm.', 'Kaiser ist besiegt. Das Freibad ist für alle offen.', 'Kaiser besiegt. Türkis gehört dir. Alle dürfen ins Freibad. Weiter zu Val in die Galleria.',
  'Val bestimmt, wo deine Tricks zählen.',
  'Dein Flip im Licht zählt.',
  'Du hast den Lichtkreis am Brunnen erreicht.',
  'Du bist auf allen dreißig Fotos.', 'Du hast den Grind im Licht mit einem Manual verbunden.', 'Du stehst im Halbfinale.', 'Alle achtzig Puppen liegen am Boden.',
  'Du hast das Finale erreicht.',
  'Der Haken sitzt neben Vals Ohr.',
  'Der Schwamm hängt am Plakat.',
  'Du hast Val besiegt. Die Galleria ist offen.',
  'Val besiegt. Rosa gehört dir. Die Galleria ist offen. Nach dem Kiosk wartet Breaker im Stahlwerk.',
  'Mika aus dem Radio hat dich zum Frühstück eingeladen.',
  'Die Brötchen sind am Kiosk.',
  'Cass hat eine weiße Krone ans Tor gemalt. Jetzt darf euch jeder herausfordern.',
  'Du kennst Breakers Zeichen.',
  'Das Band hat dich bis zur Ausfahrt getragen.',
  'Du hast den Rampenwechsel geschafft.',
  'Der Roboterhund hat seine Schraube wieder.', 'Du kannst im Manual einen Pogo machen.', 'Du stehst im Halbfinale.', 'Du hast das letzte Schrottauto zerlegt.',
  'Du hast das Finale erreicht.',
  'Du hast den Haken auf dem Kransteg gefunden.',
  'Der Schwamm hängt am Kransteg.',
  'Du hast Breaker besiegt. Die Halle ist offen.',
  'Block 9 hat die Krone gewonnen.',
  'Mika ist die Schwester von Cass. Die Rechnung ist bezahlt.',
  'Block 9 hat die Krone. Freibad, Galleria und Stahlwerk bleiben für alle offen.',
  'Sub hat die Wette angenommen.',
  'Die Ferro-Zwillinge haben dein Essen.',
  'Du hast die Kiste zurück.',
  'Alle Taxis haben gehupt.',
  'Die Discokugel liegt im Brunnen.',
  'Alle acht Fahrer haben ihr Essen.',
  'Du stehst im Halbfinale.',
  'Die Pylonen brauchen eine Pause.',
  'Du hast Nino im Halbfinale geschlagen.',
  'Der Schwamm hängt auf dem Dach.',
  'Du hast beide Rennen gewonnen.',
  'Das Parkhaus ist offen. Der gelbe Streifen gehört dir.',
  'Du kennst den Maestro.','Die Treppe spielt den Schlussakkord.','Der Saal schläft noch.','Alle sieben Küken sind am Brunnen.',
  'Du hast den Vorlauf gewonnen.','Alle vier Sterne leuchten.','Die Torte ist da.','Die Fahne hängt in der höchsten Loge.',
  'Du hast den Maestro besiegt.','Sub hat Cass herausgefordert.','Cass war schneller. Das gehört zur Geschichte.',
  'Cass hat das Brett zersägt und alle Parks gesperrt.',
  'Du bist auch mit einem halben Brett angekommen.','Val steckt in der Teigkugel.','Die Möwen haben das Essen zurückgegeben.',
  'Kaiser ist am Beckenrand.','Breaker hat alle sechzig Sandwiches.','Mika braucht Strom.','Mika ist wieder auf Sendung.',
  'Du hast an die Waschanlage geklopft.','Das Brett ist wieder ganz.',
  'Block 9 ist am Kronenturm.','Das ganze Büro hat frei.','Die Scheiben sind sauber.','Alle sechs Aufzüge fahren.',
  'Die vier haben dir den Stab übergeben.','Du stehst im Finale.','Die Jacke hat dich über die Dächer getragen.',
  'Du hast die erste Runde gewonnen.','Dein Name steht auf der Tafel.','Cass und du habt die Krone gefangen.',
  'Die ganze Stadt fährt mit.','Cass hat sein Sandwich.',

];

export function geschichte(ctx: ScreenContext): Screen {
  return page(ctx, 'story', (box) => {
    const s = ctx.state().save.story, nr = ziel(s), station = FOLGE[nr - 1], alt = !s.weg && nr > 1;
    const items = station ? [button('Weiterspielen', () => ctx.actions.story.weiter())]
      : [button('Ins freie Spiel', () => { ctx.mode = 'free'; ctx.go('maps'); })];
    box.classList.toggle('abspann',!station);
    if(!station) items.push(button('Freies Turnier',()=>ctx.go('turnier')));
    if (alt || !station) items.push(button('Kapitel 1 von vorn spielen', () => ctx.actions.story.vonVorn()));
    if (!station) items.push(button('Kapitel 2 von vorn spielen',()=>ctx.actions.story.vonVorn(15)));
    if (!station) items.push(button('Kapitel 3 von vorn spielen',()=>ctx.actions.story.vonVorn(27)));
    if(!station) items.push(button('Kapitel 4 von vorn spielen',()=>ctx.actions.story.vonVorn(42)));
    if(!station) items.push(button('Kapitel 5 von vorn spielen',()=>ctx.actions.story.vonVorn(56)));
    if(!station) items.push(button('Kapitel 6 von vorn spielen',()=>ctx.actions.story.vonVorn(68)));
    if(!station) items.push(button('Kapitel 7 von vorn spielen',()=>ctx.actions.story.vonVorn(80)));
    if(!station) items.push(button('Kapitel 8 von vorn spielen',()=>ctx.actions.story.vonVorn(89)));
    const zurueck = s.szenen>=27 && nr<=FOLGE.length ? FOLGE.length+1
      : s.szenen>=24 && nr<89 ? 89 : s.szenen>=22 && nr<79 ? 80
      : s.siege?.includes('westside') && nr<67 ? 68 : s.auftrag>=30 && nr<56 ? 56
      : s.weg?.galleriaFertig && nr<42 ? 42 : s.siege?.includes('northside') && nr<26 ? 27 : 0;
    if(station&&zurueck)items.push(button('Zum letzten Sieg zurück',()=>ctx.actions.story.vonVorn(zurueck)));
    box.append(kopf('Geschichte'), el('div', 'weg', t('Arroyo  ›  Freibad  ›  Galleria  ›  Stahlwerk  ›  Parkhaus  ›  Opernplatz  ›  Ganz unten  ›  Kronenturm')));
    const pokale=el('div','kronenreihe');
    for(let i=1;i<=8;i++) {
      const gruppe=el('span','',el('small','',i+' '));
      for(const a of AUFTRAEGE.filter(q=>q.id!=='K6_M07'&&q.id.startsWith('K'+i+'_'))){
        const gewonnen=s.kronen?.includes(a.id);
        const symbol=el('span',gewonnen?'verdient':'',gewonnen?'♛':'·');
        symbol.title=t(a.text);
        gruppe.append(symbol);
      }
      pokale.append(gruppe);
    }
    box.append(pokale);
    const zeile = (titel: string, text: string): void => { box.append(el('div', 'wegzeile', el('strong', '', titel), el('span', '', text))); };
    if (station) { const n = kapitelVon(station.id); zeile(t('Kapitel {n}: {ziel}', { n, ziel: t(KAPITEL[n - 1]!.ziel) }), t(KAPITEL[n - 1]!.bisher)); }
    if (nr > 1) zeile('✓ ' + t('Geschafft'), t(ERFOLGE[nr - 1] ?? ERFOLGE.at(-1)!));
    if (station) {
      const lauf=station.art==='turnier' && s.weg?.serie?.karte===station.turnier.karte ? naechster(stand(station.turnier,s.weg.serie)) : null;
      const info=lauf ? ' '+(lauf.gegner ? t('Du fährst gegen {name}.',{name:fahrer(lauf.gegner.id).name}) : lauf.runde.laeufe===1?t('Du hast einen Lauf.'):t('Versuch {n} von 2.',{n:lauf.durchgang+1})) : '';
      zeile('● ' + t('Jetzt'), t(alt && nr === 14 ? 'Deine Lieferungen sind geschafft. Jetzt meldet Block 9 dich fürs Freibad an.' : station.text)+info);
    } else {
      box.append(el('div','krone', '9'));
      zeile(t('Kapitel 8'),t('Die ganze Stadt ist offen. Alle dürfen fahren!'));
      zeile(t('Als Nächstes'),t(BAU));
    }
    if (ctx.state().nurSitzung) box.append(el('p', 'absatz', t('Nur für diese Sitzung gespeichert.')));
    if (ctx.state().storyFehler) box.append(el('p', 'absatz', t('Der nächste Abschnitt konnte nicht laden. Versuche es noch einmal.')));
    box.append(list(items));
    return { items, back: ctx.back, hints: [['move', 'Auswählen'], ['confirm', 'Weiter'], ['back', 'Zurück']] };
  });
}

const ART = { film: 'Film', tafel: 'Film', auftrag: 'Mission', turnier: 'Turnier' } as const;
let kapitel = 1;
/** Nach dem Abspann: jede Mission und jeder Film einzeln, nach Kapiteln. Links und rechts wechseln das Kapitel. */
export function missionen(ctx: ScreenContext): Screen {
  const seite: Screen = page(ctx, 'missionen', (box) => {
    const kronen = ctx.state().save.story.kronen;
    const wechsel = (d: number): boolean => {
      kapitel = ((kapitel + d + 7) % 8) + 1;
      ctx.sound('move');
      seite.enter(0);
      return true;
    };
    const wahl = row('Kapitel', () => `${kapitel}: ${t(KAPITEL[kapitel - 1]!.ziel)}`, () => undefined);
    const items: FocusItem[] = [{ el: wahl.el, onAdjust: (d) => wechsel(d), onConfirm: () => wechsel(1) }];
    FOLGE.forEach((s, i) => {
      if (kapitelVon(s.id) !== kapitel) return;
      // Die Tafeln erzählen ganze Szenen: Für die Liste reicht der erste Satz.
      const text = s.art === 'tafel' ? t(s.text).split(/(?<=[.!?]) /)[0]! : t(s.text);
      const o = el('button', `eintrag mission mission--${ART[s.art]}`, el('span', 'mission__art', t(ART[s.art])), el('span', 'mission__text', text), // Vor jeder Mission mit Gespräch läuft ein kurzer Film.
        s.art !== 'film' && s.art !== 'tafel' && GESPRAECHE[s.id] ? el('span', 'mission__krone', '▶ ' + t('Film')) : null, kronen?.includes(s.id) ? el('span', 'mission__krone', '♛') : null);
      o.type = 'button';
      items.push({ el: o, onAdjust: (d) => wechsel(d), onConfirm: () => ctx.actions.story.waehle(i + 1) });
    });
    box.append(kopf('Missionen'), list(items));
    return { items, back: ctx.back, hints: [['move', 'Auswählen'], ['confirm', 'Weiter'], ['back', 'Zurück']] };
  });
  return seite;
}
