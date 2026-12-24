"""Read-only, D9.1 review adapter. Never emits admitted evidence or writes a DB."""
from collections import Counter
from dataclasses import dataclass, field
from hashlib import sha1, sha256
from html.parser import HTMLParser
import argparse
import json
from pathlib import Path
import re
import sys
import urllib.request

URL = "https://leekduck.com/references/trainer-levels/"
ATTRIBUTION = "Data provided by Leek Duck"
BASE_BLOB = "90da60bac30a2485ddefdf4a8e5d3c42cb576c40"
MAX_BYTES = 4_000_000
VOID = set("area base br col embed hr img input link meta param source track wbr".split())


def require(ok, why):
    if not ok:
        raise ValueError(why)


@dataclass
class Element:
    tag: str
    attrs: dict = field(default_factory=dict)
    children: list = field(default_factory=list)
    def has(self, name):
        return name in self.attrs.get("class", "").split()
    def find(self, name):
        result = []
        for child in self.children:
            if isinstance(child, Element):
                if child.has(name):
                    result.append(child)
                result.extend(child.find(name))
        return result
    def text(self):
        return "".join(x.text() if isinstance(x, Element) else x for x in self.children)


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Element("root")
        self.stack = [self.root]
    def handle_starttag(self, tag, attrs):
        require(len(self.stack) < 120, "Excessive nesting")
        # Ignore external resource references and script content. Nothing executes.
        d = {k: v or "" for k, v in attrs}
        if len(d) != len(attrs):
            require(not ("class" in d or "data-value" in d or "data-level" in d or "data-task" in d), "Ambiguous attributes")
        el = Element(tag, d)
        self.stack[-1].children.append(el)
        if tag not in VOID:
            self.stack.append(el)
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)
    def handle_endtag(self, tag):
        if tag in VOID:
            return
        for i in range(len(self.stack)-1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                return
    def handle_data(self, data):
        if self.stack[-1].tag not in {"script", "style"}:
            self.stack[-1].children.append(data)


def one(el, name):
    hits = el.find(name)
    require(len(hits) == 1, "Missing or duplicate " + name)
    return hits[0]


def number(value):
    require(isinstance(value, str) and re.fullmatch(r"0|[1-9][0-9]{0,10}", value), "Invalid integer")
    n = int(value)
    require(n <= 10_000_000_000, "Integer outside supported range")
    return n


def shown_number(value, suffix):
    value = " ".join(value.split())
    m = re.fullmatch(r"([0-9]+|[1-9][0-9]{0,2}(?:,[0-9]{3})+) " + suffix, value)
    require(m is not None, "Invalid displayed XP")
    return number(m[1].replace(",", ""))


def parse(raw):
    require(isinstance(raw, bytes) and 0 < len(raw) <= MAX_BYTES, "Invalid source size")
    tree = Tree()
    tree.feed(raw.decode("utf-8", errors="strict"))
    tree.close()
    grid = one(tree.root, "levels-grid")
    cards = grid.find("level-card")
    require(len(cards) == 80, "Level coverage changed; manual review required")
    require(len(tree.root.find("level-card")) == 80, "Unexpected level card outside grid")
    rows = []
    for expected, card in enumerate(cards, 1):
        level = number(card.attrs.get("data-level"))
        require(level == expected, "Missing, duplicate or reordered level")
        header = one(card, "level-header")
        heading = one(header, "level-number")
        total_el = one(heading, "xp-total")
        total = number(total_el.attrs.get("data-value"))
        require(" ".join(heading.text().split()).startswith(f"Level {level} ") or " ".join(heading.text().split()).startswith(f"Level {level}•"), "Heading level disagrees")
        require(shown_number(total_el.text(), "XP") == total, "Cumulative display mismatch")
        inc_el = one(header, "xp-required")
        inc = number(inc_el.attrs.get("data-value"))
        require(shown_number(inc_el.text(), "XP required") == inc, "Increment display mismatch")
        previous = rows[-1]["total"] if rows else 0
        require((level == 1 and total == inc == 0) or (level > 1 and inc > 0 and total - previous == inc), "Inconsistent incremental XP")
        sections = card.find("tasks-section")
        require(len(sections) == (1 if level >= 71 else 0), "Unexpected research coverage")
        tasks = []
        if sections:
            section = sections[0]
            require(" ".join(one(section, "tasks-description").text().split()) == f"Complete these tasks to reach level {level}:", "Task section level disagrees")
            items = one(section, "tasks-list").find("task-reward")
            require(len(items) == 4 and len(card.find("task-reward")) == 4, "Research count changed")
            for slot, item in enumerate(items, 1):
                require(number(item.attrs.get("data-level")) == level and number(item.attrs.get("data-task")) == slot, "Task identifier mismatch")
                label = " ".join(one(item, "task-text").text().split())
                require(0 < len(label) <= 300 and not any(ord(c) < 32 for c in label), "Invalid task text")
                tasks.append(label)
            require(len(set(tasks)) == 4, "Duplicate research task")
        else:
            require(not card.find("task-reward"), "Unscoped research task")
        rows.append({"level": level, "total": total, "increment": inc, "tasks": tasks})
    return rows


# Exact, deliberately narrow condition-aware grammar. Unknown language is a HOLD,
# never a guessed synonym. Task order is not a semantic change.
PATTERNS = [
    ("platinum", r"(?:earn |have )?(\d+) platinum medals"),
    ("legendary-mythical-powerups", r"(?:power up legendary or mythical pokémon (\d+) times|(\d+) power-ups of legendary or mythical pokémon)"),
    ("nice-throws", r"(?:make )?(\d+) nice throws"),
    ("catches-one-day", r"(?:catch (\d+) pokémon in a single day|(\d+) catches in one day)"),
    ("route-consecutive-days", r"(?:follow a route (\d+) days in a row|complete a route on (\d+) consecutive days)"),
    ("super-effective-charged", r"(?:use )?(\d+) super-?effective charged attacks"),
    ("stardust", r"earn (\d+) stardust"),
    ("purify-shadow", r"purify (\d+) shadow pokémon"),
    ("max-cp", r"(?:power up (\d+) pokémon to their max cp|max out the cp of (\d+) pokémon)"),
    ("raid-wins", r"(?:win (\d+) raids|(\d+) raid victories)"),
    ("max-move-upgrades", r"(?:level up a max move|upgrade max moves) (\d+) times"),
    ("explore-km", r"explore (\d+) km"),
    ("field-research", r"(?:complete (\d+) field research tasks|(\d+) field research completions)"),
    ("hatch-eggs", r"hatch (\d+) eggs"),
    ("great-throws", r"(?:make )?(\d+) great throws"),
    ("send-gifts", r"send (\d+) gifts(?: to friends)?"),
    ("rocket-grunts", r"defeat (\d+) (?:team go )?rocket grunts"),
    ("max-battle-wins", r"(?:win (\d+) max battles|(\d+) max battle victories)"),
    ("distance-trades", r"(?:make (\d+) trades with pokémon caught at least (\d+) km apart|(\d+) trades involving catches at least (\d+) km apart)"),
    ("buddy-hearts", r"(?:earn (\d+) hearts with your buddy|(\d+) buddy hearts)"),
    ("rocket-leaders", r"(?:defeat a team go rocket leader (\d+) times|(\d+) rocket leader victories)"),
    ("lucky-trades", r"obtain (\d+) lucky pokémon (?:in|through) trades"),
    ("gbl-wins", r"(?:win (\d+) battles in the go battle league|(\d+) go battle league wins)"),
    ("excellent-throws", r"(?:make )?(\d+) excellent throws"),
]


def task_fact(label):
    normalized = " ".join(label.casefold().split())
    normalized = re.sub(r"(?<=\d),(?=\d{3}(?:\b|,))", "", normalized)
    for name, pattern in PATTERNS:
        m = re.fullmatch(pattern, normalized)
        if m:
            quantities = tuple(number(n) for n in m.groups() if n is not None)
            require(all(n > 0 for n in quantities), "Non-positive research quantity")
            return name, *quantities
    raise ValueError("Unrecognized task wording; manual review required")


def compare(rows, raw_baseline):
    require(sha1(b"blob "+str(len(raw_baseline)).encode()+b"\x00"+raw_baseline).hexdigest() == BASE_BLOB, "XP Rev3 baseline digest mismatch")
    old = json.loads(raw_baseline)
    matches = {"levels": 0, "increments": 0, "tasks": 0}
    differences = []
    for row in rows:
        lvl = row["level"]
        total = old["levels"][lvl-1]
        inc = total - old["levels"][lvl-2] if lvl > 1 else 0
        for field, a, b in (("levels", total, row["total"]), ("increments", inc, row["increment"])):
            if a == b:
                matches[field] += 1
            else:
                differences.append({"level": lvl, "field": field, "old": a, "observed": b})
        if lvl >= 71:
            try:
                earlier = Counter(map(task_fact, old["tasks"][str(lvl)]))
                current = Counter(map(task_fact, row["tasks"]))
                require(len(current) == 4, "Duplicate semantic research task")
                matches["tasks"] += sum((earlier & current).values())
                if earlier != current:
                    differences.append({"level": lvl, "field": "tasks", "oldFacts": list((earlier-current).elements()), "observedFacts": list((current-earlier).elements())})
            except ValueError as exc:
                differences.append({"level": lvl, "field": "tasks", "reason": str(exc)})
    return {"mode": "review-only", "productionWrite": False, "admittedEvidence": False,
            "source": URL, "attribution": ATTRIBUTION, "baselineBlob": BASE_BLOB,
            "matches": matches, "differences": differences,
            "status": "hold" if differences else "matches-baseline"}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch():
    request = urllib.request.Request(URL, headers={"User-Agent": "IV-Calculator source validation (read-only)", "Accept": "text/html", "Accept-Language": "en"})
    with urllib.request.build_opener(NoRedirect()).open(request, timeout=20) as response:
        require(response.status == 200 and response.geturl() == URL and response.headers.get_content_type() == "text/html", "Unexpected response")
        raw = response.read(MAX_BYTES+1)
    require(0 < len(raw) <= MAX_BYTES, "Invalid source size")
    return raw


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--baseline", type=Path, default=Path(__file__).parent.parent/"xp-maintenance/baseline-v2.json")
    mode = cli.add_mutually_exclusive_group(required=True)
    mode.add_argument("--html", type=Path)
    mode.add_argument("--live", action="store_true")
    args = cli.parse_args()
    try:
        if args.live:
            raw = fetch()
        else:
            with args.html.open("rb") as f:
                raw = f.read(MAX_BYTES+1)
        result = compare(parse(raw), args.baseline.read_bytes())
        result["artifactSha256"] = sha256(raw).hexdigest()
        result["transport"] = "https" if args.live else "local-fixture"
        print(json.dumps(result, ensure_ascii=False))
        return 0 if result["status"] == "matches-baseline" else 2
    except (OSError, ValueError, UnicodeError, RecursionError) as exc:
        # Keep remote content/errors out of executable CI annotations.
        print(json.dumps({"status":"hold","mode":"review-only","productionWrite":False,
                          "reason":str(exc)[:200] if isinstance(exc, ValueError) else type(exc).__name__}))
        return 2

if __name__ == "__main__":
    sys.exit(main())
