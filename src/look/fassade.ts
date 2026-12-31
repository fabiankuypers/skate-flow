/**
 * src/look/fassade.ts: gerechnete Hausfassade für alles, was zu weit weg für echte Bauteile ist (facA bis facE). Fenster sitzen wirklich
 * tiefer als die Wand, dahinter liegen Zimmer mit Vorhang und Licht, das Glas spiegelt den Himmel. uv in Metern, v = Höhe, Vertexfarbe = Putz.
 */
import type { LookId } from './surfaces';

/** Art: 0 Lochfenster im Putz, 1 Fensterbänder im Beton, 2 tiefe Loggien mit Brüstung, 3 Glasfront, 4 Ladenzeile im Erdgeschoss (4,2 m). */
const ART: Partial<Record<LookId, number>> = { facA: 0, facB: 1, facC: 2, facD: 3, facE: 4 };
export const istFassadenStoff = (id: LookId): boolean => ART[id] !== undefined;
export const fassadenArt = (id: LookId): number => ART[id] ?? 0;

export const FASSADE_PARS = /* glsl */ `
uniform int lkArt;
uniform sampler2D lkInterior;
uniform vec2 lookFenster;
vec3 lkRoom = vec3( 0.0 );
float lkMetal = 0.0;
vec2 lkIn( vec2 p, vec2 lo, vec2 hi, vec2 aa ) {
  vec2 a = smoothstep( lo - aa, lo + aa, p ) * ( 1.0 - smoothstep( hi - aa, hi + aa, p ) );
  return a;
}
`;

