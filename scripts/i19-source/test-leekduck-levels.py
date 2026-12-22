"""Synthetic markup with current Rev3 facts, not a copied page or live test."""
from pathlib import Path
import importlib.util
import sys
import json
import html
import unittest

here = Path(__file__).parent
spec = importlib.util.spec_from_file_location("leekduck_levels", here/"leekduck-levels.py")
ld = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = ld
spec.loader.exec_module(ld)
baseline = (here.parent/"xp-maintenance/baseline-v2.json").read_bytes()
old = json.loads(baseline)
# Observed wording variants, including reordered tasks; no source media/rewards.
variants = {
    71:["Earn 15 platinum medals","Power up Legendary or Mythical Pokémon 20 times","Make 999 Nice Throws","Catch 100 Pokémon in a single day"],
    72:["Earn 20 platinum medals","Follow a Route 7 days in a row","Use 200 supereffective Charged Attacks","Earn 1,000,000 Stardust"],
    73:["Earn 25 platinum medals","Purify 100 Shadow Pokémon","Power up 3 Pokémon to their max CP","Win 30 raids"],
    74:["Earn 30 platinum medals","Level up a Max Move 20 times","Explore 200 km","Complete 250 Field Research tasks"],
    75:["Earn 34 platinum medals","Hatch 75 Eggs","Make 999 Great Throws","Send 500 Gifts to friends"],
    76:["Earn 38 platinum medals","Defeat 100 Team GO Rocket Grunts","Explore 300 km","Catch 200 Pokémon in a single day"],
    77:["Have 41 platinum medals","Power up 7 Pokémon to their max CP","Win 100 Max Battles","Make 10 trades with Pokémon caught at least 300 km apart"],
    78:["Have 44 platinum medals","Earn 400 hearts with your buddy","Explore 400 km","Complete 500 Field Research tasks"],
    79:["Have 47 platinum medals","Defeat a Team GO Rocket Leader 30 times","Hatch 100 Eggs","Obtain 50 Lucky Pokémon in trades"],
    80:["Earn 50 platinum medals","Win 80 battles in the GO Battle League","Make 999 Excellent Throws","Win 80 raids"],
}
def fixture():
    cards = []
    for i,total in enumerate(old["levels"],1):
        inc = total-old["levels"][i-2] if i>1 else 0
        task = ""
        if i >= 71:
            task = f'<div class="tasks-section"><p class="tasks-description">Complete these tasks to reach level {i}:</p><div class="tasks-list">'
            task += "".join(f'<div class="task-reward" data-level="{i}" data-task="{j}"><span class="task-text">{html.escape(label)}</span><span class="reward-text">800 XP</span></div>' for j,label in enumerate(variants[i],1))
            task += "</div></div>"
        cards.append(f'<div class="level-card" data-level="{i}"><div class="level-header"><h3 class="level-number">Level {i} <span>•</span><span class="xp-total" data-value="{total}"><span>{total:,}&nbsp;XP</span></span></h3><span class="xp-required" data-value="{inc}">{inc:,} XP required</span></div>{task}</div>')
    return ('<!doctype html><html><body><div class="levels-grid">'+"".join(cards)+"</div></body></html>").encode()

