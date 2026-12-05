"""Headless single-cell-to-planet evolution engine for verification and benchmarking."""

from dataclasses import dataclass, field
import math
import random


@dataclass
class Genes:
    flagella: float = 1.2
    chloroplast: float = 0.2
    mitochondria: float = 0.6
    toxin: float = 0.1
    adhesion: float = 0.1
    land_adapt: float = 0.05
    intelligence: float = 0.05


@dataclass
class Settlement:
    x: float
    y: float
    tech: float = 1.0


@dataclass
class Organism:
    x: float
    y: float
    vx: float = 0.0
    vy: float = 0.0
    atp: float = 65.0
    age: int = 0
    gen: int = 1
    genes: Genes = field(default_factory=Genes)


@dataclass
class Moon:
    x: float
    y: float
    vx: float
    vy: float
    radius: float = 15.0


class PlanetSim:
    """Simulates tide pools, continents, ATP metabolism, mutations, and disasters."""

    def __init__(
        self,
        cols: int = 40,
        rows: int = 30,
        seed: int = 42,
        mutation_rate: float = 0.2,
        nutrient_regrowth: float = 0.008,
    ):
        self.cols = cols
        self.rows = rows
        self.rng = random.Random(seed)
        self.mutation_rate = mutation_rate
        self.nutrient_regrowth = nutrient_regrowth
        self.tick = 0
        self.ice_age = False
        self.oxygen = 2.0

        # 0 = ocean, 1 = tide pool, 2 = land
        self.terrain = [1 if (x + y) % 3 != 0 else 2 for y in range(rows) for x in range(cols)]
        self.glucose = [0.6 for _ in range(cols * rows)]
        self.organisms: list[Organism] = []
        self.settlements: list[Settlement] = []
        self.planet_cx = cols / 2.0
        self.planet_cy = rows / 2.0
        self.gm = 200.0
        orbit_r = 18.0
        self.moon = Moon(x=self.planet_cx + orbit_r, y=self.planet_cy, vx=0.0, vy=math.sqrt(self.gm / orbit_r))

    def seed_microbes(self, count: int = 40) -> None:
        for _ in range(count):
            x = self.rng.uniform(0, self.cols - 1)
            y = self.rng.uniform(0, self.rows - 1)
            self.organisms.append(Organism(x=x, y=y))

    def _mutate(self, val: float, low: float, high: float, step: float) -> float:
        if self.rng.random() > self.mutation_rate:
            return val
        return min(high, max(low, val + self.rng.uniform(-step, step)))

    def _divide(self, parent: Organism) -> None:
        g = parent.genes
        child_genes = Genes(
            flagella=self._mutate(g.flagella, 0.3, 3.5, 0.35),
            chloroplast=self._mutate(g.chloroplast, 0.0, 1.2, 0.25),
            mitochondria=self._mutate(g.mitochondria, 0.2, 1.4, 0.2),
            toxin=self._mutate(g.toxin, 0.0, 1.0, 0.18),
            adhesion=self._mutate(g.adhesion, 0.0, 1.0, 0.2),
            land_adapt=self._mutate(g.land_adapt, 0.0, 1.0, 0.2),
            intelligence=self._mutate(g.intelligence, 0.0, 1.0, 0.15 if g.land_adapt >= 0.55 else 0.04),
        )
        self.organisms.append(
            Organism(
                x=parent.x,
                y=parent.y,
                atp=parent.atp * 0.48,
                gen=parent.gen + 1,
                genes=child_genes,
            )
        )
        parent.atp *= 0.48

    def step_moon(self) -> float:
        dx = self.planet_cx - self.moon.x
        dy = self.planet_cy - self.moon.y
        dist = math.hypot(dx, dy) or 1e-6
        accel = self.gm / (dist * dist)
        self.moon.vx += (dx / dist) * accel
        self.moon.vy += (dy / dist) * accel
        self.moon.x += self.moon.vx
        self.moon.y += self.moon.vy
        return dist

    def resolve_organism_collisions(self, radius: float = 0.8) -> int:
        collisions = 0
        for i in range(len(self.organisms)):
            a = self.organisms[i]
            for j in range(i + 1, len(self.organisms)):
                b = self.organisms[j]
                dx = b.x - a.x
                dy = b.y - a.y
                dist = math.hypot(dx, dy) or 1e-4
                min_dist = radius * 2.0
                if dist < min_dist:
                    collisions += 1
                    nx, ny = dx / dist, dy / dist
                    overlap = (min_dist - dist) * 0.5
                    a.x -= nx * overlap
                    a.y -= ny * overlap
                    b.x += nx * overlap
                    b.y += ny * overlap
                    rvx = b.vx - a.vx
                    rvy = b.vy - a.vy
                    vel_norm = rvx * nx + rvy * ny
                    if vel_norm < 0:
                        impulse = -0.8 * vel_norm
                        a.vx -= impulse * nx
                        a.vy -= impulse * ny
                        b.vx += impulse * nx
                        b.vy += impulse * ny
        return collisions

    def step_connectome_chemotaxis(self, org: Organism, target_x: float, target_y: float, w_attract: float = 0.9) -> float:
        """Sensorimotor circuit (ASEL/ORN -> AIY -> Motor) steering toward nutrient peak."""
        grad_x = target_x - org.x
        grad_y = target_y - org.y
        dist = math.hypot(grad_x, grad_y) or 1e-6
        org.vx = org.vx * 0.6 + (grad_x / dist) * w_attract * 0.5
        org.vy = org.vy * 0.6 + (grad_y / dist) * w_attract * 0.5
        org.x += org.vx
        org.y += org.vy
        return math.hypot(target_x - org.x, target_y - org.y)

    def step(self) -> None:
        self.tick += 1
        self.step_moon()
        regrow = self.nutrient_regrowth * (0.25 if self.ice_age else 1.0)
        if regrow > 0.0:
            for i in range(len(self.glucose)):
                self.glucose[i] = min(1.0, self.glucose[i] + regrow)

        next_orgs: list[Organism] = []
        photo_count = 0

        for o in self.organisms:
            o.age += 1
            g = o.genes
            if g.chloroplast >= 0.45:
                photo_count += 1

            # Move within bounds
            o.x = min(self.cols - 1.0, max(0.0, o.x + self.rng.uniform(-g.flagella, g.flagella) * 0.5))
            o.y = min(self.rows - 1.0, max(0.0, o.y + self.rng.uniform(-g.flagella, g.flagella) * 0.5))

            idx = int(o.y) * self.cols + int(o.x)
            tile = self.terrain[idx]

            # Photosynthesis
            if g.chloroplast > 0.2 and tile >= 1:
                sun = 0.15 if self.ice_age else 0.4
                o.atp += g.chloroplast * sun

            # Glucose absorption
            if g.toxin < 0.55 and self.glucose[idx] > 0.05:
                take = min(self.glucose[idx], 0.2)
                self.glucose[idx] -= take
                o.atp += take * (25.0 + g.mitochondria * 20.0)

            # ATP maintenance cost (intelligent species buffer against Ice Age)
            cold_cost = (0.015 if g.intelligence >= 0.6 else 0.06) if self.ice_age else 0.0
            cost = 0.1 + (g.flagella ** 2) * 0.03 + cold_cost
            o.atp -= cost

            # Stage 4 -> Stage 5: intelligent land organisms found settlements
            if g.intelligence >= 0.6 and g.land_adapt >= 0.55 and tile == 2 and o.atp > 85.0 and len(self.settlements) < 12:
                if not any(math.hypot(s.x - o.x, s.y - o.y) < 5.0 for s in self.settlements):
                    self.settlements.append(Settlement(x=o.x, y=o.y, tech=1.0))

            if o.atp > 110.0 and len(self.organisms) + len(next_orgs) < 350:
                self._divide(o)

            if o.atp > 0.0 and o.age < 1500:
                next_orgs.append(o)

        self.organisms = next_orgs
        if photo_count > 10:
            self.oxygen = min(28.0, self.oxygen + 0.05)

    def meteor_strike(self, cx: float, cy: float, radius: float) -> int:
        before = len(self.organisms)
        self.organisms = [
            o for o in self.organisms if math.hypot(o.x - cx, o.y - cy) >= radius
        ]
        return before - len(self.organisms)

    def mass_extinction(self, survival_fraction: float = 0.15) -> int:
        before = len(self.organisms)
        keep = max(1, int(before * survival_fraction))
        self.rng.shuffle(self.organisms)
        self.organisms = self.organisms[:keep]
        return before - len(self.organisms)
