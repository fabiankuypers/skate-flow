import { t, sprache } from '../core/sprache';
import { formatScore } from './format';
import { TUNING } from '../core/tuning';
import type { AuftragStand } from '../story/auftrag';
import { VORFUEHRUNGEN } from '../story/vorschau';
import { uebungen, type Motiv } from '../story/strecke';
import { el, setClass, setText, svgIcon } from './dom';

const lagen = [
  '<path fill="#f3a133" d="M4 47H76Q76 60 65 60H15Q4 60 4 47Z"/>',
  '<path fill="#92df32" d="M3 47Q0 37 10 39L70 38Q82 37 77 48L68 45L55 50L43 45L30 49L16 45Z"/>',
  '<rect x="7" y="34" width="66" height="9" rx="4" fill="#ff4025"/>',
  '<path fill="#ff90a6" d="M5 36Q5 24 19 29H65Q78 25 76 37Q64 32 50 38Q36 32 22 38Z"/>',
  '<path fill="#ffe82d" d="M2 25H78L73 33L57 31L46 39L37 31L6 32Z"/>',
  '<path fill="#ffb238" d="M4 25Q4 7 40 7T76 25Z"/><path stroke="#fff1af" stroke-width="3" d="M21 19l4 -2m7 -4l5 2m10 3l5 -2m7 4h3"/>',
];
const bilder: Record<Motiv, string> = {
  sandwich: lagen.join(''),
  brot: lagen[5]!,
  salat: lagen[1]!,
  tomate: lagen[2]!,
  schinken: lagen[3]!,
  kaese: lagen[4]!,
  ring: '<circle cx="40" cy="33" r="25" stroke="#ffe244" stroke-width="8" fill="none"/>',
  schwamm:
    '<rect x="4" y="12" width="72" height="44" rx="9" fill="#ffdf1e"/><path stroke="#cb8512" stroke-width="7" stroke-linecap="round" d="M17 25h1m28 6h1m-15 13h1m30 -2h1"/>',
  broetchen:
    '<g fill="#ffaf36"><ellipse cx="22" cy="34" rx="18" ry="25"/><ellipse cx="58" cy="34" rx="18" ry="25"/></g><path stroke="#fff3ac" stroke-width="5" d="M19 48l6 -28m30 28l6 -28"/>',
};

const westBild={
  taxi:'<path fill="#ffc319" d="M5 44V29l11-3 10-15h30l10 15 9 4v14Z"/><path fill="#173451" d="M24 25l6-10h20l8 10Z"/><path stroke="#fff" stroke-width="5" d="M32 8h14"/><g fill="#202138" stroke="#fff" stroke-width="3"><circle cx="20" cy="45" r="8"/><circle cx="60" cy="45" r="8"/></g>',
  daecher:'<path fill="#fff032" d="M23 15L65 5V46H58V20L30 26V50H23Z"/><g fill="#4dffc6"><ellipse cx="17" cy="50" rx="13" ry="9"/><ellipse cx="52" cy="45" rx="13" ry="9"/></g>',
  kugel:'<circle cx="40" cy="33" r="26" fill="#39d9fa"/><g stroke="#343073" stroke-width="3" fill="none"><ellipse cx="40" cy="33" rx="13" ry="26"/><path d="M16 21h48M14 33h52M16 45h48M40 7v52"/></g><path fill="#fff" d="M59 1l4 10 11 4-11 3-4 11-4-11-11-3 11-4Z"/>',
  essen:bilder.sandwich,
  reifen:'<circle cx="32" cy="34" r="20" stroke="#ffd530" stroke-width="14" fill="none"/><circle cx="32" cy="34" r="21" stroke="#342e43" stroke-dasharray="6 3" stroke-width="10" fill="none"/><path fill="#ff6137" d="M49 55l10-43h7l10 43Z"/><path stroke="white" stroke-width="6" d="M55 32h14M49 55h27"/>',
  fahne:'<path stroke="white" stroke-width="5" d="M14 61V4"/><path fill="#ffcf2a" d="M16 6Q34 0 49 9T74 9L68 38Q55 44 43 37T16 36Z"/><path stroke="#bc740f" stroke-linecap="round" stroke-width="6" d="M27 17h1m14 8h1m15-5h1"/>',
  rennen:'<path stroke="#ffda38" stroke-width="5" d="M12 61V4"/><path fill="white" d="M15 5h60v36H15Z"/><path fill="#101426" d="M15 5h12v12H15zm24 0h12v12H39zm24 0h12v12H63zM27 17h12v12H27zm24 0h12v12H51zM15 29h12v12H15zm24 0h12v12H39zm24 0h12v12H63z"/>',
};

