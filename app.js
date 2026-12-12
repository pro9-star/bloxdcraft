const canvas = document.querySelector("#world");
const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
const hud = {
  xp: document.querySelector("#xp"),
  coins: document.querySelector("#coins"),
  rank: document.querySelector("#rank"),
  biome: document.querySelector("#biome"),
  hotbar: document.querySelector("#hotbar"),
  hint: document.querySelector("#cursor-hint"),
  toast: document.querySelector("#toast"),
  panel: document.querySelector("#panel"),
  day: document.querySelector("#day-cycle"),
};

const ranks = [
  { name: "Rookie", xp: 0 }, { name: "Builder", xp: 100 }, { name: "Explorer", xp: 250 },
  { name: "Champion", xp: 500 }, { name: "Legend", xp: 900 },
];
const skins = [
  { id: "sprout", name: "Sprout", emoji: "🧑‍🌾", xp: 0 },
  { id: "astronaut", name: "Star Jumper", emoji: "👨‍🚀", xp: 20 },
  { id: "fox", name: "Ember Fox", emoji: "🦊", xp: 60 },
  { id: "wizard", name: "Block Wizard", emoji: "🧙", xp: 120 },
  { id: "robot", name: "Pixel Bot", emoji: "🤖", xp: 200 },
  { id: "ninja", name: "Shadow Ninja", emoji: "🥷", xp: 300 },
  { id: "frog", name: "Moss Hopper", emoji: "🐸", xp: 450 },
  { id: "crown", name: "Crown Keeper", emoji: "👑", xp: 650 },
];
const palette = [
  { id: "grass", name: "Grass", color: "#68b957", icon: "🟩" },
  { id: "dirt", name: "Dirt", color: "#8a6040", icon: "🟫" },
  { id: "stone", name: "Stone", color: "#8c929c", icon: "⬜" },
  { id: "wood", name: "Wood", color: "#9b6b3f", icon: "🪵" },
  { id: "wool", name: "Wool", color: "#6d99ea", icon: "🟦" },
  { id: "planks", name: "Planks", color: "#c58a51", icon: "🪚" },
  { id: "bricks", name: "Bricks", color: "#bd6658", icon: "🧱" },
];
const blockFaces = {
  grass: ["#6fbd58", "#89613f", "#815938", "#9a7048", "#765239", "#805b3c"],
  dirt: ["#9a7049", "#805839", "#775235", "#8c6342", "#734e32", "#845c3a"],
  stone: ["#a6adb5", "#858d98", "#737b86", "#949ba4", "#69717c", "#89919b"],
  wood: ["#a87949", "#79502e", "#8f6037", "#97683e", "#704a2d", "#8b5c34"],
  leaves: ["#4c9f55", "#40894b", "#398043", "#55a35a", "#34763e", "#48934e"],
  sand: ["#ddc47e", "#c5a960", "#b89d57", "#d0b56d", "#ab914d", "#c2a75d"],
  blue: ["#7ba9fa", "#5a86d3", "#4d74bc", "#6793dd", "#446caf", "#597fc7"],
  red: ["#ef7270", "#ca4f52", "#b94348", "#dd5d5d", "#a83b43", "#c64c50"],
  gold: ["#ffdc62", "#d9ad39", "#c69b30", "#f0c64c", "#b58928", "#d4a931"],
  chest: ["#ad733d", "#80502a", "#714624", "#aa6b34", "#684222", "#8d572e"],
  crown: ["#ffe36c", "#d9a835", "#bf8e22", "#f4c649", "#a9781c", "#d8a52a"],
  planks: ["#d4a36a", "#a97948", "#95683f", "#c18d55", "#885d37", "#ae7947"],
  bricks: ["#d57969", "#ad554a", "#99483f", "#c96658", "#8d413a", "#b25348"],
};
const phases = ["Green Meadows", "Deepstone Cave", "Sunset Desert", "Frostpeak", "Cloud Kingdom"];
const saved = (() => {
  try { return JSON.parse(localStorage.getItem("bloxdcraft-save") || "{}"); }
  catch { return {}; }
})();
const state = {
  xp: 0, coins: 0, blocks: 0, bedWins: 0, parkourWins: 0, towerWins: 0, skywarsWins: 0, skin: "sprout", selectedBlock: 0,
  health: 20, hunger: 20,
  ...saved, mode: "oneblock", parkourCheckpoint: 0, towerCheckpoint: 0,
};
const inventory = {
  grass: 48, dirt: 24, stone: 18, wood: 12, wool: 32, planks: 0, bricks: 0, apple: 0,
  ...(saved.inventory || {}),
};
const worldSaves = { ...(saved.worlds || {}) };
let worldReady = false;
persist();
const blocks = new Map();
worldReady = true;
const keys = new Set();
let meshBuffer;
let meshCount = 0;
let toastTimer;
let lastFrame = 0;
let jumpVelocity = 0;
let grounded = false;
let selectedHit = null;
let dragLook = false;
let survivalClock = 0;
const inventoryItems = [...palette, { id: "apple", name: "Apple", icon: "🍎" }];
const recipes = [
  { id: "planks", name: "Wooden planks", icon: "🪚", costs: { wood: 2 }, output: "planks", count: 4 },
  { id: "bricks", name: "Stone bricks", icon: "🧱", costs: { stone: 4 }, output: "bricks", count: 4 },
  { id: "wool", name: "Soft wool", icon: "🟦", costs: { grass: 4 }, output: "wool", count: 2 },
];
let worldTime = 0;

