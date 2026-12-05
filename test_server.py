import unittest
from vyoma_server import DIALOGUE_LOG, generate_dialogue


class TestVyomaRestDialogue(unittest.TestCase):
    def test_people_converse_generates_and_logs_dialogue(self):
        DIALOGUE_LOG.clear()
        entry = generate_dialogue("Aria", "Kiran", "architecture", 22.0, 3)
        self.assertEqual(entry["speaker"], "Aria")
        self.assertEqual(entry["listener"], "Kiran")
        self.assertGreaterEqual(len(entry["lines"]), 1)
        self.assertGreater(len(entry["lines"][0]), 10)
        self.assertEqual(len(DIALOGUE_LOG), 1)


if __name__ == "__main__":
    unittest.main()
