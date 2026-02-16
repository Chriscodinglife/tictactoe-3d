import { Controller } from "@hotwired/stimulus";
import * as THREE from "three";

export default class extends Controller {
  static targets = ["container", "status"];

  connect() {
    this.currentPlayer = "X";
    this.gameBoard = Array(9).fill(null);
    this.gameActive = true;
    this.cellMeshes = [];
    this.pieceMeshes = [];
    this.boardBaseY = 0; // Track base Y position for floating animation

    this.initThreeJS();
    this.createBoard();
    this.createLights();
    this.createStarField();
    this.animate();
    this.setupInteraction();
  }

  disconnect() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    if (this.renderer) {
      this.renderer.dispose();
    }
  }

  initThreeJS() {
    // Scene
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x000000, 0.00025);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );
    // Camera position: (x, y, z)
    // x: left/right, y: up/down, z: forward/back
    // Try adjusting these values to change the viewing angle:
    // - More direct overhead: increase y, decrease z
    // - More side angle: increase x
    // - Closer/farther: adjust z
    this.camera.position.set(0, 12, 10); // Changed from (0, 8, 12) - more overhead view
    this.camera.lookAt(0, 0, 0);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;

    this.containerTarget.appendChild(this.renderer.domElement);

    // Raycaster for mouse interaction
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    // Handle resize
    window.addEventListener("resize", () => this.onWindowResize());
  }

  createBoard() {
    // Board group
    this.boardGroup = new THREE.Group();
    this.scene.add(this.boardGroup);

    // Cell geometry and material
    const cellGeometry = new THREE.BoxGeometry(2, 0.3, 2);

    // Create 3x3 grid
    let index = 0;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        // TODO(human): Glass material experiment
        // Try making the cells look like frosted glass or clear glass!
        // Uncomment and adjust the glass material below, then comment out the metallic one

        // GLASS OPTION - Uncomment this to try glass:
        const cellMaterial = new THREE.MeshPhysicalMaterial({
          color: 0x88aaff, // Tint color (try 0x88aaff for blue glass, 0xffffff for clear)
          metalness: 0, // Glass is NOT metallic (keep at 0)
          roughness: 0.1, // 0 = mirror smooth, 1 = frosted glass
          transmission: 0.7, // 0 = opaque, 1 = fully transparent (try 0.7-0.95)
          thickness: 0.5, // Glass thickness (affects refraction, try 0.2-2.0)
          clearcoat: 1.0,
          clearcoatRoughness: 0.1,
          ior: 1.5, // Index of refraction (1.5 = glass, 1.33 = water, 2.4 = diamond)
          opacity: 1,
          transparent: true,
        });

        // METALLIC OPTION - Currently active (comment this out when using glass above)
        // const cellMaterial = new THREE.MeshPhysicalMaterial({
        //   color: 0x1a1a2e,
        //   metalness: 0.9,
        //   roughness: 0.1,
        //   clearcoat: 1.0,
        //   clearcoatRoughness: 0.1,
        //   reflectivity: 1,
        //   envMapIntensity: 1,
        // })

        const cell = new THREE.Mesh(cellGeometry, cellMaterial);

        // Position cells in a grid
        const x = (col - 1) * 2.5;
        const z = (row - 1) * 2.5;
        cell.position.set(x, 0, z);

        cell.castShadow = true;
        cell.receiveShadow = true;
        cell.userData = { index, row, col, type: "cell" };

        this.boardGroup.add(cell);
        this.cellMeshes.push(cell);
        index++;
      }
    }

    // Board base platform
    const baseGeometry = new THREE.BoxGeometry(8, 0.5, 8);
    const baseMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x0f0f1e,
      metalness: 0.95,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const base = new THREE.Mesh(baseGeometry, baseMaterial);
    base.position.y = -0.5;
    base.receiveShadow = true;
    this.boardGroup.add(base);
  }

  createLights() {
    // Ambient light
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
    this.scene.add(ambientLight);

    // Main purple spotlight
    const purpleLight = new THREE.PointLight(0xb84fff, 2, 50);
    purpleLight.position.set(-5, 10, 5);
    purpleLight.castShadow = true;
    purpleLight.shadow.mapSize.width = 1024;
    purpleLight.shadow.mapSize.height = 1024;
    this.scene.add(purpleLight);

    // Cyan accent light
    const cyanLight = new THREE.PointLight(0x00f0ff, 1.5, 50);
    cyanLight.position.set(5, 8, -5);
    cyanLight.castShadow = true;
    this.scene.add(cyanLight);

    // Magenta rim light
    const magentaLight = new THREE.PointLight(0xff006e, 1, 40);
    magentaLight.position.set(0, 5, -8);
    this.scene.add(magentaLight);

    // Add light helpers for visualization (optional - can remove later)
    this.scene.add(new THREE.PointLightHelper(purpleLight, 0.5));
    this.scene.add(new THREE.PointLightHelper(cyanLight, 0.5));
  }

  createStarField() {
    const starsGeometry = new THREE.BufferGeometry();
    const starsMaterial = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.1,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
    });

    const starsVertices = [];
    for (let i = 0; i < 5000; i++) {
      const x = (Math.random() - 0.5) * 200;
      const y = (Math.random() - 0.5) * 200;
      const z = (Math.random() - 0.5) * 200;
      starsVertices.push(x, y, z);
    }

    starsGeometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(starsVertices, 3),
    );

    const stars = new THREE.Points(starsGeometry, starsMaterial);
    this.scene.add(stars);
    this.stars = stars;
  }

  setupInteraction() {
    this.containerTarget.addEventListener("mousemove", (e) =>
      this.onMouseMove(e),
    );
    this.containerTarget.addEventListener("click", (e) => this.onClick(e));
  }

  onMouseMove(event) {
    const rect = this.containerTarget.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    // Raycasting to detect hover
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.cellMeshes);

    // Reset all cells
    this.cellMeshes.forEach((cell) => {
      if (!this.gameBoard[cell.userData.index]) {
        cell.material.emissive = new THREE.Color(0x000000);
        cell.material.emissiveIntensity = 0;
      }
    });

    // Highlight hovered cell
    if (intersects.length > 0) {
      const cell = intersects[0].object;
      if (!this.gameBoard[cell.userData.index] && this.gameActive) {
        cell.material.emissive = new THREE.Color(0xb84fff);
        cell.material.emissiveIntensity = 0.3;
        this.containerTarget.style.cursor = "pointer";
      }
    } else {
      this.containerTarget.style.cursor = "default";
    }
  }

  onClick(event) {
    const rect = this.containerTarget.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.cellMeshes);

    if (intersects.length > 0) {
      const cell = intersects[0].object;
      const index = cell.userData.index;

      if (!this.gameActive || this.gameBoard[index]) {
        return;
      }

      this.makeMove(index, cell);
    }
  }

  makeMove(index, cell) {
    this.gameBoard[index] = this.currentPlayer;

    // Create 3D piece (X or O)
    this.createPiece(this.currentPlayer, cell.position.x, cell.position.z);

    // Update cell appearance with darker colors than the pieces
    cell.material.emissive = new THREE.Color(
      this.currentPlayer === "X" ? 0x006688 : 0x880044,
    );
    cell.material.emissiveIntensity = 0.4;

    if (this.checkWin()) {
      this.gameActive = false;
      this.statusTarget.textContent = `Player ${this.currentPlayer} Wins! 🎉`;
      this.statusTarget.classList.add("winner");
      this.highlightWinningCells();
      this.celebrateWin();
    } else if (this.gameBoard.every((cell) => cell !== null)) {
      this.gameActive = false;
      this.statusTarget.textContent = "It's a Draw! 🤝";
      this.statusTarget.classList.add("draw");
    } else {
      this.currentPlayer = this.currentPlayer === "X" ? "O" : "X";
      this.statusTarget.textContent = `Player ${this.currentPlayer}'s Turn`;
    }
  }

  createPiece(player, x, z) {
    let piece;

    if (player === "X") {
      // Create an X using two crossed boxes
      const group = new THREE.Group();

      const material = new THREE.MeshPhysicalMaterial({
        color: 0x00f0ff,
        metalness: 0.8,
        roughness: 0.2,
        emissive: 0x00f0ff,
        emissiveIntensity: 0.5,
        clearcoat: 1.0,
      });

      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 2), material);
      bar1.rotation.y = Math.PI / 4;

      const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 2), material);
      bar2.rotation.y = -Math.PI / 4;

      group.add(bar1);
      group.add(bar2);
      piece = group;
    } else {
      // Create an O using a torus
      const material = new THREE.MeshPhysicalMaterial({
        color: 0xff006e,
        metalness: 0.8,
        roughness: 0.2,
        emissive: 0xff006e,
        emissiveIntensity: 0.5,
        clearcoat: 1.0,
      });

      piece = new THREE.Mesh(
        new THREE.TorusGeometry(0.7, 0.15, 16, 32),
        material,
      );
      piece.rotation.x = Math.PI / 2;
    }

    piece.position.set(x, 1, z);
    piece.castShadow = true;

    // Animate piece appearing
    piece.scale.set(0, 0, 0);
    this.animatePieceAppear(piece);

    this.boardGroup.add(piece);
    this.pieceMeshes.push(piece);
  }

  animatePieceAppear(piece) {
    const startTime = Date.now();
    const duration = 400;

    const animateScale = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Elastic easing
      const scale = this.easeElastic(progress);
      piece.scale.set(scale, scale, scale);
      piece.rotation.y = progress * Math.PI * 2;

      if (progress < 1) {
        requestAnimationFrame(animateScale);
      }
    };

    animateScale();
  }

  easeElastic(t) {
    const c4 = (2 * Math.PI) / 3;
    return t === 0
      ? 0
      : t === 1
        ? 1
        : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  }

  checkWin() {
    const winPatterns = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8], // rows
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8], // columns
      [0, 4, 8],
      [2, 4, 6], // diagonals
    ];

    this.winningPattern = null;

    for (const pattern of winPatterns) {
      const [a, b, c] = pattern;
      if (
        this.gameBoard[a] &&
        this.gameBoard[a] === this.gameBoard[b] &&
        this.gameBoard[a] === this.gameBoard[c]
      ) {
        this.winningPattern = pattern;
        return true;
      }
    }

    return false;
  }

  highlightWinningCells() {
    if (!this.winningPattern) return;

    this.winningPattern.forEach((index) => {
      const cell = this.cellMeshes[index];
      cell.material.emissive = new THREE.Color(0xff006e);
      cell.material.emissiveIntensity = 1;
    });
  }

  celebrateWin() {
    // Camera animation
    const startY = this.camera.position.y;
    const startTime = Date.now();

    const animateCamera = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / 2000, 1);

      this.camera.position.y = startY + Math.sin(progress * Math.PI * 4) * 2;

      if (progress < 1) {
        requestAnimationFrame(animateCamera);
      }
    };

    animateCamera();
  }

  reset() {
    // Stage 1: Create explosion fragments from all board objects
    const explosionFragments = [];
    const explosionDuration = 1000; // 1 second explosion
    const startTime = Date.now();

    // Clone all meshes in the board for explosion effect
    this.boardGroup.children.forEach((child) => {
      if (child.isMesh || child.isGroup) {
        const fragment = {
          mesh: child.clone(),
          velocity: new THREE.Vector3(
            (Math.random() - 0.5) * 15, // Random X velocity
            Math.random() * 12 + 3, // Upward Y velocity
            (Math.random() - 0.5) * 15, // Random Z velocity
          ),
          angularVelocity: new THREE.Vector3(
            (Math.random() - 0.5) * 0.2,
            (Math.random() - 0.5) * 0.2,
            (Math.random() - 0.5) * 0.2,
          ),
        };

        // Copy world position
        fragment.mesh.position.copy(child.getWorldPosition(new THREE.Vector3()));
        fragment.mesh.rotation.copy(child.rotation);

        this.scene.add(fragment.mesh);
        explosionFragments.push(fragment);
      }
    });

    // Remove old board
    this.scene.remove(this.boardGroup);

    // Animate explosion
    const animateExplosion = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / explosionDuration, 1);

      explosionFragments.forEach((fragment) => {
        // Apply gravity
        fragment.velocity.y -= 0.4;

        // Update position
        fragment.mesh.position.x += fragment.velocity.x * 0.016;
        fragment.mesh.position.y += fragment.velocity.y * 0.016;
        fragment.mesh.position.z += fragment.velocity.z * 0.016;

        // Rotate fragments
        fragment.mesh.rotation.x += fragment.angularVelocity.x;
        fragment.mesh.rotation.y += fragment.angularVelocity.y;
        fragment.mesh.rotation.z += fragment.angularVelocity.z;

        // Fade out
        if (fragment.mesh.material) {
          if (Array.isArray(fragment.mesh.material)) {
            fragment.mesh.material.forEach((mat) => {
              mat.transparent = true;
              mat.opacity = 1 - progress;
            });
          } else {
            fragment.mesh.material.transparent = true;
            fragment.mesh.material.opacity = 1 - progress;
          }
        }
      });

      if (progress < 1) {
        requestAnimationFrame(animateExplosion);
      } else {
        // Clean up explosion fragments
        explosionFragments.forEach((fragment) => {
          this.scene.remove(fragment.mesh);
          if (fragment.mesh.geometry) fragment.mesh.geometry.dispose();
          if (fragment.mesh.material) {
            if (Array.isArray(fragment.mesh.material)) {
              fragment.mesh.material.forEach((mat) => mat.dispose());
            } else {
              fragment.mesh.material.dispose();
            }
          }
        });

        // Stage 2: Create new board and animate it descending
        this.createNewBoardWithDescent();
      }
    };

    animateExplosion();

    // Reset game state immediately
    this.currentPlayer = "X";
    this.gameBoard = Array(9).fill(null);
    this.gameActive = true;
    this.winningPattern = null;
    this.pieceMeshes = [];
    this.statusTarget.textContent = `Player ${this.currentPlayer}'s Turn`;
    this.statusTarget.classList.remove("winner", "draw");
  }

  createNewBoardWithDescent() {
    // Create new board group
    this.boardGroup = new THREE.Group();
    this.scene.add(this.boardGroup);
    this.cellMeshes = [];

    // Start board high above screen
    const startY = 40;
    const targetY = 0;
    this.boardBaseY = startY;

    // Cell geometry and material (same as createBoard)
    const cellGeometry = new THREE.BoxGeometry(2, 0.3, 2);

    // Create 3x3 grid with cells starting above their final positions
    let index = 0;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const cellMaterial = new THREE.MeshPhysicalMaterial({
          color: 0x88aaff,
          metalness: 0,
          roughness: 0.1,
          transmission: 0.7,
          thickness: 0.5,
          clearcoat: 1.0,
          clearcoatRoughness: 0.1,
          ior: 1.5,
          opacity: 1,
          transparent: true,
        });

        const cell = new THREE.Mesh(cellGeometry, cellMaterial);

        // Final grid position
        const x = (col - 1) * 2.5;
        const z = (row - 1) * 2.5;
        cell.position.set(x, 0, z);

        // Store initial Y offset for fall animation (staggered by index)
        cell.userData.initialYOffset = 10 + index * 2;
        cell.userData.fallDelay = index * 80; // Stagger by 80ms per cell
        cell.position.y = cell.userData.initialYOffset;

        cell.castShadow = true;
        cell.receiveShadow = true;
        cell.userData.index = index;
        cell.userData.row = row;
        cell.userData.col = col;
        cell.userData.type = "cell";

        this.boardGroup.add(cell);
        this.cellMeshes.push(cell);
        index++;
      }
    }

    // Board base platform
    const baseGeometry = new THREE.BoxGeometry(8, 0.5, 8);
    const baseMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x0f0f1e,
      metalness: 0.95,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const base = new THREE.Mesh(baseGeometry, baseMaterial);
    base.position.y = -0.5;
    base.receiveShadow = true;
    this.boardGroup.add(base);

    // Animate board descending and cells falling into place
    const descentDuration = 1500;
    const cellFallDuration = 800;
    const startTime = Date.now();

    const animateDescent = () => {
      const elapsed = Date.now() - startTime;
      const boardProgress = Math.min(elapsed / descentDuration, 1);

      // Ease out cubic for smooth landing
      const easeOut = 1 - Math.pow(1 - boardProgress, 3);
      this.boardBaseY = startY + (targetY - startY) * easeOut;

      // Animate each cell falling into place
      this.cellMeshes.forEach((cell) => {
        const cellElapsed = Math.max(0, elapsed - cell.userData.fallDelay);
        const cellProgress = Math.min(cellElapsed / cellFallDuration, 1);

        if (cellProgress > 0) {
          // Bounce easing for cells
          const bounce = cellProgress < 1
            ? 1 - Math.pow(1 - cellProgress, 2)
            : 1;

          cell.position.y = cell.userData.initialYOffset * (1 - bounce);
        }
      });

      if (boardProgress < 1 || elapsed < descentDuration + cellFallDuration + 500) {
        requestAnimationFrame(animateDescent);
      }
    };

    animateDescent();
  }

  animate() {
    this.animationId = requestAnimationFrame(() => this.animate());

    // Rotate stars slowly
    if (this.stars) {
      this.stars.rotation.y += 0.0002;
      this.stars.rotation.x += 0.0001;
    }

    // Gentle board floating animation (add to base Y position)
    if (this.boardGroup) {
      const floatOffset = Math.sin(Date.now() * 0.001) * 0.2;
      this.boardGroup.position.y = this.boardBaseY + floatOffset;
      this.boardGroup.rotation.y = Math.sin(Date.now() * 0.0005) * 0.05;
    }

    this.renderer.render(this.scene, this.camera);
  }

  onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