const player = { x: 0.5, y: 1, z: 5.5, yaw: 0, pitch: 0 };

function blockKey(x, y, z) { return `${x},${y},${z}`; }
function getBlock(x, y, z) { return blocks.get(blockKey(x, y, z)); }
function setBlock(x, y, z, type) { blocks.set(blockKey(x, y, z), type); }
function removeBlock(x, y, z) { blocks.delete(blockKey(x, y, z)); }
function persist() {
  const { mode, ...data } = state;
  data.inventory = { ...inventory };
  if (worldReady && (state.mode === "survival" || state.mode === "creative")) {
    worldSaves[state.mode] = [...blocks.entries()];
  }
  data.worlds = worldSaves;
  localStorage.setItem("bloxdcraft-save", JSON.stringify(data));
}
function rankForXP(xp = state.xp) {
  let rank = ranks[0];
  for (const candidate of ranks) if (xp >= candidate.xp) rank = candidate;
  return rank;
}
function addXP(amount) {
  const before = rankForXP().name;
  state.xp += amount;
  const after = rankForXP().name;
  updateHud();
  return before === after ? "" : ` · Rank up: ${after}!`;
}
function notify(text) {
  hud.toast.textContent = text;
  hud.toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hud.toast.classList.remove("visible"), 2300);
}
function eatApple() {
  if (state.mode !== "survival") { notify("Food is only useful in Survival."); return; }
  if (inventory.apple < 1) { notify("No apples. Mine leaves to find some."); return; }
  if (state.hunger >= 20) { notify("You're not hungry right now."); return; }
  inventory.apple--;
  state.hunger = Math.min(20, state.hunger + 7);
  survivalClock = 0;
  persist(); updateHud();
  if (hud.panel.classList.contains("open")) openPanel("inventory");
  notify("Apple eaten · hunger restored.");
}
function craftItem(recipeId) {
  const recipe = recipes.find((item) => item.id === recipeId);
  if (!recipe || !Object.entries(recipe.costs).every(([item, amount]) => inventory[item] >= amount)) {
    notify("You don't have the ingredients for that recipe.");
    return;
  }
  for (const [item, amount] of Object.entries(recipe.costs)) inventory[item] -= amount;
  inventory[recipe.output] = (inventory[recipe.output] || 0) + recipe.count;
  persist(); updateHud();
  if (hud.panel.classList.contains("open")) openPanel("inventory");
  notify(`Crafted ${recipe.count} ${recipe.name.toLowerCase()}!`);
}
function updateHud() {
  hud.xp.textContent = `${state.xp} XP`;
  hud.coins.textContent = `${state.coins} ✦`;
  hud.rank.textContent = rankForXP().name;
  const worldNames = { bedwars: "GARDEN SHOWDOWN", survival: "SURVIVAL WORLD", creative: "CREATIVE MODE", parkour: "PARKOUR RUN", skywars: "SKYWARS ARENA", tower: "EVIL TOWER" };
  hud.biome.textContent = worldNames[state.mode] || phases[Math.floor(state.blocks / 12) % phases.length].toUpperCase();
  const survivalStatus = document.querySelector("#survival-status");
  survivalStatus.hidden = state.mode !== "survival";
  survivalStatus.innerHTML = `❤️ ${Math.max(0, state.health)} <span>·</span> 🍗 ${Math.max(0, state.hunger)}`;
  document.querySelector(".avatar").textContent = (skins.find((skin) => skin.id === state.skin) || skins[0]).emoji;
  document.querySelectorAll("[data-mode]").forEach((button) => button.classList.toggle("active", button.dataset.mode === state.mode));
  hud.hotbar.innerHTML = palette.map((block, index) => `<button class="slot ${index === state.selectedBlock ? "selected" : ""}" data-slot="${index}" title="${index + 1} · ${block.name}"><span>${block.icon}</span><small>${state.mode === "creative" ? "∞" : inventory[block.id] ?? 0}</small></button>`).join("");
}
function closePanel() {
  hud.panel.classList.remove("open");
  hud.panel.innerHTML = "";
}
function openPanel(type) {
  if (document.pointerLockElement) document.exitPointerLock();
  hud.panel.classList.add("open");
  if (type === "worlds") {
    const modes = [
      ["oneblock", "🟩", "One Block", "Mine your island's changing core block and grow your base."],
      ["survival", "🌲", "Survival", "Explore a forest, collect resources, and build with what you find."],
      ["creative", "🧱", "Creative", "Fly-free building with unlimited blocks and no resource limits."],
      ["parkour", "🏃", "Parkour", "Jump across floating platforms, hit checkpoints, and reach the finish."],
      ["tower", "🗼", "Evil Tower", "Climb a twisting tower, use checkpoints, and make it to the top."],
      ["skywars", "☁️", "SkyWars", "Loot island chests, bridge the void, and claim the center crown."],
      ["bedwars", "🛏️", "Bed Wars", "Bridge to the enemy island, break their bed, and win the run."],
    ];
    hud.panel.innerHTML = `<section class="menu-card worlds-card"><button class="close-panel" data-close>×</button><div class="eyebrow">Pick a world</div><h2>Choose your game mode</h2><p>Each world has its own rules and map.</p><div class="world-picker">${modes.map(([id, icon, name, description]) => `<button class="world-option ${state.mode === id ? "current" : ""}" data-mode="${id}"><span>${icon}</span><div><strong>${name}</strong><small>${description}</small></div><b>${state.mode === id ? "PLAYING" : "PLAY →"}</b></button>`).join("")}</div></section>`;
  } else if (type === "inventory") {
    const carried = inventoryItems.filter((block) => (inventory[block.id] || 0) > 0);
    const slots = Array.from({ length: 27 }, (_, index) => {
      const block = carried[index];
      return block
        ? `<button class="inventory-slot filled" ${block.id === "apple" ? "data-eat" : `data-inv-item="${block.id}"`} title="${block.name}: ${inventory[block.id]}"><span>${block.icon}</span><small>${inventory[block.id]}</small></button>`
        : `<div class="inventory-slot" aria-hidden="true"></div>`;
    }).join("");
    hud.panel.innerHTML = `<section class="menu-card inventory-card"><button class="close-panel" data-close>×</button><div class="eyebrow">Your carried blocks</div><h2>Inventory</h2><p>Mine blocks to collect them. Place blocks to use them. Click an apple or press F to eat it.</p><div class="inventory-section-title"><strong>Backpack</strong><small>${carried.length} item stacks</small></div><div class="inventory-grid">${slots}</div><div class="inventory-section-title hotbar-title"><strong>Hotbar</strong><small>Click a stack to select it</small></div><div class="inventory-hotbar">${palette.map((block, index) => `<button class="inventory-slot hotbar-slot ${index === state.selectedBlock ? "chosen" : ""}" data-inv-item="${block.id}" ${inventory[block.id] > 0 ? "" : "disabled"} title="${index + 1} · ${block.name}"><span>${block.icon}</span><small>${inventory[block.id] || 0}</small><b>${index + 1}</b></button>`).join("")}</div><div class="inventory-section-title hotbar-title"><strong>Crafting</strong><small>Turn resources into building blocks</small></div><div class="recipe-list">${recipes.map((recipe) => { const canCraft = Object.entries(recipe.costs).every(([item, amount]) => inventory[item] >= amount); const costs = Object.entries(recipe.costs).map(([item, amount]) => `${amount} ${inventoryItems.find((entry) => entry.id === item).name}`).join(" + "); return `<div class="recipe-row"><span class="recipe-icon">${recipe.icon}</span><div class="recipe-info"><strong>${recipe.name} × ${recipe.count}</strong><small>Cost: ${costs}</small></div><button class="craft-button" data-craft="${recipe.id}" ${canCraft ? "" : "disabled"}>CRAFT</button></div>`; }).join("")}</div></section>`;
  } else if (type === "skins") {
    hud.panel.innerHTML = `<section class="menu-card"><button class="close-panel" data-close>×</button><div class="eyebrow">Every look is free</div><h2>Choose your skin</h2><p>Earn XP just by playing. No purchases, no paywalls.</p><div class="skin-picker">${skins.map((skin) => {
      const unlocked = state.xp >= skin.xp;
      return `<button class="skin-option ${state.skin === skin.id ? "equipped" : ""}" data-skin="${skin.id}" ${unlocked ? "" : "disabled"}><span>${skin.emoji}</span><strong>${skin.name}</strong><small>${state.skin === skin.id ? "EQUIPPED" : unlocked ? "FREE · EQUIP" : `${skin.xp} XP`}</small></button>`;
    }).join("")}</div></section>`;
  } else {
    hud.panel.innerHTML = `<section class="menu-card"><button class="close-panel" data-close>×</button><div class="eyebrow">Keep exploring</div><h2>Your rank: ${rankForXP().name}</h2><p>${state.xp} XP · ${state.bedWins} Bed Wars wins · ${state.skywarsWins} SkyWars wins · ${state.towerWins} tower climbs · ${state.parkourWins} Parkour finishes</p><div class="rank-track">${ranks.map((rank) => `<div class="rank-step ${state.xp >= rank.xp ? "passed" : ""}"><span>✦</span><strong>${rank.name}</strong><small>${rank.xp} XP</small></div>`).join("")}</div><p class="menu-footnote">Mine blocks, finish courses, and win matches to earn XP. Every rank is free.</p></section>`;
  }
}

