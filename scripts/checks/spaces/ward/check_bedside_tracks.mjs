import { blocksOpening, openingClearances } from '../../../../src/scene/spatial/opening-clearance.js';

export function checkBedsideTracks(h, THREE, inPolygon) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { wardBeds: 0, isolationBeds: 0, IVTracks: 0, railSamples: 0 };
  const up = new THREE.Vector3(0, 1, 0), point = new THREE.Vector3();
  const checkFits = (object, poly, top) => {
    assert(Math.abs(new THREE.Box3().setFromObject(object, true).max.y - top) < .002, '顶轨须接吊顶：' + object.name);
    object.traverse(mesh => {
      if (!mesh.isMesh) return;
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
        assert(inPolygon(poly, point.x, point.z), '床旁吊装件越过原房间边界：' + object.name);
      }
    });
  };
  const checkIV = (world, object, poly, bag) => {
    assert(object?.userData.ceilingAttachment === 'medical', '须使用独立吊装输液顶轨');
    checkFits(object, poly, world.floor.y + world.floor.ceiling);
    const trolley = object.children.find(child => child.userData.ivTrackTrolley);
    let hooks = 0;
    trolley?.traverse(o => { if (o.userData.ivHook) hooks++; });
    assert(hooks === 4 && Boolean(trolley.userData.ivBag) === bag
      && new THREE.Box3().setFromObject(object, true).min.y > world.floor.y + 1.75, '四钩滑车、输液袋或床旁净高错误：' + object.name);
    result.IVTracks++;
  };

  h.scene.updateMatrixWorld(true);
  for (const [index, count] of [[1, 3], [2, 46]]) {
    const world = h.built[index], { group, floor } = world;
    const beds = [], tracks = [], cabinets = [];
    group.traverse(o => {
      if (o.userData.patientBed?.room && o.userData.patientBed.resusNumber === null) beds.push(o);
      if (o.userData.bedsideTrack) tracks.push(o);
      if (o.userData.bedsideCabinet?.room) cabinets.push({ tag: o.userData.bedsideCabinet, box: new THREE.Box3().setFromObject(o, true) });
    });
    assert(beds.length === count && tracks.length === count * 2, '普通病房和成人隔离须逐床配一套围帘与输液顶轨');
    const top = floor.y + floor.ceiling, doors = openingClearances(floor);
    for (const bed of beds) {
      const { room, number } = bed.userData.patientBed;
      const label = room + '-' + number;
      const poly = floor.rooms.find(poly => inPolygon(poly, bed.position.x, bed.position.z));
      const pair = tracks.filter(o => o.userData.bedsideTrack.room === room && o.userData.bedsideTrack.number === number);
      const curtain = pair.find(o => o.userData.bedsideTrack.role === 'curtain');
      const iv = pair.find(o => o.userData.bedsideTrack.role === 'iv');
      assert(pair.length === 2 && curtain && iv, '每床须有两种独立顶轨：' + label);
      checkFits(curtain, poly, top);
      checkIV(world, iv, poly, true);

      const ivSide = bed.worldToLocal(iv.getWorldPosition(new THREE.Vector3())).x;
      const side = -Math.sign(ivSide);
      assert(Math.abs(ivSide) > .55 && Math.abs(ivSide) < .70
        && Math.abs(Math.sin(bed.rotation.y - iv.rotation.y)) < .001, '输液顶轨须沿实际床侧平行布置：' + label);
      const hits = (object, x, z) => {
        const p = bed.localToWorld(new THREE.Vector3(x, floor.ceiling - .19, z));
        return new THREE.Raycaster(p, up, 0, .20).intersectObject(object, true).some(hit => !hit.object.material.transparent);
      };
      for (const [x, z] of [[side * .62, -.89], [side * .62, -.45], [side * .62, .05], [side * .62, .5],
        [side * .62, .82], [side * .44, 1.15], [0, 1.28], [-side * .44, 1.15], [-side * .62, .85]]) {
        assert(hits(curtain, x, z), '围帘直轨与床尾半弯须连续：' + label);
        result.railSamples++;
      }
      assert(hits(iv, ivSide, 0) && !hits(curtain, ivSide, .66) && !hits(iv, ivSide, .66), '输液轨须与回弯留有分隔：' + label);

      const cloth = curtain.children.find(o => o.isMesh && o.material.transparent);
      assert(cloth, '围帘缺少悬挂布面：' + label);
      const bounds = new THREE.Box3().setFromObject(cloth, true);
      const { min, max } = bounds;
      assert(!blocksOpening([[min.x, min.z], [max.x, min.z], [max.x, max.z], [min.x, max.z]], doors)
        && !cabinets.some(({ tag, box }) => tag.room === room && box.intersectsBox(bounds)), '收拢帘布侵入柜具或门扇范围：' + label);
      result[index === 1 ? 'isolationBeds' : 'wardBeds']++;
    }
  }

  const injection = h.built[1], track = injection.group.getObjectByName('注射室 · 输液架');
  assert(track, '注射诊疗床缺少吊装输液轨');
  const { x, z } = track.position;
  checkIV(injection, track, injection.floor.rooms.find(poly => inPolygon(poly, x, z)), false);
  assert(injection.collision.clear(x, z, .235, false), '注射床旁原落地架位置须可通行');
  return result;
}