/** Ein Shader für alle fünf Arten, lkArt wählt (siehe ART_PARS in surfaces.ts). */
export const FASSADE_FLAECHE = /* glsl */ `
{
  int ART = lkArt;
  vec3 N = normalize( vLookN );
  vec4 mB = texture2D( lookNoise, vLookUv / 13.0 );
  lkNxy = vec2( 0.0 );
  if ( abs( N.y ) > 0.5 ) {
    diffuseColor.rgb = vec3( 0.2, 0.19, 0.18 ) * ( 0.7 + 0.6 * mB.g );
    lkRough = 0.94;
  } else {
    vec3 T = normalize( cross( vec3( 0.0, 1.0, 0.0 ), N ) );
    float haus = lkHash( vec2( floor( dot( vLookP, N ) * 0.5 + 0.27 ), floor( vColor.g * 37.0 ) + float( ART ) * 7.0 ) );
    float h1 = fract( haus * 17.3 ), h2 = fract( haus * 41.7 ), h3 = fract( haus * 93.1 );
    vec2 S = vec2( ART == 1 ? mix( 5.0, 8.0, h1 ) : ART == 2 ? mix( 3.4, 4.8, h1 ) : ART == 3 ? mix( 1.4, 2.2, h1 ) : ART == 4 ? mix( 4.6, 7.2, h1 ) : mix( 2.3, 3.4, h1 ), ART == 4 ? 4.2 : 3.3 );
    vec2 cell = floor( vLookUv / S ), f = vLookUv - cell * S, aa = max( fwidth( vLookUv ), vec2( 1e-3 ) ) * 0.6;
    float hz = lkHash( cell + haus * 57.0 ), hz2 = fract( hz * 61.7 );
    vec2 lo, hi;
    float tief = 0.24;
    if ( ART == 0 ) { float w = S.x * mix( 0.4, 0.56, h3 ); lo = vec2( ( S.x - w ) * 0.5, mix( 0.35, 0.95, step( 0.4, h2 ) ) ); hi = vec2( ( S.x + w ) * 0.5, 2.55 ); }
    else if ( ART == 1 ) { lo = vec2( 0.16, 0.95 ); hi = vec2( S.x - 0.16, 2.7 ); tief = 0.3; }
    else if ( ART == 2 ) { lo = vec2( 0.18, 0.12 ); hi = vec2( S.x - 0.18, S.y - 0.32 ); tief = 1.35; }
    else if ( ART == 4 ) { lo = vec2( 0.32, 0.42 ); hi = vec2( S.x - 0.32, 3.2 ); tief = 0.38; }
    else { lo = vec2( 0.035, 0.62 ); hi = vec2( S.x - 0.035, S.y - 0.04 ); tief = 0.05; }
    // Ferne Häuser: Raster geht weich in seine mittlere Farbe über, sonst flimmert es.
    float grob = smoothstep( 0.22, 0.6, max( aa.x / S.x, aa.y / S.y ) );
    vec2 q2 = lkIn( f, lo, hi, aa );
    float offen = mix( q2.x * q2.y, ( hi.x - lo.x ) * ( hi.y - lo.y ) / ( S.x * S.y ), grob );
    vec3 V = normalize( vLookP - cameraPosition );
    vec3 d = vec3( dot( V, T ), V.y, max( - dot( V, N ), 0.04 ) );
    vec3 L = vec3( dot( lookSunDir, T ), lookSunDir.y, dot( lookSunDir, N ) );
    // --- Wand ---
    vec4 fein = texture2D( lookNoise, vLookUv / 1.7 );
    vec3 putz = vColor.rgb * mix( vec3( 0.66, 0.62, 0.57 ), vec3( 0.7, 0.71, 0.72 ), h3 );
    if ( ART == 3 ) putz = mix( vec3( 0.06, 0.07, 0.08 ), vColor.rgb * 0.4, h2 );
    vec3 wand = putz * ( 0.8 + 0.28 * mB.g + 0.16 * ( fein.r - 0.5 ) );
    float rauh = ART == 3 ? 0.35 : 0.86;
    // Gesims über jedem Stock mit Schattenkante, Regenfahnen unter den Bänken, dunkler Sockel.
    float band = ART >= 3 ? 0.0 : ( 1.0 - smoothstep( 0.14, 0.14 + aa.y, f.y ) ) * step( 0.35, h1 );
    float kante = ART >= 3 ? 0.0 : ( 1.0 - smoothstep( 0.0, 0.1 + aa.y, S.y - f.y ) ) * step( 0.35, h1 );
    wand *= 1.0 + 0.12 * band - 0.42 * kante * ( 1.0 - grob );
    float fahne = smoothstep( 0.5, 0.8, texture2D( lookNoise, vec2( vLookUv.x / 1.1, vLookUv.y / 19.0 ) ).r );
    // Fahnen nur stellenweise und unter dem Gesims am stärksten, sonst wirkt die Wand gestreift
    wand *= 1.0 - 0.3 * fahne * ( ART == 3 ? 0.2 : ( 0.25 + 0.75 * smoothstep( 0.4, 0.66, mB.b ) ) * ( 0.45 + 0.55 * f.y / S.y ) );
    float gw = fract( haus * 11.3 ), ge = fract( haus * 29.7 ), nah = 1.0 - grob;
    if ( ART == 0 && gw > 0.3 ) {
      // Steinlagen: unten kräftige Quader mit versetzten Stoßfugen, darüber nur noch feine Lagerfugen
      float unten = step( cell.y, h2 < 0.5 ? 0.5 : 1.5 ), lage = vLookUv.y / 0.4125, lz = floor( lage );
      float lf = 1.0 - smoothstep( 0.012, 0.014 + aa.y * 1.6, min( fract( lage ), 1.0 - fract( lage ) ) * 0.4125 );
      float sq = vLookUv.x / 0.92 + 0.5 * mod( lz, 2.0 ), sf = ( 1.0 - smoothstep( 0.01, 0.012 + aa.x * 1.6, min( fract( sq ), 1.0 - fract( sq ) ) * 0.92 ) ) * unten;
      float sicht = 1.0 - smoothstep( 0.03, 0.12, aa.y );
      wand *= ( 1.0 - max( lf, sf ) * mix( 0.14, 0.44, unten ) * sicht ) * mix( 1.0, 0.9 + 0.2 * lkHash( vec2( floor( sq ), lz ) + haus ), unten * sicht );
    }
    if ( ART == 4 ) {
      // Schildband über dem Laden, je Geschäft eine andere Farbe, mit abgesetzter Leiste.
      vec3 sf = hz2 < 0.2 ? vec3( 0.05, 0.09, 0.075 ) : hz2 < 0.4 ? vec3( 0.16, 0.03, 0.035 ) : hz2 < 0.6 ? vec3( 0.03, 0.045, 0.08 ) : hz2 < 0.8 ? vec3( 0.42, 0.37, 0.28 ) : vec3( 0.035, 0.034, 0.033 );
      float sb = smoothstep( 0.2 - aa.x, 0.2 + aa.x, f.x ) * ( 1.0 - smoothstep( S.x - 0.2 - aa.x, S.x - 0.2 + aa.x, f.x ) );
      sf *= 0.85 + 0.3 * smoothstep( 3.82, 3.9, f.y );
      wand = mix( wand, sf * ( 0.85 + 0.3 * mB.g ), sb * smoothstep( 0.34 - aa.y, 0.34 + aa.y, f.y ) * ( 1.0 - smoothstep( 3.95 - aa.y, 3.95 + aa.y, f.y ) ) );
      wand *= 1.0 - 0.5 * sb * ( 1.0 - smoothstep( 0.0, 0.12 + aa.y, abs( f.y - 3.26 ) ) ) * ( 1.0 - grob );
    }
    if ( ART == 0 || ART == 1 ) {
      // Fensterbank steht vor: hell, darunter Schatten.
      float bx = smoothstep( lo.x - 0.1 - aa.x, lo.x - 0.1 + aa.x, f.x ) * ( 1.0 - smoothstep( hi.x + 0.1 - aa.x, hi.x + 0.1 + aa.x, f.x ) );
      float bank = bx * smoothstep( lo.y - 0.12 - aa.y, lo.y - 0.12 + aa.y, f.y ) * ( 1.0 - smoothstep( lo.y - aa.y, lo.y + aa.y, f.y ) );
      float unter = bx * smoothstep( lo.y - 0.34, lo.y - 0.12, f.y ) * ( 1.0 - smoothstep( lo.y - 0.13, lo.y - 0.12 + aa.y, f.y ) );
      wand = mix( wand, putz * 1.2, bank * ( 1.0 - grob ) );
      wand *= 1.0 - 0.45 * unter * ( 1.0 - grob );
      // Regen läuft an den Ecken der Bank ab und zieht dunkle Bahnen
      vec2 ec = vec2( min( abs( f.x - lo.x + 0.06 ), abs( f.x - hi.x - 0.06 ) ), lo.y - 0.12 - f.y );
      wand *= 1.0 - 0.34 * ( 1.0 - smoothstep( 0.03, 0.13, ec.x + 0.05 * fein.g ) ) * step( 0.0, ec.y ) * exp( - ec.y * ( 0.9 + 2.5 * hz2 ) ) * ( 1.0 - grob );
    }
    float stil = fract( haus * 7.9 ), laden = 0.0;
    if ( ART == 0 && stil <= 0.58 && ge < 0.88 ) {
      // Steinerne Einfassung um das Fenster, darüber eine vorstehende Verdachung, an manchen Häusern mit Giebel; der Schatten fällt auf die Wand darunter
      float rb = 0.12 + 0.07 * h2, vy = hi.y + rb, mitte = ( lo.x + hi.x ) * 0.5, halb = ( hi.x - lo.x ) * 0.5 + rb + 0.1;
      vec2 r1 = lkIn( f, lo - vec2( rb, 0.0 ), hi + rb, aa ), r2 = lkIn( f, lo - vec2( rb + 0.05, 0.0 ), hi + rb + 0.05, aa );
      float ra = r1.x * r1.y, vx = 1.0 - smoothstep( halb - aa.x, halb + aa.x, abs( f.x - mitte ) );
      wand *= 1.0 - 0.34 * max( 0.0, r2.x * r2.y - ra ) * nah;
      wand = mix( wand, putz * ( 1.08 + 0.2 * ( fein.r - 0.5 ) + 0.1 * mB.g ), ra * nah );
      if ( ge > 0.14 ) {
        wand *= 1.0 - 0.42 * vx * smoothstep( vy - 0.2, vy, f.y ) * step( f.y, vy ) * nah;
        float leiste = vx * smoothstep( vy - aa.y, vy + aa.y, f.y ) * ( 1.0 - smoothstep( vy + 0.14 - aa.y, vy + 0.14 + aa.y, f.y ) );
        if ( ge > 0.5 && mod( cell.y, 2.0 ) < 0.5 ) {
          float dach = vy + 0.14 + 0.32 * ( 1.0 - abs( f.x - mitte ) / halb ), gi = vx * smoothstep( vy + 0.14, vy + 0.14 + aa.y, f.y ) * ( 1.0 - smoothstep( dach - aa.y, dach + aa.y, f.y ) );
          wand = mix( wand, putz * mix( 0.72, 1.24, smoothstep( dach - 0.12 - aa.y, dach - 0.1 + aa.y, f.y ) ), gi * nah );
        }
        wand = mix( wand, putz * ( 1.06 + 0.24 * smoothstep( vy, vy + 0.14, f.y ) ), leiste * nah );
      }
    }
    if ( ART == 0 && stil > 0.58 ) {
      // Klappläden mit Lamellen neben dem Fenster, je Haus eine Farbe, einzelne geschlossen
      float lw = ( hi.x - lo.x ) * 0.5, sx = min( lo.x - 0.02 - f.x, f.x + lw - lo.x ), rx = min( f.x - hi.x - 0.02, hi.x + lw - f.x );
      float sy = min( f.y - lo.y, hi.y - f.y ), auf = smoothstep( - aa.y, aa.y, sy ) * max( smoothstep( - aa.x, aa.x, sx ), smoothstep( - aa.x, aa.x, rx ) );
      laden = step( hz2, 0.16 ) * q2.x * q2.y;
      vec3 lf = stil < 0.7 ? vec3( 0.07, 0.13, 0.11 ) : stil < 0.8 ? vec3( 0.13, 0.18, 0.22 ) : stil < 0.9 ? vec3( 0.2, 0.11, 0.07 ) : vec3( 0.42, 0.4, 0.35 );
      lf *= ( 0.8 + 0.4 * fein.b ) * ( 1.0 - 0.45 * smoothstep( 0.35, 0.5, abs( fract( f.y / 0.085 ) - 0.5 ) ) * ( 1.0 - smoothstep( 0.02, 0.05, aa.y ) ) );
      wand = mix( wand, lf, auf );
      wand *= 1.0 - 0.4 * ( 1.0 - smoothstep( 0.0, 0.1, abs( min( sx, rx ) ) ) ) * ( 1.0 - auf ) * step( - 0.02, sy ) * ( 1.0 - grob ) * step( - 0.12, max( sx, rx ) );
      putz = mix( putz, lf, laden );
    }
    if ( ART == 0 && stil < 0.4 && h2 > 0.3 && hz2 < 0.42 && grob < 0.9 ) {
      // Markisen: Je Haus eine Farbe, nur über einzelnen Fenstern, mit gewelltem Saum und Schatten darunter
      float mx = lkIn( f, lo - 0.14, hi + 0.14, aa ).x, saum = hi.y - 0.74 - 0.05 * abs( sin( f.x * 13.0 ) );
      float mark = mx * smoothstep( saum - aa.y, saum + aa.y, f.y ) * ( 1.0 - smoothstep( hi.y + 0.1 - aa.y, hi.y + 0.1 + aa.y, f.y ) ) * ( 1.0 - grob );
      vec3 mf = h3 < 0.3 ? vec3( 0.34, 0.07, 0.05 ) : h3 < 0.55 ? vec3( 0.07, 0.15, 0.12 ) : h3 < 0.8 ? vec3( 0.46, 0.34, 0.16 ) : vec3( 0.1, 0.14, 0.24 );
      float str = smoothstep( 0.5 - aa.x * 5.0, 0.5 + aa.x * 5.0, abs( fract( f.x / 0.32 ) - 0.5 ) * 2.0 );
      mf = mix( mf, vec3( 0.56, 0.53, 0.46 ), h1 > 0.4 ? mix( str, 0.5, smoothstep( 0.05, 0.12, aa.x ) ) : 0.0 );
      wand = mix( wand * ( 1.0 - 0.35 * mx * smoothstep( 0.5, 0.0, saum - f.y ) * step( f.y, saum ) ), mf * ( 0.72 + 0.4 * ( f.y - saum ) ) * ( 0.85 + 0.3 * fein.g ), mark );
      offen *= 1.0 - mark;
    }
    // --- Öffnung ---
    vec2 g = f + d.xy / d.z * tief;
    vec3 innen = vec3( 0.02 );
    float glas = 1.0;
    vec3 raum = vec3( 0.0 );
    bool laib = grob < 0.5 && ( any( lessThan( g, lo ) ) || any( greaterThan( g, hi ) ) );
    float sonne = 1.0;
    if ( L.z > 0.01 ) {
      vec2 s = ( laib ? f : g ) + L.xy / L.z * tief * ( laib ? 0.5 : 1.0 );
      vec2 sa = smoothstep( lo - 0.03, lo + 0.03, s ) * ( 1.0 - smoothstep( hi - 0.03, hi + 0.03, s ) );
      sonne = mix( 0.3, 1.0, sa.x * sa.y );
    }
    if ( laden > 0.5 ) { innen = putz * 0.95; glas = 0.0; }
    else if ( laib ) { innen = putz * ( g.y < lo.y ? 0.95 : g.y > hi.y ? 0.34 : 0.62 ) * sonne; glas = 0.0; }
    else {
      vec2 w = hi - lo, u = ( g - lo ) / w;
      float n = ART == 1 ? floor( w.x / 1.35 + 0.5 ) : ART == 3 ? 1.0 : ART == 2 ? 3.0 : ART == 4 ? floor( w.x / 1.7 + 0.5 ) : stil < 0.22 ? 1.0 : stil < 0.4 ? 3.0 : 2.0;
      vec2 r = vec2( min( fract( u.x * n ), 1.0 - fract( u.x * n ) ) * w.x / n, min( g.y - lo.y, hi.y - g.y ) );
      float rahmen = ( 1.0 - smoothstep( 0.035, 0.035 + aa.x * 1.4, r.x ) ) + ( 1.0 - smoothstep( 0.045, 0.045 + aa.y * 1.4, r.y ) );
      if ( ART == 0 ) rahmen += ( 1.0 - smoothstep( 0.02, 0.02 + aa.y * 1.4, abs( g.y - ( stil < 0.4 ? ( lo.y + hi.y ) * 0.5 : hi.y - 0.62 ) ) ) ) * step( 0.06, abs( stil - 0.52 ) );
      rahmen = clamp( rahmen, 0.0, 1.0 ) * ( 1.0 - grob );
      vec3 rf = ART == 3 ? vec3( 0.05, 0.055, 0.06 ) : h2 > 0.5 ? vec3( 0.46, 0.44, 0.4 ) : vec3( 0.07, 0.065, 0.06 );
      // Zimmer dahinter: Rückwand, Seiten, Decke, Boden; ein Vorhang oder Rollo hängt verschieden tief.
      // Eine Wohnung oder Bürofläche reicht über mehrere Fenster: gleiche Wände, gleiches Licht, gleiche Lampe, dann eine Trennwand.
      float sp = ART == 3 ? 3.0 + floor( 3.0 * h2 ) : ART == 1 ? 2.0 : ART == 4 ? 1.0 : 1.0 + step( 0.45, lkHash( vec2( cell.y, haus * 13.0 ) ) );
      float rx0 = floor( cell.x / sp ), im = cell.x - rx0 * sp, rz = lkHash( vec2( rx0 * 3.7 + 0.5, cell.y ) + haus * 57.0 ), rz2 = fract( rz * 61.7 ), rz3 = fract( rz * 23.3 );
      vec3 room = vec3( S.x * sp, ART >= 2 ? S.y : 2.76 + 0.54 * rz3, ( ART == 0 ? 3.2 : 4.0 ) + 2.6 * rz2 );
      vec3 p0 = vec3( g.x + im * S.x, g.y, 0.0 );
      vec3 t3 = vec3( d.x > 0.0 ? ( room.x - p0.x ) / d.x : - p0.x / min( d.x, -1e-4 ), d.y > 0.0 ? ( room.y - p0.y ) / d.y : - p0.y / min( d.y, -1e-4 ), room.z / d.z );
      float t = max( 0.0, min( t3.x, min( t3.y, t3.z ) ) );
      vec3 q = p0 + d * t;
      float dep = clamp( q.z / room.z, 0.0, 1.0 );
      vec3 col = rz2 < 0.3 ? vec3( 0.6, 0.52, 0.42 ) : rz2 < 0.55 ? vec3( 0.45, 0.5, 0.52 ) : rz2 < 0.75 ? vec3( 0.58, 0.55, 0.5 ) : rz2 < 0.88 ? vec3( 0.5, 0.33, 0.24 ) : vec3( 0.3, 0.4, 0.34 );
      if ( t == t3.z ) col = mix( vec3( 1.0 ), col * 1.7, 0.6 ) * textureLod( lkInterior, vec2( ( fract( q.x / S.x * 0.98 ) + floor( fract( ( rz + 0.31 * floor( q.x / S.x ) ) * 9.0 ) * 4.0 ) ) * 0.25, q.y / room.y ), 1.0 ).rgb;
      else if ( t == t3.y ) col *= d.y > 0.0 ? 0.8 : 0.36;
      else col *= 0.52;
      // Leuchtband an der Decke; halb im Zimmer stehen Regale, Lehnen und Pflanzen dunkel vor der hellen Rückwand, darüber hängt eine Lampe
      // Jede Wohnung hat ihr eigenes Deckenlicht: Leuchtband quer, Leuchtfelder, runde Einbaustrahler oder keins
      float band2 = 0.0;
      if ( t == t3.y && d.y > 0.0 ) {
        if ( rz3 < 0.22 ) band2 = 1.0 - smoothstep( 0.06, 0.12, abs( q.z / room.z - 0.45 ) );
        else if ( rz3 < 0.46 ) { vec2 lf = abs( fract( vec2( q.x / 2.1, q.z / 1.7 ) ) - 0.5 ); band2 = ( 1.0 - smoothstep( 0.2, 0.25, lf.x ) ) * ( 1.0 - smoothstep( 0.2, 0.25, lf.y ) ); }
        else if ( rz3 < 0.72 ) band2 = 1.3 * ( 1.0 - smoothstep( 0.1, 0.3, length( fract( vec2( q.x / 1.25, q.z / 1.25 ) ) - 0.5 ) ) );
      }
      float zm = room.z * ( 0.26 + 0.2 * rz2 ), mob = 0.0, birne = 0.0;
      if ( q.z > zm && grob < 0.9 ) {
        vec2 m2 = p0.xy + d.xy * ( zm / d.z );
        float mh = lkHash( vec2( floor( m2.x / ( 0.5 + 0.35 * rz2 ) ) + floor( rz * 91.0 ), floor( rz2 * 83.0 ) ) );
        float mo = lo.y + ( mh < 0.36 ? -0.2 : mh < 0.72 ? 0.25 + 0.5 * fract( mh * 7.0 ) : 0.85 + 0.75 * fract( mh * 13.0 ) );
        mob = 1.0 - smoothstep( mo - aa.y, mo + aa.y, m2.y );
        // In jeder dritten Wohnung steht jemand am Fenster: Kopf, Hals und Schultern vor der hellen Wand
        float wer = fract( rz * 77.0 );
        if ( ART != 4 && wer < 0.34 ) {
          vec2 pq = p0.xy + d.xy * ( 0.35 / d.z ) - vec2( room.x * ( 0.16 + 2.0 * wer ), lo.y + 0.95 );
          float sch = pq.y - 0.46 + 1.9 * pq.x * pq.x;
          mob = max( mob, max( 1.0 - smoothstep( 0.115, 0.115 + aa.y * 2.0, length( ( pq - vec2( 0.03, 0.66 ) ) * vec2( 1.2, 0.92 ) ) ), max( ( 1.0 - smoothstep( 0.0, aa.y * 2.0, sch ) ) * ( 1.0 - smoothstep( 0.24, 0.24 + aa.x * 2.0, abs( pq.x ) ) ), step( abs( pq.x ), 0.05 ) * step( pq.y, 0.6 ) ) ) );
        }
        if ( ART != 3 && ( ART == 4 || rz3 > 0.6 ) ) birne = 1.0 - smoothstep( 0.6, 1.0 + aa.y * 4.0, length( ( m2 - vec2( room.x * ( 0.3 + 0.4 * rz2 ), 1.9 + 0.35 * rz3 ) ) * vec2( 4.6, 7.0 ) ) );
      }
      float an = ART == 4 ? 0.75 + 0.5 * hz : step( 1.0 - lookFenster.x, rz );
      float vor = fract( hz * 29.0 ), rollo = ART == 4 || vor < 0.35 ? 0.0 : vor < 0.58 ? fract( hz * 71.0 ) * 0.75 : 0.0;
      // Am Glasturm fasst eine Mietfläche mehrere Achsen: ganze Zeilen stehen mit Jalousien zu, andere sind leer und dunkel
      if ( ART == 3 ) { float mf = lkHash( vec2( floor( cell.x / 4.0 + 3.0 * h1 ), cell.y + haus * 19.0 ) ); rollo = mf < 0.24 ? 0.55 + 0.45 * fract( mf * 37.0 ) : hz < 0.12 ? 1.0 : 0.0; }
      float zu = step( 1.0 - rollo, u.y );
      float gard = ART != 4 && vor > ( ART == 3 ? 0.72 : 0.52 ) ? step( 0.2 + 0.2 * hz2, abs( u.x - 0.5 + 0.12 * ( hz2 - 0.5 ) ) ) : 0.0;
      vec3 stoff = mix( vec3( 0.62, 0.6, 0.55 ), vec3( 0.5, 0.42, 0.34 ), hz2 ) * ( 0.8 + 0.25 * sin( u.x * w.x * 40.0 ) * gard );
      // Büroetagen leuchten stockweise neutral, Wohnungen einzeln: Stehlampe, Deckenlicht, selten ein Fernseher. Jedes Zimmer verschieden hell
      float buero = ART == 1 || ART == 3 ? step( 0.6, lkHash( vec2( cell.y, haus * 31.0 ) ) ) : 0.0, wt = fract( rz * 43.0 );
      vec3 warm = mix( wt < 0.45 ? vec3( 1.0, 0.6, 0.31 ) : wt < 0.92 ? vec3( 1.0, 0.75, 0.48 ) : vec3( 0.42, 0.6, 0.95 ), mix( vec3( 0.86, 0.88, 0.8 ), vec3( 1.0, 0.76, 0.46 ), smoothstep( 1.0, 1.6, lookFenster.y ) ), buero * 0.8 ) * ( ART == 4 ? 1.0 : mix( 0.3 + 0.85 * wt, 0.62, buero ) );
      // Lampe im Raum: hell um ihren Ort, die Ecken fallen ab
      vec3 lz = q / room - vec3( 0.3 + 0.4 * rz2, mix( 0.88, 0.42, step( wt, 0.45 ) ), 0.6 );
      warm *= 0.5 + 1.3 * exp( - dot( lz, lz ) * 7.0 );
      warm *= mix( vec3( 1.0 ), vec3( 1.2, 0.84, 0.52 ), smoothstep( 1.0, 1.6, lookFenster.y ) * step( 0.2, rz2 ) ) * ( 1.0 + 0.22 * smoothstep( 1.0, 1.4, lookFenster.y ) );
      // Tageslicht fällt vom Fenster her ein: vorn hell, hinten fast schwarz. Daran liest man die Tiefe.
      float tag = 0.24 * exp( - dep * 3.4 ) * sonne;
      raum = col * ( tag + an * ( ART == 4 ? 0.3 + 0.7 * lookFenster.y : lookFenster.y ) * warm * ( 1.0 - 0.3 * dep ) * ( 1.0 + 1.5 * band2 ) );
      raum = mix( raum, raum * 0.16, mob ) + an * lookFenster.y * warm * birne * 0.9;
      float haengt = max( zu, gard );
      // Jalousie: feine Lamellen, oben von der Deckenlampe heller, unten steht als weicher Schatten, was auf der Fensterbank liegt. Jeder Raum verschieden hell
      if ( ART == 1 || ART == 3 ) {
        float lam = mix( 0.8, 0.62 + 0.38 * smoothstep( 0.1, 0.5, abs( fract( f.y * 11.0 ) - 0.5 ) * 2.0 ), 1.0 - smoothstep( 0.02, 0.06, aa.y ) );
        float bank2 = 1.0 - 0.5 * smoothstep( 0.05, 0.0, u.y - 0.1 - 0.22 * hz2 * step( 0.45, hz ) * step( abs( u.x - 0.3 - 0.4 * hz ), 0.16 ) );
        stoff *= lam * mix( 0.62, 1.12, u.y ) * ( 0.7 + 0.5 * hz2 ) * bank2;
      }
      raum = mix( raum, stoff * ( 0.05 * sonne + an * lookFenster.y * 0.5 * warm ), haengt );
      raum = mix( raum, vec3( 0.035 ) + an * lookFenster.y * 0.32 * warm, grob );
      innen = mix( ART == 3 ? vec3( 0.03, 0.036, 0.04 ) : vec3( 0.024 ), stoff * 0.35, haengt * ( 1.0 - grob ) );
      innen = mix( innen, rf * sonne, rahmen );
      raum *= 1.0 - rahmen;
      glas = 1.0 - rahmen;
      // Jede Scheibe hängt ein wenig anders: Spiegelungen brechen an den Rahmen.
      lkNxy = ( vec2( hz, hz2 ) - 0.5 ) * 0.045 * glas * offen + ( texture2D( lookNoise, vLookUv / 4.0 ).rg - 0.5 ) * 0.03 * glas * offen;
    }
    if ( ART == 2 ) {
      // Brüstung vor der Loggia: Glas, Stäbe oder geschlossene Platte, je Haus.
      float hoch = ( 1.0 - smoothstep( 1.12 - aa.y, 1.12 + aa.y, f.y ) ) * q2.x * smoothstep( lo.y - aa.y, lo.y + aa.y, f.y ) * ( 1.0 - grob );
      float lauf = hoch * smoothstep( 1.05 - aa.y, 1.05 + aa.y, f.y );
      if ( h3 < 0.4 ) { innen = mix( innen, putz * 1.05, hoch ); raum *= 1.0 - hoch; glas *= 1.0 - hoch; }
      else {
        float stab = h3 < 0.7 ? mix( 1.0 - smoothstep( 0.012, 0.012 + aa.x, abs( fract( f.x / 0.13 ) - 0.5 ) * 0.13 ), 0.2, smoothstep( 0.03, 0.09, aa.x ) ) : 0.18;
        float m = max( lauf, stab * hoch );
        innen = mix( innen, vec3( 0.12, 0.125, 0.13 ), m ); raum *= 1.0 - m; if ( h3 < 0.7 ) glas *= 1.0 - m;
      }
    }
    // Scheiben spiegeln Himmel und Nachbarhäuser deutlich, hinter Vorhängen weniger
    glas *= offen;
    // Im Glas steht die Stadt gegenüber: dunkle Häuser bis zu ihrer Dachkante, darüber freier Himmel. Jede Scheibe versetzt sie ein wenig.
    vec3 R = reflect( V, N );
    float hw = dot( normalize( R.xz + 1e-4 ), T.xz ) * 9.0 + dot( vLookP, T ) * 0.03 + ( hz - 0.5 ) * 0.22, hs = R.y + vLookP.y * 0.006 + ( hz2 - 0.5 ) * 0.05;
    float dachk = 0.05 + 0.3 * lkHash( vec2( floor( hw ), 3.0 ) ) + 0.1 * lkHash( vec2( floor( hw * 2.7 ), 8.0 ) );
    float gegen = ( 1.0 - smoothstep( dachk - 0.02, dachk + 0.02, hs ) ) * ( ART == 4 ? 0.4 : 1.0 );
    vec3 spieg = mix( ART == 3 ? vec3( 0.5, 0.58, 0.64 ) : vec3( 0.34, 0.41, 0.47 ), vec3( 0.07, 0.075, 0.08 ) * ( 0.7 + 0.9 * lkHash( vec2( floor( hw ), 5.0 ) ) ), gegen );
    float sch = 1.0;
    if ( ART == 3 ) {
      // Mietflächen, Technikstockwerke und einzeln getauschte Scheiben spiegeln verschieden stark, sonst wirkt der Turm wie ein Gitternetz
      float block = lkHash( vec2( floor( cell.x / 4.0 + 3.0 * h1 ), floor( cell.y / 2.0 ) + haus * 23.0 ) );
      sch = mix( 0.22, 1.0, block * block ) * mix( 0.7, 1.1, hz ) * ( 1.0 - 0.6 * step( 0.92, lkHash( vec2( cell.y, haus * 71.0 ) ) ) );
      sch = mix( sch, 0.55, grob );
      spieg *= sch;
    }
    // Von vorn sieht man durch die Scheibe ins Zimmer, erst schräg spiegelt sie voll. Beschichtetes Turmglas spiegelt immer kräftig.
    float schraeg = 1.0 - clamp( d.z, 0.0, 1.0 ), fres = mix( ART == 3 ? 0.58 : 0.24, 1.0, schraeg * schraeg * ( 1.5 - 0.5 * schraeg ) );
    fres = mix( fres, 0.72, grob );
    innen = mix( innen, spieg, 0.8 * fres * glas );
    lkMetal = 0.7 * glas * fres;
    // Der helle Himmel und die Sonne stehen als Glanz in den Scheiben, jede kippt ein wenig anders: So blitzen einzelne Fenster auf.
    vec3 Rs = normalize( R + vec3( hz - 0.5, ( hz2 - 0.5 ) * 0.7, fract( hz * 13.0 ) - 0.5 ) * 0.1 );
    float sg = max( dot( Rs, lookSunDir ), 0.0 );
    vec3 glanz = ( lookSky( normalize( vec3( Rs.x, abs( Rs.y ) + 0.02, Rs.z ) ) ) * ( ART == 3 ? 0.27 : 0.12 ) + lookSunGlow * ( 2.6 * pow( sg, 260.0 ) + 0.34 * pow( sg, 14.0 ) ) ) * ( 1.0 - gegen ) * glas * ( 0.65 + 0.7 * hz2 ) * sch * mix( 0.6, 1.0, fres );
    diffuseColor.rgb = mix( wand, innen, offen );
    lkRoom = raum * offen + glanz;
    // Nachts steigt der Schein von Laternen und Läden an den Häusern hoch, ungleichmäßig wie Lichtkegel, und die Ziegel saufen oben ab
    float nacht = smoothstep( 1.0, 1.4, lookFenster.y ), kegel = 0.55 + 0.45 * cos( ( dot( vLookP, T ) + haus * 5.0 ) * 0.42 );
    lkRoom += nacht * smoothstep( -6.0, -2.0, vLookP.y ) * wand * ( 1.0 - 0.8 * offen ) * vec3( 1.0, 0.58, 0.28 ) * ( 0.95 * kegel * exp( - max( vLookP.y - 2.0, 0.0 ) / 5.5 ) + 0.16 * exp( - max( vLookP.y, 0.0 ) / 22.0 ) );
    diffuseColor.rgb *= 1.0 - nacht * 0.4 * smoothstep( 4.0, 40.0, vLookP.y );
    lkRough = mix( rauh, mix( 0.6, 0.07, step( 0.01, glas ) ), offen );
    if ( lookDebug.x > 0.5 ) { diffuseColor.rgb = vec3( 0.5 ); lkRoom = vec3( 0.0 ); }
  }
}
`;