function addBase(x0, x1, z0, z1, y, surface = "grass", body = "dirt") {
  for (let x = x0; x <= x1; x++) {
    for (let z = z0; z <= z1; z++) {
      setBlock(x, y, z, surface);
      if (body) setBlock(x, y - 1, z, body);
    }
  }
}
function clearWorld() {
  blocks.clear();
}
function makeOneBlockWorld() {
  clearWorld();
  addBase(-10, 10, -10, 10, 0);
  for (const [x, z] of [[-8,-7],[7,-6],[-7,7],[8,7]]) {
    setBlock(x, 1, z, "wood");
    setBlock(x, 2, z, "wood");
    setBlock(x, 3, z, "wood");
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) setBlock(x + dx, 4, z + dz, "leaves");
  }
  setBlock(0, 1, -2, ["grass", "dirt", "stone", "sand", "wood"][Math.floor(state.blocks / 12) % 5]);
  player.x = 0.5; player.y = 1; player.z = 5.5; player.yaw = 0; player.pitch = 0;
}
function makeBedWarsWorld() {
  clearWorld();
  addBase(-5, 5, 3, 12, 4, "grass", "dirt");
  addBase(-5, 5, -20, -11, 4, "grass", "dirt");
  for (let z = -10; z <= 2; z++) for (let x = -1; x <= 1; x++) setBlock(x, 4, z, "blue");
  for (let x = -1; x <= 1; x++) {
    setBlock(x, 5, 10, "blue");
    setBlock(x, 5, -18, "red");
  }
  setBlock(0, 5, 9, "wood");
  setBlock(0, 6, 9, "red");
  setBlock(0, 5, -17, "wood");
  setBlock(0, 6, -17, "red");
  player.x = 0.5; player.y = 5; player.z = 7.5; player.yaw = 0; player.pitch = 0;
}
function makeSurvivalWorld() {
  clearWorld();
  addBase(-20, 20, -20, 20, 0, "grass", "dirt");
  for (let x = -20; x <= 20; x++) {
    for (let z = -20; z <= 20; z++) {
      if (Math.abs(x) < 3 && Math.abs(z) < 3) continue;
      const seed = Math.abs((x * 73856093) ^ (z * 19349663));
      if (seed % 19 === 0) {
        for (let y = 1; y <= 3; y++) setBlock(x, y, z, "wood");
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          setBlock(x + dx, 4, z + dz, "leaves");
          if ((dx || dz) && seed % 2 === 0) setBlock(x + dx, 3, z + dz, "leaves");
        }
      } else if (seed % 47 === 0) {
        setBlock(x, 1, z, "stone");
        setBlock(x, 2, z, "stone");
      }
    }
  }
  player.x = 0.5; player.y = 1; player.z = 5.5; player.yaw = 0; player.pitch = 0;
}
function makeCreativeWorld() {
  clearWorld();
  addBase(-15, 15, -15, 15, 0);
  for (let x = -8; x <= 8; x++) {
    setBlock(x, 1, -8, x % 2 ? "blue" : "red");
    setBlock(x, 1, 8, x % 2 ? "wood" : "stone");
  }
  for (let z = -7; z <= 7; z++) {
    setBlock(-8, 1, z, z % 2 ? "grass" : "dirt");
    setBlock(8, 1, z, z % 2 ? "sand" : "stone");
  }
  player.x = 0.5; player.y = 1; player.z = 5.5; player.yaw = 0; player.pitch = 0;
}
function makeParkourWorld() {
  clearWorld();
  addBase(-3, 3, 3, 8, 0);
  const course = [
    [0,1,1], [1,1,-2], [-1,2,-5], [1,2,-8], [0,3,-11],
    [-2,3,-14], [0,4,-17], [2,4,-20], [0,5,-23], [0,5,-27],
  ];
  for (const [x, y, z] of course) addBase(x - 1, x + 1, z - 1, z + 1, y, "blue", null);
  addBase(-2, 2, -31, -28, 5, "grass", null);
  for (const [x, y, z] of course.slice(3, 9)) setBlock(x, y + 1, z, "red");
  state.parkourCheckpoint = 0;
  state.parkourFinished = false;
  player.x = 0.5; player.y = 1; player.z = 5.5; player.yaw = 0; player.pitch = 0;
}
function makeSkyWarsWorld() {
  clearWorld();
  addBase(-4, 4, 2, 10, 8, "grass", "stone");
  addBase(-3, 3, -23, -17, 7, "sand", "stone");
  addBase(-21, -15, -12, -6, 7, "grass", "stone");
  addBase(15, 21, -12, -6, 7, "sand", "stone");
  addBase(-3, 3, 18, 24, 7, "grass", "stone");
  addBase(-5, 5, -8, 0, 7, "stone", null);
  setBlock(0, 9, 6, "chest");
  setBlock(0, 8, -20, "chest");
  setBlock(-18, 8, -9, "chest");
  setBlock(18, 8, -9, "chest");
  setBlock(0, 8, 21, "chest");
  setBlock(0, 8, -4, "crown");
  player.x = 0.5; player.y = 9; player.z = 7.5; player.yaw = 0; player.pitch = 0;
  state.skywarsFinished = false;
}
function makeTowerWorld() {
  clearWorld();
  addBase(-4, 4, 3, 9, 0);
  const climb = [
    [0,1,1],[2,2,1],[4,3,1],[4,4,-1],[4,5,-3],[2,6,-3],[0,7,-3],
    [-2,8,-3],[-4,9,-3],[-4,10,-1],[-4,11,1],[-2,12,1],[0,13,1],
  ];
  for (const [x,y,z] of climb) addBase(x - 1, x + 1, z - 1, z + 1, y, y % 2 ? "red" : "blue", null);
  addBase(-2, 2, -2, 2, 14, "gold", null);
  state.towerCheckpoint = 0;
  state.towerFinished = false;
  player.x = 0.5; player.y = 1; player.z = 6.5; player.yaw = 0; player.pitch = 0;
}
function loadWorld(mode, message = "") {
  if (worldReady) persist();
  state.mode = mode;
  closePanel();
  keys.clear();
  jumpVelocity = 0;
  if (mode === "bedwars") makeBedWarsWorld();
  else if (mode === "survival") makeSurvivalWorld();
  else if (mode === "creative") makeCreativeWorld();
  else if (mode === "parkour") makeParkourWorld();
  else if (mode === "skywars") makeSkyWarsWorld();
  else if (mode === "tower") makeTowerWorld();
  else makeOneBlockWorld();
  if ((mode === "survival" || mode === "creative") && Array.isArray(worldSaves[mode])) {
    blocks.clear();
    for (const [key, type] of worldSaves[mode]) blocks.set(key, type);
  }
  updateHud();
  rebuildMesh();
  if (message) notify(message);
}

