// Run with node tests/flight.cjs. Use the game's bundled Three.js math and scene
// objects. Only rendering, browser events and the canvas drawing API are stubbed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'Zero.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length, 2);
const noop = () => {};
const ctx = new Proxy({}, { get: (o, k) => o[k] ?? (() => ctx) });
function element() {
  const attributes = {};
  return {
    style: {}, classList: ctx, getContext: () => ctx,
    setAttribute(name, value) { attributes[name] = String(value); },
    getAttribute(name) { return attributes[name] ?? null; },
    listeners: {},
    addEventListener(type, fn) { this.listeners[type] = fn; },
    replaceChildren(...children) { this.children = children; },
    prepend: noop, blur: noop,
    getBoundingClientRect: () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }),
    showModal() { this.open = true; },
    close() { this.open = false; this.onclose?.(); }
  };
}
const nodes = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m => [m[1], element()]));
const sandbox = {
  assert, console, innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  document: { body: element(), createElement: element, getElementById: id => nodes.get(id), addEventListener: noop },
  matchMedia: () => ({ matches: false }), Path2D: class {}, requestAnimationFrame: noop,
  addEventListener: noop, performance, setTimeout
};
sandbox.window = sandbox.self = sandbox;
// Spawn variation uses Math.random in the browser. Seed it so a failure is reproducible,
// and set ZERO_TEST_SEED to replay another spawn pattern.
sandbox.spawnSeed = Number(process.env.ZERO_TEST_SEED) || 20261221;
vm.createContext(sandbox);
vm.runInContext('Math.random=((s)=>()=>(s=s*16807%2147483647)/2147483647)(spawnSeed)', sandbox);
vm.runInContext(scripts[0][1], sandbox);
sandbox.THREE.WebGLRenderer = class {
  domElement = element();
  shadowMap = {};
  setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {}
  render(scene, camera) { camera.updateMatrixWorld(); }
};
vm.runInContext(scripts[1][1], sandbox, { filename: 'Zero.html' });
vm.runInContext('(' + tests.toString() + ')()', sandbox, { filename: 'flight-checks' });

