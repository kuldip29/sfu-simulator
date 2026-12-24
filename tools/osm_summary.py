import sys, collections
from lxml import etree

r = etree.parse(sys.argv[1], etree.XMLParser(resolve_entities=False, no_network=True)).getroot()
nd = {n.get("id"): (float(n.get("lat")), float(n.get("lon"))) for n in r.iter("node")}
c = collections.Counter()
print(r.find("bounds").attrib if r.find("bounds") is not None else None, len(nd))
for e in list(r.iter("way")) + list(r.iter("relation")):
    t = {k.get("k"): k.get("v") for k in e.iter("tag")}
    for k in (
        "highway",
        "natural",
        "landuse",
        "leisure",
        "amenity",
        "building",
        "barrier",
        "man_made",
        "covered",
        "indoor",
        "building:part",
        "surface",
    ):
        if k in t:
            c[k + "=" + t[k]] += 1
    if "building" in t or "building:part" in t:
        p = [nd[n.get("ref")] for n in e.findall("nd") if n.get("ref") in nd]
        if p and (t.get("name") or len(sys.argv) > 2):
            print(
                e.tag[0],
                e.get("id"),
                t.get("name"),
                "lv",
                t.get("building:levels"),
                "h",
                t.get("height"),
                "min",
                t.get("min_level"),
                t.get("building:min_level"),
                t.get("building"),
                t.get("building:part"),
                "c %.5f %.5f" % (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)),
                len(p),
            )
        elif e.tag == "relation":
            print("REL", e.get("id"), t, [(m.get("role"), m.get("ref")) for m in e.findall("member")][:8])
print(c.most_common(120))
for n in r.iter("node"):
    for k in n.iter("tag"):
        if k.get("k") in ("natural", "amenity", "highway", "tourism"):
            c["N " + k.get("k") + "=" + k.get("v")] += 1
print([x for x in c.most_common(400) if x[0][:2] == "N "])