const vertexShaderSource = `
  attribute vec3 aPosition;
  attribute vec3 aColor;
  uniform mat4 uViewProjection;
  varying vec3 vColor;
  void main() {
    gl_Position = uViewProjection * vec4(aPosition, 1.0);
    vColor = aColor;
  }
`;
const fragmentShaderSource = `
  precision mediump float;
  varying vec3 vColor;
  void main() { gl_FragColor = vec4(vColor, 1.0); }
`;
function compileShader(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}
function createProgram() {
  const program = gl.createProgram();
  gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vertexShaderSource));
  gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fragmentShaderSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  return program;
}
function parseColor(hex, shade) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255 * shade, ((value >> 8) & 255) / 255 * shade, (value & 255) / 255 * shade];
}
const faces = [
  { side: 0, normal: [0,1,0], p: [[0,1,0],[0,1,1],[1,1,1],[1,1,0]] },
  { side: 1, normal: [0,-1,0], p: [[0,0,1],[0,0,0],[1,0,0],[1,0,1]] },
  { side: 2, normal: [0,0,1], p: [[0,0,1],[1,0,1],[1,1,1],[0,1,1]] },
  { side: 3, normal: [0,0,-1], p: [[1,0,0],[0,0,0],[0,1,0],[1,1,0]] },
  { side: 4, normal: [-1,0,0], p: [[0,0,0],[0,0,1],[0,1,1],[0,1,0]] },
  { side: 5, normal: [1,0,0], p: [[1,0,1],[1,0,0],[1,1,0],[1,1,1]] },
];
function rebuildMesh() {
  if (!gl) return;
  const positions = [], colors = [];
  const indexes = [[0,1,2,0,2,3]];
  for (const [key, type] of blocks) {
    const [x,y,z] = key.split(",").map(Number);
    for (const face of faces) {
      const [nx,ny,nz] = face.normal;
      if (getBlock(x + nx, y + ny, z + nz)) continue;
      const color = parseColor((blockFaces[type] || blockFaces.grass)[face.side], 0.93 + (((x * 17 + z * 31 + y * 7) & 3) * 0.025));
      for (const index of indexes[0]) {
        const [px,py,pz] = face.p[index];
        positions.push(x + px, y + py, z + pz);
        colors.push(...color);
      }
    }
  }
  meshCount = positions.length / 3;
  gl.bindBuffer(gl.ARRAY_BUFFER, meshBuffer.position);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, meshBuffer.color);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);
}