class Contract(unittest.TestCase):
    def setUp(self): self.raw=fixture()
    def compare(self,raw=None): return ld.compare(ld.parse(self.raw if raw is None else raw),baseline)
    def replace(self,a,b): return self.raw.replace(a.encode(),b.encode(),1)
    def test_exact(self): self.assertEqual(self.compare()["matches"],{"levels":80,"increments":80,"tasks":40})
    def test_unchanged(self): self.assertEqual(self.compare()["status"],"matches-baseline")
    def test_no_writer(self): self.assertFalse(self.compare()["productionWrite"])
    def test_no_admission(self): self.assertFalse(self.compare()["admittedEvidence"])
    def test_attribution(self): self.assertEqual((self.compare()["source"],self.compare()["attribution"]),(ld.URL,ld.ATTRIBUTION))
    def test_duplicate_level(self): self.assertRaises(ValueError,ld.parse,self.replace('data-level="2"','data-level="1"'))
    def test_no_grid(self): self.assertRaises(ValueError,ld.parse,self.replace('class="levels-grid"','class="other"'))
    def test_new_level(self):
        raw=self.raw.replace(b'</body>',b'<div class="level-card" data-level="81"></div></body>')
        self.assertRaises(ValueError,ld.parse,raw)
    def test_missing_level(self): self.assertRaises(ValueError,ld.parse,self.replace('class="level-card" data-level="2"','class="other" data-level="2"'))
    def test_reordered_heading(self): self.assertRaises(ValueError,ld.parse,self.replace('Level 2 ','Level 3 '))
    def test_bad_number(self): self.assertRaises(ValueError,ld.parse,self.replace('data-value="2500"','data-value="2e3"'))
    def test_display_mismatch(self): self.assertRaises(ValueError,ld.parse,self.replace('2,500&nbsp;XP','2,501&nbsp;XP'))
    def test_inconsistent_increment(self): self.assertRaises(ValueError,ld.parse,self.replace('data-value="2500">2,500 XP required','data-value="2501">2,501 XP required'))
    def test_task_wrong_level(self): self.assertRaises(ValueError,ld.parse,self.replace('data-level="71" data-task="1"','data-level="72" data-task="1"'))
    def test_task_wrong_slot(self): self.assertRaises(ValueError,ld.parse,self.replace('data-task="2"','data-task="1"'))
    def test_wrong_task_description(self): self.assertRaises(ValueError,ld.parse,self.replace('reach level 71:','reach level 72:'))
    def test_missing_task(self): self.assertRaises(ValueError,ld.parse,self.replace('class="task-reward"','class="other"'))
    def test_duplicate_task(self): self.assertRaises(ValueError,ld.parse,self.replace('Make 999 Nice Throws','Earn 15 platinum medals'))
    def test_unknown_task(self): self.assertEqual(self.compare(self.replace('Make 999 Nice Throws','Make 999 throws during event'))["status"],"hold")
    def test_quantity_change(self):
        result=self.compare(self.replace('Make 999 Nice Throws','Make 998 Nice Throws'))
        self.assertEqual(result["matches"]["tasks"],39)
        self.assertEqual(result["differences"][0]["observedFacts"],[("nice-throws",998)])
    def test_changed_distance(self):
        result=self.compare(self.replace('at least 300 km apart','at least 301 km apart'))
        self.assertEqual(result["differences"][0]["observedFacts"],[("distance-trades",10,301)])
    def test_duplicate_semantic_task(self): self.assertEqual(self.compare(self.replace('Make 999 Nice Throws','Have 15 platinum medals'))["status"],"hold")
    def test_coherent_threshold_change(self):
        raw=self.raw.replace(b'data-value="203353000"',b'data-value="203353001"').replace(b'203,353,000',b'203,353,001').replace(b'data-value="16000000"',b'data-value="16000001"').replace(b'16,000,000 XP required',b'16,000,001 XP required')
        result=self.compare(raw)
        self.assertEqual(result["matches"],{"levels":79,"increments":79,"tasks":40})
        self.assertEqual(result["status"],"hold")
    def test_bad_baseline(self): self.assertRaises(ValueError,ld.compare,ld.parse(self.raw),baseline+b" ")
    def test_large_response(self): self.assertRaises(ValueError,ld.parse,b"x"*(ld.MAX_BYTES+1))
    def test_script_not_executed(self):
        result=self.compare(self.raw.replace(b"</body>",b'<script>throw Error("x")</script></body>'))
        self.assertEqual(result["status"],"matches-baseline")
    def test_bad_utf8(self): self.assertRaises(UnicodeError,ld.parse,b"\xff")
    def test_ambiguous_attribute(self): self.assertRaises(ValueError,ld.parse,self.replace('data-level="1"','data-level="1" data-level="2"'))
    def test_invalid_task_scope(self): self.assertEqual(self.compare(self.replace('Make 999 Nice Throws','Make 999 Nice Throws in a single day'))["status"],"hold")
    def test_unscoped_task(self): self.assertRaises(ValueError,ld.parse,self.replace('Level 1 ','Level 1 <div class="task-reward"></div>'))
    
if __name__=="__main__":
    unittest.main(verbosity=2)
