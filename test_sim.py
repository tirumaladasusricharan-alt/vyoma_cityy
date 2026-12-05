import unittest
from sim_engine import Genes, Organism, PlanetSim


class TestPlanetEvolution(unittest.TestCase):
    def test_starvation_kills_cell_without_energy(self):
        sim = PlanetSim(seed=1, nutrient_regrowth=0.0)
        sim.glucose = [0.0 for _ in sim.glucose]
        sim.organisms = [Organism(x=5.0, y=5.0, atp=2.0, genes=Genes(chloroplast=0.0, flagella=2.0))]
        for _ in range(30):
            sim.step()
        self.assertEqual(len(sim.organisms), 0)

    def test_single_cells_reproduce_and_evolve_generations(self):
        sim = PlanetSim(seed=7, mutation_rate=0.35)
        sim.seed_microbes(40)
        for _ in range(250):
            sim.step()
        self.assertGreater(len(sim.organisms), 40)
        max_gen = max(o.gen for o in sim.organisms)
        self.assertGreaterEqual(max_gen, 3)

    def test_disaster_bottleneck_and_recovery(self):
        sim = PlanetSim(seed=12, mutation_rate=0.3)
        sim.seed_microbes(60)
        for _ in range(150):
            sim.step()
        pop_before = len(sim.organisms)
        self.assertGreater(pop_before, 40)

        killed = sim.mass_extinction(survival_fraction=0.15)
        self.assertGreater(killed, 0)
        pop_after = len(sim.organisms)
        self.assertLess(pop_after, pop_before)

        for _ in range(250):
            sim.step()
        self.assertGreater(len(sim.organisms), pop_after)

    def test_intelligent_land_species_founds_civilization_settlements(self):
        sim = PlanetSim(seed=9, mutation_rate=0.2)
        sim.organisms = [
            Organism(
                x=float(x),
                y=float(y),
                atp=95.0,
                genes=Genes(land_adapt=0.9, intelligence=0.85),
            )
            for x in range(3, 18, 3)
            for y in range(3, 15, 3)
        ]
        for _ in range(40):
            sim.step()
        self.assertGreater(len(sim.settlements), 0)

    def test_moon_maintains_stable_newtonian_orbit(self):
        sim = PlanetSim(seed=3)
        distances = [sim.step_moon() for _ in range(120)]
        self.assertTrue(all(14.0 < d < 22.0 for d in distances))

    def test_organism_elastic_collision_separates_and_rebounds(self):
        sim = PlanetSim(seed=4)
        a = Organism(x=10.0, y=10.0, vx=1.0, vy=0.0)
        b = Organism(x=10.5, y=10.0, vx=-1.0, vy=0.0)
        sim.organisms = [a, b]
        hits = sim.resolve_organism_collisions(radius=0.8)
        self.assertEqual(hits, 1)
        self.assertLess(a.vx, 0.0)
        self.assertGreater(b.vx, 0.0)

    def test_connectome_chemotaxis_steers_toward_nutrient_source(self):
        sim = PlanetSim(seed=8)
        org = Organism(x=5.0, y=5.0, vx=0.0, vy=0.0)
        initial_dist = 15.0
        for _ in range(25):
            dist = sim.step_connectome_chemotaxis(org, target_x=20.0, target_y=5.0)
        self.assertLess(dist, initial_dist)


if __name__ == "__main__":
    unittest.main()