function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect,0,0,0, 0,f,0,0, 0,0,(far + near) * nf,-1, 0,0,(2 * far * near) * nf,0,
  ]);
}
function normalize(v) {
  const length = Math.hypot(...v) || 1;
  return v.map((value) => value / length);
}
function cross(a,b) { return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }
function lookAt(eye, center, up) {
  const z = normalize([eye[0]-center[0], eye[1]-center[1], eye[2]-center[2]]);
  const x = normalize(cross(up, z));
  const y = cross(z, x);
  return new Float32Array([
    x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0,
    -x[0]*eye[0]-x[1]*eye[1]-x[2]*eye[2],
    -y[0]*eye[0]-y[1]*eye[1]-y[2]*eye[2],
    -z[0]*eye[0]-z[1]*eye[1]-z[2]*eye[2],1,
  ]);
}
function multiply(a,b) {
  const out = new Float32Array(16);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      out[column * 4 + row] =
        a[row] * b[column * 4] + a[4 + row] * b[column * 4 + 1] +
        a[8 + row] * b[column * 4 + 2] + a[12 + row] * b[column * 4 + 3];
    }
  }
  return out;
}
function drawScene() {
  if (!gl || !meshBuffer) return;
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
    canvas.width = Math.floor(width * ratio); canvas.height = Math.floor(height * ratio);
  }
  gl.viewport(0, 0, canvas.width, canvas.height);
  const phase = ((worldTime % 150) / 150) * Math.PI * 2 - Math.PI / 2;
  const daylight = (Math.sin(phase) + 1) / 2;
  gl.clearColor(0.055 + daylight * 0.43, 0.07 + daylight * 0.56, 0.14 + daylight * 0.58, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.useProgram(meshBuffer.program);
  const eye = [player.x, player.y + 1.62, player.z];
  const cp = Math.cos(player.pitch);
  const direction = [Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp];
  const view = lookAt(eye, [eye[0]+direction[0], eye[1]+direction[1], eye[2]+direction[2]], [0,1,0]);
  const vp = multiply(perspective(Math.PI / 2.85, canvas.width / canvas.height, 0.07, 90), view);
  gl.uniformMatrix4fv(meshBuffer.viewProjection, false, vp);
  gl.bindBuffer(gl.ARRAY_BUFFER, meshBuffer.position);
  gl.enableVertexAttribArray(meshBuffer.positionLocation);
  gl.vertexAttribPointer(meshBuffer.positionLocation, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, meshBuffer.color);
  gl.enableVertexAttribArray(meshBuffer.colorLocation);
  gl.vertexAttribPointer(meshBuffer.colorLocation, 3, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, meshCount);
  selectedHit = findTarget();
  requestAnimationFrame(drawScene);
}
function findTarget() {
  const cp = Math.cos(player.pitch);
  const ray = [Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp];
  let previous = null;
  for (let distance = 0.2; distance < 7; distance += 0.045) {
    const x = Math.floor(player.x + ray[0] * distance);
    const y = Math.floor(player.y + 1.62 + ray[1] * distance);
    const z = Math.floor(player.z + ray[2] * distance);
    if (getBlock(x,y,z)) return { x,y,z, previous };
    previous = { x,y,z };
  }
  return null;
}
function isSolidAt(x, y, z) {
  return Boolean(getBlock(Math.floor(x), Math.floor(y), Math.floor(z)));
}
function collides(x, feet, z) {
  const radius = 0.24, height = 1.78;
  for (const sx of [-radius, radius]) for (const sz of [-radius, radius]) {
    for (let by = Math.floor(feet + 0.04); by <= Math.floor(feet + height - 0.04); by++) {
      if (isSolidAt(x + sx, by, z + sz)) return true;
    }
  }
  return false;
}
function floorAt(x, z, below) {
  let top = -Infinity;
  const radius = 0.23;
  for (const sx of [-radius, radius]) for (const sz of [-radius, radius]) {
    const bx = Math.floor(x + sx), bz = Math.floor(z + sz);
    for (let by = Math.floor(below); by >= Math.floor(below - 2.1); by--) {
      if (getBlock(bx, by, bz)) { top = Math.max(top, by + 1); break; }
    }
  }
  return top;
}
function movePlayer(dt) {
  const forward = Number(keys.has("KeyW") || keys.has("ArrowUp")) - Number(keys.has("KeyS") || keys.has("ArrowDown"));
  const strafe = Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft"));
  const length = Math.hypot(forward, strafe) || 1;
  if (state.mode === "creative") {
    const speed = 8;
    player.x += (Math.sin(player.yaw) * forward + Math.cos(player.yaw) * strafe) / length * speed * dt;
    player.z += (-Math.cos(player.yaw) * forward + Math.sin(player.yaw) * strafe) / length * speed * dt;
    player.y += (Number(keys.has("Space")) - Number(keys.has("ShiftLeft"))) * speed * dt;
    player.y = Math.max(1, player.y);
    grounded = false;
    return;
  }
  const speed = keys.has("ShiftLeft") ? 7.3 : 5.2;
  const dx = (Math.sin(player.yaw) * forward + Math.cos(player.yaw) * strafe) / length * speed * dt;
  const dz = (-Math.cos(player.yaw) * forward + Math.sin(player.yaw) * strafe) / length * speed * dt;
  if (!collides(player.x + dx, player.y, player.z)) player.x += dx;
  if (!collides(player.x, player.y, player.z + dz)) player.z += dz;

  jumpVelocity -= 20 * dt;
  let nextY = player.y + jumpVelocity * dt;
  if (jumpVelocity <= 0) {
    const floor = floorAt(player.x, player.z, player.y + 0.1);
    if (floor !== -Infinity && nextY <= floor && player.y >= floor - 0.1) {
      const fallDistance = player.y - floor;
      if (state.mode === "survival" && fallDistance > 4) {
        state.health = Math.max(0, state.health - Math.floor((fallDistance - 3) * 2));
        if (state.health === 0) { respawnSurvivor("You took too much fall damage."); return; }
        else { updateHud(); persist(); notify(`Ouch! Fall damage · ${state.health} health left.`); }
      }
      nextY = floor; jumpVelocity = 0; grounded = true;
    } else grounded = false;
  } else if (collides(player.x, nextY, player.z)) {
    jumpVelocity = 0; nextY = player.y; grounded = false;
  } else grounded = false;
  player.y = nextY;
  if (player.y < -12) {
    if (state.mode === "parkour" && state.parkourCheckpoint > 0) {
      const checkpoint = state.parkourCheckpoint;
      player.x = checkpoint === 1 ? 0.5 : 0.5;
      player.y = checkpoint === 1 ? 3 : 4;
      player.z = checkpoint === 1 ? -10.5 : -19.5;
      jumpVelocity = 0;
      notify(`Back to checkpoint ${checkpoint}.`);
    } else if (state.mode === "tower" && state.towerCheckpoint > 0) {
      if (state.towerCheckpoint === 1) {
        player.x = 0.5; player.y = 7; player.z = -3;
      } else {
        player.x = -3.5; player.y = 11; player.z = -1;
      }
      jumpVelocity = 0;
      notify(`Back to tower checkpoint ${state.towerCheckpoint}.`);
    } else if (state.mode === "survival") {
      state.health = Math.max(0, state.health - 8);
      if (state.health === 0) respawnSurvivor("You fell and respawned.");
      else { player.x = 0.5; player.y = 1; player.z = 5.5; jumpVelocity = 0; updateHud(); persist(); notify(`You fell · ${state.health} health left.`); }
    } else if (state.mode === "creative") {
      player.x = 0.5; player.y = 1; player.z = 5.5; jumpVelocity = 0;
      notify("You fell! Back to spawn.");
    } else if (state.mode === "bedwars") {
      makeBedWarsWorld();
      notify("You fell! Back to your island.");
    } else if (state.mode === "parkour") {
      makeParkourWorld();
      notify("You fell! Back to the start.");
    } else if (state.mode === "skywars") {
      makeSkyWarsWorld();
      notify("You fell! Starting a new SkyWars round.");
    } else if (state.mode === "tower") {
      makeTowerWorld();
      notify("You fell! Back to the tower start.");
    } else {
      makeOneBlockWorld();
      notify("You fell! Back to your island.");
    }
  }
}
function respawnSurvivor(message) {
  state.health = 20;
  state.hunger = Math.max(8, state.hunger);
  player.x = 0.5; player.y = 1; player.z = 5.5;
  jumpVelocity = 0;
  updateHud(); persist(); notify(message);
}
function mineTarget() {
  if (!selectedHit) { notify("Look at a block to mine it."); return; }
  if (state.mode === "parkour") { notify("Parkour blocks are fixed. Reach the goal!"); return; }
  const { x,y,z } = selectedHit;
  const type = getBlock(x,y,z);
  if (state.mode === "skywars" && type === "chest") {
    removeBlock(x,y,z);
    inventory.wool += 8;
    inventory.stone += 4;
    state.coins += 5;
    const rankUp = addXP(5);
    persist(); updateHud(); rebuildMesh();
    notify(`Chest looted! +8 wool · +4 stone · +5 coins${rankUp}`);
    return;
  }
  if (state.mode === "skywars" && type === "crown" && !state.skywarsFinished) {
    removeBlock(x,y,z);
    state.skywarsFinished = true;
    state.skywarsWins++;
    state.coins += 25;
    const rankUp = addXP(60);
    persist(); updateHud(); rebuildMesh();
    notify(`SkyWars victory! +60 XP · +25 coins${rankUp}`);
    return;
  }
  removeBlock(x,y,z);
  const resource = type === "leaves" ? "grass" : type === "red" || type === "blue" ? "wool" : type;
  inventory[resource] = (inventory[resource] || 0) + 1;
  state.blocks++;
  state.coins++;
  if (state.mode === "survival" && type === "leaves" && state.blocks % 3 === 0) inventory.apple++;
  const rankUp = addXP(2);
  if (state.mode === "oneblock" && x === 0 && y === 1 && z === -2) {
    setBlock(0, 1, -2, ["grass", "dirt", "stone", "sand", "wood"][Math.floor(state.blocks / 12) % 5]);
  }
  if (state.mode === "bedwars" && type === "red" && y === 6 && z < -10) {
    state.bedWins = (state.bedWins || 0) + 1;
    state.coins += 20;
    const victoryRank = addXP(50);
    notify(`Red bed broken! Bed Wars win · +50 XP · +20 coins${victoryRank || rankUp ? ` · Rank up: ${victoryRank || rankUp}!` : ""}`);
  } else {
    notify(`+1 ${resource} · +1 coin · +2 XP${rankUp}`);
  }
  persist(); updateHud(); rebuildMesh();
}
function placeBlock() {
  if (state.mode === "parkour") { notify("Parkour blocks are fixed. Reach the goal!"); return; }
  if (!selectedHit || !selectedHit.previous) { notify("Look at a block face to place a block."); return; }
  const block = palette[state.selectedBlock];
  if (state.mode !== "creative" && (inventory[block.id] || 0) < 1) { notify(`No ${block.name} blocks left.`); return; }
  const { x,y,z } = selectedHit.previous;
  if (collides(x + 0.5, y, z + 0.5)) { notify("You can't place a block inside yourself."); return; }
  setBlock(x,y,z, block.id === "wool" ? "blue" : block.id);
  if (state.mode !== "creative") inventory[block.id]--;
  persist(); updateHud(); rebuildMesh();
  notify(`${block.name} placed.`);
}

