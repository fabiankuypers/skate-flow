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
	// Fester 5x5-Kegel aus neun gefilterten Proben: weich und ohne Rauschen.
	float lookPcf( sampler2DShadow m, vec2 size, float bias, float spread, vec4 c ) {
		c.xyz /= c.w;
		c.z += bias;
		if ( c.x <= 0.002 || c.x >= 0.998 || c.y <= 0.002 || c.y >= 0.998 || c.z >= 1.0 ) return 1.0;
		vec2 t = spread / size;
		float s = 4.0 * texture( m, c.xyz );
		s += 2.0 * ( texture( m, c.xyz + vec3( t.x, 0.0, 0.0 ) ) + texture( m, c.xyz - vec3( t.x, 0.0, 0.0 ) )
			+ texture( m, c.xyz + vec3( 0.0, t.y, 0.0 ) ) + texture( m, c.xyz - vec3( 0.0, t.y, 0.0 ) ) );
		s += texture( m, c.xyz + vec3( t.x, t.y, 0.0 ) ) + texture( m, c.xyz + vec3( - t.x, t.y, 0.0 ) )
			+ texture( m, c.xyz + vec3( t.x, - t.y, 0.0 ) ) + texture( m, c.xyz - vec3( t.x, t.y, 0.0 ) );
		return s * 0.0625;
	}
#endif
`;

const MARK = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
const PAIR = /* glsl */ `
#if ( NUM_DIR_LIGHTS == 2 ) && defined( RE_Direct ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && defined( SHADOWMAP_TYPE_PCF )

	float lookSunVis = 1.0;
	{
		DirectionalLight lookSun = directionalLights[ 0 ];
		getDirectionalLightInfo( lookSun, directLight );
		if ( receiveShadow ) {
			lookSunVis = min(
				lookPcf( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] ),
				lookPcf( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ) );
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
