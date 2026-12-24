#!/usr/bin/env python3
"""Append verified database milestones to the separate public timeline feed."""
import argparse
import datetime
import json
import re
from pathlib import Path

REPO = "https://github.com/StefVB92/iv-calculator"
NAMES = {"iv":"IV database","xp":"XP database","rocket":"Rocket database"}

def check(condition, message):
    if not condition:
        raise ValueError(message)

def valid_event(e):
    check(isinstance(e,dict) and set(e)==set("id category title version date dateType source commit description database revision".split()),"Invalid public event fields")
    kind=e.get("database")
    revision=e.get("revision")
    commit=e.get("commit","")
    check(kind in NAMES and type(revision) is int and revision>0,"Invalid database identity")
    check(e.get("id")==f"db-{kind}-rev-{revision}" and e.get("category")=="database","Invalid event identity")
    check(e.get("title")==f"{NAMES[kind]} — revision {revision}" and e.get("version") is None,"Invalid title/version")
    check(isinstance(commit,str) and re.fullmatch(r"[a-f0-9]{40}",commit) and e.get("source")==f"{REPO}/commit/{commit}","Invalid provenance")
    date=datetime.datetime.fromisoformat(e["date"].replace("Z","+00:00"))
    check(date.tzinfo is not None and e.get("dateType")=="git-commit","Invalid date")
    check(isinstance(e.get("description"),str) and 0<len(e["description"])<=1000,"Invalid description")
    return e["id"]

def indexed(doc):
    check(doc.get("schema")==1 and isinstance(doc.get("events"),list) and len(doc["events"])<=5000,"Invalid event feed")
    records={}
    for e in doc["events"]:
        key=valid_event(e)
        check(key not in records,"Duplicate event")
        records[key]=e
    return records

def merge(previous, scanned):
    records=indexed(previous)
    check(isinstance(previous.get("incompleteSources"),list) and set(previous["incompleteSources"])<=NAMES.keys(),"Invalid previous status")
    incoming=indexed(scanned)
    errors=scanned.get("errors")
    check(isinstance(errors,dict) and errors.keys()<=NAMES.keys(),"Invalid scan status")
    for key,e in incoming.items():
        check(e["database"] not in errors,"Event from failed source")
        if key in records:
            check(records[key]==e,"Conflicting immutable database event")
        else:
            records[key]=e
    check(len(records)<=5000,"Too many database events")
    return {"schema":1,"events":sorted(records.values(),key=lambda e:(datetime.datetime.fromisoformat(e["date"].replace("Z","+00:00")),e["id"])),"incompleteSources":sorted(errors)}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--previous",type=Path,required=True)
    parser.add_argument("--scan",type=Path,required=True)
    parser.add_argument("--out",type=Path,required=True)
    args=parser.parse_args()
    doc=merge(json.loads(args.previous.read_text()),json.loads(args.scan.read_text()))
    args.out.write_text(json.dumps(doc,ensure_ascii=False,indent=2)+"\n")

if __name__=="__main__":
    main()
