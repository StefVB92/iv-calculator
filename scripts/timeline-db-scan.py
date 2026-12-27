#!/usr/bin/env python3
"""Read published database revisions; no application or database writes."""
import hashlib
import json
import re
import subprocess
from pathlib import Path
import argparse

REPO = "https://github.com/StefVB92/iv-calculator"
# Each baseline is already documented in the existing timeline.
SPECS = {
    "iv": ("pokemon-data", "702e5af4e5e60c9855b7ad494defdd3b1dcc853d", 3, "pokemon-database-v1.json", 1, "IV database"),
    "xp": ("xp-data", "a02b234f5c1ecf5ef844d6aeeb154bc0fa77a3ce", 3, "xp-database-v2.json", 2, "XP database"),
    "rocket": ("rocket-data", "e4d1000d05c1dfcb676a26f8a4968a8bd256bb48", 1, "manifest.json", 2, "Rocket database"),
}

def require(condition, message):
    if not condition:
        raise ValueError(message)

def git(*args):
    return subprocess.check_output(["git", *args], stderr=subprocess.DEVNULL)

def read(commit, path):
    return git("show", f"{commit}:{path}")

def load(kind, commit, reader=read):
    _, _, _, path, schema, _ = SPECS[kind]
    raw_doc = reader(commit, path)
    doc = json.loads(raw_doc)
    publication = "legacy"
    version = doc.get("version")
    require(doc.get("schema") == schema and type(version) is int and version > 0, f"{kind}: unsupported publication schema or revision")
    if kind == "rocket":
        digest = doc.get("sha256")
        require(isinstance(digest, str) and re.fullmatch(r"[a-f0-9]{64}", digest), "Rocket: invalid digest")
        expected = f"revisions/{version}-{digest}.json"
        require(doc.get("file") == expected, "Rocket: invalid path")
        raw = reader(commit, expected)
        require(len(raw) == doc.get("size") and hashlib.sha256(raw).hexdigest() == digest, "Rocket: invalid payload")
        data = json.loads(raw)
        require(data.get("schema") == schema and data.get("version") == version and data.get("fictional") is False, "Rocket: invalid version or test data")
        require(isinstance(data.get("data", {}).get("members"), list), "Rocket: missing lineups")
        content = {"members":data["data"]["members"], "catalog":data["catalog"]}
        publication = doc.get("kind", "legacy")
    elif kind == "iv":
        require(doc.get("simulated") is False, "IV: test data")
        data = doc["data"]
        require(isinstance(data["groups"], list) and isinstance(data["rank1"], dict), "IV: invalid data")
        content = {"groups":data["groups"], "cpms":data["cpms"], "rank1":data["rank1"], "megaForms":doc.get("megaForms", [])}
        # Match I19/I21 semantic revisions: source pins alone are provenance,
        # not a database change. Legacy snapshots retain their exact old shape.
        if "evolutionIntelligence" in data:
            ext = data["evolutionIntelligence"]
            required = {"schema", "source", "identities", "variants", "reviewedReleases", "ranking", "edges"}
            require(isinstance(ext, dict) and set(ext) == required and ext["schema"] == 1, "IV: invalid Evolution Intelligence schema")
            require(isinstance(ext["source"], dict) and all(isinstance(ext[k], list) for k in ("identities","variants","reviewedReleases","edges"))
                    and isinstance(ext["ranking"], dict) and set(ext["ranking"]) == {"500","1500","2500","10000"}
                    and all(isinstance(rows, list) and rows for rows in ext["ranking"].values()), "IV: invalid Evolution Intelligence content")
            content["evolutionIntelligence"] = {k:v for k,v in ext.items() if k != "source"}
    else:
        require(not doc.get("simulated") and not doc.get("fictional"), "XP: test data")
        require(isinstance(doc["actions"], dict) and isinstance(doc["levels"], list) and isinstance(doc["tasks"], dict), "XP: invalid data")
        content = {key:doc[key] for key in ("actions","levels","tasks")}
    if kind != "rocket":
        # A legacy data commit predates the new manifest. Once present, only the
        # public pointer is needed: never decrypt or copy private report fields.
        try: public = json.loads(reader(commit, "manifest.json"))
        except (subprocess.CalledProcessError, KeyError, FileNotFoundError): public = None
        if public is not None:
            digest = hashlib.sha256(raw_doc).hexdigest()
            require(public.get("database") == kind and public.get("version") == version and public.get("schema") == (2 if kind == "iv" else 1), f"{kind}: invalid public maintenance summary")
            require(public.get("sha256") == digest and public.get("file") == f"revisions/{version}-{digest}.json" and reader(commit, public["file"]) == raw_doc, f"{kind}: inconsistent public maintenance pointer")
            publication = public.get("kind")
            require(publication in ("migration", "content", "recovery"), f"{kind}: invalid publication kind")
    return version, content, publication

