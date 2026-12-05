import unittest
from vents_sim import VentChamberSim


class TestVentAbiogenesis(unittest.TestCase):
    def test_zero_flow_produces_no_protocells(self):
        sim = VentChamberSim(seed=1, flow_rate=0)
        for _ in range(100):
            sim.step()
        self.assertEqual(len(sim.bubbles), 0)
        self.assertEqual(sim.divisions, 0)

    def test_vent_chemistry_forms_and_divides_protocells(self):
        sim = VentChamberSim(seed=5, flow_rate=6, replicator_chance=0.35)
        for _ in range(300):
            sim.step()
        self.assertGreater(sim.popped, 0)
        self.assertGreater(sim.divisions, 0)
        living = [b for b in sim.bubbles if b.has_replicator]
        self.assertGreater(len(living), 0)


if __name__ == "__main__":
    unittest.main()
