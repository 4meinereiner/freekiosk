"""Verify H1 dashboard wiring without a running Home Assistant."""
import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

H1 = Path(__file__).resolve().parents[1] / "h1"
SPEC = importlib.util.spec_from_file_location("h1_generator", H1 / "generate.py")
GENERATOR = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(GENERATOR)


def dictionaries(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from dictionaries(child)
    elif isinstance(value, list):
        for child in value:
            yield from dictionaries(child)


class ParentsDashboardTest(unittest.TestCase):
    def setUp(self):
        self.devices = json.loads((H1 / "devices.example.json").read_text(encoding="utf-8"))
        self.files = GENERATOR.generate(self.devices)
        self.package = self.files["hoerwelt_h1_package.yaml"]
        self.dashboard = self.files["hoerwelt_h1_dashboard.yaml"]

    def test_device_isolation(self):
        sensors = self.package["mqtt"]["sensor"]
        ids = [sensor["default_entity_id"] for sensor in sensors]
        self.assertEqual(len(ids), len(set(ids)))
        for sensor in sensors:
            device = int(sensor["default_entity_id"].split("_")[1][-1]) - 1
            self.assertTrue(sensor["state_topic"].startswith(self.devices[device]["prefix"] + "/"))
        for key in ("prefix", "player"):
            bad = copy.deepcopy(self.devices)
            bad[1][key] = bad[0][key]
            with self.assertRaises(ValueError):
                GENERATOR.generate(bad)

    def test_invalid_routing_values(self):
        for invalid in ("freekiosk/+", "freekiosk/#", self.devices[0]["prefix"] + "/other"):
            bad = copy.deepcopy(self.devices)
            bad[1]["prefix"] = invalid
            with self.assertRaises(ValueError):
                GENERATOR.generate(bad)

    def test_all_nine_views_reference_real_actions_and_entities(self):
        self.assertEqual(len(self.dashboard["views"]), 9)
        entities = {item["default_entity_id"] for item in self.package["mqtt"]["sensor"]}
        entities.update(d["player"] for d in self.devices)
        for domain in ("input_boolean", "input_number", "input_text", "input_select"):
            entities.update(f"{domain}.{key}" for key in self.package[domain])
        entities.update("sensor." + key for key in self.package["utility_meter"])
        for item in dictionaries(self.dashboard):
            if item.get("action") == "perform-action":
                script = item["perform_action"].removeprefix("script.")
                self.assertIn(script, self.package["script"])
            if "entity" in item:
                self.assertIn(item["entity"], entities)
            if "entities" in item:
                self.assertLessEqual(len(set(x for x in item["entities"] if isinstance(x, str))), len(item["entities"]))
                for entity in item["entities"]:
                    if isinstance(entity, str):
                        self.assertIn(entity, entities)

    def test_short_lived_revisioned_policy_and_announcement_controls(self):
        for item in dictionaries(self.package):
            if item.get("action") == "mqtt.publish":
                self.assertIs(item["data"]["retain"], False)
        rule = self.package["script"]["h1_policy"]["sequence"]
        payload = next(step["data"]["payload"] for step in rule if step.get("action") == "mqtt.publish")
        for field in ("revision=", "request_id=", "issued_ms=", "day="):
            self.assertIn(field, payload)
        self.assertTrue(any("request_id" in step.get("wait_template", "") for step in rule))
        self.assertNotIn("/set/app/com.microsoft.teams/open", json.dumps(self.package))
        self.assertIn("hoerwelt.announce", json.dumps(self.package["script"]["h1_announce"]))
        self.assertEqual(len(self.package["automation"]), 14)

    def test_assist_excludes_admin_mutations(self):
        config = json.dumps(self.package["intent_script"])
        self.assertIn("media_player.media_pause", config)
        for cmd in ("mqtt.publish", "h1_policy", "h1_announce", "bonus_add", "pilot"):
            self.assertNotIn(cmd, config)

    def test_statistics_use_cumulative_counters(self):
        sensors = {sensor["default_entity_id"]: sensor for sensor in self.package["mqtt"]["sensor"]}
        for meter in self.package["utility_meter"].values():
            self.assertIn("value_json.total_", sensors[meter["source"]]["value_template"])
            self.assertIs(meter["periodically_resetting"], False)

    def test_output_is_portable_json(self):
        with tempfile.TemporaryDirectory() as output:
            for filename, data in self.files.items():
                target = Path(output) / filename
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(json.dumps(data), encoding="utf-8")
                self.assertEqual(data, json.loads(target.read_text(encoding="utf-8")))