export function lieferung() {
  let sandwich = svgIcon('0 0 80 64', lagen.map((l) => '<g>' + l + '</g>').join(''), 'stapel');
  const krone = el('span', 'gold', '♛'),
    zeit = el('span'),
    punkte = el('strong'),
    symbol = el('span', 'zielbild');
  const tafel = el('div', 'lieferung', el('div', 'brotbild', sandwich, krone), el('div', '', zeit, punkte));
  const programm=el('div','op-programm'),pegel=el('div','op-pegel'),balken=el('div','');
  pegel.append(balken);tafel.append(programm,pegel);
  let heft='';
  const skip = el('div', 'lieferung-skip');
  let enden: readonly number[] = [];
  let alt: AuftragStand | undefined,
    x = 50,
    y = 51,
    spr = '';
  function update(s: AuftragStand | null, sx?: number, sy?: number) {
    if (!s) {
      alt = undefined;
      return;
    }
    const neu = alt?.weg !== s.weg || s.zeit < alt.zeit;
    const teile = s.weg.teile,
      bonus = alt?.weg.teile[alt.halt]?.aktion === 'bonus';
    const anzahl =
      s.auftrag.id === 'K1_M10'
        ? s.halt - teile.slice(0, s.halt).filter((t) => t.aktion === 'bonus').length + Math.round(s.bonus / TUNING.STORY_BONUS)
        : s.halt;
    const total = teile.length;
    if (neu) enden = s.spiel ? [] : uebungen(teile);
    if (neu || spr !== sprache()) {
      spr = sprache();
      const motiv = teile.at(-1)?.motiv;
      const grafik = s.platz||s.turm ? '<text x="40" y="49" font-size="46" text-anchor="middle" fill="#ffda59">'+(s.platz??s.turm!).symbol+'</text>':s.unten ? '<text x="40" y="49" font-size="46" text-anchor="middle" fill="#ffda59">'+s.unten.symbol+'</text>':s.oper ? '<text x="40" y="49" font-size="46" text-anchor="middle" fill="#ffda59">'+({piano:'♫',leise:'♩',enten:'🦆',probe:'♛',szene:'★',torte:'🎂',licht:'♢',finale:'♛',cass:'🏁'})[s.oper.art]+'</text>':s.spiel ? westBild[s.spiel.art] : motiv === 'schwamm' || motiv === 'broetchen' ? bilder[motiv] : lagen.map((l) => '<g>' + l + '</g>').join('');
      const neuBild = svgIcon('0 0 80 64', grafik, 'stapel');
      sandwich.replaceWith(neuBild);
      sandwich = neuBild;
      setText(
        zeit,
        s.kroneAb === null
          ? s.unten?.art === 'blitz' ? t('Krone ohne Fehler') : t('Krone unter {s} s', { s: s.weg.gold.toLocaleString(sprache(), { minimumFractionDigits: 1 }) })
          : t('Krone über {p} Punkte', { p: formatScore(s.kroneAb) }),
      );
    }
    const spiel=s.spiel;
    const anzeige=spiel?.art==='reifen' && spiel.l.rad
      ? (s.fertig?3:spiel.l.halt+1)+' / 3   ·   '+spiel.l.pins.filter(Boolean).length+' / '+(spiel.l.halt>=2?30:10)
      : spiel?.art==='rennen'
        ? '🏁 '+(s.fertig?2:spiel.l.runde)+' / 2   🧢 '+spiel.l.muetzen.filter(Boolean).length+' / 2'
        : spiel?.art==='kugel' ? s.halt-spiel.l.gerissen+' / '+total
        : s.auftrag.ist.art === 'fruehstueck' ? (s.halt > teile.findIndex((q) => q.aktion === 'abholen') ? 2 : 0) + ' / 2'
        : teile[0]?.aktion ? enden.filter((i) => s.fertig || i < s.halt).length + ' / ' + enden.length
        : anzahl + ' / ' + total + '   ·   ' + anzahl * 100;
    const op=s.oper,l=op?.l;
    const r=l?.rolle;
    programm.hidden=r!=='probe'&&r!=='finale';
    pegel.hidden=r!=='leise'&&r!=='torte'&&r!=='takt';
    const unten=s.unten?.l;
    if(unten){
      const v=unten.art==='brett'&&unten.n<5?unten.brett.neigung:unten.art==='stapel'&&unten.n>0&&!unten.stapel.kran?unten.stapel.kipp:undefined;
      if(v!==undefined||unten.art==='funk'&&unten.funk.nah>=0){
        pegel.hidden=false;
        balken.style.width=Math.max(0,Math.min(100,v!==undefined?50+v*45:Math.abs(unten.funk.kreis)*100*unten.hilfe/(unten.funk.geerdet?1.57:3.05)))+'%';
        balken.style.background=v!==undefined&&Math.abs(v)>.6?'#ff3e51':'#ffce60';
      }
      // Das halbe Brett: Zeiger in der Bildmitte. Am Ende steht die Taste, die ihn zurückholt.
      const waage=unten.art==='brett'&&unten.n<5&&!s.fertig;
      setClass(pegel,'waage',waage);
      if(waage){
        setClass(pegel,'zu-weit',Math.abs(unten.brett.neigung)>.4);
        balken.style.width='';balken.style.background='';
        balken.style.left=Math.max(0,Math.min(100,50+unten.brett.neigung*50))+'%';
      }
    }
    if(l&&op){
      if(r==='cass')setText(zeit,t('Cass fährt voraus.'));
      const neuHeft=l.heft.join('|')+r;
      if(neuHeft!==heft){
       heft=neuHeft;
       programm.replaceChildren(el('b','',t('Programm')), ...l.heft.map(name=>el('s','',t(name))));
      }
      const wert=r==='leise'?l.laut/l.hilfe:r==='torte'?.5+l.kipp*.5:1-(l.zeit-l.dirigent.takt)/TUNING.OP_FENSTER;
      balken.style.width=Math.max(0,Math.min(100,100*wert))+'%';
      balken.style.background=r==='leise'&&wert>.7?'#ff3e51':'#ffce60';
      setText(punkte,r==='probe'||r==='finale'?l.punkte+' / '+(op.gegner+1):r==='torte'?l.stock+' / 6':r==='enten'?l.enten+' / 7':r==='szene'?l.n+' / 8':r==='leise'?t('Wach')+' '+l.ruhe.wach.length+' / '+TUNING.OP_WACH:r==='cass'?Math.floor(l.zeit)+' s':r==='takt'?l.n+' / 6':r==='piano'?anzahl+' / '+total+'   ✕ '+l.piano.falsch+' / '+TUNING.OP_FALSCH:anzahl+' / '+total);
    }else setText(punkte,s.platz?.anzeige??s.turm?.anzeige??s.unten?.anzeige??anzeige);
    setText(skip, (VORFUEHRUNGEN.has(s.auftrag.id) ? t('Vorführung noch mal ansehen') + '  [ T ]' : '') + (s.skip ? '\n' + t('Diese Mission überspringen') + '  [ P ]' : ''));
    skip.hidden = !s.fehler || s.fertig || !skip.textContent;
    setClass(krone, 'verdient', s.krone);
    if (neu || alt?.halt !== s.halt || alt?.fertig !== s.fertig) {
      if(s.platz||s.turm||s.unten||s.oper||s.spiel)sandwich.style.opacity='1';
      else if (s.auftrag.ist.art === 'fahne' || s.auftrag.ist.art === 'fruehstueck')
        sandwich.style.opacity = String(0.65 + (0.35 * anzahl) / total);
      else
        for (const [i, l] of Array.from(sandwich.children).entries())
          l.setAttribute('opacity', s.fertig || i < Math.floor((6 * anzahl) / total) ? '1' : '0.23');
      const motiv = teile[s.halt]?.motiv;
      if (s.platz||s.turm||s.unten||s.oper) symbol.replaceChildren(sandwich.cloneNode(true));
      else if (motiv) symbol.replaceChildren(svgIcon('0 0 80 64', bilder[motiv]));
      if (!s.platz && !s.turm && !s.unten && !s.oper && !s.spiel && !neu && alt && (['sprung', 'gap'].includes(s.auftrag.ist.art) ? s.fertig && !alt.fertig : s.halt > alt.halt) && (!bonus || s.fertig || s.bonus > alt.bonus)) {
        const flug = el('div', 'zutat-flug', svgIcon('0 0 80 64', bilder[(teile[alt.halt] ?? teile[0])!.motiv]));
        const plus = el('div', 'zutat-plus', bonus && !s.fertig ? '+100   +' + TUNING.STORY_BONUS + ' s' : '+100');
        for (const node of [flug, plus]) {
          node.style.left = x + (node === plus ? (s.halt % 2 ? 7 : -7) : 0) + '%';
          node.style.top = y + '%';
          tafel.parentElement?.append(node);
          node.onanimationend = () => node.remove();
        }
      }
    }
    if (sx !== undefined && sy !== undefined) {
      x = Math.min(92, Math.max(8, 50 + sx * 50));
      y = Math.min(80, Math.max(32, 50 - sy * 50));
    }
    alt = s;
  }
  return { tafel, skip, symbol, update };
}