function tests() {
  function press(code) {
    onkeydown({ code, preventDefault() {} });
    onkeyup({ code });
  }
  function advance(seconds) {
    for (let i = 0; i < seconds * 50 && running; i++) battle(.02);
  }
  frame(1);
  press('Space');
  frame(20);
  press('KeyM');
  assert(!running && $('chart').open);
  assert.equal($('airCount').textContent,3);
  assert.equal($('shipCount').textContent,11);
  assert.equal($('groundCount').textContent,6);
  assert.equal($('balloonCount').textContent,5);
  assert($('chartPractice').hidden);
  assert.match($('chartInfo').textContent, /FORWARD STRIP/);
  press('KeyM');
  assert(running);
  // Toggle from on to off so the headless test needs no Web Audio device.
  assert(!sound);
  sound=true;
  onkeydown({code:'KeyM',shiftKey:true});
  onkeyup({code:'KeyM'});
  assert(!sound && !$('chart').open);
  const target = bandits[0];
  const aft = new V(0,0,1).applyQuaternion(target.o.quaternion);
  const before = target.p.clone().addScaledVector(aft,7);
  assert(!hitPlane(target, before, before.clone().sub(aft), GUNS.t99));
  assert.equal(target.dm.fus, 7 * target.dm.spec.tough);
  keys.KeyJ = true;
  advance(2);
  assert.equal(guns.t97.left, 940);
  assert.equal(guns.t99.left, 84);
  press('Digit1');
  advance(1);
  assert.equal(guns.t97.left, 940);
  assert(guns.t99.left < 84);
  keys.KeyJ = false;
  pos.set(0, 90, -3150);
  advance(.1);
  assert.equal(guns.t99.left, 120);
  assert.equal(guns.t97.left, 1000);
  console.log('PASS  Startup, map, weapons, supply pass');

  const conditions=$('weather');
  reset();
  const clearCloudHeight=clouds[0].sprite.position.y;
  assert(!conditions.disabled && !runwayLights.visible);
  conditions.value='overcast';
  conditions.onchange();
  assert.equal(scene.fog.density,weatherPresets.overcast.fogDensity);
  assert(clouds[0].sprite.position.y<clearCloudHeight && runwayLights.visible);
  assert.equal(sea.material.uniforms.horizonColor,sky.material.uniforms.horizonColor);
  $('practice').onclick();
  assert(practice && conditions.disabled);
  toggle();
  conditions.value='dusk';
  conditions.onchange();
  assert.equal(scene.fog.density,weatherPresets.overcast.fogDensity);
  finish('Flight ended');
  assert(!conditions.disabled);
  conditions.onchange();
  assert.equal(sun.color.getHex(),weatherPresets.dusk.sunColor);
  assert(runwayLights.visible);
  conditions.value='clear';
  conditions.onchange();
  assert.equal(clouds[0].sprite.position.y,clearCloudHeight);
  assert(!runwayLights.visible);
  console.log('PASS  Weather preview, cloud heights, visibility, runway lighting and sortie lock');

  reset();toggle();
  press('KeyM');
  const map=$('mapCanvas'),selectContact=$('contactSelect');
  map.getBoundingClientRect=()=>({left:60,top:40,width:500,height:500});
  const shipMarker=chartMarkers.find(marker=>marker.contact===fleet[0]);
  const mapClick={clientX:60+shipMarker.x/2,clientY:40+shipMarker.y/2};
  map.onclick(mapClick);
  assert.equal(trackedContact,fleet[0]);
  map.onclick(mapClick);
  assert.equal(trackedContact,null);
  selectContact.value='1';
  selectContact.onchange();
  assert.equal(trackedContact,bandits[0]);
  press('KeyM');
  hud();
  assert(!$('contactCue').hidden && $('contactCue').textContent.includes('Wildcat'));
  const originalCue=$('contactCue').textContent;
  bandits[0].p.x+=5000;
  hud();
  assert.notEqual($('contactCue').textContent,originalCue);
  bandits[0].dead=true;
  hud();
  assert($('contactCue').hidden && trackedContact===null);
  press('KeyM');
  selectContact.value='1';
  selectContact.onchange();
  assert(trackedContact);
  press('KeyM');reset();
  assert.equal(trackedContact,null);
  console.log('PASS  Map contact selection, manual clear, live tracking and sortie reset');

  const difficulty=$('enemyDifficulty');
  for(const level of ['rookie','standard','veteran']){
    reset();
    assert(!difficulty.disabled && !$('loadout').hidden);
    difficulty.value=level;
    toggle();
    assert(difficulty.disabled && enemySkill===enemySkills[level]);
    pos.set(-50000,600,0);
    vel.set(0,0,-60);
    const fighter=bandits[0];
    fighter.p.copy(pos).add(new V(0,0,850));
    fighter.v.set(0,0,-100);
    fighter.dir=fighter.cool=0;
    fighter.age=4;
    fighterAI(fighter,.02);
    assert.equal(shots.length,level==='veteran'?4:0);

    toggle();
    difficulty.value='rookie';
    toggle();
    assert(enemySkill===enemySkills[level]);
    finish('Flight ended');
    assert(!difficulty.disabled && !$('loadout').hidden);
  }
  difficulty.value='standard';
  reset();toggle();
  pos.set(-50000,600,0);
  const pursuer=bandits[0];
  pursuer.p.copy(pos).add(new V(0,0,550));
  pursuer.v.set(0,0,-100);
  pursuer.dir=0;
  pursuer.age=4;
  vel.set(80,0,0);
  fighterAI(pursuer,.02);
  assert(pursuer.bank>0,'Turn ahead of a crossing target');
  pursuer.p.copy(pos).add(new V(0,0,100));
  pursuer.v.set(0,0,-100);
  pursuer.dir=pursuer.bank=0;
  vel.set(0,0,-40);
  fighterAI(pursuer,.02);
  assert(pursuer.extendUntil>sim && pursuer.v.y>0,'Extend and climb after a close pass');
  console.log('PASS  Enemy skill selection, pause and restart, pursuit and attack passes');

  reset(); toggle();
  pos.copy(fleet.find(ship=>ship.cls==='dd').p).add(new V(0,350,300));
  fleet.forEach(a => a.ct = a.lt = 0);
  advance(.04);
  assert(flak.length && shots.some(s => s.enemy));
  reset(); toggle();
  pos.set(-60000, 900, 10000);
  advance(46);
  assert.equal(raid.length, 6);
  // This check is about an attack nobody stops: send the escorting destroyers away for its
  // duration, and allow time for the raid to fly in from whatever bearings the sortie rolled.
  const home = escorts.map(ship => ship.base);
  escorts.forEach(ship => ship.base = [60000, 60000]);
  try {
    advance(900);
    assert(ended, 'An unstopped raid must eventually sink the carrier');
    assert.equal(base, 0);
  } finally {
    escorts.forEach((ship, i) => ship.base = home[i]);
  }
  console.log('PASS  Naval fire, raid, carrier loss');

  reset(); $('fictional').onclick(); toggle();
  assert(torpedoMission && torpedo.visible);
  press('Digit4'); torpView();
  assert(!torpedo.visible && fish.length===1 && rocketCount()===6);
  // Keep the stationary test aircraft clear of pursuing fighters during reload.
  pos.set(-60000,600,0);
  advance(61);
  assert(torpedo.visible && torpedoTimer===0);
  for (const target of [...raid, ...bandits]) {
    // A direct cockpit hit is decisive. A single engine hit no longer is.
    // Skip anything an escorting destroyer finished during the reload minute.
    if (target.dead) continue;
    const cockpit = new V(0, target.raid ? 1.3 : .95, target.dm.spec.pilot)
      .applyQuaternion(target.o.quaternion).add(target.p);
    const d = new V(1, 0, 0).applyQuaternion(target.o.quaternion);
    assert(hitPlane(target, cockpit.clone().sub(d), cockpit.clone().add(d), GUNS.t99));
    assert(target.dead);
  }
  assert.equal(kills, 3);
  assert.equal(raidKills, 6);
  assert(!cleared());
  // Keep the stationary player out of combat while testing torpedo hits.
  wave2Done=true;
  let hits = 0;
  for (const ship of fleet) {
    while (!ship.dead) {
      // Put a torpedo on the hull to isolate hit accounting from aiming.
      assert(running,$('message').textContent);
      assert(++hits <= 32);
      const o = group(combat);
      o.position.copy(ship.p);
      fish.push({ o, w: { visible: true }, age: 1, v: new V(0, 0, -1) });
      advance(12);
    }
  }
  assert.equal(sunk, fleet.length);
  assert(hits > fleet.length);
  assert(cleared());
  rollout = fields[0];
  pos.set(0, 17.88, -3100);
  speed = 1;
  for (let i = 0; i < 20 && running; i++) flight(.01);
  assert.match($('message').textContent, /Mission complete/);
  console.log('PASS  Rearming, kill accounting, fleet, mission completion');

  press('KeyR');
  $('historical').onclick();
  $('practice').onclick();
  assert(practice && running);
  pos.copy(fleet.find(ship=>ship.cls==='dd').p).add(new V(0,350,300));
  advance(75);
  assert.equal(bandits.length + raid.length + shots.length + flak.length, 0);
  assert.equal(base, 100);
  assert.equal(kills + raidKills + sunk, 0);
  for (const dt of [1 / 240, .02]) {
    for (goal = 0; goal < fields.length; goal++) {
      press('KeyK');
      assert.equal(gearPos, 1);
      assert.equal(flap, 3);
      assert.equal(approach().dist, 1300);
      landingHUD();
      // Follow the indicated glide slope using the instructor's pitch demand.
      for (let i = 0; i < 60 / dt && running; i++) {
        const desiredVS = clamp(-speed * slope + approach().error * .15, -4, 2);
        aimYaw = 0;
        aimPitch = pitch + clamp((desiredVS - vs) * .018, -.05, .05);
        mouseAim = true;
        flight(dt);
      }
      assert.equal($('message').textContent, 'Successful landing • ' + fields[goal][5]);
    }
  }
  press('KeyR');
  assert(!practice && !running && !ended);
  assert.equal(bandits.length, 3);
  console.log('PASS  Practice, all three landings at two time steps, restart');

  // Send mouse events through the actual canvas listener. One movement should
  // acquire a heading and then roll out, even after the chase camera turns.
  const move = surface.listeners.mousemove;
  let now = prev;
  function frames(n) {
    for (let i = 0; i < n; i++) frame(now += 1000 / 60);
    assert(running && !doom);
  }
  for (const [dx, dy] of [[180, 0], [-180, 0], [0, -100], [0, 100], [320, -70]]) {
    reset(true); toggle();
    pos.y = 1800;
    frames(60);
    document.pointerLockElement = surface;
    move({ movementX: dx, movementY: dy });
    const target = aimPoint().sub(pos).normalize();
    if (dx) assert.equal(Math.sign(demand().dy), Math.sign(dx));
    if (dy) assert.equal(Math.sign(demand().dp), -Math.sign(dy));
    const initialError = forward().angleTo(target);
    frames(18);
    assert(forward().angleTo(target) < initialError, 'Start tracking within 300 ms');
    if (dx) {
      assert(Math.sign(dx)*bank > .2, 'Bank promptly into the turn');
      assert(Math.abs(yaw) < .1, 'No instant sideways snap');
    }
    frames(102);
    assert(forward().angleTo(target) < .035, 'Track the requested heading in two seconds');
    frames(120);
    assert(forward().angleTo(target) < .018, 'Nose should settle within one degree');
    assert(Math.abs(bank) < .08, 'Aircraft should roll out');
    const saved = [aimYaw, aimPitch];
    onkeydown({ code: 'KeyC' });
    move({ movementX: 150, movementY: 80 });
    onkeyup({ code: 'KeyC' });
    assert.deepEqual([aimYaw, aimPitch], saved);
    document.pointerLockElement = null;
  }
  reset(true); toggle(); pos.y = 1600;
  frames(60);
  document.pointerLockElement = surface;
  move({ movementX: 180, movementY: 0 });
  frames(15);
  const heading = yaw;
  move({ movementX: -360, movementY: 0 });
  frames(9);
  assert(yaw < heading, 'Turn should reverse within 150 ms');
  frames(131);
  assert(forward().angleTo(aimPoint().sub(pos)) < .025);
  document.pointerLockElement = null;
  reset(true); toggle(); pos.y = 1600;
  frames(90);
  move({ clientX: 810, clientY: 170 });
  const marker = screenPos(aimPoint());
  assert(Math.hypot(marker[0] - 810, marker[1] - 170) < .01);
  frames(360);
  assert(forward().angleTo(aimPoint().sub(pos)) < .018);
  yaw = pi - .02; aimYaw = -pi + .03;
  assert(Math.abs(demand().dy - .05) < 1e-6);
  press('KeyX');
  assert(!mouseAim);
  console.log('PASS  Mouse steering, free look, unlocked cursor, heading wrap and level out');
  reset(true);toggle();pos.y=1600;frames(60);
  document.pointerLockElement=surface;
  function checkMouseTravel(dx,dy,gain){
    const before=screenPos(mouseAim?aimPoint():pos.clone().addScaledVector(forward(),350));
    move({movementX:dx,movementY:dy});
    const after=screenPos(aimPoint());
    assert(Math.hypot(after[0]-before[0]-dx*gain,after[1]-before[1]-dy*gain)<.05);
  }
  checkMouseTravel(8,0,1);
  frames(15);
  assert(Math.abs(bank)<.08,'Small aim corrections should keep the wings nearly level');
  $('mouseSpeed').value=150;
  $('mouseSpeed').oninput();
  assert.equal($('mouseSpeedValue').textContent,'150%');
  checkMouseTravel(90,-25,1.5);
  $('mouseSpeed').value=100;
  $('mouseSpeed').oninput();
  frames(16);
  checkMouseTravel(-25,12,1);
  keys.KeyZ=1;
  frames(100);
  const sight=screenPos(pos.clone().addScaledVector(forward(),350));
  assert(sight[1]>innerHeight*.2 && sight[1]<innerHeight*.8);
  checkMouseTravel(10,-4,.65);
  move({movementX:2500,movementY:0});
  move({movementX:-40,movementY:0});
  assert(screenPos(aimPoint())[0]<innerWidth-23);
  document.pointerLockElement=null;
  console.log('PASS  Screen-space steering, sensitivity, fine corrections, zoom alignment and edge reversal');
  // Finish on the Zero: the keyboard and mixed-input checks that follow use its roll rate.
  for(const id of ['p47','p51','f82','f4u','f8f','zero']){
    reset(true);
    $('aircraft').value=id;
    $('aircraft').onchange();
    toggle();
    pos.y=1600;
    frames(60);
    document.pointerLockElement=surface;
    move({movementX:60,movementY:0});
    const target=aimPoint().sub(pos);
    const error=forward().angleTo(target);
    frames(24);
    assert(forward().angleTo(target)<error*.1,id+' should close 90% of a small turn within 400 ms');
    frames(36);
    assert(forward().angleTo(target)<.005 && Math.abs(bank)<.04,id+' should settle on target');
    document.pointerLockElement=null;
  }
  console.log('PASS  Mouse response and rollout on all six fighters');
  for (const [key, reverse, angle, rate, minimum] of [
    ['KeyD', 'KeyA', () => bank, () => rr, .18],
    ['ArrowDown', 'ArrowUp', () => pitch, () => pr, .10],
    ['KeyE', 'KeyQ', () => yaw, () => rudder, .04]
  ]) {
    reset(true); toggle(); pos.y = 1500;
    onkeydown({ code: key, preventDefault() {} });
    frames(15);
    assert(angle() > minimum, key + ' should respond within 250 ms');
    onkeyup({ code: key });
    onkeydown({ code: reverse, preventDefault() {} });
    frames(6);
    assert(rate() < 0, reverse + ' should reverse the rate within 100 ms');
    frames(9);
    onkeyup({ code: reverse });
    frames(30);
    assert(Math.abs(angle()) < .07, 'Excess drift on release of ' + reverse);
  }
  reset(true); toggle(); pos.y = 1500;
  stick = [1, 0];
  frames(15);
  assert(bank > .18);
  stick = [0, 0];
  onkeydown({ code: 'KeyW' });
  frames(15);
  assert(throttle > .77);
  onkeyup({ code: 'KeyW' });
  console.log('PASS  Keyboard and touch response, reversals, release damping and throttle');

  function startMixed() {
    document.pointerLockElement = null;
    reset(true); toggle(); pos.y = 1500;
    frames(60);
    document.pointerLockElement = surface;
    move({ movementX: 1, movementY: 0 });
  }
  for (const sign of [-1, 1]) {
    const roll = sign > 0 ? 'KeyD' : 'KeyA';
    const yawKey = sign > 0 ? 'KeyE' : 'KeyQ';
    startMixed();
    onkeydown({ code: roll });
    frames(6);
    move({ movementX: -130 * sign, movementY: -75 });
    const target = aimPoint().sub(pos).normalize();
    frames(30);
    assert(sign * rr > 1.0 && sign * rr < 1.5, 'Mouse must not countermand the ailerons');
    assert(pitch > .08 && sign * yaw < -.025, 'Mouse should steer through the roll');
    let travel = 0;
    for (let i = 0; i < 340; i++) {
      frames(1);
      travel += rr * sign / 60;
    }
    assert(travel > 2 * Math.PI, 'Held ailerons should complete a full roll');
    assert(forward().angleTo(target) < .035, 'Roll must preserve the aim direction');
    onkeyup({ code: roll });
    frames(220);
    assert(forward().angleTo(target) < .02);
    assert(Math.abs(bank) < .08);

    startMixed();
    onkeydown({ code: yawKey });
    frames(6);
    move({ movementX: 0, movementY: -80 });
    frames(54);
    assert(sign * yaw > .18 && pitch > .08, 'Rudder and mouse pitch should work together');
    const headingBeforeRelease = yaw;
    onkeyup({ code: yawKey });
    frames(45);
    assert(Math.abs(angleError(headingBeforeRelease - yaw)) < .04, 'Rudder release must not undo the turn');

    startMixed();
    onkeydown({ code: roll });
    onkeydown({ code: yawKey });
    move({ movementX: 0, movementY: -40 });
    frames(18);
    assert(sign * rr > 1.0 && sign * rudder > .17);
    onkeyup({ code: roll });
    frames(12);
    assert(sign * rudder > .17, 'Releasing roll should leave rudder authority intact');
    onkeyup({ code: yawKey });
    frames(60);
    assert(forward().angleTo(aimPoint().sub(pos)) < .035);
  }
  document.pointerLockElement = null;
  console.log('PASS  Mixed mouse aim, full aileron rolls, rudder and independent key releases');

  // Deterministic shots in the local frames of the rendered models.
  reset(true); toggle();
  const playerHit = (from, to, gun) => hurt(local(...from), local(...to), gun);
  assert(playerHit([-1,.6,-.3], [1,.6,-.3], GUNS.m1919));
  assert.equal(dm.pilot, 1);
  assert(running);
  assert(playerHit([-1,.6,-.3], [1,.6,-.3], GUNS.m1919));
  assert(ended && !running && dm.pilot === 2);
  assert.match($('message').textContent, /Pilot killed/);
  reset(true); toggle();
  assert(playerHit([0,2,-.3], [0,.8,-.3], GUNS.m2));
  assert.equal(dm.pilot, 2);
  reset(true); toggle();
  assert.equal(dm.pilot, 0);
  assert(playerHit([0,-1,-3], [0,0,-3], GUNS.m2));
  assert(dm.oilLeak && engineOn());
  advance(50);
  assert(!engineOn() && dm.oil === 0);
  reset(true); toggle();
  assert(playerHit([3,1,-1], [3,-1,-1], GUNS.m2));
  assert(dm.wingGunR && !dm.wingGunL);
  keys.KeyJ = true; advance(1);
  assert.equal(guns.t99.left, 111);
  assert(playerHit([-3,1,-1], [-3,-1,-1], GUNS.m2));
  advance(1);
  assert.equal(guns.t99.left, 111);
  assert(!cannonReady());
  assert(dm.wingL < 7 && dm.wingR < 7);
  console.log('PASS  Pilot wounds, fatal hits, oil starvation, cannon losses and wing damage');

  for (const sign of [-1, 1]) {
    reset(true); toggle(); pos.y = 1200;
    const side = sign < 0 ? 'L' : 'R', index = sign < 0 ? 0 : 1;
    const attached = i => wingParts[i].every(o => o.visible);
    const hitWing = (x,z,gun) => playerHit([sign*x,1,z],[sign*x,-1,z],gun);
    assert(hitWing(5,0,GUNS.aa20));
    assert.equal(dm['ail'+side], 2);
    assert(dm['spar'+side] > 6.8 && attached(index));
    for (let i = 0; i < 3; i++) assert(hitWing(3.6,-.85,GUNS.aa20));
    assert(dm['wing'+side] < 3 && attached(index) && !doom);
    assert(wingParts[index][0].userData.bend > .15);
    assert(!wingParts[1-index][0].userData.bend);
    frames(180);
    assert(attached(index) && !doom && running);
    assert(hitWing(3.6,-.85,GUNS.aa20));
    drawDM();
    assert.match($('dmtext').textContent, /SPAR CRITICAL/);
    frames(180);
    assert(attached(index) && running && !doom);
    for (let i = 0; i < 2; i++) assert(hitWing(3.6,-.85,GUNS.aa20));
    assert(doom && !attached(index) && attached(1-index));
    assert.equal(dm['spar'+side], 0);
    assert(separatedWings.some(piece=>piece.o.children.length>0));
    reset();
    assert(attached(0) && attached(1) && wingLoadLimit() === 7);
    assert(!separatedWings.length && !wingParts[index][0].userData.bend);
  }
  console.log('PASS  Partial wing damage, sustained flight, spar failure and reset on both sides');

  reset(); toggle();
  const strike = (e, a, b, gun) => {
    const world = coords => new V(...coords).applyQuaternion(e.o.quaternion).add(e.p);
    return hitPlane(e, world(a), world(b), gun);
  };
  const fighter = bandits[0];
  strike(fighter,[0,.9,1],[0,.9,0],GUNS.t97);
  assert.equal(fighter.dm.pilot, 0);
  assert(strike(fighter,[-1,.9,0],[1,.9,0],GUNS.t97));
  assert.equal(fighter.dm.pilot, 2);
  assert.equal(kills, 1);
  assert(!downPlane(fighter, 'duplicate'));
  const other = bandits[1];
  // Aim inside the right tank so rotation rounding cannot change sides.
  assert(strike(other,[.1,1,-1],[.1,0,-1],GUNS.t97));
  assert(other.dm.fuelR);
  for (let i = 0; i < 450; i++) enemyDamage(other,.02);
  assert.equal(other.dm.fuelR, 0);
  spawnRaid();
  const dive = raid[0], torp = raid[4];
  assert(strike(dive,[0,2,1.4],[0,.5,1.4],GUNS.t97));
  assert(dive.dm.gunner && !dive.dead);
  assert(strike(torp,[0,-2,2],[0,0,2],GUNS.t97));
  assert(torp.dm.radio && !torp.dm.gunner && !torp.dead);
  console.log('PASS  Directional armor, self-sealing tanks and separate bomber crew');

  reset(true); toggle();
  const bb = fleet.find(a => a.cls === 'bb');
  const toWorld = (ship, v) => v.clone().applyQuaternion(ship.o.quaternion).add(ship.p);
  const side = bb.lm[0], light = bb.aa[1];
  assert(shipStrike(bb, toWorld(bb,side.clone().add(new V(0,6,0))), toWorld(bb,side),GUNS.t99));
  assert.equal(bb.aa[1], light - 1);
  assert(!bb.gunVisuals[1][0].visible);
  assert.equal(SHIPS.bb.aa[1], light);
  assert.equal(bb.water,0);
  torpedoHit(bb,toWorld(bb,new V(10,0,90)));
  shipDamage(bb,.02);
  assert(!bb.steering && bb.water > 0 && bb.list > 0 && bb.trim > 0 && !bb.dead);
  const old = bb.water;
  advance(4);
  assert(bb.water > old && !bb.dead);
  const dd = fleet.find(a => a.cls === 'dd');
  torpedoHit(dd,dd.p);
  assert(dd.drive < .1);
  advance(15);
  assert(dd.dead && !bb.dead);
  baseHit(20,'BOMB');
  assert(carrier.deck > 0);
  advance(25);
  assert.equal(carrier.deck,0);
  reset();
  assert.equal(bb.water,0);
  assert.equal(bb.aa[1],light);
  assert(bb.gunVisuals[1][0].visible);
  assert(!dd.dead && dd.drive === 1 && base === 100);
  console.log('PASS  AA loss, hull flooding, list, steering, propulsion, deck repairs and reset');

  // Check the actual Three.js geometry, including attachment and disposal.
  reset(); toggle();
  assert(playerHit([3.6,1,-.85],[3.6,-1,-.85],GUNS.m2));
  const scar = scarLists.get(plane)[0];
  assert.equal(scar.parent, wingParts[1][0]);
  assert.equal(scar.material, scarPaint.hole);
  assert(scar.geometry.attributes.position.count > 0);
  assert(scar.geometry.attributes.uv.array.every(Number.isFinite));
  assert(scar.material.map.image.data.some((c,i) => i % 4 === 3 && c > 220));
  assert(playerHit([1,.6,-.3],[-1,.6,-.3],GUNS.m1919));
  assert(panel.userData.fracture && scarLists.get(plane).some(m =>
    m.parent === plane.userData.canopy && m.material === scarPaint.glass));
  const enemy = bandits[0];
  assert(strike(enemy,[-3,1,-.5],[-3,-1,-.5],GUNS.t99));
  const mark = scarLists.get(enemy.o)[0];
  assert.equal(mark.parent, enemy.o.userData.wings[0]);
  assert.equal(mark.material, scarPaint.blast);
  const vertex = new V().fromBufferAttribute(mark.geometry.attributes.position,0);
  const beforeMove = mark.localToWorld(vertex.clone());
  enemy.p.x += 35;
  assert(Math.abs(mark.localToWorld(vertex.clone()).x - beforeMove.x - 35) < 1e-6);
  for (let i = 0; i < 2; i++) strike(enemy,[-3,1,-.5],[-3,-1,-.5],GUNS.t99);
  assert(!enemy.dead && mark.parent.visible && enemy.dm.sparL > 0);
  for (let i = 0; i < 3; i++) strike(enemy,[-3,1,-.5],[-3,-1,-.5],GUNS.t99);
  assert(enemy.dead && !mark.parent.visible && enemy.o.userData.wings[1].visible);
  torpedoHit(bb,toWorld(bb,new V(18,0,20)));
  const breach = scarLists.get(bb.o).find(m => m.userData.breach);
  assert(breach && breach.children.length && breach.parent === bb.o.userData.hull);
  assert(scarLists.get(bb.o).some(m => m.parent === bb.o.userData.deck));
  assert(bb.firePoint && bb.firePoint.z > 0);
  for (let i=0; i<40; i++) surfaceScar(bb.o,new V(0,13.5,i-20),2,'hole',bb.o.userData.deck);
  assert.equal(scarLists.get(bb.o).length,36);
  assert(breach.parent);
  let disposed = false;
  scar.geometry.addEventListener('dispose', () => { disposed = true; });
  reset();
  assert(disposed && !panel.userData.fracture && !scar.parent && !mark.parent && !breach.parent);
  assert(!scarLists.has(plane) && !scarLists.has(bb.o) && !scarLists.has(enemy.o));
  console.log('PASS  Surface damage, broken glass, enemy wing loss, hull breach and visual cleanup');

  reset(); toggle();
  const damaged = bandits[0];
  damaged.p.set(0, pos.y, 350);
  damaged.dir=0;
  damaged.o.quaternion.identity();
  damaged.cool = 0;
  const noseHit = (e, gun) => {
    const z = -e.dm.spec.nose + .6;
    assert(strike(e, [-2,0,z], [2,0,z], gun));
  };
  noseHit(damaged, GUNS.t97);
  assert.equal(damaged.dm.engine, 0);
  assert.equal(damaged.dm.oilLeak, 0);
  noseHit(damaged, GUNS.t99);
  assert.equal(damaged.dm.engine, 1);
  advance(.1);
  assert(damaged.ammo < 1800 && !damaged.dead && !damaged.gliding);
  assert.equal(kills + scorePts, 0);
  noseHit(damaged, GUNS.t99);
  assert(damaged.gliding && !damaged.dead && damaged.o.visible);
  assert(strike(damaged,[4,1,-.5],[4,-1,-.5],GUNS.t97));
  advance(.1);
  assert.equal(kills + scorePts, 0);
  damaged.p.set(0,1.1,0); damaged.v.y = -9;
  advance(.1);
  assert(damaged.dead && damaged.wreck && damaged.o.visible);
  advance(4);assert(!damaged.o.visible);
  assert.equal(kills,1);
  assert.equal(scorePts,300);
  advance(.2);
  assert.equal(kills,1);
  assert.equal(scorePts,300);

  reset(); toggle(); spawnRaid();
  for (const bomber of [raid[0],raid[4]]) {
    noseHit(bomber,GUNS.t99);
    assert(!bomber.dead && !bomber.gliding);
    noseHit(bomber,GUNS.t99);
    assert(bomber.gliding && !bomber.dead);
    bomber.p.copy(pos).add(new V(0,0,-220));
    bomber.o.quaternion.identity(); bomber.v.set(0,0,-65); bomber.gun=0;
    const ammoBefore = bomber.ammo;
    advance(.04);
    assert(bomber.ammo < ammoBefore);
    assert.equal(raidKills,0);
    bomber.p.set(0,400,-4000);
  }
  assert(strike(raid[0],[-1,1.3,-2.3],[1,1.3,-2.3],GUNS.t99));
  assert(raid[0].dead && !raid[0].gliding);
  assert.equal(raidKills,1);
  raid[0].p.set(0,2,0);
  advance(.1);
  assert.equal(raidKills,1);
  assert.equal(scorePts,400);
  console.log('PASS  Damaged fighters keep firing, bomber gunners remain active, kills require confirmed loss');

  reset(); toggle();
  const sizes = [GUNS.m1919,GUNS.m2,GUNS.shell,GUNS.aa20].map(gun => {
    assert(playerHit([3.6,1,-.85],[3.6,-1,-.85],gun));
    return scarLists.get(plane).at(-1).userData.radius;
  });
  assert(sizes.every((r,i) => r > 0 && r < .2 && (!i || r > sizes[i-1])));
  for (const gun of [GUNS.t97,GUNS.t99]) {
    assert(strike(bandits[0],[-3,1,-.5],[-3,-1,-.5],gun));
    assert(shipStrike(bb,toWorld(bb,new V(-40,4,0)),toWorld(bb,new V(0,4,0)),gun));
    const expected = gun === GUNS.t97 ? sizes[0] : sizes[3];
    for (const o of [bb.o,bandits[0].o]) assert.equal(scarLists.get(o).at(-1).userData.radius,expected);
  }
  console.log('PASS  Weapon-specific marks on player, enemy wings and hulls');

  function deployment() {
    reset(); toggle(); fighterSweep([7500,10500,13500,9000]); spawnRaid();
    assert.equal(bandits.length,7);
    assert.equal(raid.length,6);
    assert(patrolSectors.filter(group=>group.length).length>=fleet.length);
    assert.equal(new Set(fleet.map(ship=>Math.sign(ship.p.x)+','+Math.sign(ship.p.z))).size,4);
    for(const ship of fleet){
      const [x,z]=ship.base;
      assert(Math.abs(ship.p.x-x)<=ship.amp);
      for(let offset=-ship.amp;offset<=ship.amp;offset+=50){
        assert(islands.every((_,i)=>hill(x+offset,z,i)<0));
      }
    }
    for(const group of [bandits.slice(0,3),bandits.slice(3),raid]){
      for(const [i,plane] of group.entries()){
        assert(plane.p.y>surfaceHeight(plane.p));
        for(const other of group.slice(i+1))assert(plane.p.distanceTo(other.p)>3500);
      }
    }
    for (const fighter of bandits) assert(fighter.p.distanceTo(pos) >= 175);
    return [...bandits,...raid,...fleet].map(e => e.p.clone());
  }
  const firstStart = deployment();
  deployment().forEach((point,i) => assert(!point.equals(firstStart[i])));
  console.log('PASS  New fighter, raid and fleet positions on restart');
  for (const [alt,kmh] of [[5,434.5],[4877,524.6],[6096,519]]) {
    reset(true); toggle(); pos.set(-22000,alt,0);
    bank=0; throttle=1; speed=kmh/3.6;
    vel.set(0,0,-speed);
    const rho=1.225*Math.exp(-alt/8500);
    pitch=-.035+2420*G0/(.5*rho*speed*speed*profile.area*4.8);
    setAtt(); mouseAim=true; aimYaw=0;
    for(let i=0;i<1800;i++){
      aimPitch=pitch+clamp((alt-pos.y)*.003-vs*.02,-.04,.04);
      flight(.01);
    }

    assert(running && Math.abs(pos.y-alt)<1 && Math.abs(speed*3.6-kmh)<1);
  }
  reset(true); toggle(); pos.set(-22000,50,0);
  speed=62;bank=0;throttle=1;pitch=.28;setAtt();
  vel.set(0,13.9,-Math.sqrt(speed**2-13.9**2));
  mouseAim=true;aimYaw=0;
  for(let i=0;i<1200;i++){
    aimPitch=pitch+clamp((speed-62)*.01,-.05,.05);
    flight(.01);
  }
  assert(Math.abs(vs-13.97)<.4 && Math.abs(speed-62)<.5);
  assert(zeroRoll(138)<zeroRoll(80)*.35);
  assert(zeroRoll(40)<zeroRoll(80)*.6);
  console.log('PASS  Zero level flight, sustained climb and control stiffening');
  const headings=[];
  reset(); toggle();spawnRaid();
  for(const [e,h,kmh] of [[bandits[0],5791,531],[raid[0],4572,402],[raid[4],3658,414]]){
    e.p.y=h;e.v.set(0,0,-80);
    for(let i=0;i<14400;i++)flyEnemy(e,.05,0,180,0);
    assert(Math.abs(e.v.length()*3.6-kmh)<1);
    e.p.y=5;e.v.set(0,0,-80);e.dir=e.bank=0;
    for(let i=0;i<100;i++)flyEnemy(e,.02,.9,180,0);
    headings.push(e.dir);
    assert(e.bank>0 && e.dir>0 && e.v.length()<81);
    e.bank=0;e.v.set(0,0,-70);
    for(let i=0;i<100;i++)flyEnemy(e,.02,0,180,50);
    assert(Math.abs(e.v.y-PERFORMANCE[e.dm.type].climb*.00508)<.1);
  }
  assert(headings[0]>headings[1] && headings[1]>headings[2]);
  console.log('PASS  Wildcat, Dauntless and Avenger speed, turn and climb profiles');

  reset();
  assert(!fictional && !$('loadout').hidden && $('customFit').hidden);
  const cleanMass=aircraftMass();
  $('strike').onclick();
  assert.equal(aircraftMass(), cleanMass+120);
  assert(storeDrag()>0 && bombCount()===2);
  $('practice').onclick();
  assert(practice && $('loadout').hidden);
  press('Space');
  assert.equal(bombCount(),1);
  assert(bombs[0].v.equals(vel));
  toggle(); $('range').onclick();
  assert($('loadout').hidden && bombCount()===1 && externalFuel===0);
  toggle(); press('Digit3');
  assert.equal(aircraftMass(),cleanMass);
  assert.equal(storeDrag(),0);
  const site=ground[0];
  bombs[0].p.copy(site.p);bombs[0].p.y-=2;
  bombs[0].v.set(0,-1,0);
  const ship=fleet[0];
  bombs[1].p.copy(ship.p);bombs[1].p.y+=8;
  bombs[1].v.set(0,-1,0);
  advance(.04);
  assert(site.dead && batteryKills===1 && ship.blaze>0 && bombs.length===0);
  advance(61);
  assert(!bombCount() && !torpedo.visible);
  finish('Flight ended');
  assert(!$('loadout').hidden);
  $('range').onclick();toggle();
  assert.equal(externalFuel,330);
  advance(2);
  assert(externalFuel<330 && fuel===100);
  press('Space');advance(.1);
  assert(!externalFuel && fuel<100 && !tankModel.visible);
  reset(); $('clean').onclick();toggle();drop();
  assert(!torpedoMission && !bombs.length && !fish.length);
  kills=3;raidKills=6;assert(cleared());
  console.log('PASS  Historical presets, lock on pause, bomb hits, tank use and sortie reset');

  reset(); $('fictional').onclick();
  $('centerChoice').value='range';$('centerChoice').onchange();
  toggle();press('Space');
  assert(rocketCount()===5 && bombs[0].rocket && bombs[0].v.length()>350 && externalFuel===330);
  press('Digit4');
  assert(rocketCount()===5 && externalFuel===0);
  displayBattle();assert.match($('dmtext').textContent,/FICTIONAL/);
  reset();$('wingChoice').value='pod';$('wingChoice').onchange();
  $('centerChoice').value='clean';$('centerChoice').onchange();toggle();
  assert(podCount()===2 && guns.pod.left===120 && !torpedoMission);
  keys.KeyJ=true;advance(.02);
  assert(guns.pod.left===118 && shots.filter(a=>a.gun===GUNS.t99).length===4);
  press('Digit2');advance(.2);assert.equal(guns.pod.left,118);
  reset();$('historical').onclick();toggle();
  assert(!podCount() && !rocketCount() && !torpedo.visible && !guns.pod.left);
  console.log('PASS  Fictional station selection, rockets, independent release and gun pods');

  function choosePlane(id){
    reset();
    $('aircraft').value=id;$('aircraft').onchange();
    assert.equal(dm.type,id);
    assert.equal(aircraftMass(),profile.mass);
    assert.equal(podCount()+rocketCount()+bombCount(),0);
    assert(activeModel.parts.every(o=>o.parent===plane));
  }
  for(const [id,gunCount,ammoCount,bombTotal,rocketTotal] of [
    ['p51',6,1820,2,10],['p47',8,3400,2,10],['f82',6,2400,4,25]
  ]){
    choosePlane(id);
    assert.equal(activeModel.props.length,id==='f82'?2:1);
    assert($('range').hidden);
    assert.equal($('gunpack').hidden,id!=='f82');
    $('strike').onclick();toggle();
    assert.equal(bombCount(),bombTotal);
    assert(Math.abs(aircraftMass()-profile.mass-bombTotal*453.6)<.01);
    assert.equal(guns.t97.left,ammoCount);
    keys.KeyJ=true;advance(.02);keys.KeyJ=false;
    assert.equal(guns.t97.left,ammoCount-gunCount);
    assert.equal(shots.filter(a=>a.gun===GUNS.m2).length,gunCount);
    for(let i=0;i<bombTotal;i++)press('Space');
    assert.equal(bombCount(),0);assert(bombs.every(b=>b.payload===ordnance.heavyBomb));
    reset();$('rocket').onclick();$('practice').onclick();
    assert.equal(rocketCount(),rocketTotal);
    for(let i=0;i<rocketTotal;i++)press('Digit3');
    assert.equal(rocketCount(),0);
    assert.equal(bombs.length,rocketTotal);
    reset(true);$('clean').onclick();toggle();
    pos.set(-22000,1000,0);mouseAim=true;aimPitch=aimYaw=0;throttle=1;
    for(let i=0;i<500;i++)flight(.01);
    assert(speed>105 && running && !doom);
    const checkpoints=id==='p51'?[[30,413],[9000,449],[22700,471]]:[PERFORMANCE[id].mph.at(-1)];
    for(const [feet,mph] of checkpoints){
      pitch=vs=rr=pr=rudder=bank=yaw=0;
      trimE=0;
      pos.y=feet*.3048;speed=mph*.44704;vel.set(0,0,-speed);bank=yaw=0;
      pitch=-.035+profile.mass*G0/(.5*1.225*Math.exp(-pos.y/8500)*speed**2*profile.area*4.8);
      setAtt();
      for(let i=0;i<1000;i++){
        aimPitch=pitch+clamp((feet*.3048-pos.y)*.003-vs*.02,-.04,.04);
        flight(.01);
      }
      assert(Math.abs(speed/.44704-mph)<1 && Math.abs(vs)<.5 && !doom);
    }
    press('KeyK');
    for(let i=0;i<3000&&running;i++){
      aimYaw=0;aimPitch=pitch+clamp((clamp(-speed*slope+approach().error*.15,-4,2)-vs)*.018,-.05,.05);
      mouseAim=true;flight(.02);
    }
    assert.match($('message').textContent,/Successful landing/);
  }
  choosePlane('p47');
  toggle();
  const thunderbolt=activeModel;
  const rightWing=thunderbolt.wings[1];
  assert(playerHit([4,1,-.6],[4,-1,-.6],GUNS.t97));
  assert(scarLists.get(plane).some(mark=>mark.parent===rightWing[0]));
  lose('Wing damaged','wingR');
  assert(rightWing.every(part=>!part.visible));
  reset();
  assert(rightWing.every(part=>part.visible));
  assert(!scarLists.has(plane));
  console.log('PASS  Thunderbolt damage marks, wing separation and reset');

  choosePlane('p51');
  assert(!$('mixed').hidden);
  reset(true);toggle();
  pos.set(-22000,50,0);
  speed=84;bank=0;throttle=1;pitch=.36;setAtt();
  vel.set(0,26,-Math.sqrt(speed**2-26**2));
  mouseAim=true;aimYaw=0;
  for(let i=0;i<1200;i++){
    aimPitch=pitch+clamp((speed-84)*.01,-.05,.05);
    flight(.01);
  }
  const averageClimb=(pos.y-50)/12;
  assert(Math.abs(averageClimb-26)<1 && Math.abs(speed-84)<1,'Mustang initial climb '+averageClimb);
  reset();
  $('mixed').onclick();$('practice').onclick();
  assert(bombCount()===2 && rocketCount()===6);
  assert.equal(wingBomb,ordnance.heavyBomb);
  assert.equal(wingRocket,ordnance.fiveInchRocket);
  assert.deepEqual(guns.t97.belts,[390,260,260,390,260,260]);
  guns.t97.belts=[2,1,1,2,1,1];guns.t97.left=8;
  keys.KeyJ=true;advance(.1);
  assert.equal(guns.t97.left,0);
  assert.equal(shots.length,8);
  keys.KeyJ=false;pos.set(0,90,-3150);advance(.02);
  assert.equal(guns.t97.left,1820);
  assert.deepEqual(guns.t97.belts,profile.belts);
  choosePlane('f82');$('gunpack').onclick();toggle();
  assert(gunpack.visible && guns.pod.left===3200);
  keys.KeyJ=true;advance(.02);
  assert.equal(shots.filter(a=>a.gun===GUNS.m2).length,14);
  assert.equal(guns.pod.left,3192);
  assert.equal(airZone(new V(0,0,-4),dm),null);
  assert.equal(airZone(new V(-2.42,0,-4),dm)[0],'engine');
  assert(playerHit([-2.42,1,-4.4],[-2.42,-1,-4.4],GUNS.t99));
  assert.equal(dm.engines[0].engine,2);
  assert.equal(dm.engines[1].engine,0);
  assert(engineOn() && engP()===.5);
  assert(playerHit([2.42,1,-4.4],[2.42,-1,-4.4],GUNS.t99));
  assert(!engineOn());
  choosePlane('zero');toggle();
  assert(!gunpack.visible && guns.t97.left===1000 && guns.t99.left===120);
  console.log('PASS  Mustang, Thunderbolt and Twin Mustang geometry, gun banks, stores, level speed, landings and switching back');

  for(const [id,rocketTotal] of [['zero',2],['p47',4],['p51',6],['f82',6]]){
    choosePlane(id);
    $('fictional').onclick();
    $('wingChoice').value='mixed';$('wingChoice').onchange();
    $('centerChoice').value='fragBomb';$('centerChoice').onchange();
    toggle();
    assert.equal(bombCount(),2);
    assert.equal(rocketCount(),rocketTotal);
    assert(centerBomb.visible && centerPayload()===ordnance.fragBomb && !torpedoMission);
    assert.match($('mixedOption').textContent,new RegExp(rocketTotal+' rockets'));
    displayBattle();
    assert.match($('drop').textContent,/Bomb ×2 \+ \d rockets/);
    assert.equal($('centerDrop').textContent,'4 · Frag bomb');
    const loadedMass=aircraftMass(), loadedDrag=storeDrag();
    press('Digit4');
    assert.equal(bombCount(),2);
    assert.equal(rocketCount(),rocketTotal);
    assert(!centerBomb.visible && aircraftMass()<loadedMass && storeDrag()<loadedDrag);
    assert.equal(bombs[0].payload,ordnance.fragBomb);
    bombs[0].p.copy(ground[0].p).add(new V(55,-12,0));
    bombs[0].v.set(0,-1,0);
    advance(.02);
    assert(ground[0].dead && !bombs.length);
    press('Space');press('Digit3');
    assert.equal(bombCount(),0);
    assert(bombs.every(b=>b.payload===ordnance.bomb));
    press('Space');
    assert.equal(rocketCount(),rocketTotal-1);
    assert(bombs.at(-1).rocket && bombs.at(-1).payload===ordnance.rocket);

    reset(true);
    $('wingChoice').value='heavyRocket';$('wingChoice').onchange();
    $('centerChoice').value='heavyBomb';$('centerChoice').onchange();
    toggle();
    assert.equal(bombCount(),0);
    assert.equal(rocketCount(),rocketTotal);
    assert.match($('heavyRocketOption').textContent,new RegExp(rocketTotal+' × heavy rockets'));
    for(let i=0;i<rocketTotal;i++)press('Digit3');
    assert.equal(rocketCount(),0);
    assert(centerBomb.visible && bombs.every(b=>b.rocket && b.payload===ordnance.heavyRocket));
    press('Space');
    assert(!centerBomb.visible && bombs.at(-1).payload===ordnance.heavyBomb);
    assert.equal(storeDrag(),0);
    assert.equal(aircraftMass(),profile.mass);
    const ship=fleet[0], contact=ship.p.clone().add(new V(0,3,0));
    const totalBreach=()=>ship.cells.reduce((sum,cell)=>sum+cell.breach,0);
    bombs[0].p.copy(contact);
    assert(bombImpact(bombs[0],.02));
    const rocketBreach=totalBreach();
    bombs.at(-1).p.copy(contact);
    assert(bombImpact(bombs.at(-1),.02));
    assert(rocketBreach>0 && totalBreach()-rocketBreach>rocketBreach);
    reset(true);toggle();
    assert(centerBomb.visible && rocketCount()===rocketTotal);
    reset();$('historical').onclick();
    assert(!centerPayload() && !rocketCount());
  }
  console.log('PASS  Mixed wing loads, heavy rockets, centerline bombs, blast effects and sortie reset on all aircraft');

  function startGlideTest(id) {
    choosePlane(id);
    reset(true); toggle();
    pos.set(-30000,1200,5000);
    yaw=bank=0;
    speed=85;
    vel.set(0,0,-speed);
    pitch=zeroLiftAngle()+aircraftMass()*G0/(.5*airDensity()*speed**2*profile.area*4.8);
    setAtt();
  }
  for(const [id,minSink,maxSink] of [['zero',3.5,5],['p51',4,6.5],['p47',5.5,7.5],['f82',5,7],['f8f',5,7.5],['f4u',5,7.5],['ac130',5,7]]){
    startGlideTest(id);
    if(id==='zero'||id==='ac130')fuel=.0001;
    if(id==='p47'||id==='p51'||id==='f8f'||id==='f4u')Object.assign(dm,{oil:.01,oilLeak:4});
    if(id==='f82'){
      Object.assign(dm.engines[0],{oil:.01,oilLeak:4});
      flight(.02);
      assert(engineOn() && engP()===.5);
      Object.assign(dm.engines[1],{oil:.01,oilLeak:4});
    }
    flight(.02);
    assert(!engineOn() && running && !doom && Math.abs(vs)<1 && speed>84);
    for(let i=0;i<1800;i++)flight(.02);
    assert(running && !stalled && -vs>minSink && -vs<maxSink);
    assert(Math.abs(speed-glideTrim().speed)<2);
    hud();
    assert.match($('alert').textContent,/ENGINE OUT • GLIDE \d+ km\/h/);

    keys.ArrowDown=1;
    for(let i=0;i<100&&stalled<.5;i++)flight(.02);
    assert(stalled>=.5 && running);
    hud();
    assert.match($('alert').textContent,/STALL • LOWER NOSE/);
    keys.ArrowDown=0;
    keys.ArrowUp=1;
    for(let i=0;i<30;i++)flight(.02);
    keys.ArrowUp=0;
    for(let i=0;i<1000;i++)flight(.02);
    assert(running && !stalled && vs<0 && Math.abs(speed-glideTrim().speed)<2);

    while(running&&sim<360)flight(.02);
    assert(sim>150 && !running);
    assert.equal($('message').textContent,'Ditching • Water impact');
  }
  console.log('PASS  All seven aircraft retain momentum after engine loss, glide for minutes, and recover from stalls');

  for(const id of ['zero','p47','p51','f82']){
    startGlideTest(id);
    for(let site=0;site<fields.length;site++){
      goal=site;
      press('KeyN');
      assert($('chart').open && !$('chartPractice').hidden);
      $('engineOutApproach').onclick();
      assert(running && !$('chart').open && !engineOn());
      assert(down && flapPos===1 && guiding() && goal===site);
      assert.equal(approach().dist,1300);
      assert(Math.abs(speed-glideTrim().speed)<.01);
      assert(approach().gradient>slope);
      landingHUD();
      assert.match($('glide').textContent,/ON GLIDE PATH/);
      const [,y,,,,name]=fields[site];
      for(let i=0;i<3000&&running;i++){
        if(pos.y-y<13&&!rollout){
          mouseAim=true; aimYaw=0;
          aimPitch=pitch+clamp((-2.3-vs)*.023,-.05,.13);
        }
        flight(.02);
      }
      assert.equal($('message').textContent,'Successful landing • '+name,id+' at '+name);
    }
    press('KeyN');
    $('finalApproach').onclick();
    assert(running && engineOn() && goal===fields.length-1);
    assert.equal(approach().gradient,slope);
  }
  console.log('PASS  Map practice starts, power-off landings at every site and return to powered flight');

  for(const wing of ['mixed','heavyRocket','rocket']){
    reset(true);
    $('fictional').onclick();
    $('wingChoice').value=wing;
    $('wingChoice').onchange();
    toggle();
    pos.set(-30000,150,0);
    if(wing==='mixed'){
      assert.equal(rocketSight(),null);
      press('Space');press('Space');
    }
    const aim=rocketSight();
    assert(aim && aim.y<.01 && aim.z<0);
    displayBattle();
    press('Space');
    const rocket=bombs.at(-1);
    advance(7);
    assert(!bombs.includes(rocket) && aim.distanceTo(rocket.p)<10);
    while(rocketCount())press('Digit3');
    assert.equal(rocketSight(),null);
  }
  console.log('PASS  Rocket sight follows release order, launcher offset and simulated water impacts');

  reset();toggle();
  assert.equal(escorts.length,2);
  assert.equal(fleet.length,11);
  assert(escorts.every(ship=>ship.aaMounts.length===2));
  const fighterTarget=bandits[0];
  fighterTarget.p.copy(escorts[0].p).add(new V(450,300,0));
  advance(.22);
  assert(escorts[0].aaMounts[0].flash.visible && shots.some(s=>s.escort));
  advance(.38);
  assert(escorts[0].aaMounts[1].flash.visible);
  reset();toggle();
  const initial=escorts[0].p.clone();
  advance(1);
  assert(escorts[0].p.distanceTo(initial)>10);
  spawnRaid();
  const bomber=raid[0];
  bomber.p.copy(escorts[0].p).add(new V(300,200,0));
  advance(.6);
  assert(shots.some(s=>s.escort && !s.enemy));
  assert.equal(sunk,0);
  reset(true);toggle();
  assert(escorts[0].p.equals(initial));
  advance(2);
  assert(!shots.length);
  console.log('PASS  Friendly destroyer patrol, raid defense, fleet counts and practice reset');

  reset();$('historical').onclick();
  function impactTest(id,location,velocity,{nose=0,roll=0,gear=false}={}){
    choosePlane(id);
    reset(true);toggle();
    pos.set(...location);vel.set(...velocity);
    pitch=nose;bank=roll;yaw=0;setAtt();syncAtt();
    gearPos=gear?1:0;down=gear;throttle=0;
    for(let i=0;i<150&&!impact&&running;i++)flight(.01);
    assert(impact&&running,'Impact should continue into a crash sequence');
  }
  const [runwayX,runwayY,runwayZ]=fields[1];
  for(const id of Object.keys(aircraftData)){
    impactTest(id,[runwayX,runwayY+6,runwayZ+150],[3,-15,-60],{roll:.61});
    assert(impact.spin.length()>.1 && Number.isFinite(vel.length()));
    assert(impact.marks.size>0);
  }
  console.log('PASS  Banked runway impacts across all seven flyable aircraft');
  impactTest('zero',[runwayX,runwayY+2.65,runwayZ+200],[0,-5,-46],{nose:.055});
  assert(!impact.water && !rollout && speed>23);
  const scrape=pos.z;
  for(let i=0;i<65&&running;i++)flight(.01);
  assert(pos.z<scrape-9 && speed<46,'A shallow gear-up impact should slide and slow');
  assert(impact.tracks.length>0 && scarLists.get(plane).some(mark=>mark.material===scarPaint.scrape));
  for(let i=0;i<650&&running;i++)flight(.01);
  assert.equal($('message').textContent,'Gear-up landing');

  impactTest('p47',[runwayX,runwayY+6,runwayZ+150],[0,-18,-65],{nose:-.31,gear:true});
  assert(impact.collapsed && impact.pieces.length && activeModel.props[0].userData.struck);
  assert(dm.gearL>0||dm.gearR>0);
  assert(!engineOn());
  for(let i=0;i<100;i++)updatePropellers(.01);
  assert(activeModel.props[0].userData.rpm<5 && !activeModel.props[0].userData.blur.visible);
  // A hard nose-first arrival tears the propeller loose; the next sortie bolts it back on.
  assert(impact.pieces.some(shard=>shard.prop)&&activeModel.props[0].parent===combat);
  const pieces=impact.pieces.map(shard=>shard.o);
  reset(true);
  assert(!impact && pieces.every(o=>!o.parent||propellerHubs.has(o)));
  assert(activeModel.props[0].parent===plane&&!activeModel.props[0].userData.shed);
  assert(activeModel.props[0].userData.blades.every(o=>o.scale.y===1));

  impactTest('zero',[-30000,4,0],[0,-5,-55],{nose:-.08});
  assert(impact.water&&!impact.immersed&&speed>30);
  const entry=pos.clone();
  for(let i=0;i<40;i++)flight(.01);
  assert(pos.z<entry.z-9,'Shallow water contact should preserve forward travel');
  for(let i=0;i<320&&running;i++)flight(.02);
  assert.equal($('message').textContent,'Ditching • Water impact');
  assert(pos.y< -1 && !impact.pieces.length);
  impactTest('zero',[-30000,7,0],[0,-38,-35],{nose:-.72});
  assert(impact.water&&impact.immersed,'A steep entry should submerge immediately');
  for(let i=0;i<320&&running;i++)flight(.02);
  assert(!running && ended);
  const [hillX,hillZ]=islands[0],hillY=surfaceHeight({x:hillX,z:hillZ});
  impactTest('zero',[hillX,hillY+6,hillZ],[0,-65,-15],{nose:-1.10,roll:.37});
  assert.equal(impact.message,'Crash • Terrain impact');
  assert(!impact.water&&impact.spin.length()>0&&impact.pieces.length>0);
  for(let i=0;i<320&&running;i++)flight(.02);
  assert(!running && ended);
  console.log('PASS  Runway skid, terrain impact, debris, propeller strike, and shallow and steep water entries');

  startGlideTest('f82');
  const [leftProp,rightProp]=activeModel.props.map(o=>o.userData);
  throttle=1;
  for(let i=0;i<120;i++)updatePropellers(.01);
  assert(leftProp.rpm>1300 && rightProp.rpm===leftProp.rpm);
  assert(leftProp.direction===-rightProp.direction && leftProp.blur.visible && !leftProp.rotor.visible);
  dm.engines[0].engine=2;syncTwinEngines();
  for(let i=0;i<230;i++)updatePropellers(.01);
  assert(leftProp.rpm>300 && leftProp.rpm<650 && rightProp.rpm>1300);
  vel.set(0,0,0);
  for(let i=0;i<440;i++)updatePropellers(.01);
  assert(leftProp.rpm<10 && leftProp.rotor.visible && !leftProp.blur.visible);
  assert(rightProp.rpm>1300);
  reset(true);
  assert(leftProp.rpm===0 && rightProp.rpm===0);
  console.log('PASS  Independent counter-rotating propellers, windmilling, blur and reset');

  choosePlane('f4u');
  const gull=activeModel.wings[1][0].geometry.attributes.position;
  let elbow=0,tip=0;
  for(let i=0;i<gull.count;i++){
    if(Math.abs(gull.getX(i)-2.42)<.01)elbow=Math.min(elbow,gull.getY(i));
    if(gull.getX(i)>6.24)tip=gull.getY(i);
  }
  assert(elbow<-.85&&tip>.16 && activeModel.muzzles.length===6);
  $('rocket').onclick();assert.equal(rocketCount(),8);
  toggle();assert.equal(guns.t97.left,2400);
  assert(playerHit([3.38,.7,-.85],[3.38,-1.1,-.85],GUNS.aa20));
  assert(dm.wingR<7 && scarLists.get(plane).some(mark=>mark.parent===wingParts[1][0]));
  reset(true);toggle();goal=1;practiceFinal();
  for(let i=0;i<3000&&running;i++){
    if(!rollout){
      const target=clamp(-speed*slope+approach().error*.15,-3.8,2);
      aimYaw=0;aimPitch=pitch+clamp((target-vs)*.02,-.05,.11);mouseAim=true;
    }
    flight(.02);
  }
  assert.equal($('message').textContent,'Successful landing • AIRSTRIP');
  console.log('PASS  Corsair gull wing, ammunition, rocket loadout, localized hits and practice landing');

  choosePlane('f8f');
  assert.equal(activeModel.muzzles.length,4);
  assert.equal(activeModel.props.length,1);
  assert.equal(dm.spec.span,5.41);
  $('rocket').onclick();assert.equal(rocketCount(),4);
  toggle();assert.equal(guns.t97.left,820);
  keys.KeyJ=true;battle(.02);keys.KeyJ=false;
  assert.equal(guns.t97.left,816);
  assert.equal(shots.filter(s=>s.gun===GUNS.anm3).length,4);
  console.log('PASS  Bearcat selection, wing cannon fire and rocket loadout');

  reset();toggle();
  assert.equal(airfieldDefenses.length,2);
  for(const site of airfieldDefenses){
    assert.equal(site.aaMounts.length,12);
    for(const enemy of bandits)enemy.p.set(-28000,400,0);
    bandits[0].p.copy(site.p).add(new V(125,170,360));
    sim+=5;defendFriendlySites();
    assert(site.aaMounts.every(station=>station.flash.visible));
    assert(shots.some(shot=>shot.escort&&!shot.enemy&&shot.o.position.distanceTo(site.p)<400));
  }
  reset(true);toggle();spawnRaid();
  raid[0].p.copy(airfieldDefenses[0].p).add(new V(200,120,300));
  sim+=1;defendFriendlySites();
  assert(!shots.length && airfieldDefenses.every(site=>site.aaMounts.every(station=>!station.flash.visible)));
  console.log('PASS  Both airfields defend against enemy aircraft and stay idle in practice');

  $('gunshipChallenge').checked=true;
  reset(true);toggle();advance(.08);
  assert(!gunship);
  reset();toggle();advance(.08);
  assert($('gunshipChallenge').disabled && gunship && raid.includes(gunship));
  const spooky=gunship;
  assert.equal(spooky.o.userData.props.length,4);
  assert.equal(spooky.o.userData.props[0].userData.blades.length,4);
  assert.equal(spooky.o.userData.guns.length,3);
  assert.match(contactSummary(spooky),/^AC-130U Spooky/);
  drawChart();
  assert(chartMarkers.some(marker=>marker.contact===spooky));
  // The gunship fights from outside the destroyers' reach, so only the player can stop it.
  advance(40);
  assert(carrier.structure>0,'The gunship can reach its orbit and strafe the carrier');
  assert(!spooky.dead && !spooky.gliding,'A gunship on its orbit survives the escorting destroyers');
  assert(escorts.every(ship=>Math.hypot(ship.p.x-spooky.p.x,ship.p.z-spooky.p.z)>1400));
  assert.match(score(),/AC-130U GUNSHIP/);
  for(let i=0;i<3;i++)assert(strike(spooky,[6.1,1.45,-6],[6.1,1.45,-3],GUNS.t99));
  assert.equal(spooky.dm.motors[2].engine,2);
  assert(!spooky.gliding && spooky.dm.motors[1].engine===0);
  assert(scarLists.get(spooky.o).some(mark=>mark.parent===spooky.o.userData.nacelles[2]));
  kills=3;raidKills=6;
  assert(!cleared());
  downPlane(spooky,'');
  assert(cleared() && raidKills===6);
  assert.match(score(),/✓ AC-130U GUNSHIP/);
  reset();
  assert(!gunship && !spooky.o.parent && !$('gunshipChallenge').disabled);
  $('gunshipChallenge').checked=false;
  console.log('PASS  Gunship opt-in, map contact, stand-off carrier attack, independent engines, objective and reset');

  choosePlane('ac130');
  assert.equal(activeModel.props.length,4);
  assert.equal(activeModel.props[0].userData.blades.length,4);
  assert.equal(goal,1);
  assert($('periodFit').hidden && $('customFit').hidden && $('loadoutModes').hidden);
  assert.match($('fixedGuns').textContent,/25 mm GAU-12\/U · 40 mm L\/60 · 105 mm M102 · 1,200 rounds/);
  assert.equal(wingLoadLimit(),3,'The gunship is built to transport load limits, not fighter loads');
  reset(true);toggle();
  assert.equal(guns.t97.left,1200);
  assert.deepEqual(guns.t97.belts,[400,400,400]);
  press('KeyT');assert.equal(goal,2);
  press('KeyT');assert.equal(goal,1);
  press('KeyB');
  assert(portView);
  steerMouse({clientX:innerWidth*.75,clientY:innerHeight*.55});
  assert(portAimX>0 && portAimY<0 && !mouseAim);
  aimPortBattery();
  const bore=activeModel.data.guns.map(gun=>new V(-1,0,0).applyQuaternion(gun.quaternion).applyQuaternion(att));
  assert(bore.every(dir=>dir.dot(portDirection())>.999999),'Every barrel trains onto the sight line');
  keys.KeyJ=true;battle(.02);keys.KeyJ=false;
  const fired=shots.filter(shot=>shot.gun===GUNS.spooky);
  assert.equal(fired.length,3,'One trigger pulls all three port guns');
  assert(fired.every(shot=>!shot.enemy&&shot.v.clone().sub(vel).dot(portDirection())>880));
  assert.equal(guns.t97.left,1197,'The three guns share one pool');
  const separation=t=>{const a=fired[0].o.position.clone().addScaledVector(fired[0].v,t),b=fired[2].o.position.clone().addScaledVector(fired[2].v,t);return a.distanceTo(b)};
  assert(separation(.4)<separation(0)*.5,'The guns converge on one point downrange');
  assert(activeModel.data.flash.every(flare=>flare.visible));
  battle(.02);
  assert(activeModel.data.flash.every(flare=>!flare.visible));
  // Over open sea the sight predicts where the stream reaches the water.
  pos.set(-30000,460,0);yaw=bank=pitch=0;setAtt();syncAtt();vel.set(0,0,-70);mouseAim=false;
  plane.rotation.set(0,0,0);plane.updateMatrixWorld(true);
  const solution=portImpact();
  assert(solution && solution.p.y<1 && solution.travel<2.4);
  const throwRange=Math.hypot(solution.p.x-pos.x,solution.p.z-pos.z);
  assert(throwRange>800 && throwRange<1300,'Impact '+throwRange.toFixed(0)+' m should match a 25 degree dive from 460 m');
  press('KeyB');assert(!portView);
  // A tougher airframe reports damage on the same share of its strength as the fighters.
  for(let i=0;i<3;i++)assert(aircraftHit(null,local(6.1,1.45,-6),local(6.1,1.45,-3),GUNS.t99));
  assert.equal(dm.motors[2].engine,2);
  assert(engineOn()&&engP()===.75);
  assert(scarLists.get(plane).some(mark=>mark.parent===activeModel.data.nacelles[2]));
  assert.match(airDamageSummary().join(' '),/ENGINE 3 OUT/);
  assert(hurt(local(13,1.9,-1),local(13,-1.6,-1),GUNS.aa20));
  drawDM();
  assert(dm.wingR<7*dm.spec.tough && airDamageSummary().includes('R WING DAMAGED'));
  assert.equal($('dm-wingR').getAttribute('class'),'d');
  assert(hurt(local(-1.5,.3,3),local(-1.5,-1.3,3),GUNS.aa20));
  assert.match(airDamageSummary().join(' '),/SIDE GUNS OUT/);
  // A wing that tears off must not drag live propeller state through Three.js's JSON copy.
  const warn=console.warn;let serialized=0;console.warn=(...a)=>{if(String(a[0]).includes('serialize'))serialized++};
  breakPlayerWing(1);
  console.warn=warn;
  assert.equal(serialized,0);
  assert(separatedWings.some(piece=>piece.o.children.length>0));
  // A wide action row shifts right of the instrument strip, but never onto the radar.
  $('actions').hidden=false;innerWidth=1440;
  $('actions').getBoundingClientRect=()=>({left:480,right:945,top:822,bottom:864});
  $('stats').getBoundingClientRect=()=>({left:44,right:532,top:800,bottom:870});
  $('radar').getBoundingClientRect=()=>({left:1240,right:1398,top:712,bottom:870});
  placeActions();
  assert.equal($('actions').style.marginLeft,'62px');
  $('actions').getBoundingClientRect=()=>({left:100,right:1200,top:822,bottom:864});
  placeActions();
  assert.equal($('actions').style.marginLeft,'92px','Stop short of the radar');
  innerWidth=1280;
  reset(true);toggle();practiceFinal();
  assert.equal(dm.motors[2].engine,0);
  assert.equal(gearPos,1);
  for(let i=0;i<3200&&running;i++){
    if(!rollout){
     const target=clamp(-speed*slope+approach().error*.17,-3.8,2);
     aimYaw=0;aimPitch=pitch+clamp((target-vs)*.024,-.06,.12);mouseAim=true;
    }
    flight(.02)
   }
  assert.equal($('message').textContent,'Successful landing • AIRSTRIP');
  console.log('PASS  Flyable AC-130U: trainable port battery, shared pool, impact prediction, scaled damage and runway landing');
}