def keyed(items, key):
    result = {x[key]:x for x in items}
    require(len(result)==len(items), "Duplicate data identifiers")
    return result

def changes(old, new):
    return len(new.keys()-old.keys()),len(old.keys()-new.keys()),sum(old[k]!=new[k] for k in old.keys()&new.keys())

def summarize(kind, old, new):
    if kind=="iv":
        a,b,c=changes(keyed([f for g in old["groups"] for f in g["forms"]],"id"),keyed([f for g in new["groups"] for f in g["forms"]],"id"))
        parts=[f"Pokémon forms: {a} added, {b} removed, {c} changed."]
        for key,label in (("cpms","CP multipliers"),("rank1","Rank 1 data"),("megaForms","Mega form data")):
            if old[key]!=new[key]: parts.append(label+" updated.")
        if old["groups"]!=new["groups"] and not (a or b or c): parts.append("Pokémon group data updated.")
        before, after = old.get("evolutionIntelligence"), new.get("evolutionIntelligence")
        if before is None and after is not None:
            parts.append("Evolution Intelligence data added.")
        elif before is not None and after is None:
            parts.append("Evolution Intelligence data removed.")
        elif before is not None and after is not None:
            if before["ranking"] != after["ranking"]: parts.append("PvP rankings updated.")
            if any(before[k] != after[k] for k in ("identities","variants","reviewedReleases","edges")):
                parts.append("Evolution and form data updated.")
    elif kind=="xp":
        a,b,c=changes(old["actions"],new["actions"])
        parts=[f"XP actions: {a} added, {b} removed, {c} changed."]
        if old["levels"]!=new["levels"]: parts.append("Level XP requirements updated.")
        if old["tasks"]!=new["tasks"]: parts.append("Research requirements updated.")
    else:
        a,b,c=changes(keyed(old["members"],"id"),keyed(new["members"],"id"))
        parts=[f"Rocket opponents: {a} added, {b} removed, {c} changed (lineups or encounter information)."]
        if old["catalog"]!=new["catalog"]: parts.append("Supporting Pokémon catalog updated.")
    return " ".join(parts)

def event(kind, commit, date, old, new, revision, publication="legacy"):
    summary = summarize(kind,old,new)
    if publication=="recovery": summary="Recovered a verified earlier database as a new revision. "+summary
    return {"id":f"db-{kind}-rev-{revision}","category":"database","title":f"{SPECS[kind][5]} — revision {revision}","version":None,"date":date,"dateType":"git-commit","source":f"{REPO}/commit/{commit}","commit":commit,"description":summary,"database":kind,"revision":revision}

def scan(kind):
    branch, base, expected, path, _, _ = SPECS[kind]
    head = git("rev-parse",f"refs/remotes/origin/{branch}").decode().strip()
    require(subprocess.run(["git","merge-base","--is-ancestor",base,head]).returncode==0,f"{kind}: baseline not ancestor")
    last, previous, _ = load(kind,base)
    require(last==expected,f"{kind}: baseline mismatch")
    # Avoid re-reading hundreds of control-state commits. Normal data publication
    # changes the legacy payload (IV/XP) or adds an immutable Rocket revision.
    watched="revisions/" if kind=="rocket" else path
    commits=git("rev-list","--first-parent","--reverse",f"{base}..{head}","--",watched).decode().splitlines()
    result=[]
    for commit in commits:
        # Metadata-only commits and unrelated changes cannot create duplicate events.
        revision, current, publication=load(kind,commit)
        require(revision>=last,f"{kind}: revision rollback")
        if revision==last:
            require(current==previous,f"{kind}: changed content without new revision")
            continue
        require(revision==last+1,f"{kind}: missing intermediate revision")
        if current!=previous:
            require(publication!="migration",f"{kind}: migration changed content")
            date=git("show","-s","--format=%cI",commit).decode().strip()
            result.append(event(kind,commit,date,previous,current,revision,publication))
        last,previous=revision,current
    current_version,current_content,_=load(kind,head)
    require(current_version==last and current_content==previous,f"{kind}: current head differs from scanned data history")
    return result

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--out",type=Path,required=True)
    parser.add_argument("--allow-partial",action="store_true")
    args=parser.parse_args()
    events=[]
    errors={}
    for kind in SPECS:
        try: events+=scan(kind)
        except Exception as exc: errors[kind]=str(exc)
    args.out.write_text(json.dumps({"schema":1,"events":events,"errors":errors},ensure_ascii=False,indent=2)+"\n")
    print(f"{len(events)} database events; {len(errors)} source errors")
    if errors and not args.allow_partial: raise SystemExit(1)

if __name__=="__main__":
    main()
