"""Headless hydrothermal vent abiogenesis model for protocell verification."""

from dataclasses import dataclass
import random


@dataclass
class Protocell:
    has_replicator: bool
    radius: float
    stability: int
    gen: int = 1


class VentChamberSim:
    """Simulates H2 + mineral mixing in porous chimney chambers forming lipid protocells."""

    def __init__(self, seed: int = 42, flow_rate: int = 4, replicator_chance: float = 0.25):
        self.rng = random.Random(seed)
        self.flow_rate = flow_rate
        self.replicator_chance = replicator_chance
        self.h2_pool = 0
        self.monomers = 0
        self.fatty_acids = 0
        self.bubbles: list[Protocell] = []
        self.popped = 0
        self.divisions = 0

    def step(self) -> None:
        self.h2_pool += self.flow_rate

        # H2 + minerals react inside porous chambers to form monomers and fatty acids
        if self.h2_pool >= 2:
            reactions = self.h2_pool // 2
            self.h2_pool -= reactions * 2
            for _ in range(reactions):
                if self.rng.random() < 0.5:
                    self.fatty_acids += 1
                else:
                    self.monomers += 1

        # Fatty acids self-assemble into hollow lipid bubbles
        while self.fatty_acids >= 6:
            self.fatty_acids -= 6
            trapped = min(3, self.monomers)
            self.monomers -= trapped
            has_rep = trapped >= 2 and self.rng.random() < self.replicator_chance
            self.bubbles.append(
                Protocell(
                    has_replicator=has_rep,
                    radius=7.0 + trapped * 0.8,
                    stability=400 if has_rep else 25,
                )
            )

        # Update bubbles: empty ones pop, replicating protocells grow and divide
        next_bubbles: list[Protocell] = []
        for b in self.bubbles:
            b.stability -= 1
            if b.has_replicator and self.fatty_acids > 0 and self.rng.random() < 0.35:
                self.fatty_acids -= 1
                b.radius += 1.5
                b.stability = min(500, b.stability + 20)
                if b.radius >= 14.0 and len(self.bubbles) + len(next_bubbles) < 120:
                    b.radius = 8.0
                    self.divisions += 1
                    next_bubbles.append(
                        Protocell(has_replicator=True, radius=8.0, stability=350, gen=b.gen + 1)
                    )
            if b.stability > 0:
                next_bubbles.append(b)
            elif not b.has_replicator:
                self.popped += 1
        self.bubbles = next_bubbles
