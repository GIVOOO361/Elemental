import { system, world } from "@minecraft/server";

const modes = ["§c🔥 FIRE", "§e⚡ LIGHTNING", "§b🌊 WATER", "§6🪨 EARTH"];
const playerMode = new Map();
const cooldown = new Map();

function ring(p, particle, r = 1.5) {
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    p.dimension.spawnParticle(particle, {
      x: p.location.x + Math.cos(a) * r,
      y: p.location.y + 0.2 + (i % 6) * 0.25,
      z: p.location.z + Math.sin(a) * r
    });
  }
}

function nearby(p, dist) {
  return p.dimension.getEntities({ location: p.location, maxDistance: dist })
    .filter(e => e.id !== p.id && e.typeId !== "minecraft:item");
}

function hurt(p, e, dmg, kb, up) {
  try { e.applyDamage(dmg, { damagingEntity: p, cause: "magic" }); } catch {}
  const dx = e.location.x - p.location.x;
  const dz = e.location.z - p.location.z;
  const len = Math.hypot(dx, dz) || 1;
  try { e.applyKnockback({ x: dx / len * kb, z: dz / len * kb }, up); } catch {}
}

function power(p) {
  const mode = playerMode.get(p.id) ?? 0;
  const dir = p.getViewDirection();
  const front = {
    x: p.location.x + dir.x * 5,
    y: p.location.y + 1,
    z: p.location.z + dir.z * 5
  };
  p.onScreenDisplay.setActionBar(modes[mode] + " §fPOWER!");
  try { p.runCommand("camerashake add @s 0.25 0.35 rotational"); } catch {}

  if (mode === 0) {
    ring(p, "minecraft:basic_flame_particle");
    p.dimension.playSound("mob.blaze.shoot", p.location);
    const ball = p.dimension.spawnEntity("minecraft:small_fireball", {
      x: p.location.x + dir.x, y: p.location.y + 1.5, z: p.location.z + dir.z
    });
    ball.applyImpulse({ x: dir.x * 1.4, y: dir.y * 1.4, z: dir.z * 1.4 });
    nearby(p, 4).forEach(e => { e.setOnFire(5); hurt(p, e, 6, 0.8, 0.4); });
  }
  if (mode === 1) {
    ring(p, "minecraft:endrod", 1.2);
    p.dimension.playSound("ambient.weather.thunder", p.location);
    p.dimension.spawnEntity("minecraft:lightning_bolt", front);
    p.applyImpulse({ x: dir.x * 1.1, y: 0.45, z: dir.z * 1.1 });
    nearby(p, 6).forEach(e => hurt(p, e, 8, 1, 0.5));
  }
  if (mode === 2) {
    ring(p, "minecraft:water_splash_particle", 2);
    p.dimension.playSound("splash", p.location);
    const hp = p.getComponent("minecraft:health");
    hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + 6));
    nearby(p, 6).forEach(e => hurt(p, e, 4, 1.6, 0.6));
  }
  if (mode === 3) {
    ring(p, "minecraft:explosion_particle", 2.2);
    p.dimension.playSound("random.explode", p.location);
    nearby(p, 6).forEach(e => hurt(p, e, 7, 0.4, 1.1));
  }
}

system.beforeEvents.startup.subscribe(({ itemComponentRegistry }) => {
  itemComponentRegistry.registerCustomComponent("givooo:elemental", {
    onCompleteUse({ source: p }) {
      const now = system.currentTick;
      if ((cooldown.get(p.id) ?? 0) > now) return;
      cooldown.set(p.id, now + 25);

      if (p.isSneaking) {
        const next = ((playerMode.get(p.id) ?? 0) + 1) % 4;
        playerMode.set(p.id, next);
        p.onScreenDisplay.setActionBar("Element: " + modes[next]);
        p.dimension.playSound("random.levelup", p.location);
        ring(p, "minecraft:endrod", 1);
        return;
      }
      power(p);
    }
  });
});

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (initialSpawn) player.sendMessage("§d✨ Elemental Core: §fhold-use = power, crouch + hold-use = switch element");
});
