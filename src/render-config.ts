/** Shared art direction and GPU budgets; neither tier changes the simulation clock. */
export const renderSettings = {
 asciiFloorEnabled: false,
 exposure: .98,
 hemisphereIntensity: .65,
 sun: { color: 0xffd6ad, intensity: 3.0 },
 windowReflection: { color: 0xffdfb8, intensity: 3.0 },
 environmentIntensity: .5,
 bloom: { strength: .065, radius: .12, threshold: 2.5 },
 atmosphere: { dustCount: 32, dustOpacity: .07, grainOpacity: .012 },
 standard: { pixelRatio: 1.5, shadowSize: 2048, transmissionScale: .75, smaa: true, bloom: true },
 lowPower: { pixelRatio: 1, shadowSize: 1024, transmissionScale: .5, smaa: false, bloom: false },
};
