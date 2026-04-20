import * as THREE from 'three';
import { SparkRenderer, SplatMesh, SparkControls, dyno } from '@sparkjsdev/spark';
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

// Spark controls (like reference implementation)
const controls = new SparkControls({ canvas: renderer.domElement });

// Settings
const settings = {
  splatBudget: 1000000,
  invertY: false
};

// Splat coloring toggle
const splatColoring = dyno.dynoBool(true);

// Create the coloring function
function makeSplatIndexColoring() {
  return dyno.dynoBlock({ gsplat: dyno.Gsplat }, { gsplat: dyno.Gsplat }, ({ gsplat }) => {
    let { index, rgb } = dyno.splitGsplat(gsplat).outputs;
    const debugRgb = dyno.debugColorHue(dyno.shr(index, dyno.dynoConst("int", 12)));
    rgb = dyno.select(splatColoring, dyno.mul(debugRgb, rgb), rgb);
    return { gsplat: dyno.combineGsplat({ gsplat, rgb }) };
  });
}

// GUI
const gui = new GUI();
gui.add(settings, 'splatBudget', 1, 10000000, 10000).name('Splat Budget').onChange(updateSplatBudget);
gui.add(splatColoring, "value").name("Splat index coloring").onChange(updateSplatColoring);
gui.add(settings, 'invertY').name('Invert Y Axis').onChange(updateInvertY);

let splatMesh = null;

// Load RAD file from ArrayBuffer
async function loadSplatFromBuffer(buffer, filename = 'dropped.rad') {
  try {
    // Show loading state
    showDropZone('Loading...', false);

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
    
    // Apply LOD color viewer modifier
    splatMesh.objectModifiers = [makeSplatIndexColoring()];
    splatMesh.updateGenerator();
    
    scene.add(splatMesh);

    // Wait for splats to load
    await splatMesh.loaded;

    // Center camera on the splat
    const box = new THREE.Box3().setFromObject(splatMesh);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    const maxDim = Math.max(size.x, size.y, size.z);
    camera.position.set(center.x, center.y, center.z + maxDim * 1.5);
    camera.lookAt(center);

    updateInvertY();

    showDropZone(`Loaded: ${filename}`, false);
    console.log(`Loaded ${filename} successfully`);
  } catch (error) {
    console.error('Failed to load RAD file:', error);
    showDropZone('Error loading file. Please try a valid .rad file.', true);
  }
}

function updateSplatBudget() {
  spark.lodSplatCount = settings.splatBudget;
}

function updateSplatColoring() {
  if (splatMesh) {
    splatMesh.updateVersion();
  }
}

function updateInvertY() {
  if (splatMesh) {
    if (settings.invertY) {
      splatMesh.quaternion.set(1, 0, 0, 0);  // 180° rotation around X
    } else {
      splatMesh.quaternion.set(0, 0, 0, 1);  // Identity
    }
  }
}

// Drop zone UI
const dropZone = document.createElement('div');
dropZone.id = 'drop-zone';
dropZone.innerHTML = '<span>Drag & drop a .rad file here</span>';
dropZone.style.cssText = `
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 40px 60px;
  border: 3px dashed rgba(255, 255, 255, 0.4);
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.7);
  color: rgba(255, 255, 255, 0.8);
  font-size: 18px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  pointer-events: none;
  transition: all 0.3s ease;
  opacity: 1;
  z-index: 1000;
`;
document.body.appendChild(dropZone);

function showDropZone(text, isError) {
  const span = dropZone.querySelector('span');
  if (span) span.textContent = text;
  
  if (isError) {
    dropZone.style.borderColor = '#f44336';
    dropZone.style.background = 'rgba(244, 67, 54, 0.2)';
    dropZone.style.color = '#f44336';
  } else if (text === 'Drag & drop a .rad file here') {
    dropZone.style.borderColor = 'rgba(255, 255, 255, 0.4)';
    dropZone.style.background = 'rgba(0, 0, 0, 0.7)';
    dropZone.style.color = 'rgba(255, 255, 255, 0.8)';
  } else if (text === 'Loading...') {
    dropZone.style.borderColor = '#2196F3';
    dropZone.style.background = 'rgba(33, 150, 243, 0.2)';
    dropZone.style.color = '#2196F3';
  } else {
    dropZone.style.borderColor = '#4CAF50';
    dropZone.style.background = 'rgba(76, 175, 80, 0.2)';
    dropZone.style.color = '#4CAF50';
  }
  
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
  controls.update(camera);
  renderer.render(scene, camera);
}

// Initialize - no auto-load, just show drop zone
animate();