if (!gl) {
  document.querySelector("#no-webgl").hidden = false;
} else {
  const program = createProgram();
  meshBuffer = {
    program,
    position: gl.createBuffer(),
    color: gl.createBuffer(),
    positionLocation: gl.getAttribLocation(program, "aPosition"),
    colorLocation: gl.getAttribLocation(program, "aColor"),
    viewProjection: gl.getUniformLocation(program, "uViewProjection"),
  };
}
loadWorld(state.mode === "bedwars" ? "bedwars" : "oneblock");
requestAnimationFrame(drawScene);

canvas.addEventListener("click", () => {
  if (!document.pointerLockElement) {
    canvas.requestPointerLock();
    hud.hint.classList.add("hidden");
  } else mineTarget();
});
canvas.addEventListener("mousedown", (event) => {
  if (!document.pointerLockElement) return;
  if (event.button === 2) { event.preventDefault(); placeBlock(); }
});
canvas.addEventListener("contextmenu", (event) => event.preventDefault());
document.addEventListener("pointerlockchange", () => {
  hud.hint.classList.toggle("hidden", Boolean(document.pointerLockElement));
  if (!document.pointerLockElement) keys.clear();
});
document.addEventListener("mousemove", (event) => {
  if (!document.pointerLockElement) return;
  player.yaw -= event.movementX * 0.0024;
  player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - event.movementY * 0.0024));
});
document.addEventListener("keydown", (event) => {
  if (/^(KeyW|KeyA|KeyS|KeyD|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Space)$/.test(event.code)) event.preventDefault();
  if (event.code === "Escape" && hud.panel.classList.contains("open")) { closePanel(); return; }
  if (event.code === "KeyE") { openPanel("inventory"); return; }
  if (event.code === "KeyM") { openPanel("worlds"); return; }
  if (event.code === "KeyF") { eatApple(); return; }
  if (event.code === "Space" && grounded) { jumpVelocity = 8; grounded = false; }
  if (/^Digit[1-7]$/.test(event.code)) { state.selectedBlock = Number(event.code.slice(-1)) - 1; persist(); updateHud(); }
  keys.add(event.code);
});
document.addEventListener("keyup", (event) => keys.delete(event.code));
document.addEventListener("visibilitychange", () => { if (document.hidden) keys.clear(); });
canvas.addEventListener("wheel", (event) => {
  state.selectedBlock = (state.selectedBlock + (event.deltaY > 0 ? 1 : palette.length - 1)) % palette.length;
  updateHud();
}, { passive: true });

