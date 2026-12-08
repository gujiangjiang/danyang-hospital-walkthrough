import * as THREE from 'three';

export function installDsaLighting(group, floor, { material, locations, baseIntensity }) {
  const lamps = locations.map(({ x, z }) => {
    const light = new THREE.SpotLight(0xf1fff9, 1.7, 5, 1.04, .65);
    light.position.set(x, floor.ceiling - .16, z);
    light.target.position.set(x, 0, z);
    group.add(light, light.target);
    return light;
  });
  group.userData.dsaRoomLighting = { brightness: 1, lamps, material, baseIntensity,
    setBrightness(value) {
      this.brightness = value; material.emissiveIntensity = baseIntensity * value;
      lamps.forEach(light => { light.intensity = 1.7 * value; });
    } };
}
