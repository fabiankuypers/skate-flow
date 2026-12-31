/** src/look/karst.ts: Bewuchs und Regenläufer der Karsttürme im Meer. Steht in der farbe des Kalksteins; wer die im Theme ersetzt, hängt ihn an. */

/** Dunst auf den Felsen im Meer: wenig, weiter draußen etwas mehr. */
const KLAR = '0.42 + 0.3 * smoothstep( 260.0, 420.0, distance( vLookP, cameraPosition ) )';

export const KARST = /* glsl */ `  // Karsttürme (Ton blauer als rot, siehe weit/bau.ts) sind zugewachsen: Laub auf allem, was flacher liegt, in Fahnen über die Bänder, dazwischen schwarze und rostige Läufer
  float karst = smoothstep( 1.02, 1.045, vColor.b / max( vColor.r, 1e-3 ) );
  if ( karst > 0.0 ) {
    lkDunst = mix( 1.0, ${KLAR}, karst );
    float s = vLookP.x + vLookP.z, d = vLookP.x - vLookP.z, n0 = texture2D( lookNoise, vec2( s / 46.0, vLookP.y / 38.0 + d / 90.0 ) ).g, n1 = texture2D( lookNoise, vec2( s / 11.0, vLookP.y / 14.0 ) ).b, n2 = texture2D( lookNoise, vec2( s / 3.1, vLookP.y / 2.6 ) ).r;
    float laub = smoothstep( 0.5, 0.62, 0.5 * n0 + 0.3 * n1 + 0.2 * n2 + 0.34 * smoothstep( 0.1, 0.75, lkGn.y ) - 0.02 ) * smoothstep( 0.24, 0.4, vColor.b );
    a = mix( a, a * vec3( 1.12, 0.8, 0.55 ), 0.55 * smoothstep( 0.56, 0.7, texture2D( lookNoise, vec2( s / 17.0 + 0.4, vLookP.y / 120.0 ) ).b ) * karst );
    a = mix( a, mix( vec3( 0.022, 0.04, 0.012 ), vec3( 0.085, 0.13, 0.035 ), smoothstep( 0.3, 0.72, 0.55 * n2 + 0.45 * n1 ) ), 0.94 * laub * karst );
  }
`;

/** Büsche auf den Felsen (Ton grau, aber blauer als rot) bekommen denselben Dunst wie ihr Fels. */
export const KARST_LAUB = /* glsl */ `
  if ( abs( vColor.g - vColor.r ) < 0.004 && vColor.b > vColor.r * 1.06 ) { lkDunst = ${KLAR}; diffuseColor.rgb *= vec3( 0.34, 0.38, 0.22 ); }`;