document.addEventListener("click", (event) => {
  const modeButton = event.target.closest("[data-mode]");
  const panelButton = event.target.closest("[data-panel]");
  const slot = event.target.closest("[data-slot]");
  const inventoryItem = event.target.closest("[data-inv-item]");
  const eatButton = event.target.closest("[data-eat]");
  const craftButton = event.target.closest("[data-craft]");
  const skinButton = event.target.closest("[data-skin]");
  if (modeButton) {
    const mode = modeButton.dataset.mode;
    if (mode !== state.mode) {
      const names = { oneblock: "One Block", bedwars: "Bed Wars", survival: "Survival", creative: "Creative", parkour: "Parkour", skywars: "SkyWars", tower: "Evil Tower" };
      loadWorld(mode, `${names[mode]} world loaded.`);
    }
    else if (hud.panel.classList.contains("open")) closePanel();
  } else if (panelButton) openPanel(panelButton.dataset.panel);
  else if (eatButton) eatApple();
  else if (craftButton) craftItem(craftButton.dataset.craft);
  else if (inventoryItem && (inventory[inventoryItem.dataset.invItem] || 0) > 0) {
    state.selectedBlock = palette.findIndex((block) => block.id === inventoryItem.dataset.invItem);
    closePanel(); persist(); updateHud(); notify(`${palette[state.selectedBlock].name} selected.`);
  }
  else if (slot) { state.selectedBlock = Number(slot.dataset.slot); persist(); updateHud(); }
  else if (skinButton && !skinButton.disabled) {
    state.skin = skinButton.dataset.skin; persist(); openPanel("skins"); notify(`${skins.find((skin) => skin.id === state.skin).name} equipped!`);
  } else if (event.target.closest("[data-close]")) closePanel();
});
window.addEventListener("resize", () => { canvas.width = 0; });

