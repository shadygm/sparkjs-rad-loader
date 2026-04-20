import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
import GUI from 'lil-gui';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 1000);
camera.position.set(0, 0, 3);

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// Spark renderer
const spark = new SparkRenderer({ renderer });
scene.add(spark);

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;

// Settings
const settings = {
  lod: 1.0,
  pointSize: 1.0,
  splatBudget: 1000000
};

// GUI
const gui = new GUI();
gui.add(settings, 'lod', 0.1, 2.0).name('LOD Scale').onChange(updateLOD);
gui.add(settings, 'pointSize', 0.1, 3.0).name('Point Size').onChange(updatePointSize);
gui.add(settings, 'splatBudget', 1, 10000000).name('Splat Budget').onChange(updateSplatBudget);

let splatMesh = null;

// Load RAD file from ArrayBuffer
async function loadSplatFromBuffer(buffer, filename = 'dropped.rad') {
  try {
    // Remove existing mesh
    if (splatMesh) {
      scene.remove(splatMesh);
      splatMesh.dispose();
      splatMesh = null;
    }

    // Create SplatMesh from file bytes
    splatMesh = new SplatMesh({
      fileBytes: new Uint8Array(buffer),
      fileName: filename,
      lod: true
    });
    scene.add(splatMesh);

    // Wait for splats to load
    await splatMesh.loaded;

    // Center camera on the splat
    const box = new THREE.Box3().setFromObject(splatMesh);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    controls.target.copy(center);

    const maxDim = Math.max(size.x, size.y, size.z);
    camera.position.set(center.x, center.y, center.z + maxDim * 1.5);

    // Update LOD and point size
    updateLOD();
    updatePointSize();

    showDropZone(`Loaded: ${filename}`, false);
    console.log(`Loaded ${filename} successfully`);
  } catch (error) {
    console.error('Failed to load RAD file:', error);
    showDropZone('Error loading file. Please try a valid .rad file.', true);
  }
}

// Load default splat.rad if it exists
async function loadDefaultSplat() {
  try {
    const response = await fetch('splat.rad');
    if (!response.ok) throw new Error('splat.rad not found');
    const buffer = await response.arrayBuffer();
    await loadSplatFromBuffer(buffer, 'splat.rad');
  } catch (error) {
    console.log('No splat.rad found. Waiting for file drop...');
    showDropZone('Drag & drop a .rad file here', false);
  }
}

function updateLOD() {
  if (splatMesh && splatMesh.material && splatMesh.material.uniforms) {
    splatMesh.material.uniforms.lodScale.value = settings.lod;
  }
}

function updatePointSize() {
  if (splatMesh && splatMesh.material && splatMesh.material.uniforms) {
    splatMesh.material.uniforms.pointSize.value = settings.pointSize;
  }
}

function updateSplatBudget() {
  spark.lodSplatCount = settings.splatBudget;
}

// Drop zone UI
const dropZone = document.createElement('div');
dropZone.id = 'drop-zone';
dropZone.innerHTML = '<span>Drag & drop a .rad file here</span>';
document.body.appendChild(dropZone);

function showDropZone(text, isError) {
  dropZone.querySelector('span').textContent = text;
  dropZone.classList.toggle('error', isError);
  dropZone.style.opacity = '1';
  if (!isError && text.startsWith('Loaded:')) {
    setTimeout(() => {
      dropZone.style.opacity = '0';
    }, 2000);
  }
}

// Drag and drop handlers
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('active');
});

window.addEventListener('dragleave', (e) => {
  e.preventDefault();
  if (e.relatedTarget === null) {
    dropZone.classList.remove('active');
  }
});

window.addEventListener('drop', async (e) => {
  e.preventDefault();
  dropZone.classList.remove('active');

  const files = e.dataTransfer.files;
  if (files.length === 0) return;

  const file = files[0];
  if (!file.name.endsWith('.rad')) {
    showDropZone('Please drop a .rad file', true);
    return;
  }

  const buffer = await file.arrayBuffer();
  await loadSplatFromBuffer(buffer, file.name);
});

// Resize handler
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Animation loop
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

// Initialize
loadDefaultSplat();
animate();
