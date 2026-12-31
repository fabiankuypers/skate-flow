/**
 * src/look/chunks.ts: ein einziger Eingriff in three's Lichtschleife. Hat eine Szene genau zwei
 * Richtungslichter mit Schatten, sind sie ein Paar: Licht 0 ist die Sonne mit eingefrorenem
 * Schattenbild der ganzen Map, Licht 1 trägt nur den bewegten Schatten (Fahrer, Figuren) und
 * leuchtet selbst nicht. Die Sonne wird einmal mit dem Minimum beider Sichtbarkeiten multipliziert.
 * Alle anderen Szenen (ein Licht) nehmen unverändert den Weg von three.
 */

import { ShaderChunk } from 'three';

const PCF = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && defined( SHADOWMAP_TYPE_PCF )
	// Fester 5x5-Kegel aus neun gefilterten Proben: weich und ohne Rauschen. Erst Mitte und Ecken: Sind die sich einig,
	// liegt der Punkt ganz im Licht oder ganz im Schatten, und die übrigen vier Proben sagen dasselbe.
	float lookPcf( sampler2DShadow m, vec2 size, float bias, float spread, vec4 c ) {
		c.xyz /= c.w;
		c.z += bias;
		if ( c.x <= 0.002 || c.x >= 0.998 || c.y <= 0.002 || c.y >= 0.998 || c.z >= 1.0 ) return 1.0;
		vec2 t = spread / size;
		float mitte = textureLod( m, c.xyz, 0.0 );
		float ecken = textureLod( m, c.xyz + vec3( t.x, t.y, 0.0 ), 0.0 ) + textureLod( m, c.xyz + vec3( - t.x, t.y, 0.0 ), 0.0 )
			+ textureLod( m, c.xyz + vec3( t.x, - t.y, 0.0 ), 0.0 ) + textureLod( m, c.xyz - vec3( t.x, t.y, 0.0 ), 0.0 );
		if ( mitte + ecken <= 0.0 ) return 0.0;
		if ( mitte + ecken >= 5.0 ) return 1.0;
		float kanten = textureLod( m, c.xyz + vec3( t.x, 0.0, 0.0 ), 0.0 ) + textureLod( m, c.xyz - vec3( t.x, 0.0, 0.0 ), 0.0 )
			+ textureLod( m, c.xyz + vec3( 0.0, t.y, 0.0 ), 0.0 ) + textureLod( m, c.xyz - vec3( 0.0, t.y, 0.0 ), 0.0 );
		return ( 4.0 * mitte + 2.0 * kanten + ecken ) * 0.0625;
	}
	// Lage im Schattenbild je Bildpunkt statt je Ecke: acht Zahlen weniger, die der Grafikchip für Millionen Ecken zwischenlagern muss.
	#ifdef FLAT_SHADED
	#define LOOK_SCHATTENORT( i ) vDirectionalShadowCoord[ i ]
	#else
	uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
	#define LOOK_SCHATTENORT( i ) ( directionalShadowMatrix[ i ] * vec4( cameraPosition + ( normalize( vNormal ) * directionalLightShadows[ i ].shadowNormalBias - vViewPosition ) * mat3( viewMatrix ), 1.0 ) )
	#endif
#endif
`;

const MARK = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
const PAIR = /* glsl */ `
#if ( NUM_DIR_LIGHTS == 2 ) && defined( RE_Direct ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && defined( SHADOWMAP_TYPE_PCF )

	float lookSunVis = 1.0;
	{
		DirectionalLight lookSun = directionalLights[ 0 ];
		getDirectionalLightInfo( lookSun, directLight );
		// Von der Sonne abgewandt kommt ohnehin nichts an: keine Proben. Laub braucht den Wert auch von hinten (Gegenlicht).
		#if defined( LK_STAUDE )
		if ( receiveShadow && ( lkBlatt > 0.5 || dot( geometryNormal, directLight.direction ) > 0.0 ) ) {
		#elif ! defined( LK_LAUB ) && ! defined( USE_CLEARCOAT )
		if ( receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) {
		#else
		if ( receiveShadow ) {
		#endif
			lookSunVis = lookPcf( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, LOOK_SCHATTENORT( 0 ) );
			// Im Schatten der Karte ändert der Schatten der Figur nichts mehr
			if ( lookSunVis > 0.0 ) lookSunVis = min( lookSunVis, lookPcf( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, LOOK_SCHATTENORT( 1 ) ) );
		}
		// Wolkenschatten: große weiche Flecken, die langsam über die Welt ziehen. Stärke und Zeit kommen über zwei Zahlen, die dieser Weg sonst nicht braucht (scene.ts).
		float lookWolke = 1.0 - directionalLightShadows[ 0 ].shadowIntensity;
		if ( lookWolke * lookSunVis > 0.0 ) {
			vec2 q = cameraPosition.xz + ( geometryPosition * mat3( viewMatrix ) ).xz + ( directionalLightShadows[ 1 ].shadowIntensity - 1.0 ) * vec2( 1.1, 0.7 );
			float w = sin( q.x / 15.0 + 1.6 * sin( q.y / 27.0 ) ) + sin( q.y / 19.0 + 1.4 * sin( q.x / 33.0 + 1.0 ) );
			w += 0.32 * sin( q.x / 6.1 + q.y / 9.0 + 2.0 * w );
			lookSunVis *= 1.0 - lookWolke * smoothstep( 0.72, 1.12, w );
		}
		directLight.color *= lookSunVis;
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}

#elif ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )`;

let done = false;

/** Einmal vor dem ersten Shaderbau aufrufen (mehrfach ist harmlos). */
export function installLookChunks(): void {
  if (done) return;
  done = true;
  const src = ShaderChunk.lights_fragment_begin;
  if (!src.includes(MARK)) {
    console.warn('look: Lichtschleife von three hat sich geändert, Schattenpaar bleibt aus');
    return;
  }
  ShaderChunk.lights_fragment_begin = src.replace(MARK, PAIR);
  ShaderChunk.shadowmap_pars_fragment = `${ShaderChunk.shadowmap_pars_fragment}\n${PCF}`;
}