let previousTime = 0;
function tick(time) {
  const dt = Math.min((time - previousTime) / 1000 || 0, 0.04);
  previousTime = time;
  worldTime += dt;
  const dayPhase = ((worldTime % 150) / 150) * Math.PI * 2 - Math.PI / 2;
  const daylight = (Math.sin(dayPhase) + 1) / 2;
  hud.day.textContent = daylight < 0.2 ? "🌙 Night" : daylight < 0.42 ? "🌅 Dawn" : daylight > 0.8 ? "☀️ Day" : daylight > 0.58 ? "🌇 Dusk" : "☀️ Day";
  movePlayer(dt);
  if (state.mode === "survival") {
    const moving = ["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].some((key) => keys.has(key));
    if (moving) {
      survivalClock += dt;
      const interval = state.hunger > 0 ? 28 : 7;
      if (survivalClock >= interval) {
        survivalClock = 0;
        if (state.hunger > 0) state.hunger--;
        else state.health = Math.max(0, state.health - 1);
        if (state.health === 0) respawnSurvivor("You ran out of strength and respawned.");
        else { updateHud(); persist(); }
      }
    } else survivalClock = 0;
  } else survivalClock = 0;
  if (state.mode === "parkour") {
    const checkpoint = player.z < -18 ? 2 : player.z < -9 ? 1 : 0;
    if (checkpoint > state.parkourCheckpoint) {
      state.parkourCheckpoint = checkpoint;
      notify(`Checkpoint ${checkpoint}! Keep going.`);
      persist();
    }
    if (player.z < -29 && player.y > 4 && !state.parkourFinished) {
      state.parkourFinished = true;
      state.parkourWins++;
      state.coins += 15;
      const rankUp = addXP(40);
      persist();
      notify(`Course complete! +40 XP · +15 coins${rankUp}`);
    }
  }
  if (state.mode === "tower") {
    const checkpoint = player.y >= 10 ? 2 : player.y >= 7 ? 1 : 0;
    if (checkpoint > state.towerCheckpoint) {
      state.towerCheckpoint = checkpoint;
      persist();
      notify(`Tower checkpoint ${checkpoint}!`);
    }
    if (player.y >= 15 && !state.towerFinished) {
      state.towerFinished = true;
      state.towerWins++;
      state.coins += 20;
      const rankUp = addXP(50);
      persist();
      notify(`Tower conquered! +50 XP · +20 coins${rankUp}`);
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
