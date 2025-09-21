import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { createWorld, BLOCK_SIZE, WORLD_SIZE } from './world.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color('#7eb0ff');
scene.fog = new THREE.Fog('#88b6ff', 35, 150);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 400);

const hemisphereLight = new THREE.HemisphereLight('#d7f0ff', '#353535', 0.75);
scene.add(hemisphereLight);

const sunLight = new THREE.DirectionalLight('#ffffff', 1.15);
sunLight.position.set(40, 60, 30);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 0.5;
sunLight.shadow.camera.far = 200;
sunLight.shadow.camera.left = -80;
sunLight.shadow.camera.right = 80;
sunLight.shadow.camera.top = 80;
sunLight.shadow.camera.bottom = -80;
scene.add(sunLight);

const world = createWorld();
scene.add(world.group);

const spawnX = 4 * BLOCK_SIZE;
const spawnZ = 4 * BLOCK_SIZE;
const spawnY = world.getHeightAt(spawnX, spawnZ) + 1.4;
camera.position.set(spawnX, spawnY, spawnZ);

const controls = new PointerLockControls(camera, document.body);
controls.pointerSpeed = 0.25;

const instructions = document.createElement('div');
instructions.textContent = 'Click to enter cursor lock';
instructions.style.position = 'fixed';
instructions.style.top = '50%';
instructions.style.left = '50%';
instructions.style.transform = 'translate(-50%, -50%)';
instructions.style.padding = '0.75rem 1.2rem';
instructions.style.borderRadius = '999px';
instructions.style.background = 'rgba(0,0,0,0.55)';
instructions.style.color = '#fff';
instructions.style.fontSize = '0.95rem';
instructions.style.letterSpacing = '0.04em';
instructions.style.pointerEvents = 'none';
instructions.style.transition = 'opacity 0.3s ease, visibility 0.3s ease';
document.body.appendChild(instructions);

controls.addEventListener('lock', () => {
  instructions.style.opacity = '0';
  instructions.style.visibility = 'hidden';
});
controls.addEventListener('unlock', () => {
  instructions.style.visibility = 'visible';
  instructions.style.opacity = '1';
});

const handleClick = (event) => {
  const hud = document.getElementById('hud');
  if (hud && hud.contains(event.target)) return;
  if (!controls.isLocked) {
    controls.lock();
  }
};

renderer.domElement.addEventListener('click', handleClick);
document.addEventListener('contextmenu', (event) => event.preventDefault());

const keyState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  jump: false
};

const onKeyDown = (event) => {
  switch (event.code) {
    case 'KeyW':
      keyState.forward = true;
      break;
    case 'KeyS':
      keyState.backward = true;
      break;
    case 'KeyA':
      keyState.left = true;
      break;
    case 'KeyD':
      keyState.right = true;
      break;
    case 'Space':
      keyState.jump = true;
      break;
    default:
      break;
  }
};

const onKeyUp = (event) => {
  switch (event.code) {
    case 'KeyW':
      keyState.forward = false;
      break;
    case 'KeyS':
      keyState.backward = false;
      break;
    case 'KeyA':
      keyState.left = false;
      break;
    case 'KeyD':
      keyState.right = false;
      break;
    case 'Space':
      keyState.jump = false;
      break;
    default:
      break;
  }
};

window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);

const clock = new THREE.Clock();
const velocity = new THREE.Vector3();
const PLAYER_HEIGHT = 1.7;
const GRAVITY = 32;
const JUMP_VELOCITY = 9.5;
const MOVE_SPEED = 10.5;
let canJump = false;

const tmpDirection = new THREE.Vector3();

const skyDome = buildSkyDome();
scene.add(skyDome);

function buildSkyDome() {
  const geometry = new THREE.SphereGeometry(180, 48, 32);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      topColor: { value: new THREE.Color('#cfe9ff') },
      bottomColor: { value: new THREE.Color('#7eb0ff') },
      offset: { value: 33 },
      exponent: { value: 0.6 }
    },
    vertexShader: `varying float vY;\nvoid main() {\n  vec4 worldPos = modelMatrix * vec4(position, 1.0);\n  vY = normalize(worldPos.xyz).y * 0.5 + 0.5;\n  gl_Position = projectionMatrix * viewMatrix * worldPos;\n}`,
    fragmentShader: `varying float vY;\nuniform vec3 topColor;\nuniform vec3 bottomColor;\nvoid main() {\n  gl_FragColor = vec4(mix(bottomColor, topColor, vY), 1.0);\n}`
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return mesh;
}

function updateMovement(delta) {
  if (controls.isLocked) {
    tmpDirection.set(0, 0, 0);
    if (keyState.forward) tmpDirection.z += 1;
    if (keyState.backward) tmpDirection.z -= 1;
    if (keyState.left) tmpDirection.x -= 1;
    if (keyState.right) tmpDirection.x += 1;

    if (tmpDirection.lengthSq() > 0) {
      tmpDirection.normalize();
      controls.moveRight(tmpDirection.x * MOVE_SPEED * delta);
      controls.moveForward(tmpDirection.z * MOVE_SPEED * delta);
    }
  }

  velocity.y -= GRAVITY * delta;

  const nextY = camera.position.y + velocity.y * delta;
  camera.position.y = nextY;

  const groundHeight = world.getHeightAt(camera.position.x, camera.position.z) + PLAYER_HEIGHT;
  if (camera.position.y <= groundHeight) {
    velocity.y = 0;
    camera.position.y = groundHeight;
    canJump = true;
  } else {
    canJump = false;
  }
}

function handleJump() {
  if (keyState.jump && canJump) {
    velocity.y = JUMP_VELOCITY;
    canJump = false;
  }
}

function clampPosition() {
  const bounds = (WORLD_SIZE / 2 - 1.5) * BLOCK_SIZE;
  camera.position.x = THREE.MathUtils.clamp(camera.position.x, -bounds, bounds);
  camera.position.z = THREE.MathUtils.clamp(camera.position.z, -bounds, bounds);
}

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  handleJump();
  updateMovement(delta);
  clampPosition();
  world.update(elapsed, delta);

  sunLight.position.x = Math.sin(elapsed * 0.05) * 60;
  sunLight.position.z = Math.cos(elapsed * 0.05) * 60;

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();

window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
});
